# Personal Toolbox App — Task Tracker

Tracks progress against [Personal Toolbox App Implementation Plan.md](./Personal%20Toolbox%20App%20Implementation%20Plan.md) (updated 2026-12-30: Expo Push + Firebase FCM V1 replacing ntfy).

**Workflow rules (Section 7):**
1. Build one phase at a time and stop for testing.
2. Use only libraries that run in Expo Go. Do not create `android/` folders. From Phase 4, push alerts use a cloud development build.
3. Check Expo docs for the project's SDK version before using an API.
4. Save every database change as a file in `supabase/migrations/`.
5. Never put secret keys (`sb_secret_`, service role, SMTP password, cron secret, Firebase service account key) in the app or Git.
6. Every table gets RLS, policies, and explicit grants in the same migration.
7. Ask before deleting data or adding a paid service.
8. After every phase, verify isolation with a second test user account.

---

## Current Environment Check (2026-12-30)

| Item | Status | Notes |
| --- | --- | --- |
| Node.js | `v26.15.1` (default LTS: Lithium) | Upgraded via nvm (`lts/* -> v26.15.1`) |
| npm | `11.21.3` | Ready |
| git | `2.53.0` | Ready |
| curl | `8.18.0` | Ready |
| eas-cli | `18.4.0` installed | `24.7.0` available (upgrade optional before Phase 4/7) |
| Expo project | Initialized (SDK `58`) | Root of `personal-toolbox/`, `android.package = com.jubair.toolbox`, `expo-doctor` 20/20 passed |
| Supabase CLI config | Initialized | `supabase/config.jsonc`, `supabase/migrations/`, `supabase/functions/` |
| Supabase MCP | Connected (`supabase_mcp`) | Verified via `list_projects` |
| Supabase project | `personal-toolbox` (`mkjtwiqyapajlwwpoxse`) | `ACTIVE_HEALTHY`, Postgres `17.12.0.012`, region `eu-west-1`, 0 tables in `public` |
| Publishable key | Configured in `.env` | `.env` gitignored; `.env.example` added |
| Firebase | User completed setup | Package `com.jubair.toolbox` (remember to place `google-services.json` in root before Phase 4 build) |

---

## Phase 0 — Setup (Sections 3–6)

**Done when:** Starter app opens in Expo Go.

### Checks & Decisions
- [x] Check Node, npm, git, curl, eas-cli versions
- [x] Check existing Expo project state in workspace
- [x] Verify Supabase MCP connection and inspect project & tables
- [x] **User decision:** Confirm Expo SDK version supported by Expo Go on phone (`58`)
- [x] **User decision:** Scaffold Expo app directly in `personal-toolbox/`
- [x] **User decision:** Use `personal-toolbox` (`mkjtwiqyapajlwwpoxse`) as dev project
- [x] **User decision:** Upgrade Node to latest LTS (`v26.15.1`)
- [ ] **User decision (optional):** Keep or remove duplicate `.agents/skills/` copies and manual `mcp_config.json` entry

### Manual Steps (User)
- [x] Phone: **Expo Go** SDK 58 ready
- [x] Firebase: Setup completed with package name `com.jubair.toolbox`; `google-services.json` placed in project root (verified package matches; keep service account private key outside Git)
- [ ] Accounts: Ready **Expo (`expo.dev`)**, **GitHub** (private repo), **Gmail** (2-step verification + App Password)
- [ ] Supabase Dashboard (Auth — before Phase 1): Keep Email provider & email confirmation ON, set min password length to `8`
- [ ] Supabase Dashboard (SMTP — before Phase 1): Configure `smtp.gmail.com`, port `465`, Gmail address & App Password
- [ ] Supabase Dashboard (Email templates — before Phase 1): Add `{{ .Token }}` to **Confirm signup** and **Reset password** templates
- [ ] Test starter app: Run `npx expo start` (or `--tunnel`) and open in Expo Go

