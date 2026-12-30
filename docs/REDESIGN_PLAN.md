# Personal Toolbox: Redesign Plan (before first build)

Baseline: `docs/CURRENT_DESIGN_IMPLEMENTATION.md` and `docs/TASKS.md`. Where this plan differs on UI or navigation, this plan wins.

## 0. Rules for the AI agent

1. Follow the existing rules in `AGENTS.md`. Do one phase at a time, then stop for my test in Expo Go.
2. Commit to Git before each phase.
3. Keep the database, RLS policies and Edge Functions unchanged unless a phase says otherwise. Ask first.
4. Use only libraries that work in Expo Go with SDK 58. Install with `npx expo install`.
5. Do not run any EAS build until Phase R6.
6. Add phases R1 to R6 to `TASKS.md` and tick items only after testing them.

## R1. Fix the amount input crash (do this first)

**Problem:** typing an amount in an input shows a blank page and errors.

The cause is not known yet. Reproduce it, read the full red-screen or Metro terminal error, and fix the root cause. Do not only hide it with `try/catch`.

Check these likely areas:

- Money formatting or charts receiving `NaN`, `undefined` or `Infinity` while typing.
- Live formatting that writes back into the input on every keystroke.
- Date functions formatting an incomplete or invalid date.
- `SheetModal` with keyboard handling and nested scroll views losing its height.
- Components defined inside other components, which remount on each keystroke.
- React Compiler. Disable it temporarily to test whether it is involved.

**Required behaviour for one shared `AmountInput`:**

- Keeps the value as a string while typing, with `keyboardType="decimal-pad"`.
- Allows digits and one decimal point, up to 2 decimals and 12 whole digits.
- Converts to a number only on save. Empty, zero or invalid values show a message under the field.
- Opening balance may be zero. Other amounts must be above zero.

Use it in accounts, budgets, transactions, bills, bill payment, loans and loan payments. Add an error boundary with a "Try again" button so no screen can go blank.

**Done when:** every amount field accepts `0`, `12.5`, `100000`, a pasted `1,200` and an emptied value without crashing.

## R2. Design system

Direction: a calm, clear daily ledger. Numbers are the most prominent thing. No gradients, no rainbow icons.

| Token | Light | Dark |
| --- | --- | --- |
| background | `#F5F5F8` | `#101017` |
| surface | `#FFFFFF` | `#1A1A23` |
| surfaceMuted | `#ECECF2` | `#242430` |
| text | `#17162B` | `#F4F4F8` |
| textSecondary | `#62617A` | `#A3A2B8` |
| accent | `#5546D8` | `#A398FF` |
| onAccent | `#FFFFFF` | `#17162B` |
| income | `#137A4B` | `#4CD49A` |
| expense | `#C13B45` | `#FF8A90` |
| warning | `#9A5B00` | `#F2B84B` |

- **Font:** Manrope (`@expo-google-fonts/manrope`), weights 500, 600 and 700. Check that `৳` displays correctly, and use the system font for it if not.
- **Type sizes:** 34 balance, 22 screen title, 17 section title, 15 body, 13 caption. Tabular numbers for money.
- **Spacing:** 4, 8, 12, 16, 24, 32. Screen padding 16.
- **Shape:** cards 16, inputs and buttons 12, chips fully round. Flat surfaces, no heavy shadows.
- **Lists:** rows with dividers inside one surface, not a separate card for every item.
- **Touch targets:** at least 48 high. Status always uses text or an icon as well as colour.
- **Motion:** only in response to a tap, such as opening a sheet or completing a task.

Shared components: `Button`, `TextField`, `AmountInput`, `DateField`, `Sheet`, `ListRow`, `StatTile`, `FilterChips`, `ScreenHeader`, `EmptyState`, `Skeleton`, `Toast`, `ConfirmDialog`.

## R3. Navigation and screens

Bottom tabs: **Home, Money, Tasks, Tools, Profile**.

Each feature has one home only:

| Place | Contains |
| --- | --- |
| Home | Summary and shortcuts, no settings |
| Money | Transactions, accounts, budgets, reports |
| Tasks | Tasks only |
| Tools | Bills, Website monitor, Notes, Loan book, Habits, Documents |
| Profile | All account and app settings |

