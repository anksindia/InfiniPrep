# Infinity Academy — Build Plan

The Infinity SI Academy will launch on the web, then Android/iOS, then Windows. The long-term sizing goals are 1M+ registered students and a mock exam with 100,000 simultaneous starts. Each is a separate target. Capacity claims require measurements on a named environment.

## Ek baar mein ek task

**Pehli command** — `BUILD_PLAN.md se task 1 karo.` Isse pehle paid batch ka pilot brief isi file mein banega. Pehla coding task **Task 007** hai. Numbers poore plan mein unique hain.

| Aap kya bolenge | AI kya karega |
|---|---|
| `BUILD_PLAN.md se task 1 karo` | Sirf Task 001 ka output banayega aur uska check karega. |
| `Task 2 karo` | Sirf Task 002 karega, agar uski dependencies poori hain. |
| `BUILD_PLAN.md se agla task karo` | Checkboxes padhkar pehla eligible, adhura numbered task karega. Nayi chat mein bhi yahi command chalegi. |
| `T01 karo` | Monorepo milestone ke andar pehla eligible adhura subtask karega. |
| `Status batao` | Aakhri verified task, koi blocker aur agla eligible task batayega. |

| Task numbers | Kaam |
|---|---|
| 001–036 | Decide the pilot and establish the foundation |
| 037–082 | Identity, privacy and publishing |
| 083–143 | Sell and deliver one recorded batch |
| 144–168 | Run a fair exam under load |
| 169–193 | Live teaching, student support and engagement |
| 194–219 | Android, iOS and Windows |
| 220–234 | Capacity and optional products |

## Audit and release recommendation · 1 December 2026

Keep the web-first stack and build a modular NestJS application with a separately scalable worker. Start with one paid batch. A student should be able to buy it, get access even if the browser closes, watch a published lesson, reopen it at the saved position, and get help if the payment or lesson fails. This is the first useful end-to-end release.

| Finding in the original roadmap | Decision and owning tasks |
|---|---|
| T13 created enrollments, but content, exams and live rooms had no common access rule. | Make batch access a server-side decision with a source, start, expiry and revocation. Test it at every protected entry point (T37, T15, T16, T52, T22). |
| Successful checkout was specified more clearly than missing callbacks, refunds or settlement differences. | Track orders, money received, access and settlement separately. Give finance a reconciliation queue and students a visible pending state (T13, T56, T41, T42, T47, T14). |
| T18–T21 covered a timer and a leaderboard, but left the last saved answer, deadline and scoring version ambiguous. | Freeze the paper, record acknowledged saves durably, issue one submission receipt, and publish versioned results after grading (T51, T52, T19, T20, T53). |
| T04 and T12 left the ownership of prices, teacher assignments, schedules and publishing rules unclear. | Admins manage business data in PostgreSQL. Teachers work within assigned batches. Repricing or editing a lesson preserves prior purchases and released exam versions (T04, T12, T43, T51). |
| Student privacy appeared at T27. T16 proposed embedding a phone number in every PDF. | Design for minors at onboarding. Use an opaque access reference for watermarks, private-by-default student profiles, moderation, and a tested deletion process (T39, T16, T45, T50). |
| T25/T26 came after the load test. The plan lacked recovery targets, release rollback and an early warning for paid students with no access. | Bring up staging and monitoring before vendor and load rehearsals. Test a database restore, a worker replay and a release rollback before accepting money (T25, T26, T38, T48, T28). |
| DPPs, content release dates, teacher reports, live polls/attendance, streaks and certificates appeared in the brief but had few completion checks. | Give each a release decision and a test (T43, T16, T44, T22, T57, T46). |
| T31/T33 assumed native DRM would work across clients. T34 bundled a cluster, replicas and service extraction. | Prove playback on supported devices before promising downloads. Change infrastructure one measured bottleneck at a time (T31, T33, T34). |

**Suggested releases.** The first paid web pilot includes auth and privacy, a managed catalog, checkout and refunds, recorded lessons, notes, progress and support. It can run without live classes or exams if the batch offer says so. Enable exams only after T21, and live classes only after T22 and T57. If either is sold in the first batch, its gate moves before T28. Streaks, certificates, native apps and AI can ship independently. Recheck entitlement, privacy, monitoring and rollback whenever a feature becomes available to students.

**Planning assumptions to confirm in T36.** The first batch is sold in INR for a fixed access period. One account represents one learner, including on a shared family device. Decide whether siblings may share a guardian phone number and how the academy distinguishes their enrollments. Record how a guardian can pay or consent for that learner. Design the expiry field now. Enable recurring billing only after defining renewals, cancellation, failed collections and grace periods. Choose launch languages, lesson caption languages, the refund window and support hours before advertising a batch.

## Stack and ownership

| Layer | Choice |
|---|---|
| Workspace and clients | pnpm + Turborepo, Next.js App Router + Tailwind for web, React Native (Expo) for mobile. Evaluate Tauri/Electron and licensed DRM on Windows at T33. |
| API and data | NestJS + TypeScript, Prisma + PostgreSQL, Redis-compatible cache (Valkey engine, as on ElastiCache), BullMQ for work queues, Meilisearch for catalog search. |
| Media and providers | Private S3 (RustFS locally, S3 API only; MinIO stopped publishing community images) + CloudFront, VdoCipher for recorded DRM, 100ms for live classes, Razorpay for web payments, MSG91 for OTP. |
| Infrastructure | AWS Mumbai (ap-south-1), Terraform, ECS Fargate for web/API/worker as appropriate. T34 records evidence for later scaling choices. |

The API owns identity, catalog, enrollments, commerce, learning content, assessments, live classes and support through explicit module contracts. The owning module writes its tables. Keep controllers and UI concerned with transport and presentation. Put policies in services, inject provider interfaces, and use repositories where they clarify persistence. Keep dependencies acyclic. Use Prisma for normal CRUD. Version and test a PostgreSQL function when a complex report, atomic operation or measured hot query warrants it.

| Applies whenever a task touches this area | Engineering standard |
|---|---|
| Configuration and data | **Do not hardcode business rules or values.** Prices, access periods, refund windows, seat limits, release schedules, timeouts, limits and other policy values come from configuration. Batch-specific business values live in PostgreSQL settings, edited through audited admin APIs, with a global default and a per-batch override where useful. Deployment and environment values come from validated env files. Code may keep only safe fallback defaults, and the source of every value must be named in config. Tests set values through the same configuration path. Manage categories, courses, prices, teacher assignments, schedules, coupons, role grants and rollout flags through audited APIs. Protect the authority to edit grants and flags. Use validated environment config for deployment settings, Secrets Manager for production secrets, and code constants for fixed protocol values. Sample category names belong in editable seeds. |
| API and storage | Expose versioned contracts and test compatibility with deployed clients. Only backend services access the database. Normalize tables, enforce foreign keys and uniqueness, paginate growing lists, check query plans for hot reads, batch related fetches and budget pooled connections across replicas and workers. Version migrations, use compatible expand/backfill/contract steps and rehearse recovery. Use soft deletion only where history requires it. |
| Security | Apply least privilege, object-level and batch-level checks, parameterized queries, output escaping, CSRF protection for cookie writes, restrictive CORS/headers, encryption in transit and at rest, redaction and staff audit trails. Threat-model identity, payments, file handling, exams and social features when designed. Review uploads before release. Minimize student data in logs, CDN caches and vendor payloads. |
| Performance and failure | Keep HTTP processes stateless. Give cache entries an owner, expiry and invalidation rule. Cache public catalog data at the edge and isolate private responses. Use bounded timeouts, backoff with jitter and circuit breakers where a failing provider would exhaust resources. Compress suitable responses, lazy-load heavy clients, bound queue concurrency and make retries safe. Record fallback behavior for each dependency. |
| Verification | Unit-test policy, integration-test real database constraints and Redis/queue behavior, contract-test APIs and vendor fixtures, and run end-to-end tests for affected journeys. Include authorization, migration, accessibility and load checks where relevant. T05 sets a measurable coverage floor for money, access and grading. Explicit failure-case tests also gate those modules. |

## How to run a task

The 60 T-IDs are milestones. The 234 numbered child checkboxes are the units of work. `task 1` and `Task 001` mean the same child. Match a bare task number to its child ID, and a T-prefixed ID to its milestone. Keep these IDs stable when the roadmap evolves.

1. **Select one child.** Read its milestone's prerequisites, change, verification and security/performance notes. Within a milestone, work in listed order. For a named child with an unfinished prerequisite, report the prerequisite and its next child. If the named child is already checked, show its evidence and stop.
2. **Make the smallest complete change.** Inspect the affected files and callers, then implement the selected line through its stated entry point. Include its test or decision evidence in the same task. For planning choices, use the pilot assumptions in this plan as proposals and record unknowns with an owner and due milestone. Spend limits, vendor access and professional sign-offs need their actual owners' input where the check calls for it.
3. **Verify in the right environment.** Run the child's check and the relevant available lint, typecheck, test and production build for affected packages. For a planning task, inspect the written decision against its check. For provider, device or release work, record where the check ran. If a required result is unavailable, leave the box open and record exactly what is missing.
4. **Save the handoff beside the child.** Tick only a verified child. Add one indented line such as `Evidence — <changed paths or decision location> · <command or review> · <observed result>`. For unfinished work use `Blocked — <missing input or failed check> · <condition to resume>`. On retry, inspect the saved progress and complete the same child. Keep credentials and student data out of the handoff.
5. **Close the milestone and stop.** When the last child passes, review the parent's verification and controls, run any remaining integration check available at that stage and tick the parent. Cross-feature reruns explicitly assigned to a later milestone stay with that milestone. Report the completed ID, result and next eligible ID. A second child starts only on the next instruction.

For **agla task**, scan in document order, resuming the lowest-numbered unfinished eligible child. An unresolved blocker or unselected optional product keeps its checkbox open. Skip its dependent work and report that fact alongside the next independent eligible child. T59 runs when the 100k rehearsal is scheduled and budgeted. T34 needs a measured capacity problem. T60 and T35 need the product decisions in their headings. Windows packaging requires a qualified shell. If a live class or exam is promised in the pilot, do its release-gate tasks before opening the cohort in T28. When no eligible work remains, report the outstanding decisions or completion.

Module paths below are relative to `apps/api/src` for API code and `apps/web` for web pages unless stated otherwise. Each child's expected files and applicable controls come from its parent.

## 1 · Decide the pilot and establish the foundation

- [x] **T36 Pilot decisions and capacity budget** — No prerequisites.
  Evidence — BUILD_PLAN.md "Pilot brief · first paid batch" (Tasks 001–006) · parent review · purchase, refund, disconnected exam and no-charge batch traced; shared family phone covered; peak requests from start/save/submit windows; viewer-hour, attendee-hour and OTP unit costs; numeric targets proposed. Fixtures are synthetic. Owner ratification of price, category, spend limit and targets is tracked in "Open decisions for this brief" with due milestones.
  - **Change** — Record in this plan the pilot cohort, batch terms, content rights, languages, supported devices, expected concurrent viewers/test takers, vendor quotas and a monthly spend limit. Name owners for support, finance, privacy and incidents. Select the student-visible rule for loss of exam connectivity and an owner for reschedules.
  - **Verify** — Walk one purchase, refund and disconnected exam through a module/data-flow sketch. Record open decisions with owners and due tasks. Agree numeric latency, error, queue-age and data recovery targets. Estimate peak requests from start window, save interval and submit window, plus costs per viewer-hour, live attendee-hour and OTP. Include a no-charge/free batch and a shared family phone in the journey review.
  - **Security and performance** — Separate fixtures from student data. Set pilot size against measured capacity and support staffing.
  - [x] **Task 001** Define the first paid batch in this plan. **Check** — A pilot brief identifies the learner, one purchase-to-lesson journey and the features promised at launch.
    Evidence — BUILD_PLAN.md "Pilot brief · first paid batch" · review against the check · learner, 8-step purchase-to-lesson journey and included/excluded launch features recorded; batch name, price, age rule, cadence and support hours open with owners and due tasks.
  - [x] **Task 002** Record access and refund terms. **Check** — Work through one paid sale, a free seat, expiry and a refund, with the resulting learner access written down.
    Evidence — BUILD_PLAN.md pilot brief "Access and refund terms" + "Worked examples" · review against the check · paid sale, free seat, expiry, refund (plus refund with a second grant) each state the resulting access; price and term ratification open with owners and due milestones.
  - [x] **Task 003** Describe the shared-family-phone journey. **Check** — The brief distinguishes the learner, payer and guardian, including what happens when siblings share a number.
    Evidence — BUILD_PLAN.md pilot brief "Shared-family-phone journey" · review against the check · learner, phone holder, payer and guardian defined separately; siblings-share-a-number, switching, shared playback, moving to own phone and profile-limit cases written with results; limits marked configurable; open items have owners and due milestones.
  - [x] **Task 004** Set content and support responsibilities. **Check** — The decision table covers content rights, languages/captions, supported devices, support hours and who owns finance, privacy and incidents.
    Evidence — BUILD_PLAN.md pilot brief "Content and support responsibilities" · review against the check · table covers content rights, lesson/UI language, captions, supported devices, support hours, finance, privacy and incident owners; unnamed roles default to the academy owner with naming deadlines in Open decisions.
  - [x] **Task 005** Estimate launch traffic and cost. **Check** — A worksheet in this plan shows cohort size, start window, save interval, peak requests, provider quotas, unit assumptions and monthly budget.
    Evidence — BUILD_PLAN.md pilot brief "Launch traffic and cost worksheet" · review against the check · cohort 500 seats (NEET & JEE assumed), 60 s start window, 15 s progress / 30 s exam save interval, ≈53 req/s peak (110 req/s target), quotas per provider, placeholder unit costs, ≈₹1,12,000/month proposed limit; category, limit and vendor prices open with owners and due milestones.
  - [x] **Task 006** Set operating targets and the exam interruption rule. **Check** — The plan names timing/error/recovery targets, the answer cutoff, the reschedule owner and any outstanding decisions with a due milestone. Trace purchase, refund and disconnected exam through the owning modules.
    Evidence — BUILD_PLAN.md pilot brief "Operating targets and exam interruption rule" · review against the check · latency/error/queue-age/grading/RPO-RTO targets with alerts and measuring milestone; server-received-before-cutoff rule with auto-finalize; exam owner named as reschedule authority; purchase, refund, disconnected exam and no-charge batch traced through modules; open items added with owners and due milestones.

### Pilot brief · first paid batch

Status: proposal written in Tasks 001–006 from the planning assumptions above. The academy owner ratifies the open items in the table below, each by its due milestone.

**The offer.** One recorded batch in one exam category, sold on the web in INR as a one-time payment for a fixed access period. Lessons are released on a schedule set by the academy. The batch page states what is and is not included (see the feature list), so the pilot can open without live classes or exams.

**The learner.** A school-age student (roughly Class 9–12, so usually a minor) preparing for one entrance exam, studying mainly in a mobile browser on their own or a family Android phone, sometimes on a laptop. One learner account is one learner. It signs in with a phone OTP, but the phone number is a sign-in contact, not the learner's identity. A parent or guardian often pays or consents on the learner's behalf. See the shared-family-phone journey below.

**Purchase-to-lesson journey (happy path).**

| # | Learner sees / does | System outcome | Owning milestones |
|---|---|---|---|
| 1 | Opens the batch page from a link or the home page and reads price, access period, schedule and included features. | Public catalog page served from cache. Price and terms come from admin-managed data. | T10, T11, T12 |
| 2 | Taps **Buy**, signs in with phone OTP and completes the privacy/guardian step if required. | Account and session created. Age and consent recorded before payment. | T06, T39, T08 |
| 3 | Pays through Razorpay checkout (UPI/card/net-banking). | An order is created and the checkout is started for that order and price. | T13 |
| 4 | Returns to the academy, even if the browser closed during payment. Sees **Payment received — access active** or a clear **pending** state. | A verified payment (webhook or status check) grants batch access once, with a source, start and expiry. Invoice queued. | T56, T37, T42, T38 |
| 5 | Opens **My batches** on the dashboard and picks the first published lesson. | Dashboard lists enrollments from the server-side access decision. | T14, T43 |
| 6 | Watches the lesson in the DRM player and opens its notes PDF. | Playback and notes are checked against batch access at every request. Notes carry an opaque watermark reference. | T15, T16 |
| 7 | Leaves mid-lesson and later reopens it. | Playback resumes from the saved position. | T17 |
| 8 | If payment or playback fails, uses **Get help** and can be found by order without sharing banking details. | Support sees the order, payment and access state and can resolve or escalate it. | T47, T54 |

The pilot is accepted when this journey runs end to end on production with a real purchase and refund (T28).

**Promised at launch.**

