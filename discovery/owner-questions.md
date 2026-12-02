# Owner Questions Backlog — Atrium Tasks & Website Discovery

**Protocol**: Maximum **7 questions per message**, P0 priority first. Every question states **why it matters**, **what changes depending on the answer**, and concrete numbered options always including **"I do not know"** with who/what can answer it.

---

## Batch 1 — Critical P0 Blockers (Asked at End of Round 1 — 7 Questions)

### Q1 [P0] — Phase 2–5 Migrations & Quarantine Gate (`CONFLICT`)
- **Fact / Conflict**: The Plan PDF (`pp. 1, 12, 15`) strictly instructs *"Do not build on the quarantined Phase 2 to 5 code until it passes its own verification"* and *"Do not apply the early-merged Phase 2 to 5 migrations."* However, `src/config/featureFlags.ts` (`isPhase2_5Enabled()`) currently defaults to `true` in dev, test, and production, while remote Staging/Production DB migration status could not be checked from this container (`closure/r0-reality-check.md`, Gate 5 `NO-GO` in `verification/REPORT.md`).
- **Why it matters**: Phase 2–5 includes `crm_follow_up_tasks`, `reminder_rules`/`reminder_delivery_logs`, `btp_planning_tasks`, `rbac_role_permissions`, and `data_protection_consents`. Building Tasks/Website on tables that do not exist in Production—or duplicating engines already live in Production—would cause immediate breakage or split-brain data.
- **What changes depending on the answer**:
  - Option 1: Tasks & Website target Phase 1 baseline ONLY and keep Phase 2–5 isolated behind kill-switch until verified.
  - Option 2: Tasks/Notifications reuse or link cleanly with `crm_follow_up_tasks`, `reminder_*`, `rbac_role_permissions`, and `data_protection_consents`.
  - Option 3: We pause Tasks/Website build migrations until Round 2 `infra-sql.sql` verifies Staging/Production DB state.
- **Options**:
  1. Phase 2–5 migrations ARE already applied and verified in Production; Tasks & Website may integrate with them.
  2. Phase 2–5 are NOT applied / NOT trusted yet in Production; treat Phase 2–5 as quarantined and build Tasks & Website independently on the verified Phase 1 baseline.
  3. Hold feature migrations until we run a read-only check on Staging and Production DB first (via Round 2 `infra-sql.sql`).
  4. I do not know *(Check via Supabase Dashboard SQL Editor / Deployment Lead & Git history of `supabase db push`).*

### Q2 [P0] — Staff Identity, Auth Accounts & Shared-Device PIN Model (`CONFLICT`)
- **Fact / Conflict**: `staffService.createStaff` writes staff rows + 4-digit PIN hash (`set_staff_pin`), but **never creates Supabase `auth.users` or populates `staff.auth_user_id`**. Shared counters switch staff via PIN (`verify_staff_pin`) without changing `auth.uid()`, while SQL RLS helpers (`get_auth_staff_id()`, `can_access_branch()`) identify the user strictly by `auth_user_id = auth.uid()`.
- **Why it matters**: You cannot enforce "each technician sees/updates only their assigned tasks" at the Postgres RLS layer, nor send personal Web Push notifications or email digests, if non-owner staff have no `auth.users` account and share one Owner login on a counter tablet.
- **What changes depending on the answer**:
  - Option 1 requires building a staff invite/claim-account flow (`auth_user_id` linking) in Phase T0 before per-user RLS/push works.
  - Option 2 scopes Task RLS by branch/role + `acting_staff_id` session audit while limiting personal notifications to staff who have verified email/phone/login.
  - Option 3 keeps branch-wide shared task board only for PIN staff until individual logins roll out.
- **Options**:
  1. Most non-owner staff WILL receive individual Atrium logins (email/phone OTP or password) and use personal phones/browsers.
  2. Most staff share a branch terminal with 4-digit PIN/RFID only (only Owner/Managers have full logins).
  3. Mixed: Managers/Doctors/Agents use personal logins; floor/counter staff share PIN terminals.
  4. I do not know *(Verify with pilot customers / product operations on how counter vs office staff log in today).*

