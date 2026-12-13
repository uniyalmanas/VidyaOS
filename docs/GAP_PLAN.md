# VidyaOS — Cloud Monetization Model + Gap-Closure Roadmap

_status: proposed. Two parts: (A) the business model the owner proposed, hardened; (B) the
engineering plan to close the competitive gaps identified vs Classplus._

> **One line:** VidyaOS software is **free forever**; institutes pay only when they use the
> **cloud** — their photos, their messages, their own branded app, their video.

This plan deliberately **reverses the old "no billing / no Cloud Storage" constraint**. That
constraint was right while the product had no revenue. Now cloud *is* the product's revenue, so
we turn on Firebase Blaze, Cloud Functions, Storage, FCM and a billing provider — on purpose.

---

## Part A — Business model: "Free software, paid cloud"

### A1. Why the idea works

- **Zero friction to adopt.** Price is the #1 objection for a Tier-2/3 tuition centre. "Free
  forever, no card" removes it entirely and lets us out-distribute incumbents on signups.
- **The paid things map to real marginal cost.** Storage, egress, outbound WhatsApp/SMS, push
  infrastructure, app packaging and Play Store distribution all cost *us* money per institute.
  Charging for exactly those is honest and hard to argue with.
- **Transparent, defensible story:** "The software is free. You pay only when you use our
  servers — your photos, your messages, your app."

### A2. The three traps (and the fixes)

1. **Storage alone is too thin.** Firebase Storage is ~$0.026/GB-mo + ~$0.12/GB egress. 500
   students × a 50 KB photo ≈ 25 MB ≈ a fraction of a rupee. **Fix: never sell "GB" as the
   headline.** Sell *outcomes* — a branded app, automated parent WhatsApp, video lectures — and
   meter storage only as a fair-use limit inside those.
2. **"Free everything" is not free for us.** Firestore reads/writes, function invocations and
   notifications also cost money. A few whale institutes doing heavy attendance/exam traffic
   could exceed their revenue. **Fix: per-tenant metering + fair-use caps + auto-throttle**
   (Part B, Phase 0) so a free tenant can never cost more than a small budget.
3. **You can't easily raise the core price later.** If all ERP is free, you can't re-price it.
   **Fix: keep the core free by design, and make the cloud add-ons a permanent store** you can
   add SKUs to forever (messaging, app, video, AI, extra branches).

### A3. The entitlement model

Extend the already-present `Organization.planId` / `subscriptionStatus` fields into an
**entitlements** object on the org doc:

```ts
interface Entitlements {
  // Free-forever core (no card)
  core: true;
  maxStudents: number | 'unlimited';     // free: generous soft cap
  maxBranches: number;
  maxStaff: number;
  // Cloud add-ons
  mediaBytesQuota: number;               // photos / files
  messagingCredits: number;              // WhatsApp + SMS + email
  pushEnabled: boolean;
  customBrand: boolean;                  // logo, colours, custom domain
  brandedApp: boolean;                   // Play Store app
  videoMinutes: number;                  // lecture hosting
  aiCredits: number;                     // Gemini suite
  // Lifecycle
  period: 'free' | 'trial' | 'active' | 'past_due' | 'suspended';
  renewsAt?: string;
}
```

### A4. Suggested pricing shape (India, indicative)

| SKU | What it unlocks | Shape |
|---|---|---|
| **VidyaOS Free** | Full ERP, web + PWA, all portals, up to ~150 students, 2 branches, 1 GB media, in-app notifications, manual `wa.me` share | ₹0, no card |
| **Cloud Media** | Photos (student/teacher/staff), logos, study-material files, receipts archive | included to 1 GB, then ₹99 / 10 GB |
| **Cloud Messaging** | Automated WhatsApp Business API + SMS + email campaigns, push | ₹499–₹999/mo + credits |
| **Brand Cloud** | Custom domain, logo + theme, branded PWA, custom sender | ₹499–₹1,499/mo |
| **App Cloud** | Play Store Android app under *their* brand with *their* photos | ₹9,999–₹24,999 setup + ₹499–₹999/mo |
| **Video Cloud** | Lecture hosting + secure streaming | usage-based (highest cost) |
| **Cloud Pro (bundle)** | Media + Messaging + Brand + AI credits | ₹1,999–₹4,999/mo |