| Included in the first paid batch | Not promised in the first paid batch |
|---|---|
| Phone OTP sign-in with student privacy and guardian consent flow | Live classes (only after T22 and T57) |
| Batch page with price, access period, release schedule and inclusions | Mock tests and exams (only after T21) |
| Razorpay web checkout, invoices and refunds under published terms | Teacher doubt replies inside the platform (T23) |
| Recorded lessons (DRM streaming, no downloads) released on schedule | Android, iOS or Windows apps and offline downloads |
| Notes and practice-sheet PDFs | Streaks, certificates, leaderboards, AI help |
| Progress tracking and resume from last position | Coupons (T40) and recurring subscriptions (T60) |
| Help with payment and lesson problems via support | |

Adding any item from the right column to the first batch's offer moves its release gate before T28.

**Access and refund terms (Task 002).** These are proposals for the owners to ratify. T37 implements the access rules, T56 the paid grant, T41 refunds and disputes, and T42 invoices and credit notes.

**These values are configuration, not code.** Code reads every number, date and window in this section from configuration, never from a literal in the source. This covers the access end date offset (60 days), the refund window (7 days), the sales-close date, the seat limit, the token expiry bound and the refund-on-approval rule. Changing them after ratification, or for a later batch, needs a configuration change only, with no code change or redeploy. The general rule is in the **Configuration and data** standard.

| Term | Proposed rule |
|---|---|
| Access grant | Each grant records learner, batch, source (`purchase`, `free_seat` or `manual`), start, end, and revocation time and reason. A learner can see a batch if they hold at least one grant that is active right now. The server decides this on every playback token, notes download and dashboard read. |
| Access period | Every grant in the batch ends on the same **batch access end date**: the last scheduled lesson release plus 60 days, at 23:59:59 IST. The batch page shows this date before purchase. There is no auto-renewal. Only an audited admin extension (T37) can move the date. |
| When paid access starts | When a captured payment has been verified against the order, learner, amount and INR currency (T56). Returning to the success page alone grants nothing. Until verification the learner sees **Payment pending**. A mismatched payment goes to finance review and grants no access. |
| Late purchase | Sales close on a published date. A learner who buys after the batch has started immediately gets every lesson released so far. |
| Free seat | An admin issues it (scholarship, staff, reviewer) with a written reason and an audit record. No order, payment or invoice is created. It has the same end date unless the admin sets an earlier one, counts toward the batch seat limit, and has nothing to refund. An admin can revoke it with a reason. |
| Expiry | From the end date onward the server refuses new playback tokens and notes downloads. A player that is already open stops when its short-lived token expires (T37 sets this bound). The batch stays in **My batches** marked **Access ended on <date>**. Progress and the invoice are kept and stay visible. |
| Refund window | A full refund on request within 7 days of the verified payment, or before the batch start date, whichever is later. After that, refunds are given only when the academy is at fault: duplicate or excess charges, a cancelled batch, or a promised feature that was not delivered. No partial refunds are given for content already watched. |
| Access on refund | Finance approval of a refund revokes that purchase grant immediately, with the reason `refund`. The learner sees **Refund processing — access ended**. If the provider refund fails, finance checks its status and retries (T41). If the refund cannot be completed, finance restores the grant with a reason. A completed refund issues a linked credit note (T42). |
| Excess or duplicate charge | The extra amount is refunded. Access does not change, because one valid purchase grant remains. |
| Chargeback | An open dispute suspends the purchase grant. The grant is restored if the academy wins the dispute and revoked if the academy loses. |
| Other grants | A refund, dispute or revocation affects only its own grant. Any other active grant the learner holds keeps their access (T37, Task 064). |

**Worked examples.** The dates below are synthetic fixtures. In them the batch starts on 15 Jan 2027, the last lesson is released on 30 Jun 2027, and the access end date is 29 Aug 2027 at 23:59:59 IST. The price is still open.

| Case | What happens | Resulting learner access |
|---|---|---|
| **Paid sale** | Learner A pays on 10 Jan 2027 at 10:05 and closes the browser before the redirect. The capture webhook is verified at 10:06. | One `purchase` grant from 10 Jan 10:06 to 29 Aug 23:59:59. Before 10:06 the dashboard showed **Payment pending** with no lessons. After 10:06 the batch shows **Starts 15 Jan**. Lessons open as they are released. Invoice issued. |
| **Free seat** | On 12 Jan an admin gives Learner B a scholarship seat with the reason "merit scholarship". | One `free_seat` grant from 12 Jan to 29 Aug 23:59:59. Learner B gets the same lessons and notes as a paying learner. No order, invoice or refund option. |
| **Expiry** | On 30 Aug 2027 at 00:00 IST, Learner A opens a lesson. | The new playback token and notes download are refused. The page shows **Access ended on 29 Aug 2027**. Progress and the invoice remain available. A player already open at midnight stops within the token bound. |
| **Refund** | Learner C pays on 20 Jan and asks for a refund on 24 Jan (inside the 7-day window). Finance approves it on 24 Jan and Razorpay confirms it on 27 Jan. | The grant is revoked on 24 Jan at approval. The learner sees **Refund processing — access ended** and can no longer play lessons. On 27 Jan the status shows **Refunded** and a credit note is issued. A request made on 5 Feb, outside the window, would be declined and access would stay active until 29 Aug. |
| **Refund with a second grant** | Learner D holds both a purchase grant and a free seat, and their purchase is refunded. | The purchase grant is revoked. The free seat stays active, so Learner D keeps access until 29 Aug. |

**Shared-family-phone journey (Task 003).** These are proposals. T06 implements sign-in, T39 consent, T08 the profile picker and shared-phone sign-out, T37 grants and T13/T42 payer and invoice details.

| Role | Who it is | What the system records | What it controls |
|---|---|---|---|
| **Learner** | The student who studies | A learner account with name, class and age band, linked to one or more sign-in phones | Enrollments, access grants, progress, notes and watermark reference. Each grant belongs to exactly one learner. |
| **Phone holder** | The person who receives the OTP, often a parent on a family phone | A verified phone number linked to up to N learner accounts (proposal: N = 4) | Signing in and choosing the learner. Holding the phone does not create a learner, grant access or give guardian status. |
| **Payer** | Whoever pays in Razorpay checkout, often a parent and sometimes the learner | The order records the learner it buys for, plus the payer's name and contact for the invoice | Payment and the refund destination (the original payment method). Paying never makes the payer a learner or a guardian. |
| **Guardian** | An adult responsible for a minor learner | A consent record **per learner**, with the guardian's name, relation, contact, notice version and evidence (T39) | Consent and its withdrawal for that learner only. A guardian of two siblings gives two separate consents. |

One person can hold several roles. A parent on the family phone is usually phone holder, payer and guardian. An adult learner on their own phone is learner, phone holder and payer, with no guardian.

| Case | What happens | Result |
|---|---|---|
| **Minor on a parent's phone** | The parent signs in with OTP and taps **Add learner**. They choose the age band, give guardian consent, enter the child's name and class, and then pay. | One learner account linked to the parent's number. The parent is recorded as guardian and payer on that learner's consent record and order. The child studies under their own account. |
| **Minor on their own phone, parent pays** | The learner signs in on their own number. The guardian step asks for the guardian's phone, which receives a separate OTP to confirm consent. The parent pays at checkout on either device. | The consent record holds the guardian's verified contact. The order is for the learner and the invoice names the payer. |
| **Two siblings share one number** | After OTP, a **Who is studying?** screen lists both learners and offers **Add learner**. Each sibling picks their own account. Buying for the second sibling is a separate purchase for that learner. | Two learner accounts with separate grants, progress, notes watermarks, consent records and refunds. Refunding or revoking one sibling's grant does not affect the other. Withdrawing consent for one child restricts only that child. |
| **Switching learner on a shared device** | A sibling taps **Switch learner** or **Sign out**. | The current learner's private pages are cleared from the screen and browser cache (T08, Task 060). Switching back means choosing the profile again. With profile PIN enabled, it also asks for the PIN. |
| **One purchase watched by both siblings** | Sibling 2 opens Sibling 1's profile and plays a lesson while Sibling 1 is also watching. | Each learner grant allows one active playback at a time (proposal, configurable). The second stream ends the first. Watermarks identify the learner account. This limits misuse but cannot fully prevent it on a shared phone. |
| **A sibling gets their own phone** | The learner adds a new number, which receives an OTP, and confirms the move from the old number. | The learner account, grants and progress move to the new number. The other sibling stays on the old number. Nothing is merged or duplicated. |
| **Number reaches the profile limit, or changes owner** | Adding a fifth learner is refused with a support contact. If a number is reassigned, support uses verified recovery (T54). | No silent merges. Support actions are audited. |

Everything in this journey is configuration, not code: the learner limit per phone, the profile PIN switch, the one-playback-per-grant limit and the age band that triggers the guardian step.

**Content and support responsibilities (Task 004).** These are proposals. Until a named person accepts a role, the **academy owner** holds it. A role marked "to be named" must have a named person and a backup by its due milestone.

| Area | Decision (proposal) | Owner | Evidence / due |
|---|---|---|---|
| **Content rights** | The academy owns or holds a written licence for every lesson video, notes PDF and practice sheet. Each teacher signs an agreement before any upload. It covers recording, DRM streaming, editing, use after the teacher leaves, and removal. No third-party material is used without permission, including textbook scans, coaching material and copyrighted music or images. Past exam questions are used only where the source allows it. | Academy owner | Signed agreement on file for each teacher before their first upload (T49/T43). The publish checklist confirms the rights for each item. |
| **Lesson language** | Lessons are taught in Hindi–English (Hinglish), as in class. Notes are in English, with Hindi terms where helpful. | Lead teacher | Shown on the batch page before T28 |
| **Captions** | Every published lesson has captions in its spoken language. They are machine-generated, then spot-checked by the teacher for key terms and formulas. Translated captions are not promised. | Lead teacher | Caption file present before a lesson can be published (T43/T15) |
| **App interface language** | English at launch. A Hindi interface is a later release. All UI text comes from translation files, never hardcoded strings. | Academy owner | T09 |
| **Lesson count, cadence and teachers** | At least the first 4 weeks of lessons are recorded before sales open. After that, releases follow a published weekly schedule. Each lesson has a named teacher and a reviewer. | Academy owner with lead teacher | Schedule entered in T12/T43 before T28 |
| **Supported devices** | Android 10+ with current Chrome. iPhone/iPad on the current and previous iOS with Safari. Windows 10+ or macOS with current Chrome, Edge, Firefox or Safari. Minimum screen width 360 px. In-app browsers (WhatsApp, Instagram) show **Open in browser**. Rooted or emulated devices and screen-recording setups may be blocked by DRM. | Tech lead | Real-device playback check recorded at T15. The supported list is published on the help page and read from configuration. |
| **Support channel and hours** | A web **Get help** form and support email. Hours Mon–Sat, 10:00–19:00 IST, excluding listed holidays. First reply within 1 working day. A payment received without access is answered within 4 working hours. | Support owner (to be named) | Named by T47. Hours and targets come from configuration and appear on the help page. |
| **Finance** | Approves refunds and excess-charge cases, runs reconciliation, keeps invoice and credit-note records, and works with the chartered accountant on GST. | Finance owner (to be named) | Named before T41. GST rules confirmed at T42. |
| **Privacy** | Runs age/guardian consent policy, data requests, deletion and withdrawal. Acts as the published grievance contact and the liaison with privacy counsel. | Privacy owner (to be named) | Named before T39. Counsel review recorded at T39 (Task 056). |
| **Incidents** | Is on call during support hours with a named backup. Can pause new orders while keeping existing lessons available. Coordinates vendor outages, breach assessment and notification, and the student-facing status message. | Incident owner (to be named) | Named with a backup before T26. Pause-orders drill at T28. |

These hours, response targets and the supported-device list are configuration, so changing them needs no code change.

**Launch traffic and cost worksheet (Task 005).** These are planning estimates. Each unit price is a placeholder until the named owner replaces it with a vendor quote or a measured value. Every input in the table is configuration (seat limit, save interval, token bound, spend caps), so a different cohort means recalculating, not changing code. T25 (Task 088) and T21/T22 replace these estimates with measurements.

*Cohort assumptions.*

| Input | Pilot value (proposal) | Basis |
|---|---|---|
| Exam category | NEET & JEE (batch name still open) | Largest seeded category. A smaller category such as NDA scales every row below down proportionally. |
| Paid seat limit | 500 learners | Small enough for one support owner to handle in published hours. Configurable per batch (T12). |
| Free seats | Up to 25, counted inside the seat limit | Scholarships, staff and reviewers (Task 002) |
| Registered accounts | 2,000 | Includes visitors who sign in but do not buy (about 4 per buyer) |
| Active learners on a normal day | 70% of seats = 350 | — |
| Viewing per active learner | 1 hour per day, about 22 study days per month | Recorded lessons only; no live classes or exams in the pilot |
| Peak window | 19:00–22:00 IST, and the first 30 minutes after a scheduled release | Release times come from T43 configuration |

*Pilot peak load (recorded batch).*

| Quantity | Calculation | Estimate | Design target (×2 headroom) |
|---|---|---|---|
| Normal evening concurrent viewers | 350 active × 1 h ÷ 3 h window | ≈ 117 | — |
| Release-spike concurrent viewers | 50% of 500 seats open the new lesson within 30 min | 250 | **500 concurrent viewers** |
| Lesson start window | 250 starts spread over 60 s at release | ≈ 4 starts/s | — |
| API calls per lesson start | dashboard, lesson, access check + playback token, notes list, progress read, progress write ≈ 6 | ≈ 25 req/s during the start window | — |
| Progress save interval | One save every 15 s per playing viewer (configurable) | 250 ÷ 15 ≈ 17 req/s | — |
| Playback token refresh | Token bound 5 min (T37 sets it) | 250 ÷ 300 ≈ 1 req/s | — |
| Page and asset loads to the API | Navigation, notes downloads, help pages | ≈ 10 req/s | — |
| **Peak API requests** | Sum of the rows above | **≈ 53 req/s** | **≈ 110 req/s** |
| Sales-opening burst | 1,000 visitors in the first hour. Checkout start, payment-status polling and webhooks ≈ 15 calls per buyer, 300 buyers | ≈ 5 req/s; public pages served from the CDN | Covered by the target above |
| Video bandwidth | Served by VdoCipher's CDN, about 0.5 GB per viewer-hour at 720p | 250 viewers ≈ 280 Mbit/s at peak | Not on the academy origin |

*Later first test (not in the pilot, input to T21).* Same 500-learner cohort, a 60 s start window and a 30 s answer save interval. Starts: 500 ÷ 60 ≈ 8 req/s. Saves: 500 ÷ 30 ≈ 17 req/s. Deadline burst: 80% of 500 submit in the last 30 s ≈ 13 req/s. Design target is about 3× the sum, roughly 120 req/s. The 100k case in the sizing example at the end of this plan is about 100× larger and belongs to T59.

*Monthly volumes.*

| Item | Calculation | Monthly volume |
|---|---|---|
| Viewer-hours | 350 active × 1 h × 22 days | ≈ 7,700 → plan for **8,000** |
| OTP SMS | (2,000 new sign-ins + 500 learners × 2 new-device logins) × 1.3 for resends | ≈ 3,900 → **5,000 SMS cap** |
| Live attendee-hours | Live classes not promised in the pilot | 0 |
| Orders | 500 seats, mostly in the sales month | ≈ 500 + retries |
| Emails (receipts, invoices, credit notes) | ≈ 3 per order + support | ≈ 2,000 |

*Provider quotas to confirm.*

| Provider | Quota or limit to confirm | Pilot needs | Owner · due |
|---|---|---|---|
| MSG91 | DLT sender ID and OTP template approved, throughput per minute, monthly SMS cap set on the account | ≥ 60 OTP/min during the sales burst; 5,000 SMS per month | Tech lead · T06 (Task 038) |
| Razorpay | Live account after KYC, API rate limits, webhook delivery and retry policy, settlement cycle | ≈ 500 orders in the sales month | Finance owner · T13 |
| VdoCipher | Plan bandwidth or viewer-hour allowance, storage hours, concurrent-playback limit, overage price | 8,000 viewer-hours per month, 500 concurrent, about 60 h of stored lessons | Tech lead · T15 |
| 100ms | Not used in the pilot | 0 | Tech lead · T22 |
| AWS (ap-south-1) | Fargate vCPU quota, RDS instance class availability, SES production access and sending rate, budget alarms | Small production + staging footprint | Tech lead · T25 (Task 088) |

*Unit cost assumptions (placeholders, INR, excluding GST unless stated).*

| Unit | Planning value | Replace with |
|---|---|---|
| OTP SMS | ₹0.25 per SMS | MSG91 quote at T06 |
| Recorded viewer-hour (DRM + CDN) | ₹4 per viewer-hour, or the plan minimum if higher | VdoCipher quote at T15 |
| Live attendee-hour | ₹20 per attendee-hour (for later live classes only) | 100ms quote at T22 |
| Payment fee | 2% of the order amount + 18% GST on the fee | Razorpay agreement at T13 |
| AWS production | ₹40,000 per month (2 web, 2 API, 1 worker task; small Multi-AZ PostgreSQL; small Redis; NAT; CloudFront; S3) | Cost estimate at Task 088 |
| AWS staging | ₹15,000 per month, scaled down outside rehearsals | Cost estimate at Task 088 |
| Monitoring, error tracking and email | ₹5,000 per month | Plans chosen at T26/T24 |

