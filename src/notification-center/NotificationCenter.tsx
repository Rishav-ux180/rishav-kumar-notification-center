import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./notification-center.css";
import {
  countUnread,
  groupNotifications,
  markAllRead,
  normalizeNotifications,
  relativeTime,
  setRead,
} from "./logic";
import type { NotificationCenterProps, NotificationItem, NotificationKind } from "./types";

type State = {
  status: "loading" | "ready" | "error";
  items: NotificationItem[];
  skipped: number;
  error: string | null;
};

const KIND_LABEL: Record<NotificationKind, string> = {
  info: "Info",
  success: "Success",
  warning: "Warning",
  alert: "Alert",
};

function fromData(input: unknown): State {
  const result = normalizeNotifications(input);
  if (result.error) return { status: "error", items: [], skipped: 0, error: result.error };
  return { status: "ready", items: result.items, skipped: result.skipped, error: null };
}

function errorText(err: unknown): string {
  return err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.";
}

/**
 * A notification list that keeps unread and read notifications in two groups.
 * See the README for the props and a usage example.
 */
export function NotificationCenter(props: NotificationCenterProps) {
  const { notifications, loadNotifications, title = "Notifications", now, onReadChange, onMarkAllRead, className } = props;

  const uid = useId();
  const [state, setState] = useState<State>(() =>
    loadNotifications ? { status: "loading", items: [], skipped: 0, error: null } : fromData(notifications ?? []),
  );
  const [attempt, setAttempt] = useState(0);
  const [readOpen, setReadOpen] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [tick, setTick] = useState(0); // bumps every minute so "5 min ago" stays fresh

  const headingRef = useRef<HTMLHeadingElement>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterRender = useRef<string | null>(null);

  // Load data: either from the prop or from the async loader.
  useEffect(() => {
    if (!loadNotifications) {
      setState(fromData(notifications ?? []));
      return;
    }
    let cancelled = false; // ignore answers that arrive after we moved on
    setState({ status: "loading", items: [], skipped: 0, error: null });
    Promise.resolve()
      .then(loadNotifications)
      .then((data) => {
        if (!cancelled) setState(fromData(data));
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: "error", items: [], skipped: 0, error: errorText(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [loadNotifications, notifications, attempt]);

  useEffect(() => {
    if (now !== undefined) return;
    const timer = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(timer);
  }, [now]);

  // When an item jumps to the other group its button is re-created, so put keyboard focus back on it.
  useLayoutEffect(() => {
    const id = focusAfterRender.current;
    if (id) {
      buttonRefs.current.get(id)?.focus();
      focusAfterRender.current = null;
    }
  });

  const { unread, read } = useMemo(() => groupNotifications(state.items), [state.items]);
  const clock = now ?? Date.now() + tick * 0; // tick is only here to trigger a re-render

  function toggle(item: NotificationItem) {
    const nextRead = !item.read;
    focusAfterRender.current = item.id;
    setState((s) => ({ ...s, items: setRead(s.items, item.id, nextRead) }));
    const unreadAfter = unread.length + (nextRead ? -1 : 1);
    setAnnouncement(`Marked "${item.title}" as ${nextRead ? "read" : "unread"}. ${unreadAfter} unread.`);
    onReadChange?.({ ...item, read: nextRead }, nextRead);
  }

  function markEverythingRead() {
    const ids = unread.map((n) => n.id);
    if (ids.length === 0) return;
    setState((s) => ({ ...s, items: markAllRead(s.items) }));
    setAnnouncement(`All ${ids.length} unread notifications marked as read.`);
    headingRef.current?.focus(); // the button is about to be disabled, so don't leave focus on it
    onMarkAllRead?.(ids);
  }

  const total = state.items.length;
  const unreadCount = countUnread(state.items);
  const titleId = `${uid}-title`;
  const readListId = `${uid}-read-list`;

  function renderItem(item: NotificationItem) {
    const label = item.read ? "Mark as unread" : "Mark as read";
    return (
      <li key={item.id} className={`nc-item ${item.read ? "is-read" : "is-unread"}`}>
        <div className="nc-item__body">
          <div className="nc-item__meta">
            {item.kind && <span className={`nc-kind nc-kind--${item.kind}`}>{KIND_LABEL[item.kind]}</span>}
            <time className="nc-item__time" dateTime={item.createdAt}>
              {relativeTime(item.createdAt, clock)}
            </time>
          </div>
          <p className="nc-item__title">
            {!item.read && <span className="nc-item__dot" aria-hidden="true" />}
            {item.title}
            {!item.read && <span className="nc-sr-only"> (unread)</span>}
          </p>
          {item.message && <p className="nc-item__message">{item.message}</p>}
        </div>
        <button
          type="button"
          className="nc-btn nc-btn--ghost"
          aria-label={`${label}: ${item.title}`}
          ref={(el) => {
            if (el) buttonRefs.current.set(item.id, el);
            else buttonRefs.current.delete(item.id);
          }}
          onClick={() => toggle(item)}
        >
          {label}
        </button>
      </li>
    );
  }

  return (
    <section className={`nc ${className ?? ""}`.trim()} aria-labelledby={titleId} aria-busy={state.status === "loading"}>
      <header className="nc__header">
        <div>
          <h2 className="nc__title" id={titleId} ref={headingRef} tabIndex={-1}>
            {title}
          </h2>
          {state.status === "ready" && (
            <p className="nc__summary">
              {total === 0 ? "Nothing to show" : unreadCount === 0 ? "You are all caught up" : `${unreadCount} unread of ${total}`}
            </p>
          )}
        </div>
        {state.status === "ready" && total > 0 && (
          <button type="button" className="nc-btn nc-btn--primary" onClick={markEverythingRead} disabled={unreadCount === 0}>
            Mark all as read
          </button>
        )}
      </header>

      <div className="nc-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {state.status === "loading" && (
        <div className="nc-skeleton" role="status">
          <span className="nc-sr-only">Loading notifications…</span>
          {[0, 1, 2].map((i) => (
            <div className="nc-skeleton__row" key={i} aria-hidden="true">
              <span className="nc-skeleton__line nc-skeleton__line--short" />
              <span className="nc-skeleton__line" />
              <span className="nc-skeleton__line nc-skeleton__line--medium" />
            </div>
          ))}
        </div>
      )}

      {state.status === "error" && (
        <div className="nc-state nc-state--error" role="alert">
          <p className="nc-state__title">We couldn&apos;t load your notifications</p>
          <p className="nc-state__text">{state.error}</p>
          {loadNotifications && (
            <button type="button" className="nc-btn nc-btn--primary" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </button>
          )}
        </div>
      )}

      {state.status === "ready" && total === 0 && (
        <div className="nc-state">
          <p className="nc-state__title">No notifications yet</p>
          <p className="nc-state__text">When something happens, it will show up here.</p>
        </div>
      )}

      {state.status === "ready" && total > 0 && (
        <>
          {state.skipped > 0 && (
            <p className="nc-note" role="status">
              {state.skipped} invalid {state.skipped === 1 ? "notification was" : "notifications were"} skipped.
            </p>
          )}

          <section className="nc-group" aria-labelledby={`${uid}-unread`}>
            <h3 className="nc-group__heading" id={`${uid}-unread`}>
              Unread <span className="nc-count">{unread.length}</span>
            </h3>
            {unread.length > 0 ? (
              <ul className="nc-list">{unread.map(renderItem)}</ul>
            ) : (
              <p className="nc-empty">No unread notifications. Nice.</p>
            )}
          </section>

          <section className="nc-group" aria-labelledby={`${uid}-read`}>
            <h3 className="nc-group__heading" id={`${uid}-read`}>
              <button
                type="button"
                className="nc-group__toggle"
                aria-expanded={readOpen}
                aria-controls={readListId}
                onClick={() => setReadOpen((open) => !open)}
              >
                <span className={`nc-chevron ${readOpen ? "is-open" : ""}`} aria-hidden="true" />
                Read <span className="nc-count">{read.length}</span>
              </button>
            </h3>
            <div id={readListId} hidden={!readOpen}>
              {read.length > 0 ? (
                <ul className="nc-list">{read.map(renderItem)}</ul>
              ) : (
                <p className="nc-empty">Notifications you have read will appear here.</p>
              )}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
