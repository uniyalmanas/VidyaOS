import os
import tempfile
from pathlib import Path
from typing import Optional

import httpx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

app = FastAPI(title="VidyaOS Docling + PaddleOCR Parser", version="1.0.0")

_doc_converter = None
_paddle_ocr = {}


def get_doc_converter():
    global _doc_converter
    if _doc_converter is None:
        from docling.document_converter import DocumentConverter

        _doc_converter = DocumentConverter()
    return _doc_converter


def get_paddle_ocr(lang: str = "en"):
    if lang not in _paddle_ocr:
        from paddleocr import PaddleOCR

        _paddle_ocr[lang] = PaddleOCR(use_angle_cls=True, lang=lang, show_log=False)
    return _paddle_ocr[lang]


class ParseUrlRequest(BaseModel):
    fileUrl: str
    filename: Optional[str] = None
    preferOcr: bool = False


def run_paddle_ocr(file_path: str, lang: str = "en") -> str:
    ocr = get_paddle_ocr(lang)
    result = ocr.ocr(file_path, cls=True)
    lines = []
    for page in result or []:
        if not page:
            continue
        for item in page:
            if len(item) >= 2 and isinstance(item[1], (list, tuple)):
                text = str(item[1][0]).strip()
                if text:
                    lines.append(text)
    return "\n".join(lines)


def run_bilingual_ocr(file_path: str) -> str:
    english = run_paddle_ocr(file_path, "en")
    devanagari = run_paddle_ocr(file_path, "devanagari")
    blocks = []
    if english.strip():
        blocks.append(f"[English OCR]\n{english}")
    if devanagari.strip():
        blocks.append(f"[Hindi / Devanagari OCR]\n{devanagari}")
    return "\n\n".join(blocks)


def run_docling(file_path: str) -> str:
    converter = get_doc_converter()
    res = converter.convert(file_path)
    return res.document.export_to_markdown()


def parse_local_file(file_path: str, prefer_ocr: bool = False) -> tuple[str, str]:
    ext = Path(file_path).suffix.lower()
    image_exts = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff"}

    if prefer_ocr or ext in image_exts:
        text = run_bilingual_ocr(file_path)
        return text, "paddleocr"

    markdown = run_docling(file_path)
    # Fallback to PaddleOCR if Docling found almost no text on a scanned PDF
    if ext == ".pdf" and len(markdown.strip()) < 40:
        ocr_text = run_bilingual_ocr(file_path)
        if len(ocr_text.strip()) > len(markdown.strip()):
            return ocr_text, "paddleocr"
    return markdown, "docling"


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/parse")
async def parse_upload(
    file: Optional[UploadFile] = File(default=None),
    prefer_ocr: bool = Form(default=False),
):
    if file is None:
        raise HTTPException(status_code=400, detail="Upload a file in the 'file' field.")

    suffix = Path(file.filename or "document.pdf").suffix or ".pdf"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        if len(content) > 25 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="File exceeds 25 MB limit.")
        tmp.write(content)
        tmp_path = tmp.name

    try:
        markdown, engine = parse_local_file(tmp_path, prefer_ocr=prefer_ocr)
        return {
            "markdown": markdown,
            "engine": engine,
            "charCount": len(markdown),
        }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@app.post("/parse-url")
async def parse_from_url(payload: ParseUrlRequest):
    if not payload.fileUrl.startswith(("https://", "http://")):
        raise HTTPException(status_code=400, detail="Valid fileUrl is required.")

    suffix = Path(payload.filename or payload.fileUrl.split("?")[0]).suffix or ".pdf"
    async with httpx.AsyncClient(timeout=60.0, follow_redirects=True) as client:
        resp = await client.get(payload.fileUrl)
        if resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Could not download file from URL.")
        content = resp.content

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        markdown, engine = parse_local_file(tmp_path, prefer_ocr=payload.preferOcr)
        return {
            "markdown": markdown,
            "engine": engine,
            "charCount": len(markdown),
        }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
