# Personal Toolbox — Current Design & Implementation Reference

Snapshot created on **2026-12-30** after completing all code, database, storage, and Edge Function work for **Phases 0–7** (no cloud or local native builds executed). Use this document as the baseline when applying the upcoming redesign and new application plan.

---

## 1. Tech Stack & Environment

| Layer | Technology / Version | Notes |
| --- | --- | --- |
| Runtime | Node.js `v26.15.1` LTS (via `nvm` default) | `npm 11.21.3` |
| Framework | Expo SDK `58` (`expo ~58.1.5`) | React `19.3.0`, React Native `0.88.2`, React Compiler enabled |
| Routing | Expo Router `~58.1.2` (`src/app/`) | Typed routes enabled, `Stack.Protected` auth guard |
| Language | TypeScript `~6.0.3` (strict) | `tsconfig.json` excludes `supabase/functions` |
| State / Data | `@tanstack/react-query ^5.109.0` | Shared `queryClient`, cleared on logout |
| Backend | Supabase (`@supabase/supabase-js ^2.121.0`) | Project `personal-toolbox` (`mkjtwiqyapajlwwpoxse`), Postgres `17.12.0.012`, region `eu-west-1` |
| Auth Storage | `@react-native-async-storage/async-storage 2.2.0` | Session persistence + `AppState` foreground auto-refresh |
| Charts | `react-native-gifted-charts ^1.4.83` | `react-native-svg 15.16.0` |
| Media & Files | `expo-image`, `expo-image-picker`, `expo-image-manipulator` (SDK 58 `ImageManipulator`), `expo-file-system` (SDK 58 `File`/`Paths`), `expo-sharing` | Resizes avatars (512px) and documents (1600px) to JPEG |
| Security / Lock | `expo-local-authentication ~58.0.3` | Screen lock only (does **not** encrypt files on disk) |
| Notifications | `expo-notifications ~58.1.12` | Local reminders in Expo Go; Expo Push + Firebase FCM V1 in dev build / APK |
| Icons | `@expo/vector-icons` (`Ionicons`) | Consistent monochrome style |
| Package ID | `com.jubair.toolbox` | Matches root `google-services.json` |