**Positioning rule:** the free tier must always be genuinely usable end-to-end. Never hold the
ERP hostage — that destroys the story and the trust.

### A5. Risk register

| Risk | Mitigation |
|---|---|
| Free abuse / fake institutes / spam data | Phone OTP (exists) + "Verified" badge after manual review + rate limits |
| A free tenant blows the Firebase bill | Per-tenant quotas, budget alerts, auto-disable on overage, cost dashboard |
| Cloud add-on churn (buy once, cancel) | Recurring SKUs (messaging, brand, app maintenance) over one-off |
| White-label apps become an ops nightmare | Ship **one tenant-aware app** first; only build per-org APKs when paid (Part B Phase 3) |
| Can't re-price core later | Core stays free; expand the cloud store instead |
| Data-ownership promise vs cloud lock-in | Keep one-click export free, always |

---

## Part B — Gap-closure roadmap

Gaps are from the competitive analysis vs Classplus. Severity = how much it blocks revenue/adoption.

| ID | Gap | Why it matters | Severity |
|---|---|---|---|
| G1 | `limit(100)` subscriptions (e.g. `users`) | Institutes >100 users silently lose records | **Critical** |
| G2 | No push notifications (in-app only) | Parents miss absent/fee alerts | **Critical** |
| G3 | No automated WhatsApp/SMS/email (manual `wa.me`) | Incumbent's biggest retention hook | **Critical** |
| G8 | No cloud media/photo storage | Blocks the whole "paid cloud" model | **Critical** |
| G13 | No billing/entitlements/metering | Can't charge for anything | **Critical** |
| G5 | UPI with manual UTR verification, no gateway webhook | Reconciliation toil, unpaid dues | High |
| G6 | No custom domain / per-institute branding | Weak objection-killer for "own brand" | High |
| G7 | No branded Android app | Classplus's core value prop | High |
| G4 | No student online tests / auto-grade / question bank | Learning value + exam-prep benchmark | High |
| G9 | No video hosting / DRM | Blocks course selling | Medium |
| G10 | Live classes are embedded links only | No native live/recording | Medium |
| G11 | No AI suite (doubt solve, quiz gen, at-risk) | Competitive parity | Medium |
| G12 | No CI / monitoring / e2e / support ops | Trust at scale | High |
| G14 | Migration/onboarding tooling | Reduces sales friction | Medium |

### Dependency graph (what must come first)

```
Blaze + Cloud Functions + Storage + FCM + billing provider
        │
        ├── G13 entitlements + metering + billing   ← needed before ANY charge
        │        └── G8 media, G3 messaging, G6 brand, G7 app, G9 video, G11 AI
        ├── G1 pagination        (no dependency — do first)
        ├── G2 FCM push          (needs Functions)
        └── G5 gateway webhooks  (needs Functions)
```

---

### Phase 0 — Foundations for paid cloud *(prerequisite)*

**Build status:** the Blaze-independent code foundation is **implemented, typed and tested**;
only the Blaze-gated steps (installing function deps, enabling prod Storage, wiring the billing
provider) remain.

- [x] **Entitlements** on `Organization` + pure `lib/entitlements.ts` catalog + `useEntitlements()` hook.
- [x] **Metering** types (`OrgUsage`) + quota helpers (`remainingQuota`, `isQuotaExceeded`,
  `quotaPct`, `formatBytes`, `withinStudentCap`).
- [x] **Functions codebase** scaffold (`functions/`) — `onOrgCreated`, `sendMessage`, `sendPush`,
  `billingWebhook`, `rollupUsage` + README (requires Blaze to deploy).
