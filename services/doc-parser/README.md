# VidyaOS Document Parser (Docling + PaddleOCR)

Python FastAPI microservice for converting PDFs, `.docx`, `.pptx`, and camera/scanned images into clean Markdown for Question Bank import and Student Notes.

## Local Run
```bash
cd services/doc-parser
pip install -r requirements.txt
uvicorn main:app --reload --port 8080
```

## Deploy to Google Cloud Run (`asia-south1`)
```bash
gcloud run deploy vidyaos-doc-parser \
  --source services/doc-parser \
  --region asia-south1 \
  --memory 2Gi \
  --cpu 2 \
  --allow-unauthenticated
```

Set the deployed Cloud Run URL in your VidyaOS server environment:
```bash
DOC_PARSER_URL=https://vidyaos-doc-parser-xxxx-el.a.run.app
```