### Implementation
- [x] Create Expo project with matched SDK template (`default@sdk-58`)
- [x] Set `android.package` to `com.jubair.toolbox` in `app.json`
- [x] Install required packages via `npx expo install`
- [x] Run `npx supabase init` (`supabase/config.jsonc`, `migrations/`, `functions/`)
- [x] Create `.env` (gitignored) with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, plus `.env.example`
- [x] Add project rules file (`AGENTS.md`, referenced by `CLAUDE.md`) from Section 7
- [x] Create initial folder structure (`src/app`, `src/features`, `src/lib`, `src/components`, `src/types/css.d.ts`)
- [x] Configure ESLint and pass `npx expo lint`, `npx tsc --noEmit`, and `npx expo-doctor` (20/20)
- [x] Verify starter app opens in Expo Go on phone (user test)

---

## Phase 1 — Auth & Profile

**Done when:** Two test accounts work (sign up with email code, login, password reset, profile).

- [x] Migration: `profiles` table (`id`, `full_name`, `currency`, `created_at`, `updated_at`), RLS, policies, grants (`supabase/migrations/20261230031600_create_profiles.sql`)
- [x] Migration: trigger creating `profiles` row on signup (`public.handle_new_user`)
- [x] Run Supabase security advisor (`get_advisors`) — 0 warnings on our tables/functions (2 existing warnings on Supabase starter `public.rls_auto_enable()`)
- [x] Verify RLS isolation between two test users via rolled-back SQL test + real GoTrue sign-in test for dev user (`hmjubair12@gmail.com`)
- [x] Generate TypeScript types (`src/types/database.ts`)
- [x] Set up `src/lib/supabase.ts` (AsyncStorage session, URL polyfill, publishable key, `AppState` auto-refresh) and `src/lib/query-client.ts`
- [x] Auth provider (`src/lib/auth.tsx`) with sign-out cache clearing
- [x] Auth screens: Sign up + OTP code verification, Login, Forgot password + OTP reset (`src/app/(auth)/`)
- [x] Auth routing guard in `src/app/_layout.tsx` (`Stack.Protected`)
- [x] Basic `(tabs)` shell: Home, Money, Tasks, Tools, Settings + floating quick-add button
- [x] Settings screen: profile view/edit (`full_name`, `currency`), logout
- [x] User test in Expo Go: sign in with `hmjubair12@gmail.com`, edit profile, sign out, sign back in (confirmed working)
- [x] Deferred by user until APK build: Supabase SMTP + `{{ .Token }}` email templates + testing live email OTP signup/reset with 2 accounts (configured via **Brevo SMTP**; user confirmed all working)

---

## Phase 2 — Expenses, Accounts & Budgets

**Done when:** Balances match manual totals.

- [x] Migration: `accounts`, `categories`, `transactions` tables + composite owner FKs + RLS + grants + `account_balances` view (`security_invoker = true`) (`supabase/migrations/20261230033000_phase2_finance.sql`)
- [x] Migration: composite covering indexes for owner FKs (`supabase/migrations/20261230033100_phase2_fk_indexes.sql`)
- [x] Run Supabase security & performance advisors (`get_advisors`) — 0 warnings on Phase 2 objects, 0 unindexed foreign keys
- [x] Verify RLS isolation + balance math + cross-user composite FK rejection via rolled-back SQL test
- [x] Update generated TypeScript types (`src/types/database.ts`)
- [x] Modern fintech UI redesign (bKash/Nagad-inspired gradient hero headers, overlapping elevated cards, pastel action tiles, responsive layout, removed floating `+` button) applied consistently across Auth, Home, Money, Tasks, Tools, and Settings
- [x] `src/lib/money.ts` and `src/lib/dates.ts` (BDT `৳` formatting defaults)
- [x] Accounts CRUD (opening balance + calculated current balance via `account_balances` view) + 1-tap starter setup
- [x] Categories & monthly budgets CRUD (icon, color, progress bars)
- [x] Transactions CRUD (income, expense, transfer) via bottom-sheet modals + date-grouped Activity feed + filters
- [x] Money tab charts (`react-native-gifted-charts` donut + 6-month income/expense bar chart) & Home dashboard live metrics/recent activity
- [x] User test in Expo Go: verify balances match manual totals across income, expense, and transfers (approved; moved to Phase 3 with clean design update)

---

