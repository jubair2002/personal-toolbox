# Personal Toolbox App: Implementation Plan

An Android app built with Expo (React Native) and Supabase, developed on a low-spec Linux laptop and tested with Expo Go. No Android Studio is needed. Checked December 2026.

## 1. Decisions

- **App:** Expo with TypeScript and Expo Router.
- **Backend:** Supabase free tier.
- **Login:** email and password only.
- **Tools:** expenses, website monitor, tasks, bills, notes, loan book, habits, documents.
- **Notifications:** local notifications for reminders (these work in Expo Go), and Expo push with Firebase for website alerts (needs a development build or APK).
- **Final app:** APK built in Expo’s cloud (EAS). The free plan allows up to 15 Android builds a month, and the queue can be slow.
- **Defaults:** BDT currency, internet required except for already scheduled reminders.

## 2. What you need

| Where | Item |
| --- | --- |
| Laptop | Git, nvm with Node.js LTS, a browser, Claude Code or Antigravity |
| Phone | Expo Go from the Play Store |
| Accounts | Supabase, Expo (expo.dev), GitHub (private repo), Gmail for sending emails, Firebase (free) |

On a weak laptop, Claude Code in a terminal with a light editor uses less memory than a full IDE. Claude Code needs a paid plan or API credits. Antigravity has a free tier.

## 3. Laptop setup

These commands are for Ubuntu or Debian based Linux.

```bash
sudo apt update && sudo apt install -y git curl
# install nvm using the command on github.com/nvm-sh/nvm, reopen the terminal
nvm install --lts
node -v && npm -v
```

Install your AI tool from its official website.

## 4. Create the project

**Match the Expo version to Expo Go.** The Play Store version supports SDK 58 now and is due to move to SDK 59 in early January 2027. Check the supported SDK inside Expo Go, and use that number below. Older Expo Go versions are at expo.dev/go.

```bash
npx create-expo-app@latest toolbox --template default@sdk-58
cd toolbox
npx expo install @supabase/supabase-js react-native-url-polyfill @react-native-async-storage/async-storage expo-notifications expo-local-authentication expo-image-picker expo-image-manipulator expo-file-system expo-sharing react-native-svg expo-linear-gradient react-native-gifted-charts @tanstack/react-query date-fns
npx supabase init
npx expo start
```

Scan the QR code with Expo Go. Phone and laptop must be on the same Wi-Fi. If it does not connect, run `npx expo start --tunnel`.

## 5. Supabase setup and values

Create two projects: `toolbox-dev` for building and `toolbox-prod` for real use. Choose a nearby region such as Singapore or Mumbai.

| Value | Where to get it | Where it goes |
| --- | --- | --- |
| Project URL | Connect button or API settings | `.env` |
| Publishable key (`sb_publishable_`) | Settings, API Keys | `.env` |
| Project ref | The ID in the project URL | MCP config and CLI |
| Database password | You set it when creating the project | Typed into the CLI only |
| Secret key (`sb_secret_`) | Settings, API Keys | Never in the app. Edge Functions receive it automatically |
| Gmail app password | Google account, after enabling 2-step verification | Supabase SMTP settings |
| Cron secret | Run `openssl rand -hex 32` | Function secrets and Vault |

Use the publishable and secret keys, not the old `anon` and `service_role` keys, which Supabase is retiring.

Create `.env` and add it to `.gitignore`:

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_DEV_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
```

In the dashboard of both projects:

1. Keep the Email provider and email confirmation on. Set minimum password length to 8.
2. Set custom SMTP: host `smtp.gmail.com`, port `465`, your Gmail address and app password.
3. In the confirm signup and reset password email templates, add `{{ .Token }}` so users get a code.

## 6. Connect MCP (development project only)

Claude Code, run inside the project folder:

```bash
claude mcp add --scope project --transport http supabase "https://mcp.supabase.com/mcp?project_ref=YOUR_DEV_REF"
claude /mcp
```

Antigravity, in `~/.gemini/antigravity/mcp_config.json`, then restart and approve the login:

```json
{
  "mcpServers": {
    "supabase": {
      "serverUrl": "https://mcp.supabase.com/mcp?project_ref=YOUR_DEV_REF"
    }
  }
}
```

## 7. Rules for the AI agent

Save these in `CLAUDE.md` or the IDE’s rules file.

1. Build one phase at a time and stop for testing.
2. Use only libraries that run in Expo Go. Do not create `android` folders. From Phase 4, push alerts use a cloud development build.
3. Check the Expo documentation for the project’s SDK version before using an API.
4. Save every database change as a file in `supabase/migrations`.
5. Never put a secret key in the app or in Git.
6. Every table gets Row Level Security, policies and grants in the same migration.
7. Ask before deleting data or adding a paid service.

## 8. Folder structure

```
src/
  app/          screens: (auth), (tabs), tool screens
  features/     expenses, monitor, tasks, bills, notes, loans, habits, documents
  lib/          supabase client, notifications, dates, money
  components/   shared UI
supabase/
  migrations/
  functions/    check-websites, delete-account