### Q3 [P0] — Production Hosting, Domain Routing & Subdomain/Custom-Domain Architecture
- **Fact / Gap**: `server.ts` is an Express + Vite SPA server returning `index.html` for `GET *`, with no SSR HTML renderer, no `/site/:slug`, no OpenGraph meta injection, and no wildcard subdomain/SSL provisioning.
- **Why it matters**: Public business websites need fast first-paint, social share previews (WhatsApp/Facebook OpenGraph tags), SEO (`robots.txt`, `sitemap.xml`), and clean routing (`slug.atrium.dz` vs `atrium.dz/s/slug` vs `businessdomain.dz`) without colliding with `/?verify=ATR:V1:...`.
- **What changes depending on the answer**: Determines whether public websites render via Node/Express SSR middleware, Cloudflare Workers/Pages + Supabase Edge, or Vercel/Reverse Proxy, and whether wildcard/custom-domain TLS (`Cloudflare for SaaS` or Caddy/Nginx) is needed in W0 vs deferred to W3.
- **Options**:
  1. Path URLs only for launch (`app-domain/s/{slug}`), served by Express (`server.ts`) / current host, adding subdomains & custom domains later.
  2. Wildcard subdomains (`{slug}.atrium.dz`) from W0 (plus custom domains later), hosted on VPS/Cloudflare/Vercel (specify if known).
  3. Custom domains + subdomains from W0 using Cloudflare for SaaS / reverse proxy.
  4. I do not know *(Verify with DevOps / hosting account holder: current host of `atriumwebapp`, DNS registrar for `atrium.dz`, and Cloudflare availability).*

### Q4 [P0] — Supabase Project Tier, Extensions & Edge Quotas
- **Fact / Gap**: Repo migrations only enable `uuid-ossp`, `pgcrypto`, and `btree_gist`. `pg_cron`, `pg_net`, `pgmq`, `supabase_vault`, and `supabase/functions/` do not exist in the codebase, and Supabase tier/quotas cannot be inspected locally.
- **Why it matters**: Recurring task scheduling, overdue escalation, notification outbox workers, and Edge caching/SSR depend directly on whether `pg_cron`/`pg_net`/`pgmq`/Edge Functions are supported on your active Supabase plan without hitting Free/Pro limits.
- **What changes depending on the answer**:
  - Pro+ with `pg_cron` + `pg_net` + Edge Functions -> DB-scheduled outbox + Edge workers (Plan §4/§5 design).
  - Free tier or extension restrictions -> Move scheduled outbox/cron jobs and public SSR/API into Express `server.ts` (or external worker) to avoid silent failures.
- **Options**:
  1. Supabase Pro (or Team/Enterprise) with `pg_cron`, `pg_net`, Edge Functions, and Realtime enabled.
  2. Supabase Free tier (or uncertain extension limits — minimize Edge/Cron dependencies and run workers in Node/Express).
  3. Self-hosted / custom Postgres + Docker infrastructure.
  4. I do not know *(Verify in Supabase Dashboard -> Project Settings -> Billing & Database -> Extensions, or run Round 2 `infra-sql.sql`).*

### Q5 [P0] — Algerian Legal & Regulatory Gate (Law 18-07 Privacy, Law 18-05 E-Commerce & Regulated Professions)
- **Fact / Gap**: Public websites collect customer PII (`site_submissions`: name, phone, email, request notes) and optionally publish prices/bookings for `medical_clinic` (CNOM), `legal_accounting` (Barreau/Notaires/CPA), `real_estate`, `pos_inventory`, etc. No legal review or regulatory policy exists in the repo.
- **Why it matters**: Under Algerian Law 18-07 (personal data protection / ANPDP), Law 18-05 (e-commerce registration, `.dz` / local hosting / CNRC display / online selling rules), and professional codes (CNOM rules on medical advertising/fees; Barreau rules on lawyer solicitation), launching unrestricted public storefronts or unconsented lead forms creates compliance exposure.
- **What changes depending on the answer**:
  - Determines mandatory consent checkboxes, privacy notice & retention purge TTL on `site_submissions`.
  - Determines whether `medical_clinic` and `legal_accounting` launch as **informational directory/appointment-request only** (hiding promotions/online checkout) vs full service menus.
  - Determines mandatory merchant legal footer fields (`RC`, `NIF`, `NIS`, `AI`, physical address) on public templates.
