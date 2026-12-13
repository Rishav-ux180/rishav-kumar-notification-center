# Notification center (FE-013)

A small, reusable **React + TypeScript** component that shows notifications in two groups, **Unread** and **Read**, with loading, empty and error states.

- **Live demo:** [LIVE_LINK]
- **Author:** Krishna

## Run it

```bash
npm install
npm run build        # bundles the demo into docs/
npm test             # unit tests + build + browser tests
npx serve docs       # or open docs/index.html through any static server
```

## Use it in your app

Copy `src/notification-center/` into your project (it has no dependencies besides React).

```tsx
import { NotificationCenter, type NotificationItem } from "./notification-center";

const data: NotificationItem[] = [
  { id: "1", title: "Build failed", createdAt: "2026-12-13T09:30:00Z", read: false, kind: "alert" },
  { id: "2", title: "Deploy finished", createdAt: "2026-12-12T18:00:00Z", read: true, kind: "success" },
];

// Static data
<NotificationCenter title="Alerts" notifications={data} />

// Or from an API (keep the function's identity stable, e.g. useCallback)
<NotificationCenter loadNotifications={() => fetch("/api/notifications").then(r => r.json())} />
```

## Props

| Prop | Type | Notes |
|---|---|---|
| `notifications` | `NotificationItem[]` | Data to show now. Use a stable reference. |
| `loadNotifications` | `() => Promise<NotificationItem[]>` | Async source. Shows loading, then data or an error with "Try again". |
| `title` | `string` | Heading. Default "Notifications". |
| `now` | `Date \| number` | Clock for "5 min ago". Handy for tests and screenshots. |
| `onReadChange` | `(item, read) => void` | After one item is toggled. |
| `onMarkAllRead` | `(ids) => void` | After "Mark all as read". |
| `className` | `string` | Extra class on the outer element. |

`NotificationItem`: `id` (unique string), `title`, `createdAt` (ISO date), `read` (boolean), optional `message`, optional `kind` (`info | success | warning | alert`).

## What it does with bad input

| Input | Result |
|---|---|
| Not an array | Error state |
| `[]` | Empty state |
| Entries with missing id/title, a bad date, a non-boolean `read`, or a duplicate id | Skipped, and a note says how many |
| Loader rejects | Error state with a retry button |
| Loader answer arrives after the data changed | Ignored |

## Accessibility

Real `<button>` elements with names like "Mark as read: Build failed"; groups are labelled regions; the Read group collapses with `aria-expanded`; changes are announced in a polite live region; focus follows an item to its new group; errors use `role="alert"`; the type of a notification is text, not only colour; visible focus rings; reduced-motion and dark-mode styles.

## Tests

- `tests/logic.test.ts`: 8 unit tests of the pure functions (`node:test` via `tsx`).
- `tests/e2e.test.cjs`: 16 browser tests (Playwright) covering grouping, toggling, focus, keyboard, mark all, collapse, every state, second dataset, 360px width, and no console errors.

## Layout

```
src/notification-center/   the component (types, logic, TSX, CSS)
src/demo/                  demo page + mock data
tests/                     unit + browser tests
docs/                      built demo (served by GitHub Pages)
```

## Known limits

Read state lives in the component (it does not save to a server; use the callbacks for that). No pagination or virtual scrolling, so it is meant for lists of tens, not thousands.
