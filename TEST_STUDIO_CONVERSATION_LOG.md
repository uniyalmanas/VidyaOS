# VidyaOS — Conversation & Implementation Summary (2026-12-02)

## 1. Login Page Single-Screen Optimization
- **Request:** Make `https://vidyut-2bcb6.web.app/login` fit on 1 page without vertical scrolling, remove the bottom director quote (`Er. Manoj Verma`), and expand the classroom image to fill the bottom of the left column.
- **Files Updated:**
  - `src/components/auth/LoginPage.tsx`
  - `src/components/auth/AuthCard.tsx`
- **Status:** Built and deployed to Firebase Hosting (`https://vidyut-2bcb6.web.app/login`).

---

## 2. Document AI & OCR Research
- **`https://github.com/PaddlePaddle` & `https://github.com/PaddlePaddle/PaddleOCR`** (Apache-2.0):
  - Best for **scanned PDFs, camera photos, handwritten sheets, multilingual/Devanagari text, and math formulas** (`PP-OCRv5` + `PP-StructureV3`).
- **`https://github.com/docling-project/docling`** (MIT):
  - Best for **digital-native documents** (`.pdf`, `.docx`, `.pptx`, `.xlsx`, HTML) with pristine layout, reading-order, and table extraction (`DoclingDocument` JSON/Markdown).
- **Combined Strategy for VidyaOS:**
  - Use **Docling** for digital PDFs/Word/PPT uploads, with **PaddleOCR** as the fallback/OCR engine for images and scanned/handwritten sheets, then pass extracted Markdown to **Gemini (`@google/genai`)** to structure Question Bank items and clean Study Notes.

---

## 3. Implemented Features (Phase 1 + Phase 2)

### Phase 1 — Test, Question Paper & Notes Studio
- **Types (`src/types/index.ts`):** `QuestionType`, `DifficultyLevel`, `QuestionItem`, `QuestionKey`, `TestPaperSection`, `TestPaper`, `TestAttempt`, plus `classGrade`, `topicId`, and `extractedMarkdown` on `StudyMaterial`.
- **Scoring & Blueprint Helpers (`src/lib/testStudio.ts`):** `gradeTestAttempt` (MCQ/numerical tolerance, negative marking, manual-review detection), `computePaperMarks`, and `selectQuestionsForBlueprint`.
- **Firestore & Context (`src/lib/firestoreService.ts`, `src/context/slices/AcademicContext.tsx`):** Tenant-scoped listeners, CRUD, and `submitTestAttempt` (syncs auto-graded scores into `ExamResult`).
- **Security Rules (`firestore.rules`):** Tenant-scoped read/write/schema validation for `questions/{questionId}`, `testPapers/{paperId}`, and `testAttempts/{attemptId}`.
- **Teacher & Staff UI (`src/components/teacher/TestStudioModule.tsx`, `src/components/teacher/TeacherPortal.tsx`):**
  - Question Bank (filters, manual entry, AI topic-wise generator with Syllabus Tracker quick-pick)
  - Test & Paper Builder (Online / Offline / Both, auto-pick by topic blueprint)
  - Offline A4 Print Preview Modal with optional Answer Key & Solutions
  - Notes & PDFs Publisher (Firebase Storage upload + Markdown notes)
- **Student UI (`src/components/student/OnlineTestRunnerModal.tsx`, `src/components/student/StudentPortal.tsx`):**
  - Online Tests tab with timed CBT runner, question palette, Mark for Review, auto-submit, instant score & solution review
  - Study Vault with PDF download and inline Markdown note preview

### Phase 2 — Docling + PaddleOCR Ingestion Service
- **Python Microservice (`services/doc-parser/`):**
  - `main.py` (`GET /health`, `POST /parse`, `POST /parse-url`), `requirements.txt`, `Dockerfile`, `README.md`.
- **Backend Proxy (`server.ts`):**
  - `POST /api/ai/generate-questions` (Gemini topic-wise generation)
  - `POST /api/doc/parse` (calls `DOC_PARSER_URL` and optionally extracts `QuestionItem[]` via Gemini)
- **Teacher UI (`src/components/teacher/TestStudioModule.tsx`):**
  - **Scan PDF / Image** modal in Question Bank with optional **Force PaddleOCR** toggle.

---

## 4. Verification & Deployment Status
- `npm run lint` (`tsc --noEmit`): Passed (`0` errors)
- `npx tsx test-test-studio.ts`: Passed all assertions
- `npm test`: Passed (`711 passed, 0 failed` in `test-auth.ts`, plus `test-analytics.ts` and `test-onboarding.ts`)
- `npm run build`: Succeeded
- **Deployed to Firebase:** `firestore.rules` and `dist/` (`https://vidyut-2bcb6.web.app`) are live.

---

## 5. How to Test Later

### Live (`https://vidyut-2bcb6.web.app`)
- **Teacher:** Login → **Test & Notes Studio** → Add Questions → Build Test Paper → **Print A4 / Key** (Offline) or **Publish Test** (Online) → Publish Notes/PDFs.
- **Student:** Login → **Online Tests** → **Start Online Test** → Submit for instant auto-grading & solutions → Check **Study Vault** for notes/PDFs.

### Local Full Stack (with AI Generator + Docling/PaddleOCR)
1. Terminal 1 (Python parser):
   ```powershell
   cd services\doc-parser
   pip install -r requirements.txt
   uvicorn main:app --port 8080
   ```
2. Add to `.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   DOC_PARSER_URL=http://127.0.0.1:8080
   ```
3. Terminal 2 (App server):
   ```powershell
   npm run dev
   ```
   Open `http://localhost:3000/login` and test **Generate with AI** and **Scan PDF / Image**.

### Future Cloud Deployment for `services/doc-parser/`
Once `gcloud` CLI is installed, deploy to Cloud Run (`asia-south1`):
```bash
gcloud run deploy vidyaos-doc-parser \
  --source services/doc-parser \
  --region asia-south1 \
  --memory 2Gi \
  --cpu 2 \
  --allow-unauthenticated
```
Then set `DOC_PARSER_URL` to the Cloud Run service URL.