- **Options**:
  1. Launch websites as informational showcases + inquiry/appointment requests ONLY (no online checkout/cart payments), with Law 18-07 consent notice and restricted profiles for medical/legal.
  2. Launch full e-commerce checkout/payments immediately under legal counsel sign-off (Law 18-05 + CIB/EDAHABIA rules reviewed).
  3. Exclude regulated categories (`medical_clinic`, `legal_accounting`) from Website W0 until legal counsel advises.
  4. I do not know *(Requires review by Algerian legal/tax counsel or Barreau/CNOM/ANPDP compliance adviser before W0 public launch).*

### Q6 [P0] — Website W0 Launch Scope, Checkout Mode & Initial Verticals (Plan §8 #6 & #8)
- **Fact / Gap**: Plan §5.3 defines 6 template families across 16 verticals (`Book`, `Order`, `Reserve`, `Enroll`, `Portfolio & Quote`, `Track & Pickup`), and Plan §8 #6/#8 asks whether W0 launches with lead/inquiry capture vs online checkout and how starter templates roll out across verticals. Also 9 of 16 verticals have zero submission tables in SQL today.
- **Why it matters**: Building 16 bespoke vertical submission adapters + COD/order workflows + payment gateways simultaneously is 5x larger than shipping a unified `site_submissions` inbox + `Book`/`Order`/`Portfolio`/`Reserve` starter templates first.
- **What changes depending on the answer**: Sets W0 schema scope (`site_submissions` unified inbox vs per-vertical order/lead tables), checkout state machine (COD/inquiry vs payment gateway), and template build order across the 16 verticals.
- **Options**:
  1. W0 starts with ALL 16 verticals via the 6 shared template families using **lead / quote / booking inquiry capture (`site_submissions`)** + Cash-on-Delivery / offline confirmation only (Recommended lower-risk scope).
  2. W0 starts with **a subset of high-priority verticals** (specify which) with full vertical booking/order integration, rolling out remaining verticals in W1–W2.
  3. W0 includes full online cart + CIB / Edahabia online payment integration from day 1.
  4. I do not know *(Product owner decision based on target launch merchants and commercial roadmap).*

### Q7 [P0] — Notification Channels, Messaging Budget & Client Runtime (Plan §8 #1 & #3)
- **Fact / Gap**: `server.ts` `/api/crm/dispatch` supports Resend (email), Meta WhatsApp Cloud API, and HTTP SMS gateway ONLY if credentials are set (falling back to manual `wa.me`/`mailto:`/`sms:`), while `.env.example` has blank keys. Meanwhile, the app has no PWA manifest, no service worker, and no Web Push VAPID setup, and how users open Atrium is unknown.
- **Why it matters**: Plan Tasks T1 relies on notifying assigned staff reliably. If staff never install a PWA (or use shared browsers/Android kiosks) and WhatsApp/SMS APIs have no funded account, notifications will silently fail.
- **What changes depending on the answer**: Determines whether T0/T1 builds (a) Supabase Realtime in-app inbox + PWA Web Push VAPID, (b) automated Resend email / WhatsApp Cloud API / SMS outbox + billing/quota tracking per tenant, or (c) manual `wa.me` handoff for customer alerts + in-app badge for staff.
- **Options**:
  1. Launch T0/T1 with **In-App Realtime Inbox + Email (Resend)** for staff, plus optional **PWA Web Push**, keeping WhatsApp/SMS behind tenant-supplied or future paid credits.
  2. Launch with **Platform-funded WhatsApp Cloud API and/or SMS** for both staff tasks and customer website confirmations (requires approved Meta/SMS accounts & per-tenant message quotas).
  3. Staff open Atrium strictly on desktop browsers / shared counter tabs — In-App badge/sound notifications first; skip PWA Web Push until later.
  4. I do not know *(Check how pilot users open Atrium + verify Resend / Meta WhatsApp Business / Algerian SMS gateway accounts & budget owner).*

---

## Batch 2 — P1 Architectural & Product Decisions (Hold Until After Batch 1)

