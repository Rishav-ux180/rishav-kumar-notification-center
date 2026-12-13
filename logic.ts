/** Pure functions: no React, no DOM, so they are easy to test on their own. */
import type { NormalizeResult, NotificationItem, NotificationKind } from "./types";

const KINDS: readonly NotificationKind[] = ["info", "success", "warning", "alert"];

function toItem(raw: unknown): NotificationItem | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;

  const id = typeof r.id === "string" ? r.id.trim() : "";
  const title = typeof r.title === "string" ? r.title.trim() : "";
  if (!id || !title) return null;

  if (typeof r.createdAt !== "string" || !Number.isFinite(Date.parse(r.createdAt))) return null;

  // Missing "read" means unread. Anything that is not a boolean is treated as bad data.
  if (r.read !== undefined && typeof r.read !== "boolean") return null;

  if (r.message !== undefined && typeof r.message !== "string") return null;

  const item: NotificationItem = { id, title, createdAt: r.createdAt, read: r.read === true };
  if (typeof r.message === "string" && r.message.trim()) item.message = r.message.trim();
  // An unknown "kind" is not worth dropping the whole notification for, so just ignore it.
  if (typeof r.kind === "string" && (KINDS as readonly string[]).includes(r.kind)) {
    item.kind = r.kind as NotificationKind;
  }
  return item;
}

/** Turns anything into a clean list. Never throws. */
export function normalizeNotifications(input: unknown): NormalizeResult {
  if (!Array.isArray(input)) {
    return { items: [], skipped: 0, error: "Notifications must be provided as a list." };
  }
  const seen = new Set<string>();
  const items: NotificationItem[] = [];
  let skipped = 0;
  for (const raw of input) {
    const item = toItem(raw);
    if (!item || seen.has(item.id)) {
      skipped += 1;
      continue;
    }
    seen.add(item.id);
    items.push(item);
  }
  return { items, skipped, error: null };
}

function newestFirst(a: NotificationItem, b: NotificationItem): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id);
}

/** Splits into unread and read, each sorted newest first. */
export function groupNotifications(items: readonly NotificationItem[]) {
  const sorted = [...items].sort(newestFirst);
  return {
    unread: sorted.filter((n) => !n.read),
    read: sorted.filter((n) => n.read),
  };
}

export function countUnread(items: readonly NotificationItem[]): number {
  return items.reduce((total, n) => total + (n.read ? 0 : 1), 0);
}

export function setRead(items: readonly NotificationItem[], id: string, read: boolean): NotificationItem[] {
  return items.map((n) => (n.id === id ? { ...n, read } : n));
}

export function markAllRead(items: readonly NotificationItem[]): NotificationItem[] {
  return items.map((n) => (n.read ? n : { ...n, read: true }));
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", then a plain date. */
export function relativeTime(createdAt: string, now: Date | number = Date.now()): string {
  const then = Date.parse(createdAt);
  const nowMs = typeof now === "number" ? now : now.getTime();
  if (!Number.isFinite(then) || !Number.isFinite(nowMs)) return "";
  const diff = nowMs - then;
  if (diff < MINUTE) return "Just now"; // also covers timestamps slightly in the future
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h ago`;
  const days = Math.floor(diff / DAY);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(then).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
