# VidyaOS — Exam Prep Platform Master Plan (PW / Adda Style)

**Product direction:** VidyaOS will evolve from a tuition-center ERP into a full **Institute + Exam-Prep Platform** for coaching institutes that teach:
- **JEE / NEET / Foundation**
- **Uttarakhand Govt Exams** (UKPSC, UKSSSC, Patwari/Lekhpal, VDO, RO/ARO, Police/SI, Constable, UTET/Teaching etc.)
- Other government exams (SSC, Banking, Railways, UPSC/State PSC, Defence, Teaching, Police)
- School/board coaching

This plan is designed for the **current stack** (no microservices):
- **Frontend:** React + Vite + Tailwind
- **Backend:** Express (server.ts)
- **Database/Auth/Storage:** Firebase Auth + Firestore + Storage
- **AI:** Gemini (GEMINI_API_KEY, server-side only)
- **Rules:** Firestore/Storage rules (multi-tenant, role-based)

---

## 1. Vision & Product Goals

### 1.1 Vision
Build a PW/Adda-style platform where an institute can run its full business and learning experience in one system:
- institute operations (ERP)
- exam-prep content and courses
- test series and mock exams
- student learning app/web portal
- branding, admissions, payments, analytics

### 1.2 Success goals
- An institute can launch its own branded exam-prep portal (like a mini PW/Adda for their institute).
- Admin/teachers can create courses, test series, live classes, notes, and mock tests.
- Students can discover courses/tests, enroll/buy (if enabled), learn, attempt tests, and track performance.
- Supports **Uttarakhand govt exam prep + JEE/NEET** with reusable templates.
- All features available on all plans; **quotas differ by plan**.

---

## 2. Non-Negotiables (Architecture/Rules)

1. **No microservices.** No separate RAG service. Use in-stack RAG-lite (Storage + parse + chunks + Gemini).
2. **Multi-tenant isolation:** every record includes orgId; queries/rules scoped by orgId.
3. **Role-based access:** PLATFORM_OWNER / CENTER_ADMIN / STAFF / TEACHER / STUDENT / PARENT.
4. **Backend-authoritative:** exam timer/session/submit/scoring, quotas, payments, entitlements.
5. **No client secrets:** Gemini key and payment secrets stay server-side.
6. **All plans get all features; quotas only differ.**
7. **Auditability:** publish, submit, grading override, exports, refunds, entitlement changes logged.
8. **Mobile-first UI:** student experience must work well on phones.

---

## 3. User Roles & Permissions

| Role | Key permissions |
|---|---|
| Platform Owner | manages platform-level settings/templates (optional), support |
| Center Admin | full institute setup, branding, courses, tests, staff, payments, analytics |
| Staff | operations + content/test management as allowed (admissions, uploads, scheduling) |
| Teacher | create/manage questions, papers, test series, assignments, content, evaluation |
| Student | consume enrolled/free content, attempt tests, view own results/progress |
| Parent | view linked student progress/results/fees (read-only) |

**Rule:** students never see answer keys before publish, never see other students' data.

---

## 4. Information Architecture (IA)

## 4.1 Admin/Staff/Teacher Portal (Institute Console)
- Dashboard
- Admissions/Students/Batches
- Attendance/Fees/Operations (existing ERP)
- **Exam Prep Studio**
  - Exam Library (folders/docs, format refs)
  - Question Bank
  - Paper Builder (AI + manual)
  - Test Series
  - Online Exams / Live Tests
  - Results & Evaluation
  - Analytics
- **Courses & Content (LMS)**
  - Courses
  - Lessons (video/PDF/live)
  - Study Materials / Notes / DPP
  - Schedule / Live Classes
- **Website & Branding**
  - Branding & Theme
  - Landing/Home Page Builder
  - Course Catalog Pages
  - Teacher Profiles
  - Banners/Announcements
- **Commerce**
  - Plans/Products/Coupons
  - Orders/Payments
  - Enrollments
- Settings

## 4.2 Student Portal (Exam-Prep Hub)
- Home (personalized)
- My Courses
- Test Series (JEE/NEET/UK Govt/All)
- Live Tests / Upcoming
- Practice / Question Bank Practice (optional)
- Results & Analysis
- Notes/Materials
- Schedule
- Profile

## 4.3 Public Institute Site (PW/Adda-like front)
- Home
- All Courses
- Course Detail
- Test Series
- Teachers/Faculty
- Results/Toppers (optional)
- About / Contact / Branches
- Login / Enroll

---

## 5. UI/UX Management Plan (PW/Adda-Inspired)

> Goal: give every institute a polished, branded, trust-building learning platform UI.

## 5.1 Global Branding / White-Label Controls (Admin > Website & Branding)

