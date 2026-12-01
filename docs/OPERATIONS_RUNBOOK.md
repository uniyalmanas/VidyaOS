# VidyaOS Operations, Disaster Recovery & Production Readiness Runbook

> **Rule #1:** Do **not** onboard real student or parent records until Sections **1 (Backups & Restore Drill)**, **2 (Production Auth & Rules)**, and **3 (Razorpay End-to-End)** are verified against the deployed environment.

---

## 1. Firestore Backups, PITR & Restore Drill

### Recovery Targets
- **RPO (Max Data Loss):** `<= 1 minute` (with Firestore PITR enabled) and `<= 24 hours` (cold GCS export).
- **RTO (Max Restore Time):** `<= 2 hours` for full database restore into staging/replacement project.

### Enable PITR & Daily Automated Exports (Production: `vidyut-2bcb6`)
```bash
# 1. Enable Point-in-Time Recovery (7-day retention) on (default) database
gcloud firestore databases update --database="(default)" --enable-pitr --project=vidyut-2bcb6

# 2. Create a separate GCS bucket for backups (different retention/IAM from live app)
gcloud storage buckets create gs://vidyaos-firestore-backups --project=vidyut-2bcb6 --location=asia-south1 --uniform-bucket-level-access

# 3. Manual on-demand export (run before any schema/data migration)
gcloud firestore export gs://vidyut-firestore-backups/manual-$(date +%Y%m%d-%H%M%S) --project=vidyut-2bcb6
```

### Restore Drill (Into Staging Project)
1. Add your staging Firebase project to `.firebaserc` under `"staging"`.
2. Pick the latest export prefix in `gs://vidyut-firestore-backups/`.
3. Import into staging:
   ```bash
   gcloud firestore import gs://vidyut-firestore-backups/<EXPORT_FOLDER> --project=<STAGING_PROJECT_ID>
   ```
4. Verify record counts (`organizations`, `students`, `batches`, `invoices`, `attendance`) and sign in as a test admin in staging.
5. Record the drill date, duration, and operator in your ops log.

### Tenant Data Export / Correction / Deletion
- **Export:** Filter collections (`organizations`, `users`, `students`, `batches`, `attendance`, `invoices`, `exams`, `examResults`, `assignments`, `announcements`, `auditLogs`) by `orgId`.
- **Correction:** Prefer UI/transactional correction; for bulk fixes, export first (`gcloud firestore export`), apply scripted fix, and verify audit log entries.
- **Deletion:** Offboard a coaching center only after written authorization from the Center Admin and a verified pre-deletion export.

---

## 2. Production Security, Auth & Rules Verification

### Deploy Rules, Storage & Indexes
Enable **Firebase Cloud Storage** in the Firebase Console (`vidyut-2bcb6`, required on Blaze for Study Notes, VidyaChat attachments, and profile avatar uploads via `uploadFileToStorage`), then deploy rules and indexes:
```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project vidyut-2bcb6
```

### 5-Role Deployed Verification Matrix
Test on the **deployed** staging/prod app (not only emulators):
1. `CENTER_ADMIN` — can admit students, manage batches, collect fees, assign faculty batches, export reports; **cannot** read another `orgId`.
2. `STAFF` — can mark attendance, collect fees, view students/batches; **blocked** by UI & rules from P&L, audit logs, staff salaries, and center settings.
3. `TEACHER` — can view assigned batches only, post homework/marks, mark batch attendance; **cannot** read unassigned batches or foreign orgs.
4. `PARENT` — can view only linked wards' attendance, marks, and invoices.
5. `STUDENT` — can view only their own profile, timetable, homework, marks, and fee status.
6. **Session Lifecycle:** Verify logout clears session, disabled Auth users are rejected by Firestore rules on next request, and password reset / Gmail onboarding works end-to-end.

> **Note on Phone OTP:** Simulated Phone OTP is strictly `import.meta.env.DEV`-only in `src/context/AuthContext.tsx` and hidden in production (`src/components/auth/AuthCard.tsx`). Production login uses **Mobile + Password**, **Email + Password**, or **Google Sign-In**. Before enabling Phone OTP in production, wire Firebase Phone Auth (`RecaptchaVerifier` + `signInWithPhoneNumber`) and test against real SMS quotas.

---

## 3. Razorpay Credentials & Webhook Reconciliation

### Required Cloud Functions Environment / Secrets (Blaze Plan)
Set these on the Firebase project before deploying `functions/`:
- `RZP_KEY_ID`
- `RZP_KEY_SECRET`
- `RZP_WEBHOOK_SECRET`

Deploy functions:
```bash
npm --prefix functions ci
npm --prefix functions run build
npx firebase-tools deploy --only functions --project vidyut-2bcb6
```

### Webhook Endpoint & Failure Handling (`billingWebhook`)
- Endpoint: `https://<region>-vidyut-2bcb6.cloudfunctions.net/billingWebhook`
- Subscribe to Razorpay events: `payment.authorized`, `payment.captured`, `payment.failed`.
- **Idempotency & Retries:**
  - Every delivery is logged to `webhookLog` with `verified`, `paymentId`, and `notes`.
  - Invoice reconciliation (`reconcileGatewayPayment`) and Cloud Store SKU grants (`lastPaymentId`) run inside `db.runTransaction` and reject duplicate `paymentId`s.
  - If a Firestore transaction fails transiently, `billingWebhook` returns HTTP `500` so Razorpay retries automatically.
  - `payment.failed` updates `paymentLinks/{linkId}` to `status: 'failed'` without crediting any invoice.

### Payment Verification Checklist
1. Complete a Razorpay **Test Mode** payment for an invoice → verify `invoices/{id}` status updates and receipt prints.
2. Replay the exact same webhook payload → verify `paidAmount` does **not** double-credit.
3. Trigger a `payment.failed` event → verify invoice balance stays unpaid and link shows `failed`.

---

## 4. Cloud Monitoring Alerts & Incident Runbooks

Configure Cloud Monitoring alert policies in Google Cloud Console (`vidyut-2bcb6`):
1. **Cloud Functions 5xx / Execution Errors:** Alert when `billingWebhook` or `createPaymentLink` logs severity `ERROR` or returns `5xx`.
2. **Firestore Error / Permission Spike:** Alert on elevated Firestore `PERMISSION_DENIED` or `ABORTED` rates.
3. **Backup Export Failure:** Alert if scheduled `gcloud firestore export` Cloud Scheduler job fails.

### Short Incident Runbooks
- **Site / Auth Outage:** Check [Firebase Status](https://status.firebase.google.com/), verify Hosting release & `firestore.rules` deploy history, roll back Hosting in Firebase Console if caused by a recent release.
- **Wrong Fee / Duplicate Payment Record:** Inspect `webhookLog` and `invoices/{invoiceId}.payments` in Firestore; issue an adjustment/refund record rather than deleting history; document in `auditLogs`.
- **Account Lockout / Compromised Account:** Disable user in Firebase Auth (`Users -> Disable account`), revoke refresh tokens, reset password, and verify `email_invites` if re-onboarding via Gmail.
- **Data Corruption / Accidental Deletion:** Freeze writes if severe, identify pre-incident PITR timestamp or GCS export, restore to `staging` first to verify integrity, then restore to production.