## Phase 3 — Tasks, Bills & Reminders

**Done when:** Reminder arrives with the app in the background.

- [x] Migration: `tasks`, `bills` tables + RLS + grants + atomic `pay_bill()` RPC (`security invoker`, `set search_path = ''`) (`supabase/migrations/20261230034500_phase3_tasks_bills.sql`)
- [x] Run Supabase security & performance advisors (`get_advisors`) — 0 warnings on Phase 3 objects
- [x] Verify RLS isolation + `pay_bill()` balance deduction & date advance via rolled-back SQL test
- [x] Clean UI redesign matching user's sleek dark/light monochrome + single Royal Blue (`#2F6BFF`) reference (removed green header banners, removed rainbow icon colors, removed duplicate controls/labels across Auth, Home, Money, Tasks, Tools, and Profile/Settings)
- [x] `src/lib/notifications.ts` (SDK 58 `SchedulableTriggerInputTypes`, Android notification channel, scheduling for tasks & bills, cancellation on logout)
- [x] Tasks CRUD (priority, due date/time with quick presets, repeat rule auto-spawn on completion, done toggle, sync reminders button)
- [x] Bills CRUD (amount, next due date, repeat rule, remind days before) + `PayBillModal` (`pay_bill()` RPC records expense & advances `next_due_date`)
- [x] Home screen live **Tasks Today** & **Bills Due (7d)** cards + Profile screen **Test Local Reminder (5s)** button
- [x] User test in Expo Go: verify background reminder delivery (via Test Local Reminder or a task due in 1 minute) and verify bill payment updates account balance & due date (approved; moved to Phase 4)

---

## Phase 4 — Website Monitor & Expo Push (Firebase)

**Done when:** A broken test URL sends one push alert to the phone.

### Manual Steps (User — Firebase & EAS)
- [x] Choose unique Android package name (`com.jubair.toolbox`)
- [x] Create Firebase project (`console.firebase.google.com`) and add Android app with that exact package name
- [x] Confirm `google-services.json` is placed in the project folder (verified `com.jubair.toolbox`)
- [ ] Confirm Firebase Service Account private key is stored **outside Git** (never paste into chat) and uploaded via `eas credentials`
- [ ] Run `eas login`, `eas init`, `eas build:configure`
- [ ] Upload service account key via `eas credentials` → Android → build profile → Google Service Account (FCM V1)
- [ ] Set `CRON_SECRET` secret in Supabase Edge Functions + create Vault secrets (`project_url`, `cron_secret`) and schedule `check-websites` cron job

### Implementation
- [x] Migration: `monitors`, `monitor_checks`, `incidents` (read-only policies for checks/incidents), `push_tokens` (`token`, `device_name`), `profiles.avatar_path` + private `avatars` Storage bucket & RLS + 10-site limit trigger (`supabase/migrations/20261230035500_phase4_monitor_and_avatars.sql`)
- [x] Profile picture upload & signed-URL display (`src/components/ui/avatar.tsx`, `useUploadAvatar()` with SDK 58 `ImageManipulator`) + softer, cleaner input placeholders across forms
- [x] Edge Function: `supabase/functions/check-websites/index.ts` deployed (`verify_jwt = false`, constant-time `x-cron-secret` check, 10s timeout, parallel checks, SSRF/private-IP & redirect validation, 2-failure incident threshold, recovery alert via Expo Push API, removes `DeviceNotRegistered` tokens)
- [x] Enable `pg_cron` and `pg_net` extensions and schedule daily 7-day `monitor_checks` cleanup job
- [x] Run Supabase security & performance advisors (`get_advisors`) — 0 warnings on Phase 4 objects, 0 unindexed foreign keys
- [x] Verify 10-site limit, read-only checks/incidents, and RLS isolation via rolled-back SQL test
- [x] Set `expo.android.googleServicesFile` (`./google-services.json`) in `app.json`
- [x] Push token registration (`src/lib/push.ts`, safely skipped inside Expo Go) + delete token on logout (`src/lib/auth.tsx`)
- [x] Monitor UI in **Tools → Monitor** + incident history + Home live `Sites Down` indicator
- [x] Profile screen **Push Alerts** registration row
- [x] Edge Function: `supabase/functions/check-my-site/index.ts` deployed (`verify_jwt = true`, in-app **Check all sites now** button in **Tools → Monitor**)
- [x] Added `project_url` to Supabase Vault and pre-created `eas.json` (`development`, `preview` APK, `production` profiles)
- [x] Store `CRON_SECRET` in Supabase Edge Function secrets + Vault (`cron_secret`, `project_url`) and schedule `check-websites` (`*/5 * * * *`, verified `active = true`)
- [ ] Pending user build (before testing real FCM push alerts): run `eas init` + upload Firebase key via `eas credentials`, install `expo-dev-client` & build `development` APK

