# VidyaOS — Operating System for Indian Coaching & Education Centers

VidyaOS is a multi-tenant SaaS ERP & learning workspace built specifically for Indian coaching institutes, tuition centers, teachers, students, and parents.

## Key Capabilities
- **Multi-Tenant Isolation**: Every coaching institute (`orgId`) has isolated students, faculty, batches, fee ledgers, attendance, exams, announcements, and audit logs enforced by [firestore.rules](firestore.rules).
- **5 Role Portals**:
  - **Center Admin & Front Desk Staff (`/admin/:orgId`)**: Student onboarding (sequential integer IDs `Student #1`, `Faculty #1`), batch allotment, fee ledger, UPI QR & installment tracking, overdue recovery, P&L, staff ops, PTM scheduling, and audit trail.
  - **Faculty Portal (`/teacher`)**: 1-tap attendance with parent WhatsApp alerts, test marks & percentiles, homework targeting (entire batch or selected students), timetable editing, syllabus tracker, PTM diary, student leave requests, and VidyaChat.
  - **Student Portal (`/student`)**: Schedule, live class links, homework tracker, fee invoices & UPI QR/receipts, exam report cards, study vault, syllabus progress, and leave requests.
  - **Parent Portal (`/parent`)**: Multi-child switcher, attendance overview, fee payment & receipts, test marks, PTM slot booking, and VidyaChat.
  - **Platform Owner (`/owner`)**: SaaS tenant directory and plan oversight.

---

## Prerequisites
- **Node.js 20+** and **npm**
- **Firebase CLI** (`npx firebase-tools`) for local emulator testing and deployment

---

## Environment Variables

Create a `.env` or `.env.local` file in the project root (never commit real secrets):

```env
# Firebase Web App Config (required for client auth & Firestore)
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# Optional: Gemini AI Search Grounding (server-side /api/search-grounding)
GEMINI_API_KEY=your_gemini_api_key

# Optional server-side Firebase token verification (defaults to the web API key above)
FIREBASE_API_KEY=your_firebase_api_key

# Optional: document parsing service URL (Cloud Run)
DOC_PARSER_URL=https://your-doc-parser-service-url

# Optional: short-lived OAuth token for server-side Firestore reads (exam answer
# keys). On Cloud Run the service-account token is read from the metadata server,
# so this is only needed for local/staging runs. Generate one with:
#   gcloud auth application-default print-access-token
GOOGLE_OAUTH_ACCESS_TOKEN=

# Optional: Cloud Storage / CDN base URL for static visual assets (defaults to local /images/)
VITE_ASSET_BASE_URL=
```

---

## Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Development mode (with Vite HMR)**:
   ```bash
   npm run dev
   ```

3. **Production-speed local preview** (recommended for testing fast page refreshes without dev-mode CSS flash):
   ```bash
   npm run build
   # PowerShell:
   $env:NODE_ENV="production"; npx tsx server.ts
   # Bash / macOS / Linux:
   NODE_ENV=production npx tsx server.ts
   ```
   Opens at `http://localhost:3000`.

### Local institute showcase

For a prospect walkthrough, run `npm run dev`, open the local app, and use the
Center Admin demo shortcut on the login screen. Demo personas use the built-in
Apex Coaching Academy sample fixtures. On the admin overview, **Reset Showcase
Data** restores the local sample records and clears demo-only test attempts;
the reset keeps the demo login and display preferences and does not write to
Firebase. Use the student or parent demo shortcut to show those portals.
In Test Studio, **Load Demo Data** adds local questions, a paper, and a series.
Test series can also be created, published, unpublished, and deleted locally;
these changes stay in the browser and are not written to Firebase.
Exam Library folders can be managed locally; file upload and indexing require
the authenticated pilot backend.
AI generation, revision, scan, and format-analysis walkthroughs use explicitly
labelled sample output; they do not call AI or process uploaded files. Live
AI and document processing require the authenticated pilot backend.

This is a local development showcase, not a public demo service. Do not enter
real learner information into it. Production Firebase/Google Cloud setup is
intentionally deferred until a pilot institute is ready.

---

## Testing & CI

| Script | Purpose |
| :--- | :--- |
| `npm run lint` | TypeScript type-check (`tsc --noEmit`) |
| `npm test` | Runs auth, analytics, and onboarding unit/integration checks |
| `npm run test:api` | Express API auth/quota/sanitization checks with a stubbed Firebase boundary |
| `npm run test:analytics` | Deterministic fee, attendance, exam & inquiry analytics tests |
| `npm run test:onboarding` | Multi-tenant student/faculty integer ID & parent grouping tests |
| `npm run test:rules` | Runs `test-rules.ts` against local Firebase Auth + Firestore Emulators |
| `npm run simulate` | Runs full institute simulation against local Firebase Emulators |

> **Note on SMS OTP**: Phone + Password and Google/Gmail Sign-In (`email_invites`) are active in production. Simulated SMS OTP is intentionally disabled outside `DEV` until Firebase Phone Auth (Blaze) or an Indian DLT SMS provider is connected.

---

## Deployment (Firebase)

The Express API in `server.ts` is deployed separately from Firebase Hosting. The Hosting
configuration proxies `/api/**` to the Cloud Run service `vidyaos-api` in `asia-south1`.
Deploy that service to the same Google Cloud project before deploying Hosting.

1. **Build the web app and production API bundle**:
   ```bash
   npm run build
   ```
2. **Deploy the API to Cloud Run** (configure the Gemini key in Secret Manager first,
   and grant the Cloud Run service account access to that secret):
   ```bash
   gcloud run deploy vidyaos-api --source . --project <your-project-id> --region asia-south1 --allow-unauthenticated --port 8080 --set-env-vars "NODE_ENV=production,FIREBASE_API_KEY=YOUR_FIREBASE_WEB_API_KEY,DOC_PARSER_URL=YOUR_DOC_PARSER_URL" --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
   ```
   `FIREBASE_API_KEY` is the Firebase Web API key used by the app. `DOC_PARSER_URL`
   points to the separately deployed document parser. The API service must be
   invokable by Firebase Hosting; its API handlers still require Firebase ID-token
   authentication. Do not put Gemini credentials in frontend `VITE_` variables.
   Exam grading reads question answer keys with the service identity: on Cloud Run
   the metadata server supplies the service-account token, while local runs can
   set `GOOGLE_OAUTH_ACCESS_TOKEN` from `gcloud auth application-default
   print-access-token`. Without either, the server falls back to the caller's
   token, so student exam reads may be empty locally until credentials exist.
3. **Deploy Hosting, Firestore rules/indexes, and Storage rules**:
   ```bash
   npm run deploy -- --project <your-project-id>
   # or:
   npx firebase-tools deploy --only hosting,firestore:rules,firestore:indexes,storage --project <your-project-id>
   ```
