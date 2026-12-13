import { StrictMode, useCallback, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { NotificationCenter } from "../notification-center";
import { delay, messyData, projectUpdates, shopOrders } from "./datasets";
import "./demo.css";

type Scenario = "loading" | "empty" | "error" | "invalid" | "allread";

function Playground() {
  const [scenario, setScenario] = useState<Scenario>("loading");
  const [run, setRun] = useState(0);
  const now = useMemo(() => Date.now(), []);
  const failures = useRef(0);

  // A new loader per scenario/run, so switching restarts the component's loading.
  const loader = useCallback(async () => {
    void run;
    if (scenario === "loading") {
      await delay(2000);
      return projectUpdates(now);
    }
    await delay(300);
    if (scenario === "empty") return [];
    if (scenario === "invalid") return messyData(now);
    if (scenario === "allread") return shopOrders(now).map((n) => ({ ...n, read: true }));
    // error: fails the first time, works after "Try again"
    failures.current += 1;
    if (failures.current % 2 === 1) throw new Error("The server did not respond (mock failure).");
    return shopOrders(now);
  }, [scenario, run, now]);

  const options: [Scenario, string][] = [
    ["loading", "Slow loading (2s)"],
    ["empty", "Empty"],
    ["error", "Error, then retry"],
    ["invalid", "Invalid data"],
    ["allread", "All read"],
  ];

  return (
    <>
      <div className="pg-controls" role="group" aria-label="Choose a state to preview">
        {options.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="pg-chip"
            aria-pressed={scenario === key}
            onClick={() => {
              failures.current = 0;
              setScenario(key);
              setRun((r) => r + 1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <NotificationCenter title="Playground" loadNotifications={loader} now={now} />
    </>
  );
}

function App() {
  const now = useMemo(() => Date.now(), []);
  const projects = useMemo(() => projectUpdates(now), [now]);
  const orders = useMemo(() => shopOrders(now), [now]);
  const [log, setLog] = useState("Nothing yet. Click a button on a notification.");

  return (
    <main className="demo">
      <h1>Notification center</h1>
      <p className="lead">
        One reusable React component that groups unread and read notifications. Below it is used twice with
        different data, then you can preview every state.
      </p>

      <h2>1. Same component, two datasets</h2>
      <div className="demo-grid">
        <NotificationCenter
          title="Project updates"
          notifications={projects}
          now={now}
          onReadChange={(item, read) => setLog(`onReadChange: "${item.title}" → ${read ? "read" : "unread"}`)}
          onMarkAllRead={(ids) => setLog(`onMarkAllRead: ${ids.length} items (${ids.join(", ")})`)}
        />
        <NotificationCenter title="Shop orders" notifications={orders} now={now} />
      </div>
      <p className="log" data-testid="event-log" role="status">
        {log}
      </p>

      <h2>2. State playground</h2>
      <Playground />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