- [x] **CI** (`.github/workflows/ci.yml`) — lint + test + build on every push/PR.
- [x] Storage rules already mirror the tenant model (`storage.rules`, emulator on 9199).
- [ ] Enable **Firebase Blaze**; `cd functions && npm install`; deploy functions.
- [ ] **Billing:** Razorpay (INR) subscriptions + webhook → entitlement updates; self-serve
  upgrade/downgrade; GST invoices. Paywall component + plan comparison screen.
- [ ] **Cost guardrails:** per-tenant quotas, Firebase budget alerts, auto-throttle/kill switch,
  internal cost dashboard.
- [ ] **Trust basics:** error monitoring (e.g. Sentry), uptime check.

**Exit criteria:** a free org exists with metered usage; a test org can buy a SKU and receive
its entitlement; quotas enforce and alert.

---

### Phase 1 — Scale + retention essentials *(the "must-have" gaps)*

**Build status:** G1–G3, G5 and the pre-Blaze cloud store (G13b) ship (below). Live delivery paths
stay Blaze-gated (sendMessage Function, VAPID key, gateway webhooks + Razorpay secrets), but all
client code builds now, free orgs are hard-capped (0 message credits / no link creation), and the
UPI/UTR flow is the always-on zero-fee fallback.

- [x] **G1 — Pagination.** `lib/pagination.ts` cursor factory keeps the first page live
  (`onSnapshot`) and loads the rest with `startAfter` pages, deduped by document id; an optional
  `orderField`/`orderDirection` (audit logs page newest-first off the same cursor). Pure merge
  math in `paginationUtils.ts` is unit-tested. **Every heavy collection now adopts the factory:**
  `users` (Auth Directory "Load more users"), `students` (subscriber + DataTable footer), `invoices`
  (subscriber + fee ledger footer), `attendance` (register strip) and `auditLogs` (trail strip) —
  each via a `subscribe*Paginated` handle (`loadMore()` / `hasMore()`) surfaced from its context
  slice through `useApp`, with a shared `PaginationLoadStrip` (bar + inline variants). The old
  fixed-`limit` listeners are kept as the non-paginated fallback API.
- [x] **G2 — FCM push (web).** `lib/pushNotifications.ts` — guarded FCM plumbing that attaches
  messaging to the existing `sw.js` at runtime (merged worker, no scope fight), request/delete
  token, foreground listener; `lib/pushPrefs.ts` — pure prefs model (alerts / fee due / results /
  announcements) + localStorage; `hooks/usePushNotifications.ts` — opt-in hook that mirrors the
  device token onto `users/{uid}.fcmTokens` (existing self-update rule covers the write); push
  control rendered in the profile editor. Actual delivery needs the `sendPush` Function (Blaze)
  + VAPID key in the project; everything degrades gracefully until then.
- [x] **G3 — Automated messaging (first paid SKU).** `lib/messageTemplates.ts` — pure template
  registry (absent, fee due, receipt, results, PTM, announcement) with per-channel compose
  (WhatsApp markup stripped for SMS/email, email subjects); `lib/messagingUtils.ts` — pure monthly
  credit metering (`messagesThisMonth` YYYY-MM window on `OrgUsage`, all-time `messagesSent`
  preserved, `Infinity` for unlimited); `lib/messagingService.ts` — `enqueueOutboundMessage`
  writes the `outboundMessages` queue + bumps usage (fair-use cap enforced client-side until the
  `sendMessage` Function owns metering on Blaze). The WhatsApp share modal (used by attendance,
  fee, report flows) gained channel pills, template picker, recipient email field, credit meter
  and the "Send via cloud (1 credit)" action. `outboundMessages` has its own append-only
  Firestore rules block; the demo org ships with 50 demo credits.