```

## 9. Database

Every table has `id uuid` primary key, `user_id uuid not null default auth.uid()` referencing `auth.users` with cascade delete, and `created_at timestamptz`. Money is `numeric(14,2)`. For `profiles`, `id` is the user ID.

| Table | Main columns |
| --- | --- |
| profiles | full\_name, currency |
| accounts | name, type, opening\_balance |
| categories | name, kind, monthly\_budget |
| transactions | account\_id, to\_account\_id, category\_id, type, amount, note, happened\_at |
| tasks | title, due\_at, repeat\_rule, priority, done\_at |
| bills | name, amount, next\_due\_date, repeat\_rule, remind\_days\_before |
| notes | title, body, tags, pinned |
| loans | person, direction, amount, loan\_date, due\_date |
| loan\_payments | loan\_id, account\_id, amount, paid\_at |
| habits | name, reminder\_time, days\_of\_week |
| habit\_logs | habit\_id, log\_date (unique per habit and date) |
| documents | title, file\_path, expiry\_date |
| monitors | name, url, active, last\_status, last\_checked\_at, fail\_count |
| monitor\_checks | monitor\_id, is\_up, status\_code, response\_ms, checked\_at |
| incidents | monitor\_id, started\_at, ended\_at, reason |

Balances are calculated from records. Views use `security_invoker = true`.

A `push_tokens` table (token, device\_name) stores each phone’s Expo push token, with the same RLS rules.

## 10. Security

```sql
alter table public.tasks enable row level security;
grant select, insert, update, delete on public.tasks to authenticated;
create policy "own rows" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
```

- Users can only read `monitor_checks` and `incidents`. The server writes them.
- Foreign keys between user tables include the owner, such as `(account_id, user_id)`.
- Documents use a private bucket with paths `{user_id}/{file}`. Storage policies require the first folder to equal `auth.uid()`.
- The fingerprint lock protects the screen only. It does not encrypt files.
- Run the Supabase security advisor after each migration.

## 11. Login flow

1. Sign up with name, email and password, then enter the emailed code.
2. A database trigger creates the profile.
3. Forgot password: enter email, type the code, set a new password.
4. Keep the session in AsyncStorage.
5. On logout, delete this phone’s push token, cancel scheduled notifications and clear cached data.

## 12. Website monitor

- The `check-websites` function has `verify_jwt = false` and rejects any request without the correct `x-cron-secret` header.
- It checks active sites in parallel with a 10 second timeout.
- After 2 failures it opens an incident and sends one push alert. On recovery it closes it and alerts again.
- Limits: 10 sites per user, `http` and `https` only, no private network addresses, including after redirects.
- A daily job deletes checks older than 7 days.

Store `project_url` and `cron_secret` in Vault, enable `pg_cron` and `pg_net`, then schedule:

```sql
select cron.schedule('check-websites', '*/5 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/check-websites',
    headers := jsonb_build_object('x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))
  );
$$);
```

### Push alerts with Firebase (do this in Phase 4)

**By hand:**

1. Choose a unique package name, such as `com.yourname.toolbox`, and set it as `expo.android.package` in `app.json`.
2. At console.firebase.google.com, create a project and add an Android app with that exact package name.
3. Download `google-services.json` into the project folder.
4. In Firebase Project settings, Service accounts, choose Generate new private key. Keep this file outside Git and never paste it into a chat.
5. Install the tools and link the project:

```bash
npm install -g eas-cli
eas login
eas init
eas build:configure
```

6. Run `eas credentials`, choose Android, then the build profile, then Google Service Account. Upload the private key for Push Notifications (FCM V1).

**By the AI agent:**

- Set `expo.android.googleServicesFile` to `./google-services.json`.
- Ask notification permission, get the Expo push token with the EAS project ID, and save it in `push_tokens`. Skip this step in Expo Go so the app does not crash.
- Have `check-websites` send alerts to `https://exp.host/--/api/v2/push/send`, only to the owner’s tokens, and remove tokens reported as unregistered.

**Build and test:**

```bash
npx expo install expo-dev-client expo-device expo-constants
eas build -p android --profile development
npx expo start --dev-client
```

Install the build on your phone and send a test alert from Settings. Rebuild only when native libraries or settings change. Other users only need to install the APK and allow notifications.

## 13. Screens

Bottom tabs: **Home, Money, Tasks, Tools, Settings**, plus a quick-add button.

- **Home:** today’s tasks, bills due in 7 days, month spending, sites down.
- **Money:** transactions, accounts, budgets, charts, loan book.
- **Tasks:** tasks and habits.
- **Tools:** monitor, bills, notes, documents.
- **Settings:** profile, notification setup and test, export, logout, delete account.

Paying a bill records an expense and moves the due date. Reschedule notifications after login and after every edit.

## 14. Build phases

| Phase | Build | Done when |
| --- | --- | --- |
| 0 | Setup from sections 3 to 6 | Starter app opens in Expo Go |
| 1 | Sign up, login, reset, profile | Two test accounts work |
| 2 | Expenses, accounts, budgets | Balances match manual totals |
| 3 | Tasks, bills, reminders | Reminder arrives with the app in the background |
| 4 | Website monitor | A broken test URL sends one alert |
| 5 | Notes, loans, habits | Add, edit and delete work |
| 6 | Documents and app lock | Another account cannot open your file |
| 7 | Export, account deletion, release | APK installs and works |

After every phase, log in as a second user and confirm the first user’s data cannot be seen or changed.

## 15. Release

Apply the tested setup to the real project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROD_REF
npx supabase db push
npx supabase secrets set CRON_SECRET=your_prod_secret
npx supabase functions deploy
```

Check that the storage bucket, cron job, Vault values, SMTP and email templates also exist in production.

Then build the APK:

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

- In `eas.json`, the `preview` profile needs `"distribution": "internal"` and `"android": { "buildType": "apk" }`.
- Set the two `EXPO_PUBLIC_` values for that profile with the **production** URL and key, using EAS environment variables. Your local `.env` keeps the development values.
- Set a unique Android package name in `app.json`, such as `com.yourname.toolbox`.
- Back up the signing key with `eas credentials`.
- Test reminders again in the APK, with battery saving on.
- The free tier has no backups, so export data and document files regularly.

## 16. First prompt for the agent

> Read this whole plan and follow section 7. Start Phase 0 only. First check my Node version, the Expo SDK in the project and the MCP connection. List what I must do by hand, and wait for my confirmation before changing anything.