### Q8 [P1] — Existing `crm_follow_up_tasks`, `reminder_rules` & `btp_planning_tasks` Coexistence
- **Fact**: `crm_follow_up_tasks` (`202611270003`), `reminder_rules` (`202611270004`), and `btp_planning_tasks` (`202611280015`) already exist in migrations.
- **Why it matters**: Staff need ONE unified daily inbox rather than three separate task screens ("CRM Follow-ups", "Site Planning", "Team Tasks").
- **What changes**: Whether `tasks` acts as the unified parent table with `link_type` pointing to `crm_party` / `btp_project` (retiring/bridging `crm_follow_up_tasks`), or remains strictly separate operational team tasks.
- **Options**:
  1. Unify into the new `tasks` table (and bridge/migrate `crm_follow_up_tasks` when Phase 2 is verified).
  2. Keep `tasks` separate for internal operations while keeping `crm_follow_up_tasks` for CRM-only sales callbacks.
  3. Merge `btp_planning_tasks` milestone alerts into `tasks` via `link_type = 'btp_planning_task'`.
  4. I do not know *(Engineering + Product decision after Q1 DB check).*

### Q9 [P1] — Teams Concept vs Role/Branch Assignment (Plan §8 #4 & Assumption #6)
- **Fact**: Zero `teams` tables exist today; only `staff.role`, `staff.branch_id`, `staff_branch_assignments`, and `CATALOG_ROLES_BY_CATEGORY`.
- **Why it matters**: Assigning a task to "Night Shift Kitchen" or "Team Alpha" vs a specific person or role changes task schema (`team_id`), RLS policies, and UI complexity in T0.
- **Options**:
  1. T0 assigns strictly to **Individual Staff Member** or **Category Role + Branch** (no `teams` table yet; add `teams` in T2 if requested).
  2. Include named **Teams (`teams` + `team_members`)** in T0 from day one.
  3. Include a branch-wide **"Unassigned Queue"** pool that any eligible staff member can claim.
  4. I do not know *(Validate with multi-staff pilot businesses like garages, clinics, contractors).*

### Q10 [P1] — Task Completion Approval & Recurrence Scope (Plan §8 #2, #3, #5)
- **Fact**: Plan §8 leaves open: recurring patterns, checklist limits, and whether managers must approve task completion. Also `legalRules.ts`/`algerianPayroll.ts` treat `Fri+Sat` as weekend whereas retail/gyms/salons often open Saturday.
- **Why it matters**: Approval states (`in_review` -> `done`) affect state machines, KPI completion metrics, and recurrence triggers; workweek settings affect due-date skipping (`skip weekends/holidays`).
- **Options**:
  1. Simple status flow (`todo -> in_progress -> done -> cancelled`) + optional `requires_approval` toggle per task/template; configurable branch workweek (`Sun–Thu`, `Sat–Thu`, `7/7`).
  2. Mandatory manager approval on all operational tasks + strict fixed `Sun–Thu` Algerian statutory workweek.
  3. No approval state in T0; checklists capped at 20 items; daily/weekly/monthly recurrence only (no custom rrule in T0).
  4. I do not know *(Product operations decision).*

### Q11 [P1] — Subscription Plan Entitlements & Limits for Tasks & Websites (Plan §8 #7 & Assumption #9)
- **Fact**: `subscription_plans` only enforces `max_businesses`, `max_branches`, `max_devices`, `max_staff`, `cross_branch_reports`, `shared_members`.
- **Why it matters**: Must define `plan_entitlements` columns and quota error UX before writing SQL RLS / Edge checks.
- **Options**:
  1. Free/Trial gets basic Tasks (capped e.g. 50 active tasks) + 1 simple site (`*.atrium.dz` or `/s/{slug}`); Starter unlocks higher task limits + full templates; Pro/Enterprise unlocks recurring automation, teams, and custom domain.
  2. Tasks & 1 website completely free on all plans (only Custom Domain + extra SMS/WhatsApp packs are paid Pro features).
  3. Websites are a paid add-on across all tiers; Tasks included in all paid plans.
  4. I do not know *(Commercial / pricing owner decision).*