Move Loans out of Money and Habits out of Tasks into Tools.

### Home

```
Good morning, {name}
Total balance          [hide]
৳ 00,000
In this month | Spent this month
[Add expense] [Add income] [Add task]
Needs attention
  overdue tasks, bills due, sites down
Today
  today's tasks
Recent transactions (5)
```

- No avatar menu, gear, sign out or profile editing on Home.
- Tapping a summary row opens its real screen.
- Hide "Needs attention" when there is nothing in it.

### Money

Top filter: **Activity, Accounts, Budgets, Reports**. Activity has month switching, search, type filter and date groups. Reports shows the category donut and 6-month bars with a text total for each.

### Tasks

Filters: **Today, Upcoming, Done**. Tap the circle to complete, tap the row to edit.

### Tools

A clean vertical (serial) list of rows inside one flat surface. Each row has a proper icon/logo, the tool name, one live status line (such as "2 bills due" or "All sites up"), and a chevron. Tapping opens a **full screen** with its own route, back button, list and add button. Remove the old segmented control.

```
src/app/(tabs)/...
src/app/tools/bills.tsx
src/app/tools/monitor/index.tsx, [id].tsx
src/app/tools/notes/index.tsx, [id].tsx
src/app/tools/loans/index.tsx, [id].tsx
src/app/tools/habits.tsx
src/app/tools/documents.tsx
src/app/tools/network.tsx
```

**New module — Network Activity (`src/app/tools/network.tsx`):**
- Connection type (Wi-Fi / Cellular / Ethernet / None), connected & internet reachability status, airplane mode status, local IP address (`expo-network`, works in Expo Go SDK 58).
- Live latency (ms) and download speed test (Mbps) using a timed HTTPS transfer with a clear Start Test button.
- Note: Wi-Fi band (2.4 GHz / 5 GHz), SSID, link speed, and RSSI dBm are restricted in Expo Go and require a native dev build with location permission; show a clean note until a dev build is added (never fake values).

### Profile

- **Account:** photo, name, email.
- **Preferences:** currency, theme (System, Light, Dark), hide balances.
- **Notifications:** permission status, push registration, send test.
- **Sign out**, then **Delete account** separated at the bottom with confirmation.
- *(Removed from user-facing Profile per user request: App Lock toggle and Export Data option.)*

### Auth

Simple single-column screens. Show errors under the field, disable the button while loading, and use a clear 6-digit code screen with resend. Match the code length to the Supabase setting.

## R4. States and quality (apply to every screen)

- Loading skeleton, empty state with one action, error state with Retry.
- A toast after save and delete. Confirm before every delete.
- Disable Save while saving to prevent duplicate records.
- The keyboard never covers the focused field or Save button.
- Android back closes an open sheet before leaving the screen.
- Offline: show "No internet connection" and keep what the user typed.
- Works in light and dark, on a small screen and with large font size.

## R5. New features

1. Native date and time pickers (`@react-native-community/datetimepicker`), replacing typed dates.
2. Edit a transaction's date.
3. Search transactions and notes.
4. Loan detail screen with payment history.
5. Website detail screen with response times and incident history.
6. Habit reminders and document expiry reminders (local notifications, cancelled on logout).
7. CSV export per module.
8. Hide balances and theme choice, saved on the phone.

**Check and report before changing:** record a loan payment from an account and see whether that account balance changes. The current document suggests balances may include transactions only. If so, propose a migration and wait for approval.

## R6. Test, then build

Test in Expo Go with two accounts:

- [ ] No crash or blank screen in any form
- [ ] Balances match a manual calculation
- [ ] Second account cannot see the first account's data or files
- [ ] Reminders arrive with the app in the background
- [ ] No setting or action has two homes (Home shortcuts are the only repeat)
- [ ] `npx expo lint`, `npx tsc --noEmit` and `npx expo-doctor` pass

Then finish the deferred items in `TASKS.md`: SMTP and email code templates, `eas init`, upload the Firebase private key with `eas credentials`, install `expo-dev-client`, build a development APK and test push alerts. After that, set up production and build the preview APK.