### Key Config Files
- [app.json](file:///home/abir/Documents/personal-toolbox/app.json) — `scheme: "personaltoolbox"`, `android.package: "com.jubair.toolbox"`, `android.googleServicesFile: "./google-services.json"`, `experiments: { typedRoutes, reactCompiler }`.
- [eas.json](file:///home/abir/Documents/personal-toolbox/eas.json) — `development` (dev-client APK), `preview` (internal APK), `production` (`autoIncrement`).
- [.env](file:///home/abir/Documents/personal-toolbox/.env) (gitignored) — `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`). Template at [.env.example](file:///home/abir/Documents/personal-toolbox/.env.example).
- [AGENTS.md](file:///home/abir/Documents/personal-toolbox/AGENTS.md) / [CLAUDE.md](file:///home/abir/Documents/personal-toolbox/CLAUDE.md) — Project workflow & security rules.
- [tsconfig.json](file:///home/abir/Documents/personal-toolbox/tsconfig.json) — `@/*` → `./src/*`, excludes `supabase/functions`.

---

## 2. Repository Structure

```text
src/
  app/
    _layout.tsx                 # QueryClientProvider + AuthProvider + ThemeProvider + AppLockProvider + Stack.Protected
    (auth)/
      _layout.tsx               # Auth stack (headerShown: false)
      sign-in.tsx               # Email + password login
      sign-up.tsx               # Name + email + password (min 8) -> verify-otp
      forgot-password.tsx       # resetPasswordForEmail -> verify-otp
      verify-otp.tsx            # OTP verify for signup & password recovery
    (tabs)/
      _layout.tsx               # Bottom tab bar: Home | Money | Tasks | Tools | Profile (no FAB)
      index.tsx                 # Home dashboard
      money.tsx                 # Activity | Accounts | Budgets | Loans | Charts
      tasks.tsx                 # Tasks | Habits
      tools.tsx                 # Bills | Monitor | Notes | Docs
      settings.tsx              # Profile (avatar, name/currency, Push, Local Test, App Lock, Export, Delete, Sign out)
  components/
    ui/
      app-button.tsx            # primary | secondary | danger button
      app-input.tsx             # labeled input with focus border, subtle placeholder, password eye toggle
      avatar.tsx                # circular image/initials avatar with optional camera edit badge
      card.tsx                  # bordered surface container (radius 18)
      empty-state.tsx           # icon + title + subtitle + optional CTA
      page-header.tsx           # flat canvas title + subtitle + optional right action
      screen.tsx                # SafeArea + KeyboardAvoidingView + ScrollView wrapper
      segmented-control.tsx     # pill tab switcher (active = solid accent)
      sheet-modal.tsx           # bottom-sheet modal with handle & close button
  constants/
    palette.ts                  # light & dark semantic tokens
    theme.ts                    # template theme tokens (kept for global.css)
  features/
    bills/                      # hooks.ts, bill-modal.tsx, pay-bill-modal.tsx
    documents/                  # hooks.ts, document-modal.tsx
    expenses/                   # constants.ts, hooks.ts, account-modal.tsx, category-modal.tsx, transaction-modal.tsx, transaction-row.tsx, charts-section.tsx
    habits/                     # hooks.ts, habit-modal.tsx
    loans/                      # hooks.ts, loan-modal.tsx
    monitor/                    # hooks.ts, monitor-modal.tsx
    notes/                      # hooks.ts, note-modal.tsx
    profile/                    # use-profile.ts (profile CRUD + avatar signed URL + upload)
    tasks/                      # hooks.ts, task-modal.tsx
  hooks/
    use-palette.ts              # returns Palette.dark | Palette.light from color scheme
  lib/
    app-lock.tsx                # AppLockProvider + biometric/passcode overlay
    auth.tsx                    # AuthProvider (session, recovery flag, push register, signOut cleanup)
    dates.ts                    # date-fns helpers (monthBounds, shiftMonth, headings)
    export.ts                   # JSON backup export via SDK 58 File/Paths + Sharing
    money.ts                    # BDT (৳) formatting & numeric parsing
    notifications.ts            # Local reminder scheduling & cancellation (SDK 58 triggers)
    push.ts                     # Expo push token registration (skips Expo Go) + logout delete
    query-client.ts             # TanStack QueryClient
    supabase.ts                 # Typed Supabase client (AsyncStorage + AppState auto-refresh)
  types/
    css.d.ts                    # CSS module declarations
    database.ts                 # Complete DB types for all 16 tables, 2 views, 1 RPC
supabase/
  config.jsonc
  migrations/
    20261230031600_create_profiles.sql
    20261230033000_phase2_finance.sql
    20261230033100_phase2_fk_indexes.sql
    20261230034500_phase3_tasks_bills.sql
    20261230035500_phase4_monitor_and_avatars.sql
    20261230040500_phase5_6_notes_loans_habits_docs.sql
    20261230040600_loan_payments_user_idx.sql
  functions/
    check-websites/index.ts     # verify_jwt = false, x-cron-secret auth, SSRF protection, Expo Push
    check-my-site/index.ts      # verify_jwt = true, user-scoped in-app "Check all sites now"
    delete-account/index.ts     # verify_jwt = true, clears storage folders + deletes auth user
docs/
  Personal Toolbox App Implementation Plan.md
  TASKS.md
  CURRENT_DESIGN_IMPLEMENTATION.md
```

---

## 3. Current Visual Design System

Inspired by clean monochrome dark/light finance apps with **one** primary accent color and **no colored top header banners**.

### Color Tokens (`src/constants/palette.ts`)

| Token | Light | Dark | Usage |
| --- | --- | --- | --- |
| `background` | `#F6F7F9` | `#090D16` | Full-screen neutral canvas |
| `surface` | `#FFFFFF` | `#121826` | Cards, tab bar, segmented track |
| `surfaceMuted` | `#EEF1F6` | `#1B2335` | Monochrome icon wells, chips, secondary buttons |
| `border` | `#E5E8EF` | `#202A3E` | Card hairlines & dividers |
| `text` | `#0F172A` | `#F8FAFC` | Primary headings & body |
| `textSecondary` | `#64748B` | `#8B97AD` | Captions, metadata, inactive icons |
| `accent` | `#2F6BFF` | `#3B78FF` | Primary CTA, active tab, active chips, focus ring |
| `heroStart` / `heroEnd` | `#2F6BFF → #1A4FD8` | `#3B78FF → #1E54E7` | Home balance card gradient only |
| `income` | `#16A34A` | `#22C55E` | Income amounts, UP status, habit check |
| `expense` | `#E11D48` | `#F43F5E` | Expense amounts, DOWN status |
| `warning` | `#D97706` | `#F59E0B` | Medium priority, due soon, pending status |
| `danger` | `#DC2626` | `#EF4444` | Overdue, high priority, destructive actions |

### Layout Principles
- Flat `PageHeader` directly on the neutral canvas (no colored top bars).
- Single content column capped at `maxWidth: 640`, `18px` horizontal padding.
- No floating `+` FAB; each screen exposes one contextual `+` pill button in the header.
- Tabular numerals (`fontVariant: ['tabular-nums']`) for all balances, money values, percentages, and response times.
- Subtle placeholders (`rgba(139,151,173,0.45)` dark / `rgba(100,116,139,0.55)` light) with `accent` border on focus.
- Bottom-sheet modals (`SheetModal`) for every create/edit/pay/upload form.

### Redesign Opportunities (Notes for Next Plan)
- Currently `Tools` holds 4 sections in one `SegmentedControl` (`Bills`, `Monitor`, `Notes`, `Docs`) and `Money` holds 5 (`Activity`, `Accounts`, `Budgets`, `Loans`, `Charts`) — dedicated sub-routes or cleaner cards may improve ergonomics for the next redesign.
- Light/dark mode currently follows OS color scheme automatically (`useColorScheme`); a manual theme toggle can be added in Settings if desired.
- Date/time inputs on Tasks, Bills, Loans, Habits, and Documents currently use formatted text inputs (`YYYY-MM-DD`, `HH:mm`) with quick presets on Tasks — can be upgraded to native pickers in the redesign.
- Data export currently exports JSON only; CSV export per module can be added.
- Transaction date edit and loan payment history list inside Loan details can be added.
- Habit local reminder scheduling and document expiry local reminders can be added into `src/lib/notifications.ts`.

---

## 4. Database Schema & Security Summary

All **16 public tables** have RLS enabled, `anon`/`authenticated` revoked by default, explicit `GRANT`s, composite owner FKs where referencing other user tables, and separate per-operation policies using `(select auth.uid())`.

| Table / View | Key Columns | Access Rules |
| --- | --- | --- |
| `profiles` | `id` (PK = auth user), `full_name`, `currency` (`'BDT'`), `avatar_path` | Full CRUD on own row; auto-created by `handle_new_user()` trigger |
| `accounts` | `id`, `user_id`, `name`, `type`, `opening_balance` | Full CRUD on own rows; `unique (id, user_id)` |
| `categories` | `id`, `user_id`, `name`, `kind`, `monthly_budget`, `icon`, `color` | Full CRUD on own rows; `unique (id, user_id)` |
| `transactions` | `id`, `user_id`, `account_id`, `to_account_id`, `category_id`, `type`, `amount`, `note`, `happened_at` | Full CRUD on own rows; composite owner FKs + transfer check constraint |
| `account_balances` *(view)* | `opening_balance`, `transaction_delta`, `current_balance` | `security_invoker = true`, `SELECT` only for `authenticated` |
| `tasks` | `id`, `user_id`, `title`, `due_at`, `repeat_rule`, `priority`, `done_at` | Full CRUD on own rows |
| `bills` | `id`, `user_id`, `name`, `amount`, `next_due_date`, `repeat_rule`, `remind_days_before`, `last_paid_at` | Full CRUD on own rows |
| `monitors` | `id`, `user_id`, `name`, `url`, `active`, `last_status`, `last_status_code`, `last_response_ms`, `last_checked_at`, `fail_count` | Full CRUD on own rows; 10-site limit trigger |
| `monitor_checks` | `id`, `user_id`, `monitor_id`, `is_up`, `status_code`, `response_ms`, `checked_at` | `SELECT` only for `authenticated`; server writes |
| `incidents` | `id`, `user_id`, `monitor_id`, `started_at`, `ended_at`, `reason` | `SELECT` only for `authenticated`; server writes |
| `push_tokens` | `id`, `user_id`, `token`, `device_name` | Full CRUD on own rows; `unique (user_id, token)` |
| `notes` | `id`, `user_id`, `title`, `body`, `tags[]`, `pinned` | Full CRUD on own rows |
| `loans` | `id`, `user_id`, `person`, `direction`, `amount`, `loan_date`, `due_date`, `note` | Full CRUD on own rows; `unique (id, user_id)` |
| `loan_payments` | `id`, `user_id`, `loan_id`, `account_id`, `amount`, `paid_at` | Full CRUD on own rows; composite owner FKs |
| `loan_balances` *(view)* | `paid_total`, `remaining_amount` | `security_invoker = true`, `SELECT` only for `authenticated` |
| `habits` | `id`, `user_id`, `name`, `reminder_time`, `days_of_week[]` | Full CRUD on own rows; `unique (id, user_id)` |
| `habit_logs` | `id`, `user_id`, `habit_id`, `log_date` | Full CRUD on own rows; `unique (habit_id, log_date)` + composite owner FK |
| `documents` | `id`, `user_id`, `title`, `file_path`, `expiry_date` | Full CRUD on own rows |

### Functions & Triggers
- `public.set_updated_at()` (`security invoker`, `search_path = ''`) — updates `updated_at` on row edits.
- `public.handle_new_user()` (`security definer`, `search_path = ''`, execute revoked from `public`/`anon`/`authenticated`) — creates `profiles` row on `auth.users` insert.
- `public.enforce_monitor_limit()` (`security invoker`, `search_path = ''`) — blocks >10 monitors per user.
- `public.pay_bill(p_bill_id, p_account_id, p_category_id, p_amount)` (`security invoker`, `search_path = ''`, `authenticated` only) — atomically inserts expense transaction and advances `next_due_date`.

### Storage Buckets (Private)
- `avatars` — max 2 MB, `image/jpeg|png|webp`, folder-scoped RLS `(storage.foldername(name))[1] = auth.uid()::text`.
- `documents` — max 10 MB, `image/jpeg|png|webp|application/pdf`, folder-scoped RLS `(storage.foldername(name))[1] = auth.uid()::text`.

### Edge Functions (Deployed & Active)
| Slug | `verify_jwt` | Auth | Purpose |
| --- | --- | --- | --- |
| `check-websites` | `false` | Constant-time `x-cron-secret` header | Parallel 10s checks, SSRF/redirect protection, 2-fail incident opening, recovery closing, Expo Push alerts, deletes `DeviceNotRegistered` tokens |
| `check-my-site` | `true` | User JWT + RLS check | In-app manual check button (**Tools → Monitor → Check all sites now**) |
| `delete-account` | `true` | User JWT | Removes user's `avatars`/`documents` storage folders and deletes `auth.users` row (cascades all data) |

### Cron Jobs & Vault
- **Vault secrets configured:** `project_url`, `cron_secret`
- **Edge Function secret configured:** `CRON_SECRET`
- **Active `pg_cron` jobs:**
  - `check-websites` — `*/5 * * * *` (calls `check-websites` via `pg_net`)
  - `cleanup-monitor-checks` — `0 3 * * *` (deletes checks older than 7 days)

---

## 5. Known Remaining Manual / Release Tasks

- **Dev test account:** `hmjubair12@gmail.com` manually confirmed in Supabase Auth (`profiles` row exists with `currency: 'BDT'`).
- **Pre-existing Supabase advisor notices:**
  - `public.rls_auto_enable()` (`lint 0028` / `0029`) — Supabase starter function callable by `anon`/`authenticated`.
  - `auth_leaked_password_protection` — Dashboard toggle currently disabled.
- **Deferred until APK release / redesign complete:**
  1. Supabase custom SMTP (`smtp.gmail.com:465` + App Password) and `{{ .Token }}` in **Confirm signup** & **Reset password** email templates (dev & prod).
  2. Test live OTP signup & password reset with 2 accounts.
  3. Second test user in-app verification across all screens (SQL RLS isolation already verified for every table).
  4. `npx expo install expo-dev-client`, `eas login`, `eas init`, `eas credentials` (upload Firebase FCM V1 service account key outside Git), build dev client / preview APK.
  5. Create & configure `toolbox-prod` Supabase project (link, `db push`, `CRON_SECRET`, deploy functions, Vault, cron, SMTP, EAS prod env vars).