- [x] **G5 — Gateway + auto-reconcile (Razorpay).** `lib/rzp.ts` — pure Razorpay core:
  ₹↔paise, `buildPaymentLinkRequest` (notes carry orgId/invoiceId/invoiceNo as reconciliation
  keys + instalment-aware due-amount default), `parseRzpWebhookEvent` (payment.authorized /
  payment.captured), and `reconcileGatewayPayment` — the exact balance → instalment-allocation
  → status-derive math `recordPaymentAtomically` runs, with idempotent re-deliveries. The
  admin "Record Fee Collection" modal gained a Razorpay panel (open link / queued / generate);
  `outboundMessages`-style `paymentLinks` queue + rules, `webhookLog` (server-only), demo link
  for the seed invoice, and a `billingWebhook` rewrite (HMAC-SHA256 signature check → reconcile
  in a Firestore transaction → journal) + `createPaymentLink` Function (raw fetch to the
  Razorpay API — zero new deps). `RZP_KEY_ID`/`RZP_KEY_SECRET`/`RZP_WEBHOOK_SECRET` env + config
  slots land with Blaze; UPI/UTR stays the zero-fee fallback.
- [x] **G13b — Self-serve cloud store + cost guardrail (pre-Blaze).** `lib/cloudStore.ts` — pure
  storefront maths: `storeCatalog` (6 singles + Pro bundle), `buildSkuPurchaseLinkRequest`
  (Razorpay body notes carry `sku` + `orgId`, so the webhook grants entitlements server-side),
  `skuGrantLabel` and the `usageBoard` cost guardrail (used vs quota per metered resource with
  ok/warn/over/empty tones) + `estimatedMonthlyCloudCost` (sum of owned SKU prices). The admin
  "17. SUBSCRIPTION" tab was rebuilt from the fake tier chooser (mock `planId` + hardcoded
  "2,450/5,000" meters) into the redesigned **Cloud Plan** board + **Cloud Store** cards (icon,
  price, grant line, active state, Razorpay pay-link or queued "Add" button — via the
  `paymentLinks` queue, no new collections). `requestCloudSkuPurchase` + `billingWebhook` SKU
  grant branch (known-SKU + ₹99 floor + idempotent) complete the loop; demo org seeds real usage
  (12/50 credits, 250 MB/1 GB) so the guardrail shows live. Live payments land with Blaze.
- [x] **Landing & pricing identity (public site).** The home page now *sells* the free-forever
  core + cloud meters: hero rewritten ("Run your coaching. Not your chaos."), the old
  ₹599/₹1,299/₹2,199 tier cards replaced with a **Free Forever core card** (150 students ·
  2 branches · unlimited staff · 1 GB media — straight from `FREE_ENTITLEMENTS`, no card) + a
  **Cloud Store shelf** rendered live from `CLOUD_SKUS` (media ₹99, messaging ₹499, brand ₹499,
  app ₹999, video ₹999, AI ₹299, Pro bundle ₹1,999), a free-tier forecast in the ROI calculator
  (≤150 → free, ≤300 → Growth Meters, else Cloud Pro), and a "is it really free?" FAQ. Funky
  visual pass — Bricolage Grotesque display face (`font-funky`), gradient marquee tickers
  (`animate-marquee`), dot-grid + mesh backgrounds (`bg-dot-grid`), rotated sticker badges
  (`animate-wiggle-hover`/`animate-pop`) — all pure CSS in `index.css`, zero new deps.
- [x] **In-app pricing sweep (same model, inside the console).** Legacy ₹599/₹1,299/₹2,199
  surfaces removed app-wide: register modal's 3-tier chooser → **Free Forever core banner**
  ("NO CARD NEEDED", no trial countdown); login card CTA → "Register Center — Free Forever";
  Platform Dashboard MRR → **cloud-meter MRR** (sum of adopted `CLOUD_SKUS` prices; free-core
  orgs = ₹0) with a "Cloud Billing — Free Core + Meters" card grid fed by `CLOUD_SKUS`;
  plan dropdowns relabeled (Core free · Cloud Pro ₹1,999/mo); Architecture modal subscription +
  competitor-pricing sections rewrite to the free/cloud story; new/demo orgs seed as
  `subscriptionStatus: 'active'` (no more 14-day trial); `SUBSCRIPTION_PLANS` demoted to legacy
  tier metadata with prices zeroed so no surface can render stale ₹s.