### Brand identity fields
- Institute name (full + short name)
- Logo (light/dark)
- Favicon/app icon
- Tagline (e.g., "Uttarakhand Govt Exams | JEE/NEET Preparation")
- Primary/secondary/accent colors
- Font style preset (safe curated list)
- Hero banner images (desktop/mobile)
- Contact info (phone, WhatsApp, email, address, map link)
- Social links (YouTube, Telegram, Instagram, website)

### Dedicated UI placeholders (must exist)
- **Logo slot**: top navbar + mobile drawer + footer + certificate/result header.
- **Institute name slot**: navbar, hero, footer, invoices, admit/result PDFs.
- **Hero banner slot**: homepage top (desktop/mobile variants).
- **Course thumbnail slot**: course cards, course detail header, checkout, my-courses.
- **Teacher photo slot**: faculty cards, course faculty section, test-series mentor section.
- **Topper/student testimonial image slot** (optional): homepage trust section.
- **Branch/campus image slot** (optional): contact/about page.

### UX rules
- Show recommended image sizes/aspect ratios next to every upload.
- Auto-crop/preview before save.
- Fallback placeholders (never broken UI when image missing).
- Store image metadata (alt text, uploader, timestamp).

## 5.2 Homepage Layout (Public / Student Home)
PW/Adda-style sections (configurable order on/off):

1. **Top Navbar**
   - Logo + institute name
   - Menu: Home, Courses, Test Series, Faculty, Results, Contact
   - CTA: Login / Enroll / Download App (optional)

2. **Hero Section**
   - Big headline: "Prepare for UK Govt Exams, JEE & NEET"
   - Subtext + CTA buttons ("Explore Courses", "Attempt Free Test")
   - Hero image/banner (institute/student/teacher visual)
   - Trust badges (students taught, selections, years)

3. **Exam Category Quick Cards**
   - UKSSSC / UKPSC / Uttarakhand Police / JEE / NEET / Board
   - Each card opens filtered catalog

4. **Featured Courses Carousel/Grid**
   - Course thumbnail
   - Course title
   - Target exam
   - Language (Hindi/English/Hinglish)
   - Price / Free / Enrolled badge
   - Start date / validity

5. **Test Series Section**
   - Mock tests, PYQs, sectional tests
   - Free test CTA

6. **Faculty Section**
   - Teacher photo
   - Name, subject, experience
   - "Taught X students" / qualification

7. **Results/Toppers/Testimonials**
   - Student photo (optional), selection badge, exam name

8. **App/WhatsApp/Telegram CTA**
   - Join community / get updates

9. **Footer**
   - Logo, institute name, branches, contacts, policies

## 5.3 Course Catalog UI (PW/Adda-like)

### Course card (must-have)
- Thumbnail image (16:9)
- Course title
- Exam/category tag (UKSSSC / JEE / NEET etc.)
- Educator/faculty avatars (small)
- Language badge
- Mode: Live / Recorded / Hybrid
- Price / Discount / Free
- CTA: View Details / Enroll / Continue

### Course detail page
- Hero with thumbnail/banner
- Course title, exam target, language, validity
- "What you'll get": lectures, notes, tests, DPPs, doubt support
- Faculty list (photo + bio)
- Schedule / batch start
- Syllabus/curriculum accordion
- Free demo lesson/test
- FAQ
- Sticky Enroll/Buy panel

## 5.4 Test Series UI
- Series card: exam name, number of tests, language, schedule, free/paid
- Filters: exam (UKSSSC/UKPSC/JEE/NEET), subject, type (mock/PYQ/sectional), free/paid
- Series detail: syllabus coverage, test list, instructions, leaderboard (optional)
- Test player: timer, palette, sections, mark-for-review, autosave, submit

## 5.5 Faculty/Teacher Profile UI
- Profile photo
- Name, designation (Maths Faculty / GS Faculty)
- Subjects/exams taught
- Experience, qualification
- Short bio
- Courses/tests taught
- Social/YouTube link (optional)

## 5.6 Student Dashboard UI
- "Continue learning" card
- Upcoming live class/test
- My courses
- My test series
- Recent scores + rank/percentile
- Weak topics / recommended practice
- Announcements

## 5.7 Admin CMS UX (No-code management)
Admins should manage UI content without developer help:
- Upload/change logo, banners, thumbnails, teacher photos
- Reorder homepage sections (drag/drop)
- Feature/unfeature courses/tests
- Publish/unpublish content
- Preview mobile/desktop
- Draft/publish for landing page changes

---

## 6. Design System / UI Components (Implementation Standard)

## 6.1 Visual system
- Use existing VidyaOS console style as base; extend for public site.
- Consistent spacing, rounded cards, soft shadows, clear typography.
- Color tokens from branding settings (primary/secondary/accent).
- Dark/light support where feasible (student/public can default light).

