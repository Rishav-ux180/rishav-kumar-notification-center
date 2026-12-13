/** What a notification looks like. Only these fields are read by the component. */
export type NotificationKind = "info" | "success" | "warning" | "alert";

export interface NotificationItem {
  /** Unique, non-empty. Duplicates are skipped (the first one wins). */
  id: string;
  /** Short headline, required. */
  title: string;
  /** Optional longer text under the headline. */
  message?: string;
  /** ISO 8601 date-time, for example "2026-12-12T09:30:00Z". */
  createdAt: string;
  /** true = already seen. Missing is treated as false (unread). */
  read: boolean;
  /** Optional label shown as a small badge. */
  kind?: NotificationKind;
}

export interface NotificationCenterProps {
  /**
   * Notifications to show right away. Use this OR `loadNotifications`.
   * Changing the array (new reference) resets the component to that data,
   * so pass a stable value (module constant or useMemo).
   */
  notifications?: readonly NotificationItem[];
  /**
   * Async source. While it runs the component shows a loading state; if it
   * rejects it shows an error with a "Try again" button. Wrap it in
   * useCallback (or define it once) so it keeps the same identity.
   */
  loadNotifications?: () => Promise<readonly NotificationItem[]>;
  /** Heading text. Default: "Notifications". */
  title?: string;
  /** "Current time" used for the "5 min ago" labels. Default: the real clock. */
  now?: Date | number;
  /** Called after a single item is marked read or unread. */
  onReadChange?: (item: NotificationItem, read: boolean) => void;
  /** Called after "Mark all as read" with the ids that changed. */
  onMarkAllRead?: (ids: string[]) => void;
  /** Extra class name for the outer element. */
  className?: string;
}

export interface NormalizeResult {
  items: NotificationItem[];
  /** How many entries were dropped because they were invalid or duplicates. */
  skipped: number;
  /** Set when the whole input is unusable (for example, not an array). */
  error: string | null;
}
