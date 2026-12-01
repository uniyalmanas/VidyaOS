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

---

## Testing & CI

| Script | Purpose |
| :--- | :--- |
| `npm run lint` | TypeScript type-check (`tsc --noEmit`) |
| `npm test` | Runs auth, analytics, and onboarding unit/integration checks |
| `npm run test:analytics` | Deterministic fee, attendance, exam & inquiry analytics tests |
| `npm run test:onboarding` | Multi-tenant student/faculty integer ID & parent grouping tests |
| `npm run test:rules` | Runs `test-rules.ts` against local Firebase Auth + Firestore Emulators |
| `npm run simulate` | Runs full institute simulation against local Firebase Emulators |

> **Note on SMS OTP**: Phone + Password and Google/Gmail Sign-In (`email_invites`) are active in production. Simulated SMS OTP is intentionally disabled outside `DEV` until Firebase Phone Auth (Blaze) or an Indian DLT SMS provider is connected.

---

## Deployment (Firebase)

1. **Build the production bundle**:
   ```bash
   npm run build
   ```
2. **Deploy Hosting and Firestore Security Rules**:
   ```bash
   npm run deploy
   # or:
   npx firebase-tools deploy --only hosting,firestore:rules --project <your-project-id>
   ```