## 6.2 Core reusable components
- BrandHeader, BrandFooter
- HeroBanner
- ExamCategoryCard
- CourseCard, CourseGrid, CourseDetailHero
- TestSeriesCard, TestAttemptCard
- FacultyCard
- StatBadge, TrustStrip
- MediaUploadField (image/pdf/video thumbnail with crop/preview)
- PublishToggle, FeatureToggle
- EmptyState, SkeletonLoader, ErrorState

## 6.3 Media/asset rules
- Logo: PNG/SVG, transparent preferred.
- Course thumbnail: 16:9 (recommended 1280x720), max size limit.
- Teacher photo: 1:1 (recommended 800x800).
- Banner: desktop wide + mobile portrait variants.
- Auto-generate thumbnails/previews where possible.
- Store ltText for accessibility.

## 6.4 Accessibility & UX quality
- Keyboard-accessible controls.
- Visible focus states.
- Contrast-safe brand color fallback.
- Hindi/English labels supported (i18n-ready copy).
- Skeletons for loading, helpful empty states, clear errors.

---

## 7. Module Plan (Detailed)

## 7.1 Exam Catalog & Templates
**Purpose:** support JEE/NEET/UK Govt exam structures.

- Exam categories: JEE_NEET, UTTARAKHAND_GOVT, GOVT_EXAMS, BOARD
- Exam records: UKSSSC Group C, Patwari/Lekhpal, UKPSC PCS, UK Police, JEE Main, NEET, etc.
- Templates: sections, duration, marks, negative marking, language, instructions.
- UI: preset picker in paper builder / test series.

## 7.2 Exam Library + RAG-lite (in-stack)
- Folder/doc management (content vs format reference).
- Parse/OCR/index to chunks (Firestore).
- Selected-doc-only retrieval.
- Source references in generated questions.
- Re-index cleanup, status/errors.

## 7.3 Question Bank & Paper Builder v2
- Manual + AI + import.
- Format-understanding from reference paper.
- Conversational constraints ("easy paper", "more UK GK", "JEE pattern").
- Strict validation (marks/sections/counts/negative marking).
- Versioning/approval.
- Export PDF/DOCX + answer key.

## 7.4 Online Exam Engine v2 (server-authoritative)
- Start/save/submit/session APIs.
- Server timer + autosave + resume.
- Randomization (optional), section rules.
- Monitoring and audit events.
- Auto evaluation objective; manual/assisted subjective.

## 7.5 Test Series v2
- Series = group of tests (mock/sectional/PYQ/full).
- Schedule, syllabus tags, free/paid, batch assignment.
- Student series detail + progress + leaderboard.

## 7.6 Courses/LMS
- Course, modules, lessons (video/live/pdf/quiz).
- DPPs/notes/attachments.
- Enrollment and progress tracking.
- Teacher/content publishing workflow.

## 7.7 Commerce / Public Catalog
- Products (course/test series/subscription).
- Coupons, orders, payments, invoices.
- Webhook-verified entitlement activation.
- Public pages for catalog and course detail.

## 7.8 Analytics & Reports
- Student: score trend, accuracy, time, weak topics.
- Teacher/admin: batch performance, topic gaps, question quality.
- Institute: enrollments, revenue, active learners, test participation.
- Export CSV/PDF.

---

## 8. Data Model (Firestore Collections)

> All tenant data includes orgId (except platform-global templates if any).

### Existing / evolving
- organizations, users, students, 	eachers, atches
- questions, 	estPapers, 	estAttempts, examFolders, examDocuments, documentChunks, 	estSeries

### Add / evolve
- examTemplates (pattern templates)
- paperVersions (draft/approved versions)
- examSessions (server-authoritative attempt sessions)
- examResponses (autosaved answers)
- examEvents (audit)
- usageCounters (orgId_YYYY_MM)
- courses (title, examCategory, thumbnail, price, facultyIds, status)
- courseModules, lessons
- courseEnrollments, lessonProgress
- acultyProfiles (photo, bio, subjects, experience)
- siteBranding (logo, colors, banners, homepage sections)
- publicCatalog (safe published snapshots)
- products, coupons, orders, payments, subscriptions
- leaderboards, studentStats, questionStats, 	opicStats
- jobs (index/export/aggregation)

### Key field examples
- courses: {orgId, title, slug, examCategory, examName, language, thumbnailUrl, bannerUrl, facultyIds[], price, discountPrice, isFree, status, featured, validityDays,...}
- acultyProfiles: {orgId, name, photoUrl, subjects[], exams[], experienceYears, qualification, bio, socialLinks,...}
- siteBranding: {orgId, instituteName, shortName, logoUrl, faviconUrl, heroDesktopUrl, heroMobileUrl, primaryColor, secondaryColor, tagline, contact, social, homepageSections[]...}

---

## 9. API Plan (Express, in-stack)

