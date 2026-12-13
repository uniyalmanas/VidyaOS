# VidyaOS Project Status and Roadmap

**Status date:** 2026-12-14  
**Product direction:** A multi-tenant, white-label platform that lets independent coaching institutes operate their own branded online and offline academies.

> This document distinguishes implemented code from deployed and production-verified functionality. A feature being present in the repository does not mean it has been deployed, fully secured, or validated with live institute data.

## Executive summary

VidyaOS has a substantial institute-operations foundation, learner/parent/teacher portals, and an exam-paper and test-studio feature set. The latest tranche closed the remaining chat and PTM visibility gaps, moved exam sessions onto authenticated server endpoints, made AI/document quotas fail closed, and added an API test harness plus emulator rules coverage in CI.

The product is **not yet a complete PW/Adda247-style institute academy platform**. In particular, the Cloud Run API and Firebase Hosting configuration have not been deployed; security work has not covered every collection and data flow; and several core learner-academy workflows are missing or incomplete.

The immediate next milestone is a **reliable local prospect showcase** that can demonstrate the institute and learner experiences with sample data. Production Firebase/Google Cloud setup is intentionally deferred until a pilot institute is ready; the local showcase must not require production credentials or write sample records to a live project.

## Product definition

VidyaOS is intended to be a **B2B2C platform**:

- VidyaOS provides the software platform.
- Each coaching institute manages its own students, staff, courses, exams, and operations.
- Learners and parents use that institute's branded experience.
- It is not primarily a central course marketplace owned by VidyaOS.

The longer-term information architecture and product vision are captured in the [Exam Prep Platform Master Plan](VIDYAOS_EXAM_PREP_PLATFORM_MASTER_PLAN.md). That plan is aspirational; the status below describes what has been implemented or verified so far.

## What is in place

### Institute operations and portals

The application contains role-based experiences for center admins, staff, teachers, students, parents, and the platform owner. The operations surface includes workflows for student and batch management, attendance, fees, exams and results, schedules, learning materials, inquiries, leave, parent records, communications, finance, and reports.