---

## Phase 5 — Notes, Loans & Habits

**Done when:** Add, edit, and delete work for all three.

- [x] Migration: `notes`, `loans`, `loan_payments`, `loan_balances` view (`security_invoker = true`), `habits`, `habit_logs` (unique habit + log_date, composite owner FKs) + RLS + grants (`supabase/migrations/20261230040500_phase5_6_notes_loans_habits_docs.sql`, `20261230040600_loan_payments_user_idx.sql`)
- [x] Run Supabase security & performance advisors (`get_advisors`) — 0 warnings on Phase 5 objects, 0 unindexed foreign keys
- [x] Verify RLS isolation, `loan_balances` math, and cross-user composite FK rejection via rolled-back SQL test
- [x] Notes CRUD (title, body, tags, pinned) under **Tools → Notes**
- [x] Loan book CRUD (`loans` + `loan_payments`) under **Money → Loans**
- [x] Habits CRUD + daily check-in logs under **Tasks → Habits**
- [ ] User test in Expo Go (after upcoming redesign)

---

## Phase 6 — Documents & App Lock

**Done when:** Another account cannot open your file.

- [x] Migration: `documents` table + private `documents` storage bucket + folder-scoped Storage RLS policies (`{user_id}/{file}`)
- [x] Run Supabase security advisor (`get_advisors`)
- [x] Document upload (`expo-image-picker`, SDK 58 `ImageManipulator`), listing, expiry display, open/share (`expo-file-system` `File`/`Paths` + `expo-sharing`), delete under **Tools → Docs**
- [x] Screen lock with `expo-local-authentication` (`src/lib/app-lock.tsx`, clearly notes it protects the screen only, not file encryption) + toggle in **Profile**
- [ ] User test in Expo Go / second account verification

---

## Phase 7 — Export, Account Deletion & Release

**Done when:** APK installs and works. *(No build commands run yet per user request.)*

- [x] Data export (JSON backup) via SDK 58 `expo-file-system` (`File`/`Paths`) + `expo-sharing` (`src/lib/export.ts`), wired in **Profile → Export Data**
- [x] Edge Function: `supabase/functions/delete-account/index.ts` deployed (`verify_jwt = true`, clears `avatars` + `documents` storage folders then deletes auth user) + double-confirmation flow in **Profile → Delete Account**
- [x] `eas.json` pre-configured (`development`, `preview` APK, `production` profiles)
- [x] Create detailed redesign handoff doc (`docs/CURRENT_DESIGN_IMPLEMENTATION.md`)
- [ ] Deferred release steps (do after redesign): production Supabase setup (`toolbox-prod`), SMTP + `{{ .Token }}` templates, `eas init`, Firebase FCM V1 upload via `eas credentials`, set production `EXPO_PUBLIC_` EAS env vars, build APK (`eas build -p android --profile preview`), backup signing key, test APK with battery saving on

---

## Redesign Phases (R1–R6 — `docs/REDESIGN_PLAN.md`)

*(DB, RLS policies, and Edge Functions remain unchanged unless approved.)*

