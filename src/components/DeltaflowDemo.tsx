"use client";

import { useMemo, useState } from "react";

type Order = { id: number; country: string; amount: number; status: "paid" | "cancelled" };
type Event = { sign: "+" | "−"; text: string; lsn: number };

const seed: Order[] = [
  { id: 1, country: "NL", amount: 50, status: "paid" },
  { id: 2, country: "DE", amount: 20, status: "paid" },
  { id: 3, country: "NL", amount: 30, status: "paid" },
];

function aggregate(orders: Order[]) {
  const result = new Map<string, { orders: number; revenue: number }>();
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const current = result.get(order.country) ?? { orders: 0, revenue: 0 };
    result.set(order.country, { orders: current.orders + 1, revenue: current.revenue + order.amount });
  }
  return [...result.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function DeltaflowDemo() {
  const [orders, setOrders] = useState<Order[]>(seed);
  const [events, setEvents] = useState<Event[]>([
    { sign: "+", text: "INSERT orders/3 → NL +€30", lsn: 1842 },
  ]);
  const [nextId, setNextId] = useState(4);
  const [lsn, setLsn] = useState(1842);
  const [mode, setMode] = useState<"incremental" | "recompute">("incremental");
  const [worker, setWorker] = useState<"running" | "recovering">("running");
  const result = useMemo(() => aggregate(orders), [orders]);

  function pushEvent(sign: "+" | "−", text: string) {
    const nextLsn = lsn + 1;
    setLsn(nextLsn);
    setEvents((current) => [{ sign, text, lsn: nextLsn }, ...current].slice(0, 4));
  }

  function insert() {
    const countries = ["BE", "NL", "DE", "SE"];
    const country = countries[nextId % countries.length];
    const amount = 25 + (nextId * 17) % 80;
    setOrders((current) => [...current, { id: nextId, country, amount, status: "paid" }]);
    pushEvent("+", `INSERT orders/${nextId} → ${country} +€${amount}`);
    setNextId((id) => id + 1);
  }

  function cancel() {
    const target = [...orders].reverse().find((order) => order.status === "paid");
    if (!target) return;
    setOrders((current) => current.map((order) => (order.id === target.id ? { ...order, status: "cancelled" } : order)));
    pushEvent("−", `UPDATE orders/${target.id} → ${target.country} −€${target.amount}`);
  }

  function crash() {
    setWorker("recovering");
    window.setTimeout(() => {
      setWorker("running");
      pushEvent("+", `RESUME from LSN ${lsn}`);
    }, 950);
  }

  return (
    <div className="delta-console">
      <div className="delta-toolbar">
        <div>
          <span className={`status-dot ${worker}`} />
          <span>{worker === "running" ? "worker live" : "recovering checkpoint"}</span>
        </div>
        <div className="delta-mode" role="group" aria-label="Comparison mode">
          <button className={mode === "incremental" ? "active" : ""} onClick={() => setMode("incremental")}>
            incremental
          </button>
          <button className={mode === "recompute" ? "active" : ""} onClick={() => setMode("recompute")}>
            full refresh
          </button>
        </div>
      </div>

      <div className="delta-grid">
        <div className="delta-pane">
          <div className="pane-head"><span>01</span> source / orders</div>
          <div className="table-like source-table">
            <div className="tr th"><span>id</span><span>country</span><span>amount</span><span>state</span></div>
            {orders.slice(-6).map((order) => (
              <div className={`tr ${order.status}`} key={order.id}>
                <span>{order.id}</span><span>{order.country}</span><span>€{order.amount}</span><span>{order.status}</span>
              </div>
            ))}
          </div>
          <div className="delta-actions">
            <button onClick={insert}>+ insert order</button>
            <button onClick={cancel}>− cancel last</button>
          </div>
        </div>

        <div className="delta-stream" aria-label="Change stream">
          <div className="stream-line" />
          {events.map((event) => (
            <div className="event" key={`${event.lsn}-${event.text}`}>
              <span className={event.sign === "+" ? "plus" : "minus"}>{event.sign}</span>
              <code>{event.text}</code>
              <small>LSN {event.lsn}</small>
            </div>
          ))}
        </div>

        <div className="delta-pane result-pane">
          <div className="pane-head"><span>03</span> result / revenue_by_country</div>
          <div className="table-like result-table">
            <div className="tr th"><span>country</span><span>orders</span><span>revenue</span></div>
            {result.map(([country, values]) => (
              <div className="tr" key={country}>
                <span>{country}</span><span>{values.orders}</span><span>€{values.revenue}</span>
              </div>
            ))}
          </div>
          <div className="work-meter">
            <span>{mode === "incremental" ? "rows touched" : "rows scanned"}</span>
            <strong>{mode === "incremental" ? "1" : orders.length.toLocaleString()}</strong>
            <i style={{ width: mode === "incremental" ? "8%" : "100%" }} />
          </div>
          <button className="crash-button" onClick={crash} disabled={worker !== "running"}>
            simulate kill -9 / recover
          </button>
        </div>
      </div>
    </div>
  );
}