The teacher and learner portals cover a number of these workflows, but some are not yet end-to-end persisted or production-integrated. See [Known gaps](#known-gaps-and-incomplete-workflows).

### Exam paper and Test Studio work

The repository includes a substantial exam-preparation feature set, including:

- Exam and folder/document organization.
- Question-bank and test-paper workflows.
- Reference-paper format analysis and reusable paper formats.
- Bilingual question and paper support.
- Targeted AI-assisted question revision.
- Paper validation and PDF/Word export paths.
- Online test sessions and attempts.

These features need end-to-end validation with institute-authored papers, real learner accounts, and deployed backend services before being treated as production-ready. Relevant implementation includes [Test Studio](src/components/teacher/TestStudioModule.tsx), [paper exports](src/lib/paperExports.ts), and [exam session API client](src/lib/examSessionApi.ts).

### Public product pages and positioning

The public site has dedicated routes for `/for-learners`, `/for-institutes`, and `/exam-paper-studio`. The homepage distinguishes learner and institute audiences and has updated product messaging and calls to action. See [App.tsx](src/App.tsx), [LandingPage.tsx](src/components/landing/LandingPage.tsx), and [PublicProductPage.tsx](src/components/landing/PublicProductPage.tsx).

The current hero imagery is generic classroom imagery, not verified photos of VidyaOS teachers or partner institutes. The public site still needs real institute proof, teacher profiles, and permissioned testimonials before making claims about outcomes or adoption.

### Targeted Firestore privacy and API preparation

The latest foundation tranche:

- Restricts reads of student profiles, invoices, attendance, exam results, and test attempts to appropriate institute roles or the linked learner/parent.
- Prevents users from changing their own `linkedStudentIds`.
- Adds learner/parent-specific query paths in the application contexts.
- Fixes an invalid admin authorization call in the usage-counter rules.
- Adds emulator cases for own-record access, peer-record denial, and query scoping.
- Adds a bundled Express API build and a Firebase Hosting `/api/**` rewrite targeting Cloud Run service `vidyaos-api` in `asia-south1`.

The rules are in [firestore.rules](firestore.rules), their emulator tests are in [test-rules.ts](test-rules.ts), and API deployment notes are in [README.md](README.md).

**Important:** these are prototype, targeted security rules. They do not constitute a complete review of every Firestore collection, Storage path, API endpoint, or user profile.

### Security and deployment continuation

A further local-only hardening pass has:

- Restricted inquiry/lead and expense-ledger reads to institute desk roles and the platform owner.
- Restricted salary and faculty-attendance reads to desk roles or the teacher linked to that record.
- Limited student/parent leave-request reads to requests filed by that account; teacher and desk review access remains.
- Validated new assignment documents and disabled assignment updates while submissions remain embedded in a document visible to the whole tenant. Persisted submissions need a separate, student-scoped collection before that workflow is enabled.
- Added the composite indexes required by the newly scoped teacher and learner queries.
- Expanded the deploy script to include Hosting, Firestore rules/indexes, and Storage rules.

These changes are covered by emulator tests. Remaining data-access review includes the user-profile PII policy, assignment submissions, support records, Storage rules, and a deployed-environment pass over every API endpoint.

### Security gap closure and API hardening (2026-12-14)

- VidyaChat reads honour `allowedRoles`; a public channel stores all six roles so a single `array-contains <role>` query is provable, and an unfiltered org-wide query is denied once it touches a restricted channel. Message reads re-check the parent channel.
- Booked PTM slots are readable only by the booking family, the owning teacher, and the front desk; other families still see free slots.
- Exam start/resume/save/submit/review run through authenticated server endpoints that sanitize learner question payloads, grade from stored answer keys, and enforce an attempt quota.
- AI generation, format analysis, question revision, document parsing, and usage bumps require staff/faculty membership in the requested org. Plan and usage lookups now fail closed with `503` instead of silently falling back to starter quotas.
- `test-api.ts` drives the Express app against a stubbed Google boundary (auth, cross-org roles, fail-closed quotas, learner sanitization, server grading). CI additionally runs the emulator rules suite.

## Verification completed

The following local checks passed after the latest security changes:

| Check | Result |
|---|---:|
| `npm run lint` | Passed |
| `npm run build` (web app and API bundle) | Passed |
| `npm test` | 711 assertions passed + 35 API checks, 0 failed |
| `npm run test:rules` | 289 passed, 0 failed |
| CI (`.github/workflows/ci.yml`) | Lint, unit/API tests, emulator rules, build, Functions build |
| Production API smoke check | Built SPA returned 200; unauthenticated API request returned 401 in the foundation tranche (not repeated in this pass) |
| `git diff --check` | Passed |

These are local checks. They do **not** prove the deployed Firebase project, Cloud Run service, secrets, indexes, or live user flows are ready.

## Prospect showcase status

The local development app includes demo personas and Apex Coaching Academy fixtures. The admin overview can restore its browser-local sample data, including clearing stale deletion markers that could otherwise make the demo look empty. In the demo-preset session this action does not call the Firestore seeder; it preserves the demo login and display preferences. The overview identifies the workspace as sample data, not a verified partner institute.

The showcase is intended for an in-person prospect walkthrough. It is not a hosted public demo and must not be used with real learner records. Validate the admin, student, and parent personas and the Test Studio flow locally before presenting it.

## What has not been deployed

- Firestore and Storage rules have not been deployed as part of this tranche.
- The `vidyaos-api` Cloud Run service has not been deployed.
- The Hosting rewrite has not been tested against a deployed Cloud Run service.
- No production secrets or parser-service URL have been configured or verified.
- No live tenant data migration or production learner/parent access test has been performed.

These deployment steps are intentionally deferred until a pilot institute is ready; they are not prerequisites for the local prospect showcase.

The API deployment target and required environment variables are documented in [README.md](README.md). Confirm the Firebase/Google Cloud project, region, billing, secret names, and parser URL before deployment.

## Known gaps and incomplete workflows

### Security and backend

- Complete a collection-by-collection access review, including user profiles, assignment submissions, support records, exam content, and any nested or denormalized learner data.
- Review admin access to contact information in user profiles. A public/private profile split may be needed if non-admin users need public teacher or learner display information.
- Verify Storage rules, tenant membership checks, write validation, audit coverage, and account-linking flows together against a deployed project.
- Confirm every production API endpoint has the right authentication, authorization, input limits, error handling, logging, and abuse controls. The Express routes now have stubbed-boundary tests, but no deployed-environment pass yet.
- Review in-memory rate limiting before scaling the API across multiple Cloud Run instances.
- Confirm Firestore query/index requirements and behavior with realistic data volumes.

### Learner academy and institute branding

- Institute-specific public sites, configurable branding, onboarding, and custom-domain flows are mostly roadmap work rather than a complete self-serve workflow.
- A complete course catalog, course-detail pages, enrollment lifecycle, checkout, refunds, and learner entitlements need end-to-end verification or implementation.
- Content delivery and learner progress need a defined, persistent course/lesson model.
- The student-facing site needs real, permissioned institute and teacher content instead of generic imagery and illustrative claims.

### Teaching and student engagement

- “Live classes” currently rely on meeting links rather than a fully hosted classroom experience.
- Homework completion is not yet a complete persisted submission and teacher-review workflow.
- Messaging and notifications need reliable provider delivery, delivery status, retry handling, and operational visibility.
- Support-ticket persistence and institute onboarding/support workflows remain incomplete.
- Learner and parent journeys need broader device, accessibility, and usability validation.

### Market validation

A verified, feature-by-feature comparison with current PW and Adda247 products has not been completed. Do not claim feature parity until official product sources and real user workflows have been checked.

## Recommended roadmap

### Phase 0 - Prepare the local prospect showcase

**Goal:** demonstrate the current product to a prospective institute without setting up production cloud services or writing demo data to a live Firebase project.

- Run the app locally and use the Center Admin, student, and parent demo personas.
- Confirm overview, batches, learners, fee records, exams, and Test Studio show representative sample content.
- Confirm the admin's reset action restores local fixtures and does not write to Firebase.
- Walk through a representative paper creation and learner/parent portal journey.
- Capture known gaps honestly; do not claim production readiness, security certification, or market feature parity.

**Exit criteria:** a prospect can see populated admin and learner experiences on the local machine; demo data can be reset; no production cloud credentials are required.

### Phase 0.5 - Pilot deployment after a client is ready

**Goal:** prepare a dedicated non-production/pilot environment only after an institute agrees to test the product.

- Confirm the pilot project, Firebase plan/billing, Cloud Run region, service account, and service name.
- Configure required API secrets and the document-parser URL.
- Deploy `vidyaos-api`, then deploy Firestore/Storage rules, indexes, and Hosting to the agreed project.
- Test public pages, authenticated API calls, role flows, and cross-tenant denial cases against synthetic pilot data.
- Review remaining collection and Storage access before onboarding real learners.

**Exit criteria:** deployment and rollback steps are documented; deployed API requests authenticate correctly; agreed role flows and access controls pass in the pilot environment.

### Phase 1 - Institute onboarding and white-label basics

**Goal:** let an institute safely set up and identify its own academy.

- Define tenant setup and invite/provisioning flows.
- Store and apply institute logo, colors, contact details, teacher profiles, and institute-specific public pages.
- Define the first supported custom-domain workflow or explicitly defer custom domains.
- Establish role/permission management and a tested tenant lifecycle.

**Exit criteria:** a new institute can be provisioned without developer database edits and cannot see another institute's records.

### Phase 2 - Learner academy MVP

**Goal:** make the platform useful to students, not only institute operators.

- Deliver a usable institute course/test catalog and detail pages.
- Implement enrollment, access entitlements, payment states, and receipts for the agreed MVP.
- Persist learner course/lesson progress and make it visible to learners and authorized parents.
- Improve mobile navigation and learner onboarding.

**Exit criteria:** a learner can discover an institute's offering, enroll or access a free course, consume content, and see their own progress.

### Phase 3 - Teaching, assessment, and feedback

**Goal:** connect authoring tools to reliable teaching and assessment cycles.

- Persist assignment submissions and teacher feedback.
- Validate the end-to-end paper workflow: create, preview, export/print, conduct, grade, and return results.
- Validate online test sessions, answer submission, scoring, and result privacy on the deployed backend.
- Improve paper-format analysis and AI revisions using representative institute papers and explicit human approval.
- Decide whether live classes remain meeting-link integrations or become hosted classrooms.

**Exit criteria:** teachers and learners can complete a full assessment cycle with persistent records and auditable changes.

### Phase 4 - Communications and operations reliability

**Goal:** make day-to-day usage dependable for institutes.

- Select and integrate supported notification channels (for example email, SMS, WhatsApp, or push).
- Add delivery status, retries, opt-in/consent handling, and operational monitoring.
- Complete support-ticket persistence and admin workflows.
- Add tenant-level reporting, data export/retention policies, and operational alerts as required by the launch scope.

**Exit criteria:** important messages and support requests are traceable, failures are visible, and institute data can be managed responsibly.

### Phase 5 - Pilot and production readiness

**Goal:** validate the product with a small number of real institutes before scaling.

- Run a limited pilot with explicit support and rollback plans.
- Test mobile/browser compatibility, accessibility, performance, backups, restore, monitoring, and incident response.
- Complete an independent security review of rules, API, Storage, authentication, and data lifecycle.
- Collect learner, parent, teacher, and institute-admin feedback and prioritize fixes.
- Verify all public claims, images, testimonials, and outcome metrics.

**Exit criteria:** pilot success criteria are met, critical issues are resolved, and launch operations are documented.

## Planning estimates

These are rough planning ranges, not commitments:

- **Pilot deployment and foundation review (after a client is ready):** approximately 1-3 weeks, depending on cloud access, configuration, and security findings.
- **Focused white-label academy MVP:** approximately 3-6 months for a small, focused team after scope is agreed.
- **Broad PW/Adda247-level product breadth:** likely 12+ months with a dedicated team and continuing investment.

The largest uncertainty is the exact MVP boundary, especially payments, content delivery, custom domains, live classes, and messaging-provider integrations.

## Definition of a credible MVP

Before calling VidyaOS a usable multi-institute online academy platform, it should meet all of these conditions:

1. A new institute can be onboarded and configured without code or manual database edits.
2. Tenant, role, learner, and parent access is tested against deployed security rules.
3. Learners can discover and access the institute's agreed learning/test offerings.
4. Enrollment and payment status are authoritative and auditable.
5. Learning progress, assignments, and results persist across sessions and devices.
6. Teachers can publish content/tests and review learner work through complete workflows.
7. API and provider failures are visible to operators and recoverable.
8. A pilot institute can operate without relying on demo data or undocumented developer steps.
