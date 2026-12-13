import type { NotificationItem } from "../notification-center";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Builds mock data relative to a "now" so the demo always looks fresh. */
function at(now: number, ago: number): string {
  return new Date(now - ago).toISOString();
}

export function projectUpdates(now: number): NotificationItem[] {
  return [
    { id: "p1", title: "Priya commented on “Homepage redesign”", message: "Can we try a darker header?", createdAt: at(now, 4 * MIN), read: false, kind: "info" },
    { id: "p2", title: "Build #482 failed", message: "2 tests failed on the main branch.", createdAt: at(now, 35 * MIN), read: false, kind: "alert" },
    { id: "p3", title: "Sprint review moved to 4 PM", createdAt: at(now, 3 * HOUR), read: false, kind: "warning" },
    { id: "p4", title: "Deploy to staging finished", createdAt: at(now, 1 * DAY + 2 * HOUR), read: true, kind: "success" },
    { id: "p5", title: "Arjun invited you to “Q1 planning”", createdAt: at(now, 3 * DAY), read: true, kind: "info" },
    { id: "p6", title: "Weekly summary is ready", message: "12 tasks closed, 5 opened.", createdAt: at(now, 12 * DAY), read: true },
  ];
}

export function shopOrders(now: number): NotificationItem[] {
  return [
    { id: "o1", title: "Order #1042 has shipped", message: "Arrives Thursday.", createdAt: at(now, 20 * MIN), read: false, kind: "success" },
    { id: "o2", title: "Payment failed for order #1043", message: "Please update your card.", createdAt: at(now, 5 * HOUR), read: false, kind: "alert" },
    { id: "o3", title: "Your review was published", createdAt: at(now, 2 * DAY), read: true },
  ];
}

/** Deliberately messy: bad dates, duplicates, wrong types, missing fields. */
export function messyData(now: number): unknown[] {
  return [
    { id: "m1", title: "A good one", createdAt: at(now, 10 * MIN), read: false },
    { id: "m1", title: "Duplicate id", createdAt: at(now, 9 * MIN), read: false },
    { id: "m2", title: "Bad date", createdAt: "not-a-date", read: false },
    { id: "m3", createdAt: at(now, 8 * MIN), read: false },
    { title: "No id", createdAt: at(now, 8 * MIN), read: false },
    { id: "m4", title: "Read flag is a string", createdAt: at(now, 7 * MIN), read: "yes" },
    null,
    "just a string",
    { id: "m5", title: "Another good one", createdAt: at(now, 2 * HOUR), read: true },
  ];
}

export const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