### R1 — Fix Amount Input Crash & Shared `AmountInput`
- [x] Save redesign plan to `docs/REDESIGN_PLAN.md`
- [x] Audit amount inputs, `SheetModal`, `AppInput`, `charts-section.tsx`, `money.ts`, `dates.ts` (found `fontVariant: ['tabular-nums']` directly on `TextInput`, `{...props}` overriding `style`/`onFocus`/`onBlur` in `AppInput`, unguarded `parseMoneyInput`/`formatCompactMoney`/`dates.ts`, inline `centerLabelComponent` in `ChartsSection`, and missing `flexShrink: 1` / `behavior` on Android `SheetModal`)
- [x] Build shared `AmountInput` (`src/components/ui/amount-input.tsx`) with strict sanitization (digits + 1 decimal, max 12 whole / 2 decimal, string while typing, validates on save)
- [x] Add root & modal `ErrorBoundary` (`src/components/ui/error-boundary.tsx`) with **Try again** button
- [x] Wire `AmountInput` into all 7 amount forms: accounts, budgets/categories, transactions, bills, pay bill, loans, loan payments
- [x] Guard `formatCompactMoney`, `dates.ts`, and `ChartsSection` (`DonutCenterLabel` extracted to top level)
- [x] User test in Expo Go: test `0`, `12.5`, `100000`, pasted `1,200`, and emptied value in every amount field (fixed Android `SheetModal` off-screen shift with full-height Android sheet + scroll `paddingBottom`; user confirmed all inputs work)
- [ ] Confirm re-uploaded profile photo displays properly (14-byte upload fix via `new File(processed.uri).arrayBuffer()` applied in R1)
- [ ] Git repo note: `personal-toolbox/` currently lives inside parent repo `/home/abir/.git` — initialize dedicated repo (`git init`) if desired

### R2 — Design System
- [x] Update palette tokens to calm ledger theme (`#F5F5F8` / `#101017`, accent `#5546D8` / `#A398FF`, `onAccent`, flat surface aliases) in `src/constants/palette.ts` and `src/constants/design.ts`
- [x] Install and load Manrope font (`@expo-google-fonts/manrope`, weights 500/600/700; confirmed Manrope lacks `৳` U+09F3, so `MoneyText` & `AmountInput` fall back to system font for `৳`)
- [x] Build/align shared components (`src/components/ui/index.ts`): `Button` (`AppButton`), `TextField` (`AppInput`), `AmountInput`, `DateField`, `Sheet` (`SheetModal`), `ListRow`, `StatTile`, `FilterChips`, `ScreenHeader` (`PageHeader`), `EmptyState`, `Skeleton` (`SkeletonListCard`), `Toast` (`ToastProvider` / `useToast`), `ConfirmDialog`, `MoneyText`, `Card`, `SegmentedControl`
- [x] User test in Expo Go: verify new calm ledger colors, Manrope font, `৳` rendering, light & dark modes before starting R3 (confirmed working)

### R3 — Navigation & Screens
- [x] Home: greeting, Total balance + hide, month in/spent, 3 shortcuts (`Add expense`, `Add income`, `Add task`), hideable `Needs attention`, `Today`, `Recent transactions (5)`, no avatar/settings on Home (`src/app/(tabs)/index.tsx`)
- [x] Money: complete expense-tracker layout with `Activity` (month switcher, Spent/Income/Net, quick Expense/Income/Transfer, search, type filter, date groups with daily net), `Accounts`, `Budgets` (monthly total + progress + left/over text), `Reports` (donut + 6-month bars + text totals table); Loans moved to Tools (`src/app/(tabs)/money.tsx`, `src/features/expenses/charts-section.tsx`)
- [x] Tasks: `Today`, `Upcoming`, `Done` filters, circle toggle + tap row to edit; Habits moved to Tools (`src/app/(tabs)/tasks.tsx`)
- [x] Tools: serial vertical list with icons/logos and live status lines linking to dedicated full-screen routes (`src/app/tools/bills.tsx`, `monitor/index`, `monitor/[id]`, `notes/index`, `notes/[id]`, `loans/index`, `loans/[id]`, `habits`, `documents`, `network`)
- [x] Profile: Account, Preferences (theme System/Light/Dark + hide balances persisted via `src/lib/preferences.tsx`), Notifications, Sign out, Delete account with `ConfirmDialog`; **App Lock & Export Data removed from user UI** (`src/app/(tabs)/settings.tsx`)
- [x] Auth: simple single-column screens, inline field errors, disabled while loading, clear 6-digit OTP screen (`src/app/(auth)/`)
- [x] User test in Expo Go: verify Home, Money expense tracker, Tasks, Tools serial list + all full-screen routes (including Network Activity), simplified Profile, and theme/hide toggles before starting R4 (approved with 3 polish items: Home avatar + highlighted flat balance card, 3-month cashflow in Reports, and Android notification channel NPE fix — all applied below)