### Q12 [P1] — Public Website Assets Budget, Bucket Policy & Logo Upload Fix (Plan §8 #10 & Assumption #10/#11)
- **Fact**: Private buckets forbid `anon` reads (`202611290002`), and `SettingsBusinessFiscalTab.tsx` / `configService.updateBusinessIdentity` cannot upload `businesses.logo_url`.
- **Why it matters**: Defines `site-assets` bucket limits (max image MB, WebP compression, per-business total quota) and anti-abuse controls on public storage egress.
- **Options**:
  1. Add public-read `site-assets` bucket (`jpg/png/webp`, max 2 MB/file, client-side resize/compress, e.g. 50–100 MB per business on Free/Starter, higher on Pro) + fix `logo_url` upload in Business Settings.
  2. Strict platform CDN/media budget only (no gallery uploads on Free tier; logo + 3 hero/catalog images max).
  3. I do not know *(Verify Supabase storage egress limits vs expected merchant count).*

### Q13 [P1] — Default RBAC Matrix for Tasks & Website Management (Assumption #16)
- **Fact**: `rbacEngine.ts` + `routePermissions.ts` already enforce role matrices per vertical across 16 categories.
- **Why it matters**: Determines which non-executive roles (`reception`, `caisse`, `chef_chantier`, `doctor`, `negociateur`) can create/reassign tasks, view team-wide tasks, or edit/publish the public website.
- **Options**:
  1. Website edit/publish restricted to Executive/Owner/Manager roles (`isExecutiveRbacRole`); Tasks view/update-own allowed for all active staff, create/assign allowed for supervisors+ (customizable in RBAC matrix).
  2. Every staff member can create tasks for themselves/peers; Website editing allowed for designated marketing/reception role too.
  3. I do not know *(Product + RBAC policy decision).*

---

## Batch 3 — P2 Polish, Anti-Spam, SEO & Rollout Sequencing

### Q14 [P2] — Public Form Anti-Spam, Verification & Auto-ID Route Coexistence
- **Fact**: Workspace already uses `/?verify=ATR:V1:...` (`implementation_plan__20__e508a1c2.md`), while public forms lack CAPTCHA/Turnstile and generic IP rate-limiting.
- **Why it matters**: Public `site_submissions` endpoints on Algerian telecom IPs (shared CGNAT mobile IPs!) break if IP rate limits are too aggressive without CAPTCHA/honeypot.
- **Options**:
  1. Cloudflare Turnstile (invisible/managed) + honeypot + per-phone/per-slug burst throttling (CGNAT-friendly).
  2. hCaptcha / math challenge + optional SMS OTP verification on high-value bookings.
  3. Honeypot + simple token bucket only (no third-party CAPTCHA script).
  4. I do not know *(Engineering + Security decision).*

### Q15 [P2] — Domain Authority for `site_catalog_items` Sync & Price Rounding Direction
- **Fact**: Base vertical tables store prices as `numeric` DZD while newer columns use `bigint *_centimes`, and `pos_products`/`re_properties`/`salon_services` hold operational prices.
- **Why it matters**: Decides whether Website item titles/prices are **one-way synced from catalog** (`pos_products`, `re_properties`, etc.) with optional website override, or manually curated separately.
- **Options**:
  1. Live link to source catalog item with automatic `dzdToCentimes` conversion + optional per-site override toggle (`hide_price` / `custom_title`).
  2. Snapshot copy on "Publish" (merchants explicitly sync changes when ready so draft POS price edits don't accidentally go live mid-shift).
  3. I do not know *(Product workflow decision).*

### Q16 [P2] — Default Legal/Holiday Calendar Scope Across Verticals
- **Fact**: `legal_holiday_calendars` exists for `legal_accounting`, while `algerianPayroll.ts` / `legalRules.ts` hardcode Algerian fixed holidays + `Fri/Sat`.
- **Why it matters**: Islamic holidays shift yearly by lunar sighting (`Eid al-Fitr`, `Eid al-Adha`, `1er Moharram`, `Mawlid`, `Ashura`).
- **Options**:
  1. Promote a global `platform_holidays` (or account-wide holiday override table) managed by platform admins + tenant branch workweek overrides.
  2. Let each business toggle holidays manually in Website Hours & Task Calendar settings.
  3. I do not know *(Operations decision).*