**Revenue unlock:** Cloud Messaging can be launched at the end of this phase (the first
recurring SKU); the storefront that sells it now ships.

---

### Phase 2 — Learning + the cloud value store

- **G8 — Cloud media.** Upload photos (student/teacher/staff), logos, study material, receipts;
  signed URLs, thumbnails, compression, quota enforcement. This is the backbone SKU.
- [x] **G13b — Self-serve cloud store.** The pre-Blaze storefront (cloud store cards + cost
  guardrail dashboard in the admin Cloud Plan tab) ships in Phase 1; live billing lands with Blaze.
- **G6 — Brand Cloud.** Custom subdomain + domain, logo + theme colours everywhere, custom
  email sender, branded PWA install.
- [x] **G4 — Online test engine.** Question bank, paper builder, learner attempt UI,
  server-authoritative sessions with sanitized payloads, auto-grade from stored answer keys, and
  result sync into the existing exam/rank module. Deployed-backend validation still pending.
- **G10 — Native live + recording.** Integrate Zoom/100ms/Jitsa for real live classes with
  recordings; keep Meet/Zoom link embedding as the free option.

**Revenue unlock:** Media + Brand + the Cloud Pro bundle.

---

### Phase 3 — Distribution + intelligence *(premium)*

- **G7 — Branded Android app.** Step 1: **one tenant-aware VidyaOS app** (choose institute at
  login) — cheap, fast, no per-customer Play listing. Step 2: white-label pipeline
  (Capacitor + per-org config + Play Console) sold as App Cloud. Use the institute's and
  teachers' photos from G8.
- **G9 — Video Cloud.** Lecture hosting + secure streaming/DRM (signed playback, no-download).
  Highest storage/egress cost → premium, usage-metered.
- **G11 — AI suite (Gemini).** Doubt solving, quiz generation from syllabus topics, at-risk
  student flags, parent-report summaries. Meter by AI credits.
- **G14 — Onboarding/migration.** Finish CSV import, add spreadsheet/competitor import, guided
  setup, "seed demo data".
- **G12b — Support/ops maturity.** Status page, SLA tiers, onboarding playbooks.

---

### Sizing summary

| Phase | Items | Effort | Outcome |
|---|---|---|---|
| 0 | Blaze, Functions, Storage, metering, billing, CI/monitoring | L | Able to charge; safe free tier |
| 1 | G1 pagination, G2 push, G3 messaging, G5 gateway | L | Parity on the painful daily gaps; first revenue |
| 2 | G8 media, G13b store, G6 brand, G4 tests, G10 live | XL | The cloud value store + learning |
| 3 | G7 app, G9 video, G11 AI, G14 onboarding, G12b | XL | Distribution + premium |

### Guardrails / success metrics

- Free-tier infra cost per active institute stays under a defined ceiling (e.g. ₹x/mo).
- % of free orgs converting to ≥1 cloud SKU.
- Cloud MRR and churn per SKU.
- p95 dashboard load with a 1,000-student org (validates G1).
- Message deliverability + push opt-in rate (validates G2/G3).

### Immediate next 3 moves

1. **G1 pagination** — unblock scale today, no cloud dependency.
2. **Phase 0 scaffolding** — Blaze + Functions + Storage + entitlements/metering skeleton.
3. **G2 + G8** — push and media storage, so the first paid SKU (Media/Messaging) is real.

---

## Verdict on the proposed model

**Ship it — with one correction.** The "free core, paid cloud" idea is the right strategy for
this market and this codebase; it turns our biggest historical constraint (no billing/no
Storage) into the actual revenue engine, and it beats Classplus on trust and total cost for
institutes that don't need a glossy course storefront.

The correction: **don't sell storage — sell the branded app, automated messaging and video, and
meter storage as fair-use inside them.** Raw GB is too cheap to be a business; willingness to
pay in this market is highest for "my own app with my photos" and "automatic parent messages."
Keep the free core genuinely complete, enforce per-tenant cost guardrails, and let the cloud
store grow forever.