*Monthly budget (pilot steady state).*

| Line | Calculation | ₹ per month |
|---|---|---|
| Recorded video | 8,000 h × ₹4 | 32,000 |
| OTP | 5,000 × ₹0.25 | 1,250 |
| AWS production | — | 40,000 |
| AWS staging | — | 15,000 |
| Monitoring, error tracking and email | — | 5,000 |
| Subtotal | — | 93,250 |
| Contingency 20% | — | 18,650 |
| **Proposed monthly spend limit** | — | **≈ ₹1,12,000** (≈ ₹224 per seat per month) |

Payment fees are not included in this limit because they scale with revenue: fee = 2% × price × orders, plus 18% GST on the fee. With a synthetic price of ₹10,000 and 500 orders, that is ₹1,00,000 + ₹18,000 GST, mostly in the sales month. Load-test rehearsals (T21, T59) get their own budget in T25/T59 and are not part of this limit.

Spend controls: AWS budget alarms at 50%, 80% and 100% of the limit (T25). MSG91 has an account-level monthly SMS cap, and T06 enforces an application-level SMS limit (Task 039). The VdoCipher plan is set to alert before overage. The academy owner and finance owner ratify the limit, and the pilot price should cover at least the per-seat cost over the access period.

**Operating targets and exam interruption rule (Task 006).** These are proposals, measured at the design load from the Task 005 worksheet. They expand the candidate pilot targets at the end of this plan. T26 builds the alerts, T21/T26 record measured values, and T28 holds expansion if a target is missed. Every threshold is configuration.

*Timing, error and recovery targets.*

| Area | Target (proposal) | Alert / action | Measured at |
|---|---|---|---|
| Authenticated API reads (dashboard, lesson, notes list) | p95 ≤ 300 ms, p99 ≤ 1 s at 110 req/s | p95 > 500 ms for 10 min pages the incident owner | T26 dashboard; T28 pilot traffic |
| Playback token issue | p95 ≤ 500 ms; ≥ 99.5% success excluding denied access | Success < 99% for 5 min → alert and check VdoCipher status | T15, T26 |
| Server errors (5xx) | < 0.1% of requests per day on checkout, grant, playback-token and save endpoints; < 0.5% overall | > 1% over 5 min → page | T26 |
| Payment to access | 99% of verified captures grant access within 60 s | Any verified capture without access for 5 min → alert (T56/T47) | T56, T28 |
| Exam answer save | ≥ 99.9% of valid saves acknowledged within 2 s; zero acknowledged answers lost | Save p99 > 2 s for 1 min during an exam → exam owner alerted | T21 |
| Submission receipt | p99 ≤ 3 s, including auto-finalization at the cutoff | Any attempt not finalized 2 min after cutoff → alert | T21 |
| Queue age | Oldest pending outbox event or job ≤ 60 s normally | > 5 min → alert; > 15 min → incident | T38, T26 |
| Grading | All submissions graded within 15 min of the exam window closing | Oldest ungraded > 10 min → alert | T20, T21 |
| Reconciliation | Daily provider import; no unexplained difference older than 2 working days | Aged difference → finance owner | T47 |
| Learner availability | 99.5% per month for sign-in, dashboard and playback during the pilot | Monthly review at T28 | T26 |
| Data recovery | RPO 15 min, RTO 4 h for a regional database restore; worker restart loses zero acknowledged events | Restore rehearsal must meet both or the gap is recorded with an owner | T26 (Task 092), repeated at T21/T28 |
| Vendor outage | Student-facing status message within 30 min during support hours | Incident owner posts it and pauses orders if needed | T26, T28 drill |

*Exam answer cutoff and interruption rule.* Exams are not in the pilot. This rule is fixed now so T51/T52/T19 build against it and the first advertised test can publish it.

| Situation | Rule shown to students |
|---|---|
| Time source | The server clock is authoritative. The timer keeps running during a disconnect; it never pauses. |
| Answer cutoff | An answer counts if the server received and committed it before the attempt's end time. Configurable network grace: 0 s by default. Edits that reach the server after the cutoff are not counted, even if the device made them earlier. |
| At the cutoff | The server finalizes the attempt automatically with the latest committed answers and issues one submission receipt, whether or not the device is online. |
| Short disconnect (own network) | The player keeps answers on the device, shows **Not saved — reconnecting** and the time of the last confirmed save. On reconnect before the cutoff it syncs, and the screen marks which answers reached the server. The attempt resumes on the same or another device if time remains. |
| Individual connectivity loss | No automatic reschedule or extra time. A learner may request review through support within 24 h. Approval only if server logs show a platform fault for that attempt. |
| Platform-wide interruption | If server-side failures affect ≥ 5% of active attempts or last ≥ 2 min inside the exam window, results are held. Within 30 min of the window closing, the exam owner decides: extend for affected attempts, void and reschedule the paper, or keep results with an explanation. Every decision is audited and announced. |
| Accommodations | Extra time recorded in advance on the paper assignment (T51), not granted during the exam. |

**Reschedule owner:** the **exam owner** (lead teacher until a person is named), with the academy owner as backup. They decide individual reviews and platform-wide interruptions, and void or reschedule attempts through the audited tool (T53). They must be named before the first advertised test (T21).

*Traces through the owning modules.* Module paths are under `apps/api/src`. "Outbox" means the durable event written in the same transaction (T38).

**Purchase (paid sale).**

| # | Step | Owning module | Durable record | If it fails |
|---|---|---|---|---|
| 1 | Learner opens the batch page | `catalog` | Published batch and current price version | Search down → browse still works (T11) |
| 2 | Signs in, picks the learner, completes guardian consent | `identity`, `privacy` | Session; consent record for the learner | OTP outage → recoverable error; no order created |
| 3 | Taps **Buy** | `commerce/orders` | Order with learner, payer, price/tax snapshot, idempotency key | Retry reuses the open order |
| 4 | Pays in Razorpay hosted checkout | Razorpay | — (card/UPI data never reaches the academy) | Cancel → order stays open, no grant |
| 5 | Capture webhook (or status poll) | `commerce/webhooks` | Provider event inbox (unique provider ID); payment record | Lost webhook → `commerce/reconciliation` poll recovers it; alert after 5 min |
| 6 | Verified capture grants access | `enrollments` | `purchase` grant + outbox event, one transaction | Mismatch → finance review, no grant |
| 7 | Worker issues invoice and email | jobs worker → `commerce/invoices` | Invoice number and private PDF | Retries; dead-letter visible to finance |
| 8 | Dashboard shows **Access active** | web dashboard (T14) via `enrollments` access decision | — | Before step 6 shows **Payment pending** |
| 9 | Plays lesson, resumes later | `learning/video`, `learning/progress` | Playback token (short-lived); progress position | Vendor down → retry state; progress kept |

**Refund.**

| # | Step | Owning module | Durable record | If it fails |
|---|---|---|---|---|
| 1 | Learner asks via **Get help** with the order reference | support lookup in `commerce/reconciliation` (T47) | Support case | — |
| 2 | Finance checks eligibility from the configured window | `commerce/refunds` | Refund request: requested → approved, actor and reason | Outside window and no academy fault → declined, access unchanged |
| 3 | Approval revokes this grant only | `enrollments` | Grant revoked with reason `refund` + outbox event, one transaction | Other active grants keep access (Task 064) |
| 4 | Worker calls the Razorpay refund API | jobs worker → `commerce/refunds` | Provider refund reference; state processing | Ambiguous result → status check before retry |
| 5 | Refund webhook confirms | `commerce/webhooks` → `commerce/refunds` | State completed | Fails permanently → finance restores the grant with a reason |
| 6 | Credit note issued | `commerce/invoices` | Credit note linked to the invoice | Retry from outbox |
| 7 | Dashboard shows **Refunded** | web dashboard via `commerce` and `enrollments` | — | Before step 5 shows **Refund processing — access ended** |

**Disconnected exam (later release).**

| # | Step | Owning module | Durable record | If it fails |
|---|---|---|---|---|
| 1 | Learner starts the exam | `assessments/attempts` checks `enrollments` and `privacy` | Attempt bound to the frozen paper version (`assessments/papers`) and server end time | No active grant → denied |
| 2 | Answers save every 30 s with sequence numbers | `assessments/attempts` | Committed answers in PostgreSQL; acknowledgment to the device | Stale sequence ignored |
| 3 | Network drops | web test player (T19) | Local draft namespaced by learner and attempt | Shows last confirmed save time |
| 4 | Reconnects before the cutoff | `assessments/attempts` | Batched sync committed; acknowledgments update the screen | Second device takes over the same attempt |
| 5 | Cutoff reached (online or not) | `assessments/attempts` + jobs worker timer | Final answer set frozen; one submission receipt | Worker restart → finalization resumes from the durable deadline |
| 6 | Grading | `assessments/grading` | Versioned per-question scores | Replay gives the same score version |
| 7 | Results, or hold after an interruption | `assessments/results` | Published result version; exam owner's audited decision | Platform interruption → results held until decided |

**No-charge batch.** A zero-price batch skips steps 3–7 of the purchase trace. Claiming a seat calls `enrollments` directly and creates a `free_seat` grant with the reason `no-charge batch`. Consent, the seat limit and the access end date still apply. No order, invoice or refund is created. The shared-family-phone cases (Task 003) apply unchanged, because grants and attempts belong to the learner, not the phone.

**Open decisions for this brief.**

| Decision | Proposal | Owner | Due |
|---|---|---|---|
| Exam category and batch name | NEET & JEE assumed in the Task 005 worksheet; batch name open. A different category means rescaling the worksheet. | Academy owner | Before batch setup in T12 |
| Seat limit and monthly spend limit | 500 paid seats (up to 25 free inside it); ≈ ₹1,12,000 per month excluding payment fees, per the Task 005 worksheet | Academy owner with finance owner | Ratify before T25 (Task 088) |
| Vendor unit prices and quotas | Placeholder values in the Task 005 worksheet | Tech lead (MSG91, VdoCipher, AWS), finance owner (Razorpay) | T06, T13, T15, Task 088 |
| Operating targets | As in the Task 006 targets table | Academy owner with tech lead | Ratify before T26; measured values recorded at T26/T21/T28 |
| Exam owner (reschedule authority) and backup | Lead teacher until named; academy owner as backup | Academy owner | Before T51; named before the first advertised test (T21) |
| Exam network grace and platform-interruption threshold | 0 s grace; ≥ 5% of attempts or ≥ 2 min outage; decision within 30 min | Exam owner with tech lead | T52; published with the first advertised test |
| No-charge batch claim flow | Self-claim creates a `free_seat` grant with reason `no-charge batch` | Academy owner | T37 (Task 061) |
| Batch price | Fixed one-time INR price, GST treatment confirmed by the chartered accountant | Academy owner with finance owner | Before batch setup in T12; GST confirmed at T42 |
| Access end date, refund window and refund-on-approval rule | As in the access and refund terms above (last release + 60 days; 7 days or before start; revoke at approval) | Academy owner with finance owner | Ratify before T41; publish on the batch page before T28 |
| Minimum learner age and guardian rule | Learners under 18 go through the guardian step; separately verified guardian contact when the minor uses their own phone | Academy owner with privacy counsel | Confirmed at T39 (Task 053) |
| Learner limit per phone and profile PIN | 4 learners per number; profile PIN off by default, can be turned on per household | Academy owner with privacy owner | T08 (Task 059) |
| Invoice name when parent pays | Invoice names the payer and references the learner | Finance owner with chartered accountant | T42 (Task 108) |
| Playback limit per grant | One active playback per learner grant | Academy owner | T15 |
| Named people for support, finance, privacy and incidents | Academy owner holds each role until named; each role needs a backup | Academy owner | Privacy before T39, finance before T41, incidents before T26, support by T47 |
| Lead teacher and recorded backlog | First 4 weeks recorded before sales open; teacher agreements signed | Academy owner | Before first upload (T43); backlog ready before T28 |
| Captions, lesson language and device list | As in the content and support responsibilities table | Lead teacher and tech lead | Captions at T43/T15; device check at T15 |

