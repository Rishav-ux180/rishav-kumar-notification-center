import test from "node:test";
import assert from "node:assert/strict";
import {
  countUnread,
  groupNotifications,
  markAllRead,
  normalizeNotifications,
  relativeTime,
  setRead,
} from "../src/notification-center/logic";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();
const good = (id: string, read = false, msAgo = 1000) => ({ id, title: `T ${id}`, createdAt: iso(msAgo), read });

test("normalize: rejects non-array input with an error", () => {
  for (const bad of [null, undefined, {}, "x", 42]) {
    assert.ok(normalizeNotifications(bad).error);
  }
});

test("normalize: empty array is valid, not an error", () => {
  assert.deepEqual(normalizeNotifications([]), { items: [], skipped: 0, error: null });
});

test("normalize: skips invalid entries and duplicates, counts them", () => {
  const r = normalizeNotifications([
    good("a"),
    good("a"), // duplicate
    { id: "b", title: "x", createdAt: "nope", read: false }, // bad date
    { id: "c", createdAt: iso(1), read: false }, // no title
    { title: "no id", createdAt: iso(1), read: false },
    { id: "d", title: "x", createdAt: iso(1), read: "yes" }, // read not boolean
    null,
    "str",
    good("e"),
  ]);
  assert.equal(r.items.length, 2);
  assert.equal(r.skipped, 7);
});

test("normalize: missing read means unread; unknown kind is ignored not fatal", () => {
  const r = normalizeNotifications([{ id: "a", title: "x", createdAt: iso(1), kind: "weird" }]);
  assert.equal(r.items[0]?.read, false);
  assert.equal(r.items[0]?.kind, undefined);
});

test("group: splits unread/read and sorts newest first", () => {
  const items = [good("old", false, 5000), good("new", false, 1000), good("r1", true, 3000), good("r2", true, 2000)].map(
    (n) => normalizeNotifications([n]).items[0]!,
  );
  const g = groupNotifications(items);
  assert.deepEqual(g.unread.map((n) => n.id), ["new", "old"]);
  assert.deepEqual(g.read.map((n) => n.id), ["r2", "r1"]);
});

test("group: does not mutate its input", () => {
  const items = normalizeNotifications([good("a", false, 5), good("b", false, 1)]).items;
  const copy = JSON.stringify(items);
  groupNotifications(items);
  assert.equal(JSON.stringify(items), copy);
});

test("setRead / markAllRead / countUnread", () => {
  const items = normalizeNotifications([good("a"), good("b"), good("c", true)]).items;
  assert.equal(countUnread(items), 2);
  const one = setRead(items, "a", true);
  assert.equal(countUnread(one), 1);
  assert.equal(countUnread(items), 2); // original untouched
  assert.equal(countUnread(markAllRead(items)), 0);
  assert.equal(countUnread(setRead(one, "a", false)), 2);
  assert.equal(setRead(items, "missing", true).length, 3);
});

test("relativeTime buckets", () => {
  const rt = (ago: number) => relativeTime(iso(ago), NOW);
  assert.equal(rt(10_000), "Just now");
  assert.equal(rt(-5_000), "Just now"); // slightly in the future
  assert.equal(rt(5 * 60_000), "5 min ago");
  assert.equal(rt(3 * 3_600_000), "3 h ago");
  assert.equal(rt(30 * 3_600_000), "Yesterday");
  assert.equal(rt(3 * 86_400_000 + 1000), "3 days ago");
  assert.match(rt(20 * 86_400_000), /\d{4}/); // plain date after a week
  assert.equal(relativeTime("garbage", NOW), "");
});