### R4 — States & Quality
- [x] Fix Android `ExpoNotificationChannelManager.setNotificationChannelAsync` NPE crash with graceful fallback to default channel (`src/lib/notifications.ts`, shared `sendTestReminder()` used in `settings.tsx`)
- [x] Home upgrade: profile `Avatar` in header (display only) + highlighted flat accent Total Balance card (`#5546D8` light / `#252242` dark, no gradients) with translucent Hide/Show pill (`src/app/(tabs)/index.tsx`)
- [x] Money → Reports updated to **3-month cashflow** bar chart + 3-row In/Out/Net text totals (`src/features/expenses/charts-section.tsx`)
- [x] Loading skeletons, empty states with 1 CTA, error states with Retry across Home, Money, Tasks, and Tools routes
- [x] Toast feedback on save/delete/error across all 11 modals, confirmation before every delete, Save disabled while saving (`AppButton`)
- [x] Keyboard-safe Android full-height `SheetModal`, Android back closes sheet before leaving screen
- [x] Offline-first mode: per-user `AsyncStorage` query cache persistence (`src/lib/query-cache.ts`), FIFO mutation outbox with client UUIDs & optimistic updates (`src/lib/offline-queue.ts`) wired into Accounts, Categories, Transactions, Tasks, Bills, and Notes, auto-sync bridge (`src/components/ui/offline-sync-bridge.tsx`), and live pending/syncing `OfflineBanner` (cleared on logout)
- [x] Floating translucent capsule bottom tab bar (`src/app/(tabs)/_layout.tsx`) with active pill indicator and extra bottom scroll padding on all 5 tabs
- [x] User test in Expo Go: verify offline add/edit/delete + auto-sync on reconnect (Airplane mode test), floating translucent tab bar, Home highlighted balance card & avatar, 3-month Reports, and Send test reminder (no crash) before starting R5 (confirmed working)

### R5 — New Features
- [x] Native date/time pickers (`@react-native-community/datetimepicker`, wrapped in `src/components/ui/native-date-field.tsx`) replacing typed dates in Transactions, Bills, Tasks, Loans, Habits, and Documents
- [x] Edit transaction date & time (`src/features/expenses/transaction-modal.tsx`)
- [x] Search transactions (Money → Activity) and notes (Tools → Notes) — completed in R3
- [x] Loan detail screen with payment history (`src/app/tools/loans/[id].tsx`) — approved & migrated (`supabase/migrations/20261230112000_loan_payments_update_account_balances.sql`): `account_balances` now includes linked `loan_payments` (`+` lent repayment, `-` borrowed repayment)
- [x] Website detail screen with response times and incident history (`src/app/tools/monitor/[id].tsx`) — completed in R3
- [x] Habit reminders (weekly repeating) & document expiry local reminders (7 days before + expiry day, cancelled on logout) in `src/lib/notifications.ts`, wired into Tasks reminder sync
- [x] CSV export helper (`src/lib/csv-export.ts` with formula-injection protection) + subtle export buttons in **Money → Activity**, **Tools → Notes**, and **Tools → Loan Book** (kept off Profile UI)
- [x] Persist hide balances and theme choice (System / Light / Dark) in `AsyncStorage` (`src/lib/preferences.tsx`) — completed in R3
- [x] Network Activity screen (`src/app/tools/network.tsx`): `expo-network` connection type/reachability/IP/airplane mode + live latency & download speed test (note: Wi-Fi band/SSID/signal dBm need native dev build) — completed in R3
- [x] User approved loan balance migration & CSV placement