- [x] **T01 Monorepo setup** — Requires T36.
  Evidence — Tasks 007–012 · parent review · pinned pnpm/Node/tool versions, strict TypeScript, ESLint, Prettier, Husky and lint-staged in place; root `pnpm dev` served web and API together (Task 011); a fresh clone passed frozen install, lint, typecheck and both production builds (Task 012); client-safe config separated from server config (Task 010); lockfile tracked and secrets ignored (Task 007).
  - **Change** — Root pnpm workspace, Turbo config, `apps/{web,api}` and `packages/{ui,types,config}`. Pin tool versions, enable strict TypeScript, ESLint, Prettier, Husky and lint-staged. Initialize Git if needed.
  - **Verify** — From a clean install, `pnpm dev` serves web and API together. Run both smoke checks and production builds.
  - **Security and performance** — Keep client-safe config separate. Track the lockfile and ignore secrets.
  - [x] **Task 007** Initialize the pnpm workspace and Git ignores. **Check** — A frozen install succeeds with the pinned package manager, produces the tracked lockfile and leaves local secrets ignored.
    Evidence — package.json (packageManager pnpm@10.33.0, engines Node 22, npm/yarn blocked), pnpm-workspace.yaml, .npmrc, .nvmrc, .gitignore, .gitattributes, pnpm-lock.yaml · `pnpm install --frozen-lockfile` after removing node_modules, `npm install`, `git check-ignore` on .env/.env.local/apps/api/.env/*.pem · frozen install passed on pnpm 10.33.0 (Windows, Node 22.23.1); npm refused with notsup; secrets ignored, .env.example and lockfile tracked. First commit/push to origin pending owner go-ahead.
  - [x] **Task 008** Create the Next.js web app. **Check** — Its workspace command serves a page locally and its production build succeeds.
    Evidence — apps/web (Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5, TypeScript 6.0.3 strict, exact versions via .npmrc save-exact) · `pnpm --filter @infiniprep/web dev` + curl, `typecheck`, `build`, frozen install · dev served GET / 200 with the heading and no X-Powered-By header; typecheck and production build passed (Windows, Node 22.23.1). TypeScript 7 deferred: NestJS decorator metadata support to be confirmed before upgrading.
  - [x] **Task 009** Create the NestJS API app. **Check** — Its workspace command serves a minimal response and its production build succeeds.
    Evidence — apps/api (NestJS 12.6.3 ESM, @nestjs/cli 12.0.15, TypeScript 6.0.3 strict with decorator metadata, NodeNext modules) · `pnpm --filter @infiniprep/api dev`, `typecheck`, `build` twice, `node dist/main.js` + curl, frozen install · dev and production start both returned `{"service":"infiniprep-api","status":"ok"}` on GET /, no X-Powered-By header, rebuild kept a complete dist (Windows, Node 22.23.1). PORT fallback 3001 moves to validated config in Task 017.
  - [x] **Task 010** Wire shared UI, types and strict configuration. **Check** — Each package resolves from its intended consumer and the example imports typecheck without exposing server config to the browser.
    Evidence — packages/config (strict tsconfig bases + `public`/`server` entries; `server` maps the browser condition to null), packages/types (`ServiceStatus`, compiled ESM), packages/ui (`Button` source, transpiled by Next); apps/web page and apps/api controller/main import them · typecheck of all five, both app builds, API run + curl, temporary `"use client"` page importing `@infiniprep/config/server` · all typechecks and builds passed, API returned the shared `ServiceStatus`; the leak page failed the web build with "Module not found: Can't resolve '@infiniprep/config/server'" and was removed. Consumers need `config` and `types` built first; Task 011 adds that ordering.
  - [x] **Task 011** Connect the Turbo dev and build scripts. **Check** — From the root, pnpm dev serves web and API together and the build runs packages in dependency order.
    Evidence — turbo.json (build/typecheck/dev/start with `^build`, NEXT_PUBLIC_* in the build cache key), root package.json scripts, turbo 2.11.13, `dev` watch scripts in config/types · after deleting all dist/.next/.turbo output: `pnpm build --force`, `pnpm dev` + curl on :3000 and :3001, `pnpm typecheck`, frozen install · build ran config → types → web and api (4/4 successful); root dev served web 200 and the API status JSON together; typecheck 7/7 passed (Windows, Node 22.23.1).
  - [x] **Task 012** Wire linting, formatting and staged checks. **Check** — A deliberate temporary lint error fails the check, then the clean checkout passes lint, typecheck and both app builds.
    Evidence — eslint.config.mjs (ESLint 10.16.0, type-aware typescript-eslint 8.74.0, Next core-web-vitals scoped to apps/web, Prettier last), .prettierrc.json, .prettierignore, .lintstagedrc.json, .husky/pre-commit, per-package `lint` as a Turbo task on `^build`, verified ESLint 10 peers allowed in pnpm-workspace.yaml · probes for TS, react, react-hooks, jsx-a11y, next and import rules; a bad staged file through `git commit`; fresh `git clone` + frozen install, `pnpm lint`, `format:check`, `typecheck`, `build`; Turbo lint probe · every plugin reported its probe; the hook blocked the commit; the clean clone passed lint 8/8, Prettier, typecheck 7/7 and build 4/4, and the probe failed `@infiniprep/api#lint` (Windows, Node 22.23.1). Found and fixed: type-aware lint failed on a clean clone until shared packages were built.

- [x] **T02 Local infrastructure** — Requires T01.
  Evidence — Tasks 013–017 · parent review · whole stack started in an isolated Compose project (`-p infiniprep-verify`, alternate 127.0.0.1 ports) on five newly created volumes, all five services healthy; fixtures written to PostgreSQL, Valkey, RustFS (`infiniprep-private` bootstrapped, anonymous GET 403), Meilisearch and Mailpit; `down` removed every container and the network, `up --wait` recreated them and all five fixtures read back; the API answered `status: ok` against that stack and exited 1 naming MAIL_SMTP_HOST when it was empty; the verify project and its volumes were then removed, leaving the main local stack untouched.
  - **Change** — Compose services for PostgreSQL, Redis (Valkey), S3-compatible storage (RustFS, replacing MinIO), Meilisearch and Mailpit. Add `.env.example` and validated configuration.
  - **Verify** — Start from empty volumes, exercise each service, restart and verify durable data. Missing required configuration produces an actionable startup error.
  - **Security and performance** — Bind development services locally. Use placeholder credentials and bounded connection pools.
  - [x] **Task 013** Add PostgreSQL to local Compose. **Check** — Connect and write a fixture on a fresh volume, then read it after a restart.
    Evidence — compose.yaml (postgres:18.7-alpine3.24, 127.0.0.1-only port, placeholder credentials from env, pg_isready health check, named volume at /var/lib/postgresql), .env.example, root `services:up`/`services:down` · `docker compose down -v`, `up --wait`, psql create/insert, `docker compose down` (container and network removed), `up --wait`, psql select, host TCP probe · fixture row `1|survives restart` read back after recreation on PostgreSQL 18.7; data in /var/lib/postgresql/18/docker; port reachable on 127.0.0.1:5432; fixture table dropped afterwards (Docker Desktop 29.7.2, Windows). PG 19.0 not used until RDS supports it (T25).
  - [x] **Task 014** Add Redis to the local stack. **Check** — A local client writes and reads a key, and the service health check reports ready.
    Evidence — compose.yaml `redis` service (valkey/valkey:9.0.8-alpine3.24, the Redis-compatible engine ElastiCache offers; password placeholder, AOF on, `noeviction` for BullMQ, valkey-cli ping health check, 127.0.0.1:6380), .env.example · host RESP client over TCP, `docker inspect` health, `docker compose restart` · unauthenticated SET got NOAUTH; authenticated SET/GET returned the value from valkey_version 9.0.8; health `healthy`; the key survived a restart and was deleted. Host port 6380 because a separate Redis 3.0.504 already listens on 6379 on this machine.
  - [x] **Task 015** Add private MinIO storage. **Check** — An authenticated local client round-trips a fixture and an anonymous read is denied.
    Evidence — compose.yaml `storage` service (rustfs/rustfs:1.0.7 in place of MinIO, whose community images are no longer published; placeholder keys, 127.0.0.1:9000, /health/ready check), infra/local/storage/buckets.json bootstrapping `infiniprep-private` with all four public-access blocks, .env.example · AWS CLI 2.43.1 (SigV4) upload/download, wrong-secret list, anonymous curl GET/LIST/PUT, public bucket-policy attempt, restart · round-trip bytes identical; wrong secret got SignatureDoesNotMatch; anonymous GET, LIST and PUT all 403; PutBucketPolicy denied and the object stayed 403 to anonymous reads; bootstrap re-ran cleanly and the object survived a restart; fixture deleted.
  - [x] **Task 016** Add Meilisearch and Mailpit. **Check** — One sample document is searchable and one local test email arrives in Mailpit.
    Evidence — compose.yaml `search` service (getmeili/meilisearch:v1.59.0, placeholder master key, analytics off, /health check, 127.0.0.1:7700) and `mail` service (axllent/mailpit:v1.34.1, SQLite store on a named volume, 5000-message cap, `mailpit readyz` check, SMTP 127.0.0.1:1025, UI/API 127.0.0.1:8025), .env.example · fresh volumes, curl against the search API, Python smtplib send plus Mailpit REST API, container recreation · a sample course was indexed and a misspelled query ("aptitud foundaton") returned it; anonymous request 401, wrong key 403; the test email arrived with the right subject and recipient; both the document and the email survived recreation; fixture index and message deleted.
  - [x] **Task 017** Validate environment configuration. **Check** — The example config starts the stack, while a missing required value gives a named, redacted startup error.
    Evidence — packages/config/src/server.ts (validated ServerConfig for API port, database URL and bounded pool size 1–100 with a default of 10, Redis, storage, search and SMTP; errors list variable names and rules only; production rejects `dev_only` placeholders), public.ts (NEXT_PUBLIC_API_BASE_URL must be http(s)), apps/api/src/main.ts (loads the root .env outside production, exits 1 on ConfigError; PORT fallback 3001 now validated), .env.example (DATABASE_URL, REDIS_URL, SEARCH_API_KEY, NODE_ENV, PORT, NEXT_PUBLIC_API_BASE_URL) · `cp .env.example .env`, `pnpm services:up`, psql/RESP/HTTP checks with the example URLs, `node dist/main.js` + curl, then runs with SEARCH_API_KEY empty, a mysql:// DATABASE_URL containing a fake password, and NODE_ENV=production · all five services healthy and the API answered `status: ok`; missing key gave "SEARCH_API_KEY is required but missing or empty" and exit 1; the bad URL was named without the password appearing in the output; production listed all five placeholder secrets by name only. The empty-volume start of the whole stack is recorded under T02; typecheck, lint and builds passed.

- [x] **T03 API skeleton** — Requires T02.
  Evidence — Tasks 018–022 · parent review:
  - Clean API build, then build, lint, typecheck and 24/24 contract tests, all passing.
  - Valid and invalid requests and the shared error body (Task 019).
  - Denied origins, security headers and a rate limit shared by two instances (Task 020).
  - Redacted errors and logs, traced by request ID (Tasks 019 and 021).
  - Database unavailability: the process stays live while readiness gives 503 within its 1 s check timeout (Task 022).
  - Routes under /v1 with a generated OpenAPI contract (Task 018).
  - Request IDs, safe error bodies, bounded health checks and Redis-backed limits are in place.
  - Still open: rate limiting fails open while Redis is down (by design, reported by readiness), and graceful draining on SIGTERM belongs with deployment.
  - **Change** — API bootstrap, shared errors, `/v1` routes, OpenAPI, validation, Helmet, CORS, rate limits, Pino, liveness and readiness.
  - **Verify** — Contract-test valid and invalid requests, denied origins, redacted errors and database unavailability. A process can stay live while its readiness check fails.
  - **Security and performance** — Use request IDs, safe error bodies and bounded health checks. Enforce limits across API instances.
  - [x] **Task 018** Register the versioned API and OpenAPI contract. **Check** — A smoke test reaches a v1 route and finds the same route in the generated spec.
    Evidence — apps/api/src/app.factory.ts (shared `createApp` for main.ts and tests: URI versioning, @nestjs/swagger 12.1.3 contract at /openapi.json, Swagger UI at /docs outside production only), status/status.controller.ts (GET /v1/status with a documented 200 response), test/smoke.test.mjs (node:test against the built app), `test` scripts in the API, Turbo and root · `pnpm test`, `node dist/main.js` + curl in development and production, lint, typecheck, a deliberately renamed route in dist · 3/3 smoke tests passed; GET /v1/status 200 and listed in the OpenAPI 3.0.0 spec, unversioned /status 404; /docs 200 in development and 404 in production while /openapi.json stays 200; renaming the route made both route tests fail and a rebuild restored 3/3. Swagger UI's telemetry install script (@scarf/scarf) is left unapproved.
  - [x] **Task 019** Wire input validation and shared errors. **Check** — Valid input succeeds and invalid input returns the documented error shape without an internal stack trace.
    Evidence — packages/types `ApiErrorBody` and `ApiErrorCode`; apps/api/src/common/errors (global ValidationPipe with whitelist, forbidNonWhitelisted and no echoed values, using class-validator 0.15.1 and class-transformer 0.5.1; `ApiErrorResponse` OpenAPI schema; catch-all `ApiExceptionFilter` that sends `{ error: { code, message, details? } }`, uses generic text for Nest-wrapped library errors and every 5xx, and logs 5xx with its stack); testing/contract-fixture.controller.ts (mounted only when tests ask, refused in production); test/errors.test.mjs · `pnpm test`, curl against `node dist/main.js`, an in-process 500 with logging on, lint, typecheck · 11/11 tests passed: valid input 201; invalid input 400 VALIDATION_FAILED with details for `address.pincode`, `age`, `email` and `name`, and the submitted values not echoed; an unknown `role` field rejected; malformed JSON gave generic BAD_REQUEST with no parser text; a thrown driver error gave generic 500 INTERNAL_ERROR without the connection string; unknown route 404 NOT_FOUND; the spec's 400 references `ApiErrorResponse`. Live server: a 300 KB body got 413 PAYLOAD_TOO_LARGE in the same shape. The server log keeps the 500's message and stack, which still contains the connection string; scrubbing logs belongs to Task 021.
  - [x] **Task 020** Configure HTTP headers, CORS and shared limits. **Check** — Check allowed and denied origins, security headers and a rate limit shared by two API instances.
    Evidence — app.factory.ts (helmet 8.3.0 defaults, `trust proxy` from TRUST_PROXY_HOPS, per-request CORS that gives listed origins credentials and gives every other origin no CORS headers at all); common/rate-limit/redis-throttler.storage.ts (@nestjs/throttler 6.8.0 with an atomic Lua fixed-window counter in Valkey via ioredis 6.1.1; it lets requests through with a throttled warning when Redis is down); infra/redis.ts (global client that fails fast and never logs the URL); config: CORS_ALLOWED_ORIGINS (origin-only URLs), RATE_LIMIT_MAX 120, RATE_LIMIT_WINDOW_SECONDS 60 and TRUST_PROXY_HOPS 0; test/security.test.mjs · `pnpm test`, two `node dist/main.js` processes on :3101/:3102 with RATE_LIMIT_MAX=3, a process with Redis unreachable, curl /docs, lint, typecheck · 15/15 tests passed. nosniff, SAMEORIGIN, HSTS, CSP `default-src 'self'` and `no-referrer` were set, with no X-Powered-By. http://localhost:3000 got its origin and credentials on requests and preflights; evil.example, a look-alike suffix and `null` got no CORS headers. Two app instances sharing Redis returned 200, 200, 200, then 429 RATE_LIMITED on both with Retry-After. The two real processes: after 3 requests both answered 429 with `Retry-After: 60`. With Redis down the API answered 200 in ≤0.02 s and the log held no Redis URL. Swagger UI scripts load from 'self' under the CSP. The budget is per client IP per route (throttler key).
  - [x] **Task 021** Wire structured request logging. **Check** — Trace a request by ID and verify credential-like fixture fields are redacted.
    Evidence — apps/api/src/common/logging/logging.ts:
    - Built on pino 10.4.0 and pino-http 11.0.0. nestjs-pino 5.3.2 was dropped because its process-wide root logger breaks per-app log capture.
    - Request logging is mounted before helmet, CORS and the body parsers, so bodies rejected before routing are still traced.
    - Each request gets an X-Request-Id; a caller's ID is reused only if it matches `[A-Za-z0-9._:-]{8,128}`.
    - One line per request: warn for 4xx, error for 5xx. It records method, URL with secret query values redacted, user agent, origin and `req.ip` as clientIp (honours TRUST_PROXY_HOPS). Headers are not logged wholesale.
    - Path redaction covers authorization, cookie, x-api-key, set-cookie and password/secret/token/apiKey/otp keys up to three levels deep. A shared error serializer scrubs URL passwords and key=value secrets from messages and stacks.
    - `PinoNestLogger` sends Nest's Logger output to the current request's logger through AsyncLocalStorage.

    Also: `requestId` in every error body and the OpenAPI schema; X-Request-Id exposed to CORS; LOG_LEVEL and LOG_PRETTY validated (pino-pretty 13.2.0 is a dev dependency and production refuses LOG_PRETTY); fixture POST /v1/contract-fixtures/sign-in logs a DTO containing a password and OTP; test/logging.test.mjs.

    Commands — `pnpm test`; a real server with LOG_PRETTY true and false; an in-process app with TRUST_PROXY_HOPS=1; lint; typecheck.

    Results:
    - 19/19 tests passed.
    - Request `trace-021-sign-in` came back in the response header. Its app log line and its completion line (204, response time) were found by that ID. `signIn.password` and `signIn.otp` were `[REDACTED]`, the URL showed `token=[REDACTED]&page=2`, and no bearer token, cookie, API key, password or OTP appeared anywhere in the logs.
    - A 500 got a fresh UUID matching the body's `requestId`. Its error line kept the stack but read `postgresql://infiniprep:[REDACTED]@db:5432`, which closes the gap noted in Task 019.
    - An unsafe incoming ID was replaced. Malformed JSON was still traced, at warn level, with its ID.
    - Pretty and JSON output both worked on a live server, and X-Forwarded-For 203.0.113.7 was logged as clientIp behind one trusted hop.
  - [x] **Task 022** Implement liveness and readiness. **Check** — With PostgreSQL unavailable, the process stays live and its readiness probe fails within its timeout.
    Evidence — apps/api/src/infra/database.ts (global pg 8.23.1 pool: lazy connect, max DATABASE_POOL_MAX, 2 s connect and 10 s query timeouts, idle errors logged by name only, closed on shutdown); health/ (unversioned GET /health/live never touches dependencies; GET /health/ready runs `SELECT 1` and a Redis PING, each capped at 1 s, with concurrent probes sharing one in-flight check, and answers 200 or 503 with per-check status, latency and a reason category only; @SkipThrottle; documented 200/503 in OpenAPI); `ReadinessReport` in packages/types; successful probes are not logged and failing ones log at warn; test/health.test.mjs · `pnpm test`, `docker compose stop postgres` / `start` against `node dist/main.js` + curl, lint, typecheck · 24/24 tests passed. With PostgreSQL on a refused port and on unrouted 192.0.2.1, live stayed 200 and ready gave 503 (`database: down`, `redis: up`) in under 1.5 s every time, with no URL, address or driver text in the body; /v1/status kept answering; probes were never rate limited under a limit of 1. Real container stopped: live 200 in 4 ms, ready 503 `unreachable` in ≤10 ms, /v1/status 200; after `start`, ready returned to 200 without restarting the API; the log held no credentials.

- [ ] **T05 Continuous integration** — Requires T03.
  - **Change** — `.github/workflows` and root scripts for frozen install, lint, typecheck, unit/integration tests, build, secret/dependency scans and migration checks. Add critical-module coverage thresholds.
  - **Verify** — Run CI on a clean checkout. Demonstrate that a failing assertion, a breaking contract or missed configured threshold blocks merge. Activate module-specific suites as they land.
  - **Security and performance** — Give CI least privilege, protect deployment credentials and cache by lockfile.
  - [ ] **Task 023** Set up the clean-checkout CI job. **Check** — With a frozen lockfile it installs dependencies, lints, typechecks and builds both apps.
    Progress (not yet checked; needs a hosted run) — .github/workflows/ci.yml:
    - Runs on pull requests and pushes to main, on ubuntu-24.04 with a 20-minute timeout.
    - `permissions: contents: read`, and checkout keeps no credentials.
    - Actions pinned to commit SHAs: actions/checkout v7.0.1, pnpm/action-setup v6.1.1 (pnpm from `packageManager`), actions/setup-node v7.1.0 (Node from .nvmrc). v7.2.0 was one day old, so it was skipped.
    - The pnpm store cache is keyed by the lockfile; HUSKY and telemetry are off.
    - Steps: frozen install, lint, format check, typecheck, build.

    Commands — `git clone` of HEAD into a scratch directory, then the same steps with CI=true; actionlint 1.7.7; a frozen install after editing helmet's version in the clone.

    Results:
    - On the fresh clone, install (51 s), lint (82 s), format check (3 s), typecheck (12 s) and build (20 s) all exited 0 and produced apps/api/dist/main.js and apps/web/.next/BUILD_ID.
    - actionlint found 0 errors.
    - The edited manifest failed with ERR_PNPM_OUTDATED_LOCKFILE.
    - Remaining: push to origin, confirm a green run on GitHub, then tick this task.
  - [ ] **Task 024** Run unit and service integration suites in CI. **Check** — A temporary failing assertion makes the test job fail and the restored fixture passes.
    Progress (not yet checked; needs a hosted run):
    - Added a `test` job to .github/workflows/ci.yml with the same pinned actions as the build job.
    - The job runs a frozen install, then `docker compose up --detach --wait postgres redis` from the repository's compose.yaml, so CI uses the same images, ports and placeholder credentials as local development.
    - It then runs `pnpm test --continue`, so every suite reports, and prints service logs on failure.
    - Turbo's `test` task is no longer cached, because the results depend on live services.
    - New unit suite packages/config/test/server.test.mjs, with 7 tests for config validation: defaults, named missing values, redaction, bounds, CORS origins, production placeholders, and enums and booleans.

    Commands — actionlint 1.7.7; `pnpm test --continue` with one assertion broken in each suite, then restored; the same steps on a fresh clone.

    Results:
    - actionlint found 0 errors.
    - With the broken assertions, the run exited 1 and named both `@infiniprep/config#test` and `@infiniprep/api#test`.
    - Restored, it exited 0 with config 7/7 and API 24/24.
    - The fresh clone passed install and 7/7 plus 24/24.
    - Remaining: push, then confirm on GitHub that a temporary failing assertion turns the test job red and its revert turns it green, then tick this task.
  - [ ] **Task 025** Add API compatibility and migration checks. **Check** — A breaking contract fixture fails. A migration smoke check applies the available migration set to a fresh CI database.
  - [ ] **Task 026** Configure critical-logic coverage gates. **Check** — A fixture below the configured floor fails and each future critical module has a named suite to activate.
  - [ ] **Task 027** Enable secret and dependency scanning and required checks. **Check** — A synthetic scanner fixture is detected, workflow permissions are scoped, and a failed required check blocks a test merge.

- [ ] **T04 Database schema v1** — Requires T05.
  - **Change** — Prisma schema, migrations and editable development seeds for users, role grants, categories, courses, batches, teacher assignments, enrollments, lectures and notes. Include the five category examples from the brief.
  - **Verify** — Migrate both an empty DB and a prior fixture. Reject orphan relationships and duplicate assignments. Exercise multi-teacher, multi-batch and archived-course reads. Seed AI Courses, NDA, Digital Marketing, Web Dev, and NEET & JEE.
  - **Security and performance** — Use stable internal IDs, FK constraints and query-driven indexes. Preserve history for paid batches.
  - [ ] **Task 028** Model users, roles and assignments in Prisma. **Check** — Migrations enforce unique grants and reject orphan user/role references.
  - [ ] **Task 029** Model categories, courses, batches and teachers. **Check** — Query two batches of one course and two teachers of one batch, with duplicate assignment rejected.
  - [ ] **Task 030** Model enrollment, lecture and note relationships. **Check** — A valid batch fixture loads its material and the database rejects an orphan enrollment or lesson.
  - [ ] **Task 031** Seed the editable catalog and exercise migration history. **Check** — Both a fresh DB and a prior fixture migrate. The five sample categories can be renamed and archived-course reads retain history.

- [ ] **T38 Reliable background work** — Requires T04, T02.
  - **Change** — `jobs`, outbox migration and worker entry point. Commit durable events in the same transaction as important domain changes. Add retry limits, dead-letter handling and controlled replay.
  - **Verify** — Stop the worker between processing and acknowledgment, restart it and verify one business effect. Stop Redis, rebuild the pending queue from durable records and drain it.
  - **Security and performance** — Deduplicate at the consumer, redact payloads, cap concurrency and record oldest pending age.
  - [ ] **Task 032** Persist a domain change and its outbox record together. **Check** — A forced rollback leaves neither record behind and a commit persists both.
  - [ ] **Task 033** Run the outbox dispatcher and BullMQ worker. **Check** — One committed sample event reaches the worker with a stable event ID.
  - [ ] **Task 034** Make consumers replay-safe. **Check** — Stop after the business write but before acknowledgment. Restarting produces one business effect.
  - [ ] **Task 035** Implement bounded retry and dead-letter replay. **Check** — A temporary fault recovers and a persistent failure can be inspected, repaired and replayed without a duplicate effect.
  - [ ] **Task 036** Rebuild pending work after Redis loss. **Check** — Using persisted records, drain outstanding work and observe queue age returning to normal.

## 2 · Identity, privacy and publishing

- [ ] **T06 Phone OTP and sessions** — Requires T04, T03.
  - **Change** — `identity`, session migration and MSG91 adapter with a dev fake. Implement single-use expiring hashed OTPs, resend rules, 15-minute access tokens, rotating refresh and device logout.
  - **Verify** — Test wrong/expired codes, resend races, refresh reuse, concurrent refresh, lost SMS, session revocation and logout-all across two devices.
  - **Security and performance** — Limit per phone/IP and total SMS spend. Use secure HttpOnly web cookies and CSRF defenses. Keep OTPs, full phone numbers and tokens out of logs.
  - [ ] **Task 037** Add expiring, single-use OTP challenges. **Check** — A mock SMS login accepts the correct code once and rejects an expired or wrong code.
  - [ ] **Task 038** Wire the MSG91 adapter and resend rules. **Check** — A provider timeout shows a recoverable state, and simultaneous resends leave only the valid challenge usable.
  - [ ] **Task 039** Enforce OTP abuse and spend limits. **Check** — Repeated requests hit the configured phone, IP and total limits without logging codes or full numbers.
  - [ ] **Task 040** Issue access tokens and rotate refresh sessions. **Check** — Verify expiry, cookie flags, CSRF checks and the documented concurrent-refresh/reuse behavior.
  - [ ] **Task 041** Implement device and all-device logout. **Check** — With two sessions, revoke one and then revoke all. Protected requests follow the documented revocation window.

- [ ] **T07 Permissions and audit** — Requires T06.
  - **Change** — `authorization`, audit migration and role administration API for student, assigned teacher, admin and restricted support/finance permissions.
  - **Verify** — Run an allow/deny matrix for each actor, including a teacher requesting another batch by ID and an admin attempting to grant beyond their authority. Permission removal takes effect within a defined limit.
  - **Security and performance** — Deny by default. Protect audit history and record actor, target, reason and time for privileged changes.
  - [ ] **Task 042** Define permissions and least-privilege role grants. **Check** — A table-driven suite covers student, assigned teacher, admin, support and finance, including default denial.
  - [ ] **Task 043** Enforce batch and object ownership. **Check** — The assigned teacher can act on a fixture and another teacher requesting the same object is denied.
  - [ ] **Task 044** Expose audited grant and revoke operations. **Check** — An authorized change records actor, target and reason. An attempted grant beyond the caller's authority is denied.
  - [ ] **Task 045** Verify permission removal on active sessions. **Check** — Record how quickly a revoked permission stops working and ensure the audit entry is protected from normal editors.

- [ ] **T54 Staff access and account recovery** — Requires T07.
  - **Change** — `identity/recovery` and staff account tools. Require staff MFA, handle lost/recycled phone numbers, suspension and verified recovery.
  - **Verify** — Exercise recovery when SMS is unavailable, suspension with an active session, and safe phone reassignment. A phone-number change cannot transfer someone else's purchases.
  - **Security and performance** — Rate-limit recovery, audit approval, revoke affected sessions and mask lookup results.
  - [ ] **Task 046** Require MFA on staff access. **Check** — A privileged route accepts a verified staff session and rejects one with only a login OTP.
  - [ ] **Task 047** Build the verified account-recovery flow. **Check** — A lost-phone case with SMS unavailable can enter review, and repeated unverified attempts are limited and audited.
  - [ ] **Task 048** Handle changed and recycled numbers. **Check** — Reassignment requires verified ownership and preserves the original learner's purchase history in a fixture.
  - [ ] **Task 049** Apply and reverse account suspension. **Check** — An active session loses access, reinstatement follows recorded authorization, and support sees masked identifiers.

- [ ] **T09 Web design system** — Requires T01.
  - **Change** — `packages/ui` and web layout. Establish dark green/gold tokens, light/dark modes, responsive header/footer, forms and loading/error states.
  - **Verify** — Test keyboard navigation, focus, contrast, zoom and a narrow Android viewport. Render long Hindi and English labels plus accessible validation errors.
  - **Security and performance** — Use shared tokens, accessible primitives and bundle budgets for public pages.
  - [ ] **Task 050** Define shared theme tokens. **Check** — Light and dark sample layouts use the green/gold palette and pass the chosen contrast check.
  - [ ] **Task 051** Build accessible form and status primitives. **Check** — Keyboard input, focus, validation, loading and error announcements work in a sample form.
  - [ ] **Task 052** Build the responsive web shell. **Check** — At a narrow Android viewport and enlarged text, header, footer and long Hindi/English labels stay readable and operable.

- [ ] **T39 Student privacy and guardian flow** — Requires T06, T07, T09.
  - **Change** — `privacy`, consent migration and web onboarding. Record age/guardian decisions, versioned notices, consent evidence where applicable, withdrawal and help contacts using the T36 privacy assessment. Put the age/guardian decision before collecting learner details where required.
  - **Verify** — Walk adult, minor, pending guardian, declined and withdrawn cases through API and UI. Verify restricted accounts cannot enter the protected learner flow or send optional analytics. Reuse this policy fixture for checkout and live joins when those routes land. Record professional review of the launch-age policy.
  - **Security and performance** — Minimize age/guardian data, restrict evidence access and keep optional tracking off by default. Do not assume a coaching academy qualifies for an education exemption.
  - [ ] **Task 053** Define age/guardian decisions and version the notices. **Check** — A policy fixture covers adult, minor, unknown and pending states and identifies the minimum fields for each.
  - [ ] **Task 054** Implement the guardian consent record and transition rules. **Check** — Grant, decline and withdrawal with an applicable notice version produce the expected access status and restricted evidence record.
  - [ ] **Task 055** Connect the onboarding UI and policy checks. **Check** — An adult proceeds, and a pending or declined case cannot enter the protected learner flow or emit optional analytics.
  - [ ] **Task 056** Check the real onboarding policy before release. **Check** — The privacy owner records professional feedback, resolved changes and help contacts. Exercise withdrawal end to end with synthetic profiles.

- [ ] **T08 Web authentication and profile** — Requires T39, T09, T54.
  - **Change** — Web login, OTP, protected routes, profile and session management screens.
  - **Verify** — End-to-end test sign-in, expiry/resend, device revocation, phone recovery and return to the original batch page. Check back-button and sign-out behavior on a shared phone.
  - **Security and performance** — Use private-cache controls, safe redirects, generic auth errors and accessible status text.
  - [ ] **Task 057** Build login, OTP and resend screens. **Check** — A user can sign in and recover visibly from a wrong or expired code using keyboard controls.
  - [ ] **Task 058** Protect pages and restore the intended destination. **Check** — A signed-out visitor returns to the intended batch after login and an unsafe return URL is rejected.
  - [ ] **Task 059** Build profile, device and recovery controls. **Check** — The user can inspect devices, revoke another session and reach the verified phone-recovery flow.
  - [ ] **Task 060** Verify shared-phone sign-out. **Check** — After sign-out and browser Back, private profile and batch information are inaccessible to the next learner.

- [ ] **T37 Enrollment and access rules** — Requires T04, T07, T39.
  - **Change** — `enrollments` and grant migration. Implement one authorization service for preview, free, paid, manual and time-limited access. Store source, learner, batch, validity and revocation.
  - **Verify** — Use a controllable clock to test expiry, extension, transfer, suspension, refund and overlapping grants. Revoking one purchase preserves other valid access. Cross-batch reads fail.
  - **Security and performance** — Enforce rules server-side at token issue, download and attempt creation. Bound revocation delay for issued credentials and audit overrides.
  - [ ] **Task 061** Persist grants with source and validity. **Check** — Fixtures represent preview/free, purchase, manual and fixed-term access, with learner and batch scoped correctly.
  - [ ] **Task 062** Implement the common access decision. **Check** — Test with a fixed clock immediately before, at and after the access boundaries, including cross-batch denials.
  - [ ] **Task 063** Support extension, transfer and suspension. **Check** — Authorized updates change the correct learner's access, leave an audit record and respect the credential expiry bound.
  - [ ] **Task 064** Handle overlapping grants and revocation. **Check** — Refunding one of two grants keeps valid access, and revoking the last one prevents fresh playback, file or attempt authorization decisions.

- [ ] **T49 Safe file ingestion** — Requires T07, T38.
  - **Change** — `files`, private object keys and a quarantine/scan worker. Create short-lived, scoped upload grants usable by catalog, notes, questions and doubts.
  - **Verify** — Test wrong file type, oversize upload, interrupted upload and failed scan. Only approved objects become publishable. Another user cannot finalize or replace the asset.
  - **Security and performance** — Validate byte content, type and size, strip image metadata, restrict storage permissions and expire abandoned uploads.
  - [ ] **Task 065** Issue private, short-lived upload grants. **Check** — Only the intended user can finalize their object and an expired grant fails.
  - [ ] **Task 066** Quarantine and validate uploaded bytes. **Check** — Wrong type, oversized data and a failed scan all stay unpublished. Approved images have sensitive metadata removed.
  - [ ] **Task 067** Promote approved assets for authorized uses. **Check** — The uploader can attach a clean fixture and another user cannot overwrite it or finalize the same key.
  - [ ] **Task 068** Expire abandoned upload attempts. **Check** — Interrupt one upload and complete another. Cleanup removes the abandoned object while the approved asset remains usable.

- [ ] **T12 Catalog administration** — Requires T07, T09, T49.
  - **Change** — `catalog` and web admin for categories, courses, batches, teachers, syllabus, prices, dates, images and audited feature settings.
  - **Verify** — An authorized admin creates two batches with different teachers/prices, edits a price and archives one. Conflicting edits show a recoverable conflict. Changes reach public reads on schedule.
  - **Security and performance** — Store money in integer minor units, version price changes, validate schedules and restrict price/role editors separately.
  - [ ] **Task 069** Build category and course administration. **Check** — Admin creates, renames and archives records through the UI while a student receives a denied response.
  - [ ] **Task 070** Manage batch schedules, syllabus and teacher assignments. **Check** — Two batches of the same course display different teachers and dates, and invalid dates fail validation.
  - [ ] **Task 071** Version batch prices. **Check** — Only authorized price editors can reprice in integer minor units and the prior price remains auditable.
  - [ ] **Task 072** Connect approved images and audited feature settings. **Check** — A clean image and a permitted setting change appear on reread, with forbidden operations denied.
  - [ ] **Task 073** Handle concurrent admin edits. **Check** — Two editors see a recoverable version conflict and the public catalog read receives the winning version on time.

- [ ] **T10 Public home page** — Requires T12, T09.
  - **Change** — Web home, category grid, SEO metadata, sitemap, ISR and catalog invalidation.
  - **Verify** — Publish, rename and hide a category without redeploying. Test empty state, crawlable metadata and cache refresh on a slow connection.
  - **Security and performance** — Cache only public material. Lazy-load images and measure the mobile page against the pilot budget.
  - [ ] **Task 074** Render the home category grid from the catalog. **Check** — A renamed category and an empty catalog both render without a deployment.
  - [ ] **Task 075** Implement public caching and invalidation. **Check** — Publish and hide a category and measure how long each change takes to reach the cached page.
  - [ ] **Task 076** Add SEO and check mobile performance. **Check** — The sitemap and metadata list public pages only and a slow-network mobile run meets the agreed page budget.

- [ ] **T11 Course pages and search** — Requires T10, T38.
  - **Change** — Web category/batch pages, `catalog/search` and Meilisearch indexing. Display schedules, teacher, syllabus, access duration and current price.
  - **Verify** — Publish/change/archive a batch and verify search and detail agree within the freshness target. Rebuild the index from PostgreSQL. With search down, browsing and direct enrollment still work.
  - **Security and performance** — Index public fields only, paginate results and fetch the authoritative price at checkout.
  - [ ] **Task 077** Build category listings and batch details. **Check** — A visitor can find the teacher, syllabus, price, schedule and access period for a chosen batch.
  - [ ] **Task 078** Index published batches and serve paginated search. **Check** — Publish, edit and archive a batch and compare search and detail visibility within the freshness target.
  - [ ] **Task 079** Implement reindex and search-outage fallback. **Check** — Rebuild from PostgreSQL, then disable search and still reach the batch and enrollment entry point by browsing.

- [ ] **T43 Content scheduling and publishing** — Requires T12, T37, T38.
  - **Change** — `learning/publishing` and teacher content editor for subjects, chapters, lessons, notes and daily practice problems (DPPs). Add draft, scheduled, published and withdrawn states.
  - **Verify** — Assigned teacher prepares a lesson, previews it, schedules an IST release and corrects it. Test exact release time, concurrent edits, missed scheduler tick and access after withdrawal.
  - **Security and performance** — Store instants in UTC, display the chosen timezone, audit changes and check visibility at read time.
  - [ ] **Task 080** Build the batch content outline and drafts. **Check** — An assigned teacher can order subjects, chapters, lessons, notes and DPPs and preview unpublished content privately.
  - [ ] **Task 081** Schedule publishing and enforce visibility at read time. **Check** — A fake clock crosses the IST release instant and readers see the right version even if the scheduled job runs late.
  - [ ] **Task 082** Handle corrections, conflicts and withdrawal. **Check** — Competing edits surface a conflict and withdrawing the winning version removes learner access with an audit trail.

## 3 · Sell and deliver one recorded batch

- [ ] **T25 Cloud infrastructure and staging** — Requires T38.
  - **Change** — `infra/terraform` and Dockerfiles for isolated staging and production environments in Mumbai. Deploy staging with VPC, ECS, RDS, ElastiCache, private S3, backups, CloudFront, WAF, secrets and a backed-up search index or rebuild procedure.
  - **Verify** — Apply staging from versioned config, deploy an image by digest and run smoke tests. Verify private origins and DB connectivity from authorized workloads. Review the production plan and cost estimate. Keep staging scaled to the booked rehearsal budget.
  - **Security and performance** — Separate credentials, state and budgets. Keep provider tests in sandbox and make test data disposable.
  - [ ] **Task 083** Build deployable web, API and worker images. **Check** — The CI-built digests start locally with runtime config and expose only the required processes and ports.
  - [ ] **Task 084** Define environment isolation in Terraform. **Check** — The staging and production plans show separate state, identities, secrets and network boundaries in the chosen region.
  - [ ] **Task 085** Define managed data services and search recovery. **Check** — The staging plan includes private PostgreSQL, Redis, backups and a way to rebuild or restore search, with a reviewed connection budget.
  - [ ] **Task 086** Configure private object storage and edge delivery. **Check** — A staging fixture loads through the intended CDN policy and direct anonymous origin reads are denied.
  - [ ] **Task 087** Deploy the staging workloads. **Check** — ECS runs the tested digests, health checks pass, and only an authorized workload reaches the database.
  - [ ] **Task 088** Review production sizing and staging spend. **Check** — Record the production plan, quota checks and cost estimate against T36. Keep the staging setup within the agreed rehearsal budget.

- [ ] **T26 Observability and disaster recovery** — Requires T25.
  - **Change** — `infra/monitoring`, API/worker telemetry and recovery runbook. Wire Pino, Sentry and OpenTelemetry to dashboards for request latency/errors, DB pool, queue age and provider failures.
  - **Verify** — Trigger a synthetic failure and receive an actionable alert. Restore a backup to an isolated DB, validate records, measure data loss/time to service and compare with the agreed RPO/RTO. Repeat with payment/attempt fixtures before opening those features.
  - **Security and performance** — Restrict logs, sample traces, redact sensitive fields and put a named responder on each critical alert.
  - [ ] **Task 089** Connect error tracking and distributed traces. **Check** — One synthetic API-to-worker operation is traceable in staging and contains no fixture secrets or student identifiers.
  - [ ] **Task 090** Build latency, database, queue and provider dashboards. **Check** — A controlled burst produces visible request percentiles, pool use, queue age and dependency errors.
  - [ ] **Task 091** Route alerts to named responders. **Check** — A synthetic failure delivers an actionable alert to the intended owner and recovery clears it.
  - [ ] **Task 092** Rehearse a database restore. **Check** — Restore into isolation, validate fixture records, compare measured RPO/RTO to T36 and record the recovery steps.

- [ ] **T13 Razorpay checkout** — Requires T11, T37, T25.
  - **Change** — `commerce/orders` and web checkout. Create server-priced orders in INR, snapshot batch/price/tax terms, reuse an open order on retry and show pending status after redirect.
  - **Verify** — In Razorpay test mode, try success, cancellation, changed price, forged client amount and a timeout after order creation. Reopening checkout shows the existing order or a safely resolved replacement. When T56 lands, exercise the real test-mode capture end to end.
  - **Security and performance** — Use hosted checkout, scoped secrets and idempotency keys. Keep card credentials outside academy systems.
  - [ ] **Task 093** Persist a server-priced INR order. **Check** — A forged client amount is ignored and price/tax/access terms are snapshotted from the selected batch.
  - [ ] **Task 094** Integrate Razorpay test-mode order creation. **Check** — Retry after a provider timeout and verify the same purchase resolves to a single usable order.
  - [ ] **Task 095** Build hosted checkout and the return screen. **Check** — Test success-return, cancellation and browser close. Reopening shows actual order state and a price change requires the correct new terms.

- [ ] **T40 Coupons and reservations** — Requires T13, T12.
  - **Change** — `commerce/coupons`, migration and admin coupon editor. Define eligibility, validity, usage limits, expiry and release of abandoned reservations.
  - **Verify** — Race two buyers for the last use. Retry the winning order, abandon another and deliver a late capture. Assert the documented charge/grant/refund outcome and bounded redemption count.
  - **Security and performance** — Validate discounts on the server. Enforce limits transactionally and rate-limit guessing.
  - [ ] **Task 096** Create coupon rules and the admin editor. **Check** — An authorized editor changes dates, eligibility and usage limits and an ineligible batch gets no discount.
  - [ ] **Task 097** Reserve a coupon atomically during checkout. **Check** — Two buyers race for the last use and a retry by the winner consumes exactly one reservation.
  - [ ] **Task 098** Release abandoned reservations and handle late capture. **Check** — Advance time, reuse an expired reservation and verify the documented outcome when the original order later succeeds.

- [ ] **T56 Verified payment and access grant** — Requires T13, T38, T37. Include T40 fixtures when coupons are enabled.
  - **Change** — `commerce/webhooks`, provider event inbox and enrollment transaction. Bind captured payment to expected order, learner, currency and amount. Use durable events for downstream actions.
  - **Verify** — Replay signed test fixtures twice, out of order and after the buyer closes the tab. A valid capture produces one financial record and grant. A mismatched amount stays in review. Two separate captures for the same purchase create one grant and a visible case for returning the excess payment. A worker crash loses no acknowledged event.
  - **Security and performance** — Verify signatures on raw bytes, enforce unique provider IDs and expose an alert for captured payments missing grants.
  - [ ] **Task 099** Accept verified Razorpay events into a durable inbox. **Check** — A valid signed raw body is recorded once, and an invalid signature makes no financial change.
  - [ ] **Task 100** Match captured funds to the expected order. **Check** — A currency/amount/order mismatch enters review and an older event cannot reverse a recorded capture.
  - [ ] **Task 101** Fulfill the paid order transactionally. **Check** — Close the buyer's tab and replay the capture. The learner receives one grant, one payment record and one downstream event.
  - [ ] **Task 102** Handle excess captures and fulfillment lag. **Check** — Two distinct captures for one purchase produce a finance case. Simulate worker downtime and verify recovery and the paid-without-access alert.
  - [ ] **Task 103** Run the sandbox checkout-to-access journey. **Check** — Use T13 checkout and a real test-mode capture to open the batch, with a coupon fixture included when coupons are enabled.

- [ ] **T41 Refunds, cancellations and disputes** — Requires T56, T54.
  - **Change** — `commerce/refunds` and finance/support views. Record eligibility, requested/processing/failed/completed states, partial amounts, chargebacks and the access decision for each outcome.
  - **Verify** — Test double-click, delayed refund confirmation, an accidental second charge, refund exceeding captured total and partial refund with a second active grant. Support sees actor, reason, amount and provider reference.
  - **Security and performance** — Restrict finance actions, require a reason and keep an append-only monetary history. Retry ambiguous provider outcomes only after checking status.
  - [ ] **Task 104** Model refund eligibility and amount limits. **Check** — Full and partial requests follow the configured rule and total refunds cannot exceed the captured amount.
  - [ ] **Task 105** Implement the provider refund lifecycle. **Check** — A double-click sends one request, and a timeout is resolved by checking provider status before retry.
  - [ ] **Task 106** Apply confirmed refunds and disputes to access. **Check** — A partial refund and a chargeback follow their recorded policies and preserve another independently valid grant.
  - [ ] **Task 107** Build the restricted finance/support view. **Check** — Finance can resolve an excess charge with a reason. Support sees status and reference, and the monetary timeline remains append-only.

- [ ] **T42 Invoices and credit notes** — Requires T41, T38.
  - **Change** — `commerce/invoices`, document numbering, private PDFs and seller configuration. Snapshot invoice details at sale and generate linked corrections using the accountant-reviewed rules.
  - **Verify** — Verify a purchase, partial refund, full refund and duplicate event against reviewed examples. Regeneration yields the same document identity and original amounts.
  - **Security and performance** — Control access to billing PII, preserve required records and generate PDFs off the request path.
  - [ ] **Task 108** Configure seller details, tax snapshots and numbering. **Check** — Reviewed examples produce the expected fields and two concurrent invoices get distinct valid numbers.
  - [ ] **Task 109** Generate purchase invoices privately. **Check** — A retried background job returns the original invoice identity and amount and another learner cannot download the PDF.
  - [ ] **Task 110** Issue linked credit notes. **Check** — Partial and full refunds match the reviewed examples and repeated notifications cannot generate a second correction.

- [ ] **T47 Payment reconciliation and support** — Requires T56, T41, T42, T26, T54.
  - **Change** — `commerce/reconciliation`, scheduled worker and finance exception list. Match orders, captures, refunds, fees and settlements to provider records. Give support an order-reference lookup.
  - **Verify** — Simulate a lost webhook, late capture and short settlement. Recover through the same idempotent path. Re-running the import leaves balances stable and unresolved differences visible.
  - **Security and performance** — Restrict exports, mask learner details, bound batch sizes and alert on aged paid-without-access cases.
  - [ ] **Task 111** Import provider settlement data in bounded batches. **Check** — Import a fixture twice and compare counts and totals for captures, fees, refunds and settlements.
  - [ ] **Task 112** Match records and recover missing captures. **Check** — Remove a webhook from the fixture and deliver it late. Reconciliation uses the same fulfillment path and access is granted once.
  - [ ] **Task 113** Build the finance exceptions list and alerts. **Check** — A short settlement remains visible with the difference, and an aged paid-without-access case reaches the finance owner.
  - [ ] **Task 114** Expose restricted support order lookup. **Check** — Support can trace a learner's masked order reference and cannot run the privileged finance export.

- [ ] **T14 Student dashboard** — Requires T37, T42, T47, T08.
  - **Change** — Web My Batches, purchase history, invoice/refund state and support links. Show next lesson and access end date when available.
  - **Verify** — Test pending → active after a closed checkout, expired batch, duplicate refresh and refunded purchase. A student can report a payment using its order reference.
  - **Security and performance** — Paginate history and authorize every order, invoice and batch for its viewer.
  - [ ] **Task 115** Build the My Batches read model and page. **Check** — Active and expired grants show the correct batch, end date and next lesson when available.
  - [ ] **Task 116** Build paginated purchase and invoice history. **Check** — Only the owning learner sees their payments, refunds and private invoice links, including after a refresh.
  - [ ] **Task 117** Show pending payments and contextual help. **Check** — Close checkout, return to the dashboard, watch pending become active, and open support with the right order reference.

- [ ] **T15 Recorded lectures** — Requires T43, T37, T25.
  - **Change** — `learning/video`, VdoCipher adapter, admin ingest status and web player. Issue short-lived playback credentials after publication and access checks.
  - **Verify** — On a supported browser, play an entitled lesson, expire the grant, retry a failed encode and simulate an unavailable vendor. Publish only after a playable asset is ready. Check captions/transcript access for the pilot lesson.
  - **Security and performance** — Keep provider secrets server-side, cap token issuance and show a retry state. Track startup time on weak networks.
  - [ ] **Task 118** Integrate admin video ingest and status. **Check** — A test asset moves through processing to ready, and a failed encode can be retried without publishing a broken lesson.
  - [ ] **Task 119** Issue authorized playback credentials. **Check** — An entitled user gets a short-lived credential. Unpublished, expired and wrong-batch requests are denied.
  - [ ] **Task 120** Connect the web player and lesson captions. **Check** — A supported browser plays the pilot asset and exposes its caption or transcript through the lesson page.
  - [ ] **Task 121** Exercise playback recovery and performance. **Check** — On weak connectivity record startup time, and during a provider outage verify a useful retry state and bounded token requests.

- [ ] **T16 Notes, PDFs and practice sheets** — Requires T43, T49, T37.
  - **Change** — `learning/materials` and web reader/download flow for private notes, DPPs and scheduled solutions. Use an opaque student reference for personalized watermarks.
  - **Verify** — Check entitled access, an expired link, access from another batch, a withdrawn file and a DPP whose solution releases later. Verify private origin and viewer-specific caching.
  - **Security and performance** — Keep phone numbers off PDFs. Signed links bound access time, and downloaded copies can persist. Keep watermark work out of hot request paths.
  - [ ] **Task 122** Publish approved private notes and DPPs. **Check** — A published note is readable to its batch and an unreleased solution stays hidden until its configured time.
  - [ ] **Task 123** Generate personalized PDF watermarks. **Check** — A queued sample PDF carries an opaque reference with no phone number, and another learner's cached copy cannot be served.
  - [ ] **Task 124** Implement reader and download access. **Check** — A valid signed link works, an expired one fails, and withdrawal or cross-batch access prevents issuance of a fresh link.

- [ ] **T17 Progress and resume** — Requires T14, T15.
  - **Change** — `learning/progress`, student progress UI and resume markers. Define watched percentage, completion and intentional rewinds.
  - **Verify** — Replay duplicate/out-of-order updates from two devices. Verify watched progress stays correct, rewind/resume positions make sense, and a reconnect restores the last acknowledged state.
  - **Security and performance** — Scope progress by learner and lesson, coalesce writes and cap update frequency.
  - [ ] **Task 125** Define and persist watched ranges and resume position. **Check** — Seek, rewind and replay a sample lesson and verify coverage percentage and resume position independently.
  - [ ] **Task 126** Sync progress safely across devices. **Check** — Duplicate and out-of-order updates after reconnection converge on the expected completion and last accepted position.
  - [ ] **Task 127** Show completion and resume on the dashboard. **Check** — Leave a lesson, reopen it on another device and verify the displayed progress, resume point and bounded write rate.

- [ ] **T50 Retention, export and account deletion** — Requires T39, T42, T17.
  - **Change** — `privacy/requests`, deletion worker, profile request UI and retention schedule. Cover files, learning data, search, vendors, backups and finance records under a documented lawful hold.
  - **Verify** — With a seeded learner, verify identity, export, withdraw and delete. Retry an interrupted job. Restore a backup and replay the deletion register before reopening access. Repeat for new data stores as added.
  - **Security and performance** — Separate restricted retained invoices from the user profile. Set retention periods with counsel and log completion without recreating deleted PII.
  - [ ] **Task 128** Map retention and build verified privacy requests. **Check** — A seeded learner can submit a request and a different learner cannot authorize or read it. Each data store has an owner and retention rule.
  - [ ] **Task 129** Export a learner's data. **Check** — An authorized export contains the fixture's records and excludes another learner's records and restricted staff information.
  - [ ] **Task 130** Erase or restrict records under the approved schedule. **Check** — An interrupted deletion resumes across files, learning data and vendors, while required invoices remain restricted and traceable.
  - [ ] **Task 131** Rehearse deletion after backup restore. **Check** — Restore an older fixture into isolation and replay the deletion register before reads reopen. The erased profile stays inaccessible.

- [ ] **T48 Production promotion and rollback** — Requires T25, T26, T05.
  - **Change** — `infra/terraform` production deployment and `.github/workflows` release job. Promote a tested image, run backward-compatible migrations and expose cohort flags with kill switches.
  - **Verify** — Rehearse a failed deploy in staging with the previous app running against the expanded schema. Roll back traffic and safely resume jobs. Provision isolated production and smoke-test with synthetic data before pilot.
  - **Security and performance** — Restrict deploy identity, rotate a test secret, verify alarms and budgets, and retain a known-good artifact.
  - [ ] **Task 132** Promote the tested image by digest. **Check** — A release job selects the digest already verified in staging and runs with scoped deployment credentials.
  - [ ] **Task 133** Rehearse a migration with app rollback. **Check** — The previous app reads the expanded schema, rollback restores service and workers resume without duplicate effects.
  - [ ] **Task 134** Add cohort exposure and checkout kill switches. **Check** — A staging operator can pause new orders while existing students can still access their lessons.
  - [ ] **Task 135** Prepare isolated production for the pilot. **Check** — With the authorized release setup, smoke-test synthetic traffic, rotate a test secret and verify alarms, budgets and the stored rollback digest.

- [ ] **T27 Security, privacy and launch sign-off** — Requires T50, T48, T47, T16, T54.
  - **Change** — Release record covering threat models, OWASP review, incident/breach response, age/consent decisions, support contacts, privacy notice, terms, cancellation/refund policy and tax/provider review.
  - **Verify** — Exercise a cross-account denial, deletion request, urgent staff revocation and incident notification drill. Confirm the advisor-reviewed policy matches checkout, onboarding and refund behavior. Record evidence and owners for findings.
  - **Security and performance** — Review access to production, third-party processing, redaction, dependencies and remediation. Apply this review again when a new feature changes risk.
  - [ ] **Task 136** Review launch threat models and authorization evidence. **Check** — Identity, money, uploads and access have named owners and a cross-account denial and staff revocation are reproduced in staging.
  - [ ] **Task 137** Check published terms against product behavior. **Check** — The professional review covers the actual onboarding, consent, refund, tax and deletion flows and records outstanding findings.
  - [ ] **Task 138** Run an incident and privacy request drill. **Check** — Responders trace a synthetic incident, rehearse notification routing and complete one verified deletion request.
  - [ ] **Task 139** Record the launch review outcome. **Check** — Release owners record evidence, resolved blockers and disposition of open findings for the proposed pilot scope.

- [ ] **T28 Paid web pilot** — Requires T27, T17, T14, T26, T48.
  - **Change** — Domain/DNS, TLS, consent-aware analytics, cohort flag, support rota and pilot runbook. Enable the batch only after all features advertised in it pass their gates.
  - **Verify** — From a phone, register, buy, play, resume, download notes and find help. Rehearse pending payment and refund. Measure pilot traffic and hold expansion if thresholds or reconciliation fail. Repeat T26 restore with paid-order fixtures and reconcile recovered orders.
  - **Security and performance** — Review error rate, payment/access lag and support cases daily. Name the person able to pause checkout while preserving existing students' access.
  - [ ] **Task 140** Configure pilot domain, TLS and consent-aware analytics. **Check** — The production hostname serves the expected certificate and optional analytics respect the tested consent states.
  - [ ] **Task 141** Rehearse the pilot journey on a phone. **Check** — With the approved fixture, register, pay, open a lecture, resume it, download notes and reach support from the order.
  - [ ] **Task 142** Rehearse payment recovery before opening the cohort. **Check** — Exercise pending payment and refund, restore paid-order fixtures in isolation, and reconcile the recovered orders.
  - [ ] **Task 143** Open the approved pilot cohort. **Check** — Record the feature gates, named support rota, first observation window and measured go/hold decision before expanding.

## 4 · Run a fair exam under load

- [ ] **T18 Question bank** — Requires T43, T49, T07.
  - **Change** — `assessments/questions` and teacher editor for LaTeX, images, sections, answer options, marks and negative marking. Support reviewed corrections.
  - **Verify** — Create, preview and revise a bilingual question with an image and a fractional penalty. Validate malformed options, inaccessible images and edits outside the teacher's batch.
  - **Security and performance** — Sanitize rich text and math rendering. Keep answer keys in a restricted response model.
  - [ ] **Task 144** Build the question and option model. **Check** — A bilingual fixture retains its section, valid option set and fractional negative marking, while invalid options fail validation.
  - [ ] **Task 145** Build the rich question editor and preview. **Check** — The assigned teacher previews LaTeX and an approved image with accessible text. Unsafe markup is rendered safely.
  - [ ] **Task 146** Version reviewed question corrections. **Check** — A revision preserves the previous question version, and a teacher from a different batch cannot revise it.

- [ ] **T51 Exam scheduling and paper versions** — Requires T18, T37.
  - **Change** — `assessments/papers` and admin scheduler. Freeze question versions, order/variants, scoring, attempt limits, start/end, accommodation and result-release rules.
  - **Verify** — Schedule overlapping batches, edit a source question after release and start at the exact boundary using a test clock. The assigned paper and authorized extra time stay reproducible.
  - **Security and performance** — Authorize preview separately. Only cache student-safe paper data with release and entitlement checks. Protect answer keys until solution release.
  - [ ] **Task 147** Freeze a paper and its marking rules. **Check** — A later bank edit leaves the assigned paper, ordering/variant and score rules reproducible.
  - [ ] **Task 148** Configure exam windows, attempt limits and accommodations. **Check** — A test clock verifies exact opening/closing times, overlapping batches and a learner's extra time.
  - [ ] **Task 149** Separate student delivery from private keys and solutions. **Check** — Preview privileges, pre-release access and published solutions have distinct responses, including when the paper is cached.

- [ ] **T52 Attempt, autosave and submission API** — Requires T51, T38.
  - **Change** — `assessments/attempts` and attempt/answer migrations. Use server deadlines, one permitted active attempt, save sequence numbers, durable acknowledgments, idempotent final submit and automatic finalization on timeout. The proposed deadline rule accepts changes received by the server before the cutoff, then finalizes the latest durably committed answers, even if the device missed a reply.
  - **Verify** — Exercise two devices, crossed save/submit requests, lost acknowledgment, stale edits and worker restart. The submission receipt references one frozen answer set. Apply a published deadline/reconnect rule to unsynced edits.
  - **Security and performance** — Keep acknowledged answers in PostgreSQL. Bound autosave frequency, per-attempt locks and payload size. Recheck learner, exam and attempt ownership.
  - [ ] **Task 150** Create an authorized attempt with a server deadline. **Check** — Two simultaneous device starts obey the configured attempt limit and one authorized paper assignment is returned.
  - [ ] **Task 151** Persist versioned answer saves and acknowledgments. **Check** — Drop an acknowledgment and replay the batch. Newer answers survive stale retries and every confirmed save is durable.
  - [ ] **Task 152** Finalize attempts and issue stable receipts. **Check** — Race save against two submits. A single receipt identifies the frozen answer set and later saves cannot alter it.
  - [ ] **Task 153** Finalize expired attempts automatically. **Check** — Restart a worker across the cutoff, including an accommodated attempt. The accepted answer version follows the published server deadline rule.

- [ ] **T19 Web test player** — Requires T52, T09, T08.
  - **Change** — Web test player with timer, local draft, batched sync, save status, resume, final confirmation and receipt.
  - **Verify** — Disconnect, reload during a timed test, change device clock and reconnect near or after deadline. Show which answers reached the server. Test keyboard-only navigation, math and images.
  - **Security and performance** — Namespace drafts by user/attempt and purge on logout or final acknowledgment. Jitter client flushes to reduce synchronized writes.
  - [ ] **Task 154** Render the assigned paper and server-based timer. **Check** — Sections, math and images work with keyboard navigation and changing the device clock cannot extend the attempt.
  - [ ] **Task 155** Persist a scoped local draft. **Check** — Disconnect and refresh to recover the correct learner's answers, then sign out and verify another learner cannot see them.
  - [ ] **Task 156** Sync drafts and report saved state. **Check** — A dropped acknowledgment and a late reconnect show which answers the server accepted, with bounded retries.
  - [ ] **Task 157** Build final confirmation and receipt view. **Check** — Submit online and near deadline, retry the action and retrieve the same server receipt after reopening the page.

- [ ] **T20 Evaluation worker** — Requires T52, T38.
  - **Change** — `assessments/grading` and worker. Score the frozen paper and submission, store versioned per-question results and expose pending/ready states.
  - **Verify** — Use golden papers with negative/fractional marks, skipped answers and zero scores. Replay jobs, crash after commit and verify the same score and one grade version.
  - **Security and performance** — Keep scoring server-side. Bound parallelism against available DB connections and track oldest ungraded submission.
  - [ ] **Task 158** Implement deterministic scoring for a frozen paper. **Check** — Golden fixtures cover skipped, wrong, fractional, negative and zero-score cases at the agreed precision.
  - [ ] **Task 159** Persist versioned grades from a background job. **Check** — Crash after commit and retry. Exactly one grade version and its per-question breakdown exist.
  - [ ] **Task 160** Expose grading status and control worker load. **Check** — Pending becomes ready, oldest ungraded job age is observable and concurrency stays within the database budget.

- [ ] **T53 Ranks, analysis and corrections** — Requires T20, T19.
  - **Change** — `assessments/results`, results UI, Redis leaderboard and staff regrade tool. Define tie treatment, withheld results, solution release and how a corrected key creates a new published version.
  - **Verify** — Test ties, question cancellation, regrade, Redis loss and a student reading before release. Rebuild ranks from committed scores and publish a consistent version.
  - **Security and performance** — Use aliases and approved comparison groups, paginate ranks, and keep rebuilds off the submission path.
  - [ ] **Task 161** Define ranking and tie rules. **Check** — A known cohort with ties and withheld results has the expected deterministic ranks.
  - [ ] **Task 162** Publish versioned learner results and analysis. **Check** — The learner sees only authorized results and solutions appear at the scheduled release time.
  - [ ] **Task 163** Build and rebuild the paginated leaderboard. **Check** — Delete the test cache, rebuild it from committed scores and compare aliases, ranks and privacy boundaries.
  - [ ] **Task 164** Implement authorized regrading. **Check** — Cancel a question or correct a key, then publish a consistent replacement version with a traceable prior result.

- [ ] **T21 Exam load and recovery rehearsal** — Requires T19, T53, T25, T26.
  - **Change** — `tests/load` k6 scenarios, synthetic datasets and a capacity report. Run simultaneous starts, staggered autosaves, reconnect bursts, deadline submissions and result reads at the forecast cohort size.
  - **Verify** — Measure p95/p99 latency, errors, pool saturation, queue age and grading time against T36 targets. Compare receipts and acknowledged answers to final records after a worker outage. Record proven cohort limit and stop/rollback conditions. Repeat T26 restore with exam fixtures before the first advertised test.
  - **Security and performance** — Use isolated staging, stub paid providers, cap spend and protect production. Complete T59 before advertising a 100k simultaneous start.
  - [ ] **Task 165** Build the pilot exam load scenarios. **Check** — Seed distinct synthetic candidates and run start, autosave, reconnect, deadline and results traffic without contacting paid providers.
  - [ ] **Task 166** Run the forecast cohort rehearsal. **Check** — Capture p95/p99, errors, pool saturation, queue age and time to grade alongside T36 targets and actual load-generator capacity.
  - [ ] **Task 167** Exercise worker interruption and restore. **Check** — Compare receipts and accepted answers after restart. Repeat the database restore with exam fixtures and record the affected-attempt recovery outcome.
  - [ ] **Task 168** Record the supported cohort and stop conditions. **Check** — The capacity report names the tested environment, proven limit, unresolved bottleneck, exam-day owner and rollback threshold.

## 5 · Live teaching, student support and engagement

- [ ] **T45 Reporting and moderation** — Requires T07, T54, T49.
  - **Change** — `moderation` and staff queue for chat/doubt reports, muting, blocking, hiding attachments, escalation and review. Add a student-visible help route and a moderator rota.
  - **Verify** — Run a synthetic report end to end, hide a flagged item, review it and verify a removed staff member loses access. Check that the reporter's identity stays restricted.
  - **Security and performance** — Default contact to batch-scoped conversations. Restrict student-to-student private contact and keep personal numbers off rosters and reports.
  - [ ] **Task 169** Add student reporting and help entry points. **Check** — A synthetic batch user can report a target and receive a reference while other students cannot see the reporter's identity.
  - [ ] **Task 170** Build the staff review queue and moderation actions. **Check** — An authorized moderator can mute, block or hide a fixture attachment with a recorded reason.
  - [ ] **Task 171** Verify escalation and removal of staff access. **Check** — Send a synthetic case through review and handoff, then remove a staff assignment and verify access ends. Record rota and contact boundaries.

- [ ] **T22 Live classroom** — Requires T43, T37, T45, T25.
  - **Change** — `live`, 100ms adapter and web classroom. Schedule/reschedule/cancel classes, issue scoped join credentials, assign teacher/viewer roles, enable moderated chat and polls, with available captioning or accessible alternatives.
  - **Verify** — Two assigned teachers and an enrolled student join a test room. Check early/late joins, wrong batch, a dropped connection, a cancelled class and provider unavailability. Test host controls, a poll and reporting.
  - **Security and performance** — Reserve interactive seats and stream capacity against the forecast. Limit chat rates, minimize roster data and prevent students from granting host privileges.
  - [ ] **Task 172** Build class scheduling and status views. **Check** — A student sees the right batch and timezone, and reschedule/cancel changes are reflected in the class view.
  - [ ] **Task 173** Issue scoped 100ms room credentials. **Check** — Assigned teachers join as hosts, an eligible learner joins as a viewer, and a wrong-batch or early join follows the configured policy.
  - [ ] **Task 174** Build the live room and reconnect experience. **Check** — In a test room, simulate host loss, student reconnect and provider outage. Verify the accessible viewing or caption option.
  - [ ] **Task 175** Connect chat moderation and polls. **Check** — A teacher can open a poll, a student can respond and report chat, and viewer controls cannot elevate privileges.
  - [ ] **Task 176** Rehearse the forecast live class. **Check** — Record capacity/quota evidence, timing and the communicated fallback with two assigned teachers and a representative student view.

- [ ] **T57 Attendance and class replay** — Requires T22, T15, T38.
  - **Change** — `live/attendance`, recording ingest worker and teacher review screen. Merge reconnects into attendance intervals and stage a recording as a draft lecture.
  - **Verify** — Replay duplicate and delayed join/leave events plus a failed recording. Attendance never exceeds session duration. A recording becomes visible only after processing, review and publication.
  - **Security and performance** — Disclose recording, authorize access to attendance and recordings, and alert staff on missing replay assets.
  - [ ] **Task 177** Compute attendance from room events. **Check** — Duplicate or delayed joins/leaves merge into intervals capped by the session duration.
  - [ ] **Task 178** Ingest finished recordings as private drafts. **Check** — Replay a callback and simulate recording failure. One draft or a visible staff failure is produced.
  - [ ] **Task 179** Review and publish class replays. **Check** — A teacher reviews the processed asset before learner access, and attendance and recording links stay scoped to the batch.

- [ ] **T23 Doubts and teacher replies** — Requires T43, T45, T49, T37.
  - **Change** — `doubts` and web student/teacher inbox for text/images, assignment, replies, closure and reopening.
  - **Verify** — Follow a text/image doubt through report, reply and closure. Duplicate submission creates one thread, and a teacher from another batch cannot read it.
  - **Security and performance** — Use private approved files, safe text rendering, rate limits, pagination and moderation actions.
  - [ ] **Task 180** Create a scoped text or image doubt. **Check** — Text and approved private attachments work and a repeated submission creates one thread.
  - [ ] **Task 181** Build teacher assignment, reply and state changes. **Check** — The assigned teacher replies, closes and reopens a case. Another batch's teacher cannot read the thread.
  - [ ] **Task 182** Connect student inbox and moderation. **Check** — A learner can page through their doubts, see a reply and report it through the existing review queue.

- [ ] **T24 Notifications** — Requires T22, T23, T38, T39.
  - **Change** — `notifications` and preferences UI for in-app, email and FCM push. Implement quiet hours, verified destinations, device-token removal and reminder cancellation.
  - **Verify** — Move or cancel a class after scheduling its reminder. Test duplicate events, provider outage, opt-out, timezone boundaries and sign-out on a shared device.
  - **Security and performance** — Recheck schedule and preferences at send time. Redact lock-screen text, cap retries and isolate delivery workers.
  - [ ] **Task 183** Store channel preferences and device destinations. **Check** — Unverified destinations are excluded and logout removes the shared device's delivery token.
  - [ ] **Task 184** Deliver deduplicated in-app notifications. **Check** — A repeated domain event yields one learner notification and all inbox reads are scoped to the learner.
  - [ ] **Task 185** Implement email delivery and recovery. **Check** — A verified test inbox receives a permitted message and a provider outage results in bounded retry.
  - [ ] **Task 186** Implement FCM push delivery. **Check** — A test receiver gets a redacted notification and a rejected device token is retired.
  - [ ] **Task 187** Schedule and cancel class reminders. **Check** — Shift a class, cross a quiet-hour boundary and opt out before send. Only the currently eligible reminder is delivered.

- [ ] **T44 Teacher and admin reports** — Requires T57, T53, T47, T23, T17.
  - **Change** — `reports` and web dashboards for assigned batches, attendance, completion, test performance, unresolved doubts and finance exceptions. Offer restricted, expiring exports.
  - **Verify** — Compare report totals to a small known dataset. Verify filters, two-teacher batches, changed assignments, and finance/support/teacher export permissions.
  - **Security and performance** — Batch heavy queries, monitor plans, mask student identifiers and audit exports.
  - [ ] **Task 188** Build the assigned-teacher report. **Check** — Attendance, completion, scores and unresolved doubts match a known two-teacher dataset and a changed assignment removes access.
  - [ ] **Task 189** Build the admin and finance views. **Check** — Filter by batch and verify educational totals and restricted finance exceptions against source records.
  - [ ] **Task 190** Generate restricted report exports. **Check** — A paginated large fixture exports off the request path, permissions are checked, the link expires and the export is audited.

- [ ] **T46 Streaks and certificates** — Requires T17, T43, T37.
  - **Change** — `learning/achievements` and student dashboard. Configure qualifying activity, timezone, completion rule and certificate issuance/revocation.
  - **Verify** — Cross midnight in the course timezone, replay progress, reissue a corrected name and revoke a certificate. A qualifying completion creates one active certificate.
  - **Security and performance** — Rate-limit verification and disclose minimal information. Process awards asynchronously.
  - [ ] **Task 191** Implement configurable learning streaks. **Check** — Duplicate activity and a course-timezone midnight transition produce the expected streak on the learner dashboard.
  - [ ] **Task 192** Award certificates on qualifying completion. **Check** — An eligible learner gets one certificate even when the completion event is replayed.
  - [ ] **Task 193** Support reissue, revocation and verification. **Check** — Correct a name, revoke the old certificate and check that verification returns only the approved fields and current status.

## 6 · Android, iOS and Windows

- [ ] **T29 Expo app foundation** — Requires T28, T08.
  - **Change** — `apps/mobile` with navigation, shared API types, native development builds, consent and device sessions. Support deep links back to batch and lesson screens.
  - **Verify** — On physical Android and iOS devices test login, secure refresh, logout, shared-device cleanup and an older supported client's API contract.
  - **Security and performance** — Store refresh credentials in OS-backed secure storage. Measure cold start on the minimum supported device.
  - [ ] **Task 194** Create the Expo app and shared API client. **Check** — Native development builds launch and navigate on the supported Android and iOS targets using the versioned API.
  - [ ] **Task 195** Implement mobile login, consent and secure sessions. **Check** — Protected screens require the right consent state and refresh credentials use OS-backed storage.
  - [ ] **Task 196** Handle deep links, logout and older clients. **Check** — On physical devices follow batch/lesson links, sign out on a shared phone and verify the supported older API contract still works.

- [ ] **T30 Android catalog and purchase** — Requires T29, T56, T47.
  - **Change** — Mobile Android catalog, checkout and server billing adapter. Record the permitted flow for the target storefront and offering, receipt validation and support/refund ownership.
  - **Verify** — Sandbox-test purchase, pending, restore/reinstall, duplicate notification, refund and an existing web entitlement. Confirm correct access across devices for the same learner.
  - **Security and performance** — Validate purchases server-side, bind store identities to learner accounts and prevent duplicate grants. Use the approved storefront flow.
  - [ ] **Task 197** Record the Android purchase route for the launch storefront. **Check** — Record the applicable flow, SKU mapping, seller/support owner and how a prior web purchase is recognized.
  - [ ] **Task 198** Build the Android catalog and purchase UI. **Check** — The test user sees the right batch, pending purchase state and existing-access state.
  - [ ] **Task 199** Validate Android transactions on the server. **Check** — A sandbox receipt grants the mapped learner access and a repeated notification is deduplicated.
  - [ ] **Task 200** Verify Android restore and refund. **Check** — Reinstall and restore, then refund the test purchase and compare access on Android and web.

- [ ] **T58 iOS purchases and restore** — Requires T29, T56, T47.
  - **Change** — iOS catalog/purchase UI and commerce adapter. Record App Store rules for the launch storefront and digital batch type, including previously purchased access.
  - **Verify** — Use the store sandbox to verify the chosen flow, restore, revocation/refund and prior web purchase. Confirm the user sees the seller/support route for the transaction.
  - **Security and performance** — Validate store transactions on the server and deduplicate notifications. Scope keys separately for test and production.
  - [ ] **Task 201** Record the iOS storefront decision and product mapping. **Check** — The chosen permitted sale or prior-purchase route and support owner are recorded for each launch product.
  - [ ] **Task 202** Build the iOS purchase or existing-access screen. **Check** — A sandbox learner sees the route allowed for that offer and a prior web buyer sees their access.
  - [ ] **Task 203** Wire iOS transaction verification for the selected route. **Check** — Where the route sells in-app, a verified receipt grants access once. For consumption-only access, a protected entitlement read grants the existing buyer access and rejects a nonbuyer.
  - [ ] **Task 204** Verify iOS restore and revocation. **Check** — Reinstall and recover access using the selected flow, apply a refund or revocation at the selling channel, and compare entitlement across devices.

- [ ] **T31 Mobile DRM and offline lessons** — Requires T29, T15, T37.
  - **Change** — Mobile video integration and native build configuration. Record a device/OS/SDK support matrix and prove streaming and offline licensing independently on each promised platform.
  - **Verify** — On representative physical devices test protected playback, interrupted download, local storage full, logout and offline license expiry after refund. Offer streaming where offline support is unverified.
  - **Security and performance** — Use vendor-managed encrypted assets and bounded offline licenses. State the maximum offline revocation delay in the access policy.
  - [ ] **Task 205** Prove protected streaming on Android. **Check** — Record SDK, OS and physical device, and play an entitled lesson with protected output and a denied expired grant.
  - [ ] **Task 206** Prove protected streaming on iOS. **Check** — Record the corresponding physical-device result and the supported SDK/OS combination.
  - [ ] **Task 207** Implement downloads on verified offline targets. **Check** — Encrypted downloads survive interruption, show useful storage-full feedback and can be removed. Unsupported targets show the streaming route.
  - [ ] **Task 208** Enforce offline license lifetime and logout. **Check** — After a refund test playback before and after license expiry on each supported offline target, and verify shared-device cleanup.

- [ ] **T55 Native assessments and push** — Requires T29, T19, T52, T24.
  - **Change** — Mobile test player, push registration and deep links. Reuse the versioned attempt protocol, consent and preference services.
  - **Verify** — Background or kill the app mid-test, resume offline, reconnect near deadline and open a class reminder as another logged-in user. Compare the receipt with the server record.
  - **Security and performance** — Isolate drafts by learner, clear tokens on logout and coalesce sync to conserve battery and bandwidth.
  - [ ] **Task 209** Implement the native exam player and draft recovery. **Check** — Kill/background the app mid-test and recover the right learner's draft and server-based time window.
  - [ ] **Task 210** Connect answer sync, final submit and receipts. **Check** — Reconnect near the deadline and compare the native submission receipt and accepted answers to the server record.
  - [ ] **Task 211** Register push and validate deep links. **Check** — A class reminder opens the authorized class, and switching accounts cannot expose the previous learner's reminder or drafts.

- [ ] **T32 Mobile releases** — Requires T30, T58, T31, T55.
  - **Change** — Mobile release profiles, signing, staged distribution, store listings and incident runbook. Stage Android first, then iOS after its own checks pass.
  - **Verify** — For each store, test a signed install and upgrade, purchase/access, video, exam and deletion request. Verify accessibility, privacy declarations and a halt-rollout drill.
  - **Security and performance** — Protect signing keys and retain backward-compatible APIs for installed versions. Track crashes by version.
  - [ ] **Task 212** Prepare signed builds and release listings. **Check** — Both channels have scoped signing, accurate privacy declarations, a feature/support matrix and a staged release configuration.
  - [ ] **Task 213** Run Android release acceptance. **Check** — A signed install and upgrade pass purchase/access, video, assessment, accessibility and deletion checks on a supported device.
  - [ ] **Task 214** Stage the Android release and rehearse a halt. **Check** — Record rollout status, crash signals by version and a tested halt procedure for the release owner.
  - [ ] **Task 215** Run iOS release acceptance. **Check** — A signed install and upgrade pass the same journeys on a supported iPhone with its verified billing and playback options.
  - [ ] **Task 216** Stage the iOS release and rehearse a halt. **Check** — Record the store rollout, version health and release-owner actions for stopping further exposure.

- [ ] **T33 Windows app** — Requires T28, T15, T37.
  - **Change** — `apps/desktop`, decision record and signed installer/updater. First prove protected playback on a clean supported Windows machine using candidate Tauri/Electron builds. Check DRM licensing, including castLabs if considered.
  - **Verify** — Prototype gate precedes packaging. For a supported choice, test install, update, failed update, entitlement expiry and playback. If no licensed choice qualifies, record the supported web route and leave native delivery pending.
  - **Security and performance** — Restrict shell privileges and navigation, sign releases and measure install/update size.
  - [ ] **Task 217** Evaluate Windows playback candidates. **Check** — For each viable shell record DRM licensing and clean-machine protected playback results, then record the supported choice or web fallback.
  - [ ] **Task 218** Build the Windows client for the qualified shell. **Check** — An entitled lesson plays through the signed-in client, expiry prevents new credentials and shell navigation is restricted.
  - [ ] **Task 219** Package and verify Windows updates. **Check** — On a clean supported machine install the signed release, apply an update and recover from a failed update. Record size and outcome.

## 7 · Capacity and optional products

- [ ] **T59 100,000 simultaneous exam starts** — Requires T21, T53, T26.
  - **Change** — Extend `tests/load` and the capacity report with a production-equivalent topology, sized data, a precise start window and synchronized deadline. Budget and isolate the rehearsal.
  - **Verify** — Ramp to 100k distinct candidates within the agreed window. Include autosaves, disconnect/reconnect and final submissions. Compare receipts, scores and ranks to expected totals. Record environment, generator headroom, latency, errors, cost and repeatability.
  - **Security and performance** — Pre-warm only release-safe data, monitor pool/queue limits, use provider fakes for dependency load and stop at defined thresholds. Publish only the concurrency actually achieved.
  - [ ] **Task 220** Define and budget the 100k rehearsal. **Check** — Record topology, distinct candidate count, start window, deadline burst, provider isolation, stop thresholds and expected costs.
  - [ ] **Task 221** Qualify the load generators and ramp in stages. **Check** — Each ramp stage records generated versus accepted load and enough generator headroom to interpret the next stage.
  - [ ] **Task 222** Run the synchronized exam workload. **Check** — Record actual distinct starts inside the agreed window plus autosaves, reconnects, final submissions and resource saturation.
  - [ ] **Task 223** Verify correctness and repeatability. **Check** — Compare receipts, scores and ranks with expected totals and publish the measured concurrency, error rates, repeat run and cost in the report.

- [ ] **T34 Evidence-led infrastructure scaling** — Requires T21, T26.
  - **Change** — `infra` and an architecture decision. Use observed bottlenecks to evaluate ECS tuning, cache changes, replicas/Aurora, worker isolation or a service split. Document EKS/Helm/HPA as an option when staffing and operational benefits justify it.
  - **Verify** — Reproduce the bottleneck and compare a candidate at the same load, cost and recovery target. Record a rollback plan or a measured decision to retain current infrastructure. Re-run T59 before making a 100k claim after topology changes.
  - **Security and performance** — Keep authoritative reads for payment, entitlement and attempt writes on a consistent path. Shift one component at a time.
  - [ ] **Task 224** Reproduce the limiting workload. **Check** — A named metric and repeatable scenario identify the first saturated resource at the recorded cost.
  - [ ] **Task 225** Trial one targeted infrastructure change. **Check** — Compare baseline and candidate at the same load and recovery objectives, including consistency of critical reads and rollback behavior.
  - [ ] **Task 226** Record the infrastructure decision. **Check** — Keep or change the current deployment based on measured benefit and team capacity. Identify when the large-scale rehearsal needs repeating.

- [ ] **T60 Recurring subscriptions if introduced** — Requires T41, T47, T37.
  - **Change** — `commerce/subscriptions` and billing UI. Confirm product and mandate/provider requirements before enabling recurring charges. Define renewal, grace, cancellation, expiry and notification rules.
  - **Verify** — Test paid renewal, failed collection, cancellation at term, duplicate renewal and late recovery. A second valid grant remains usable. Check the active channel's store rules for native subscriptions.
  - **Security and performance** — Authorize changes, keep mandate references private, deduplicate collections and reconcile every cycle.
  - [ ] **Task 227** Define the approved recurring offer and lifecycle. **Check** — Record renewal, failed collection, grace, cancellation and expiry examples plus applicable provider/store requirements before activation.
  - [ ] **Task 228** Implement authorized mandate/subscription changes. **Check** — A learner can manage only their own subscription and cancellation at term preserves access through the paid period.
  - [ ] **Task 229** Process renewals, failure and late recovery. **Check** — Duplicate collections yield one renewal and a late recovery applies the correct dates while another valid grant is preserved.
  - [ ] **Task 230** Reconcile and display each cycle. **Check** — Charges, notifications and learner-visible status agree with the provider fixture after success, failure and cancellation.

- [ ] **T35 AI-assisted doubts if approved** — Requires T23, T45, T39, T26.
  - **Change** — `doubts/assistant` behind a cohort flag. Use an adapter for the proposed Claude provider, approved course material, teacher escalation and a per-student cost limit.
  - **Verify** — Evaluate a teacher-reviewed set of correct, ambiguous and inappropriate queries. Check privacy redaction, provider outage and teacher override. Release only after agreed accuracy, age-safety and spend thresholds pass.
  - **Security and performance** — Minimize vendor data, protect private course material, rate-limit requests and keep the human doubt queue available.
  - [ ] **Task 231** Define the approved subject scope and evaluation set. **Check** — Teachers label correct, ambiguous and inappropriate examples and record release thresholds for accuracy, safety and spend.
  - [ ] **Task 232** Build the provider adapter with approved course material. **Check** — A synthetic query uses only authorized content, redacts learner details and respects the per-student usage cap.
  - [ ] **Task 233** Route uncertain or failed answers to teachers. **Check** — A low-confidence case, provider outage or teacher override leaves the learner with a traceable human review path.
  - [ ] **Task 234** Evaluate the flagged cohort release. **Check** — Run the teacher-reviewed set, record threshold results and verify the human queue still works with the assistant disabled.

## Release evidence and open decisions

| Before opening this experience | Evidence to record |
|---|---|
| First paid web cohort | T28 end-to-end receipt, grant, invoice, playback and refund evidence. Support can find an order without asking for banking details. The on-call owner can pause new orders and keep existing lessons available. |
| First advertised test | T21 tested cohort and full start → autosave → submit → grade → publish trace. Tell students the deadline, offline rule, last confirmed save and where to find their receipt. Record the fallback for a platform-wide interruption, including who can reschedule or void an attempt. |
| First advertised live class | T22/T57 room rehearsal at forecast audience size, including host disconnect, moderated chat, reschedule, attendance and recording failure. Obtain provider quota confirmation and rehearse the student-facing fallback. |
| Broader web rollout | Stage increases by cohort. Confirm support backlog, reconciliation age, restore results and error/latency thresholds from the previous cohort. Recheck privacy, moderation and deletion coverage for every newly enabled module. |
| Native or large-scale release | Keep separate evidence for each store, supported device/offline mode and simultaneous exam size. A successful run on one client or at one traffic level establishes that tested case only. |

**Sizing example for T36 and T21.** If 100,000 active students each sync once every 30 seconds, the average is about 3,333 save requests/second before retries. If that cohort starts within 10 seconds, starts alone average 10,000 requests/second over that window. Neither figure includes asset traffic or the deadline burst. Measure the API, database, CDN, workers, test generators and external quota limits separately. The same report should show how much a smaller paid cohort costs to serve.

**Candidate pilot targets for T36 to ratify.** Acknowledge at least 99.9% of valid exam saves within 2 seconds at the planned load, lose zero acknowledged answers during a worker restart, and alert if a verified capture lacks access for 5 minutes. As an initial regional recovery objective, test a 15-minute maximum data-loss window (RPO) and 4-hour maximum restoration time (RTO) against cost and business impact. A disaster-restore window can roll back recent writes. Reconcile provider payments after restoration and record how affected exam attempts are identified and resolved before releasing results. These numbers are proposed acceptance targets. Record measured values and dates at T21/T26.

## Accounts and external checks

| Needed by | Owner or evidence |
|---|---|
| T01/T05 | GitHub repository `anksindia/InfiniPrep` (created; already set as `origin`). Task 007 uses it for the first commit and push. Branch protection and CI access by T05. |
| T25/T26 | Academy-owned AWS staging account, production isolation, budgets and access to monitoring. DNS control before T28. |
| T06/T39 | MSG91 test access and applicable DLT sender/template arrangements before real SMS. Confirm guardian workflow and retention decisions with qualified Indian privacy counsel. Use synthetic profiles in development. |
| T13/T41/T42 | Academy merchant onboarding/KYC, Razorpay test keys and webhooks. Finance owner and Indian chartered accountant confirm applicable GST treatment, invoice series/fields, credit notes, reconciliation and record retention before live sales. |
| T15/T22 | VdoCipher test media and 100ms test rooms, account limits, recording rights and vendor processing/retention terms. Check target devices before promising playback. |
| T24/T30/T58 | Email sending domain, FCM/APNs, organization developer accounts and store test tracks/sandboxes before implementing the respective channel. |
| T33/T35 | Windows signing and DRM licensing before native distribution. Confirm model provider terms, student privacy and review ownership before enabling AI. |

India's DPDP framework has phased commencement. Record the obligations and effective dates that apply to the planned release, including children's data, any applicable parental verification, tracking restrictions, withdrawal, grievance handling, breach notification and deletion. Have counsel review the academy's role and any exemption it proposes to rely on. [MeitY commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) · [MeitY rules and notifications](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025)

Razorpay documents duplicate deliveries and out-of-order events. T56 tests both, and T47 recovers events that fail to reach the academy. Check payment-provider obligations and the academy's tax treatment with the merchant and finance owners. [Razorpay webhook guidance](https://razorpay.com/docs/webhooks/validate-test/) · [CBIC invoice and credit-note guidance](https://cbic-gst.gov.in/gst-invoice-rules.html)

Review billing eligibility for each storefront and product at implementation and submission. Validate native offline support with the selected SDK on each promised OS. Rehearse both success and failure callbacks for live recordings. [Google Play payments policy guidance](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en-IN) · [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) · [VdoCipher React Native offline SDK](https://www.vdocipher.com/docs/mobile/react-native/offline/) · [100ms recording events](https://www.100ms.live/docs/server-side/v2/how-to-guides/recordings/overview)
