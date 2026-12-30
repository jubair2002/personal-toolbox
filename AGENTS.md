# Personal Toolbox — Agent Rules

This is an Expo (React Native) + Supabase Android app built with TypeScript and Expo Router.

## Project Workflow Rules (Plan Section 7)

1. Build **one phase at a time** and stop for testing before starting the next phase.
2. Use only libraries that run in **Expo Go**. Do not create or edit `android/` or `ios/` folders manually (Continuous Native Generation — configure native behavior in `app.json` and config plugins). From Phase 4, push alerts use a cloud development build (`eas build --profile development`).
3. Check the **Expo documentation** for the project's SDK version (`https://docs.expo.dev/versions/v58.0.0/` or `https://docs.expo.dev/llms.txt`) before using an Expo, EAS, or React Native API.
4. Save every database change as a file in `supabase/migrations/`.
5. **Never** put a secret key (`sb_secret_`, `service_role`, SMTP password, `CRON_SECRET`, or Firebase service account key) in the app or in Git.
6. Every table gets **Row Level Security**, policies, and explicit `GRANT`s in the same migration. Views use `security_invoker = true`.
7. **Ask before deleting data or adding a paid service.**
8. After every phase, verify data isolation with a second test user account and run Supabase security advisors (`get_advisors`).

## Commands

```bash
npx expo install <package>  # ALWAYS use instead of npm install — resolves SDK-compatible versions
npx expo start              # start the dev server (or --tunnel if Wi-Fi blocks LAN)
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — keep non-route code outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.

## Project Defaults

- Android package name: `com.jubair.toolbox`
- Expo SDK: `58`
- Currency default: `BDT`
- Auth: email + password only, OTP code verification (`{{ .Token }}`), session in `AsyncStorage`
- Push alerts (Phase 4+): Expo Push + Firebase FCM V1 (`push_tokens` table, skip registration in Expo Go)
- Task tracker: keep `docs/TASKS.md` updated as steps complete.