### Exams
- POST /api/exams/start
- POST /api/exams/:sessionId/save
- POST /api/exams/:sessionId/submit
- GET /api/exams/:sessionId/state
- POST /api/exams/generate-paper
- POST /api/exams/validate-paper
- POST /api/exams/export-paper (PDF/DOCX)

### Library / RAG-lite
- POST /api/library/parse-index (or client chunk + server parse helper)
- POST /api/library/retrieve (selected docs only)

### Commerce
- POST /api/billing/create-order
- POST /api/billing/webhook (signature verified)
- POST /api/billing/confirm-entitlement (server-only internal flow)

### Analytics / jobs
- POST /api/analytics/rebuild (admin, async job)
- GET /api/exports/:jobId

**All endpoints:** verify Firebase token, resolve role/org, enforce quotas, validate payload, audit.

---

## 10. Firestore/Storage Rules & Security

- Org-member read where appropriate; write restricted by role.
- Students: read only own attempts/sessions/enrollments/results; no answer keys before publish.
- Public catalog: only published, safe fields (no private answers/PII).
- Storage paths org-scoped: orgs/{orgId}/branding/..., orgs/{orgId}/courses/..., orgs/{orgId}/exam-library/...
- Validate content type/size; image-only for logos/photos where required.
- Signed/payment/webhook events processed server-side only.

---

## 11. Delivery Phases (Execution Roadmap)

## Phase 1 (1 week) — Branding & Catalog Foundation
- Site branding settings (logo/name/colors/banner/contact/social)
- Faculty profile entity + photo upload
- Course/Test Series card UI with thumbnail/faculty slots
- Uttarakhand + JEE/NEET catalog presets
- **Acceptance:** admin can brand portal and create catalog entries.

## Phase 2 (2 weeks) — Test Series v2 + Student Exam Hub
- Series detail page, schedule, test list, progress
- Student exam hub filters (UK Govt / JEE / NEET)
- Leaderboard/rank (basic)
- **Acceptance:** student can discover and take series tests end-to-end.

## Phase 3 (2–3 weeks) — Server-authoritative Exam Engine
- Session/start/save/submit APIs
- Resume + server timer + idempotent submit
- Monitoring + audit
- **Acceptance:** refresh-safe, no duplicate submits, timer trusted.

## Phase 4 (2–3 weeks) — Paper Builder v2 + Exports
- Format understanding + confirmation
- Conversational generation + strict validation
- Versioning/approval
- PDF/DOCX export
- **Acceptance:** valid institute paper generated and exported.

## Phase 5 (2–4 weeks) — Courses/LMS
- Course/module/lesson CMS
- Video/PDF/live lesson support
- Enrollment/progress
- **Acceptance:** student can enroll and learn in course.

## Phase 6 (2–3 weeks) — Payments & Public Launch
- Products/orders/payments/webhooks
- Public catalog/landing pages
- Coupons/subscriptions
- **Acceptance:** paid enrollment unlock works after verified payment.

## Phase 7 (1–2 weeks) — Analytics, Quotas, Hardening
- Aggregate analytics dashboards
- Quota enforcement server-side
- Rule tests/E2E/load tests/monitoring
- **Acceptance:** production-safe launch metrics met.

---

## 12. QA / Acceptance Checklist

### Functional
- [ ] Branding updates reflect across navbar/footer/cards/PDFs
- [ ] Course thumbnail + teacher photo placeholders work (with fallback)
- [ ] UKSSSC/UKPSC/JEE/NEET presets available
- [ ] Test series create/publish/enroll/attempt works
- [ ] Exam session resume/submit works reliably
- [ ] Payments unlock only via verified webhook

### Security
- [ ] No cross-tenant access (rules tests)
- [ ] Student cannot access others' attempts/results
- [ ] No answer-key leak before publish
- [ ] Server-side quota/payment/submit validation

### UX
- [ ] Mobile-first layouts pass
- [ ] Empty/loading/error states everywhere
- [ ] Upload previews and size/aspect guidance
- [ ] Hindi/English-ready labels/content fields

---

## 13. KPIs (PW/Adda-style growth + learning)

- Active students (DAU/WAU)
- Course enrollments / test-series enrollments
- Test attempts started vs completed
- Average score improvement / weak-topic recovery
- Paid conversion rate (free -> paid)
- Revenue per institute / ARPU
- Teacher content output (papers/tests/lessons published)

---

## 14. Immediate Next Sprint (Recommended)

1. Build **Branding & Website CMS** (siteBranding + logo/banner/teacher/course image slots).
2. Build **Course catalog data model + UI cards/detail page**.
3. Build **Test Series detail page + student series player flow**.
4. Add **server-authoritative exam session APIs**.
5. Add **rules tests + E2E for exam submit/resume**.

This gives the fastest visible PW/Adda-like result while strengthening the core exam engine.