### R6 — Test, Then Build
- [x] Rolled-back SQL test verified: `account_balances` math (`opening 1000 + income 500 + lent 200 - borrowed 150 = 1550.00`, null-account payment ignored) and 2-user RLS isolation (`0` rows visible to second account)
- [x] Supabase `get_advisors` (`security` & `performance`): 0 warnings on our tables/views/functions, 0 unindexed FKs (3 pre-existing warnings noted: `rls_auto_enable()` 0028/0029 + `auth_leaked_password_protection`)
- [x] No setting or action has two homes (Home shortcuts are the only repeat; App Lock & Export removed from Profile)
- [x] `npx expo lint`, `npx tsc --noEmit` and `npx expo-doctor` pass
- [ ] Manual Expo Go final walkthrough: confirm no crash/blank screen in any form, balances match manual totals, second account cannot open files, background reminders arrive
- [ ] Deferred release steps (user interactive CLI/dashboard): `eas login` + `eas init`, upload Firebase service account key via `eas credentials`, install `expo-dev-client` (optional for dev APK), build `preview` APK & test real push alerts, set up `toolbox-prod` *(Brevo SMTP + `{{ .Token }}` templates completed & verified!)*


---

## New Tools — Subscriptions & Link Saver

### Subscriptions (reusing `public.bills`)
- [x] Migration saved & applied: `supabase/migrations/20261230173500_add_subscriptions_to_bills.sql` (`kind`, `category`, `foreign_amount`, `foreign_currency`, `website_url`, `status`, `cancel_note`, `'weekly'` cycle, updated `pay_bill()` with weekly advance, `'Subscription: '` note prefix, and cancelled guard)
- [x] Updated `src/types/database.ts`, `src/features/bills/hooks.ts` (cycle normalization helpers, `useSetBillStatus`, offline queue support), `src/features/bills/bill-modal.tsx`, `src/features/bills/pay-bill-modal.tsx`
- [x] Created `src/app/tools/subscriptions.tsx` (Monthly/Yearly active totals, status filters, sorted by next renewal, Mark paid / Pause / Resume / Cancel / Delete with confirmation)
- [x] Filtered `src/app/tools/bills.tsx` to `kind = 'bill'`, added Subscriptions row in `Tools`, updated Home `billsDueSoon` & `notifications.ts` to include active bills & subscriptions only (no duplicates, no reminders for paused/cancelled)
- [x] Verified via rolled-back SQL test: yearly `1200` subscription → `pay_bill()` advances `+1 year` & records 1 `'Subscription: '` expense; weekly advances `+7 days`; cancelled blocked; 2nd user sees `0` rows

### Link Saver (`public.links`)
- [x] Migration saved & applied: `supabase/migrations/20261230173600_create_links.sql` (RLS, 4 own-row policies, explicit grants, URL `http`/`https` check constraint, indexes)
- [x] Installed `expo-clipboard` (`npx expo install expo-clipboard`, SDK 58 Expo Go compatible)
- [x] Added URL helper `src/lib/url.ts` (`normalizeHttpUrl` prepends `https://`, rejects non-`http(s)`, `extractDomain`, `fetchPageTitle` with 4s timeout)
- [x] Created `src/features/links/hooks.ts` (with offline queue & optimistic updates), `src/features/links/link-modal.tsx` (Paste from clipboard, Fetch title, duplicate URL warning), `src/app/tools/links.tsx` (search, All/Unread/Favorites filters, open via `expo-web-browser` & mark read, copy, share, favorite, edit, delete with confirmation, CSV export)
- [x] Added `links` to `src/lib/export.ts` (`exportUserDataAsJson`), `src/lib/offline-queue.ts`, `src/lib/query-cache.ts`, `src/app/tools/_layout.tsx`, and `src/app/(tabs)/tools.tsx`
- [x] Verified via rolled-back SQL test: bad `javascript:` URL blocked, 2nd user sees `0` links
- [x] Supabase `get_advisors` (`security` & `performance`): 0 warnings on new tables/RPCs, 0 unindexed FKs
- [ ] Manual Expo Go test: test adding yearly `1200` subscription (shows `100/mo`), marking paid, pausing/cancelling, and adding/searching/opening/editing/deleting links (plus paste from clipboard & duplicate warning)
