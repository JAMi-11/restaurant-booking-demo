"use client";
import Link from "next/link";
import { useState } from "react";
import { COURSES, type MenuDish } from "@/data/menu";
import { api, useApi } from "@/lib/api";
import { addDays, clock, DAYS_AHEAD, duration, freeTables, HOLDS, MAX_PARTY, NEXT, niceDate, now, overlaps, STATUS_LABEL, TABLES, WEEKDAYS, type Booking, type Hours, type Status } from "@/lib/booking";
import type { TableTone } from "./FloorPlan";
import RoomPicker from "./RoomPicker";

const TABS = ["Today", "Floor", "Bookings", "Menu", "Hours"] as const;
type Tab = (typeof TABS)[number];
type Act = (work: () => Promise<unknown>, ok: string) => Promise<boolean>;
type Props = { rows: Booking[]; act: Act };

const ACTION: Record<Status, string> = { confirmed: "Rebook", seated: "Seat", completed: "Complete", noshow: "No-show", cancelled: "Cancel" };

function Actions({ b, rows, act }: Props & { b: Booking }) {
  const today = now().date;
  const change = (body: object, ok: string) => act(() => api("PATCH", "admin/bookings", { id: b.id, ...body }), ok);
  if (!HOLDS.includes(b.status)) return null;
  const open = freeTables(rows.filter((r) => r.date === b.date), b.start, b.party, b.id);
  return (
    <div className="actions">
      {NEXT[b.status].filter((s) => s !== "seated" || b.date === today).map((s) => <button key={s} className={s === "seated" || s === "completed" ? "go" : ""} onClick={() => change({ status: s }, `${b.name}: ${STATUS_LABEL[s].toLowerCase()}.`)}>{ACTION[s]}</button>)}
      <select aria-label={`Move ${b.name} to another table`} value={b.table_id} onChange={(e) => change({ table: e.target.value }, `${b.name} moved to ${e.target.value}.`)}>
        {[...new Set([b.table_id, ...open])].map((id) => <option key={id} value={id}>Table {id}</option>)}
      </select>
    </div>
  );
}

function List({ list, rows, act, showDate }: Props & { list: Booking[]; showDate?: boolean }) {
  if (!list.length) return <p className="empty">No bookings here.</p>;
  return (
    <ul className="book">
      {list.map((b) => (
        <li key={b.id}>
          <div className="when"><b>{clock(b.start)}</b>{showDate && <span>{niceDate(b.date)}</span>}</div>
          <div className="who"><b>{b.name}</b><span>{b.party} guests, table {b.table_id}, {b.source === "walkin" ? "walk-in" : b.source}{b.source !== "walkin" && `, ${b.phone}`}</span>{b.note && <em>{b.note}</em>}</div>
          <span className={`status ${b.status}`}>{STATUS_LABEL[b.status]}</span>
          <Actions b={b} rows={rows} act={act} />
        </li>
      ))}
    </ul>
  );
}

function NewBooking({ rows, act, hours }: Props & { hours: Hours }) {
  const today = now();
  const [walkin, setWalkin] = useState(false);
  const [f, set] = useState({ date: today.date, time: "19:00", party: 2, table: "", name: "", phone: "" });
  const date = walkin ? today.date : f.date;
  const start = walkin ? Math.floor(today.minute / 15) * 15 : Number(f.time.slice(0, 2)) * 60 + Number(f.time.slice(3));
  const free = freeTables(rows.filter((r) => r.date === date), start, f.party);
  const table = free.includes(f.table) ? f.table : free[0] ?? "";
  return (
    <form className="panel new" onSubmit={(e) => {
      e.preventDefault();
      act(() => api("POST", "admin/bookings", { date, start, party: f.party, table, name: f.name, phone: f.phone, note: "", source: walkin ? "walkin" : "phone" }), walkin ? `Walk-in seated at ${table}.` : `Booked ${f.name}.`)
        .then((ok) => ok && set({ ...f, name: "", phone: "", table: "" }));
    }}>
      <h2>Add a booking</h2>
      <div className="toggle" role="group" aria-label="Booking type">
        <button type="button" aria-pressed={!walkin} onClick={() => setWalkin(false)}>Phone booking</button>
        <button type="button" aria-pressed={walkin} onClick={() => setWalkin(true)}>Walk-in now</button>
      </div>
      {!walkin && <>
        <label>Date<input type="date" required min={today.date} max={addDays(today.date, DAYS_AHEAD)} value={f.date} onChange={(e) => set({ ...f, date: e.target.value })} /></label>
        <label>Time<input type="time" required step={1800} min={clock(hours.open)} max={clock(hours.close)} value={f.time} onChange={(e) => set({ ...f, time: e.target.value })} /></label>
      </>}
      <label>Guests<input type="number" min={1} max={MAX_PARTY} required value={f.party} onChange={(e) => set({ ...f, party: Number(e.target.value) })} /></label>
      <label>Table<select required value={table} onChange={(e) => set({ ...f, table: e.target.value })}>{free.length ? free.map((id) => <option key={id} value={id}>{id}, seats {TABLES.find((t) => t.id === id)!.seats}</option>) : <option value="">None free</option>}</select></label>
      <label>Name<input required minLength={2} maxLength={60} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></label>
      <label>Phone{walkin && " (optional)"}<input type="tel" required={!walkin} value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} /></label>
      <button className="btn" disabled={!table}>{walkin ? "Seat now" : "Add booking"}</button>
    </form>
  );
}

function Today({ rows, act, opening }: Props & { opening: Hours }) {
  const today = now();
  const list = rows.filter((b) => b.date === today.date);
  const live = list.filter((b) => b.status !== "cancelled" && b.status !== "noshow");
  const inNow = list.filter((b) => b.status === "seated");
  const first = Math.floor(opening.open / 60);
  const hours = Array.from({ length: Math.ceil(opening.close / 60) - first }, (_, i) => first + i);
  const covers = hours.map((h) => live.filter((b) => overlaps(h * 60, 60, b.start, b.mins)).reduce((n, b) => n + b.party, 0));
  const most = Math.max(1, ...covers);
  const stats: [string, number][] = [["Bookings today", live.length], ["Guests expected", live.reduce((n, b) => n + b.party, 0)], ["Seated now", inNow.reduce((n, b) => n + b.party, 0)], ["Still to arrive", list.filter((b) => b.status === "confirmed").length]];
  return (
    <>
      <ul className="stats">{stats.map(([label, n]) => <li key={label}><b>{n}</b><span>{label}</span></li>)}</ul>
      <section className="panel">
        <h2>Guests in the room by hour</h2>
        <ol className="chart" style={{ gridTemplateColumns: `repeat(${hours.length}, 1fr)` }}>{hours.map((h, i) => <li key={h}><span className="value">{covers[i]}</span><i style={{ height: `${(covers[i] / most) * 100}%` }} /><span>{h}:00</span></li>)}</ol>
      </section>
      <section className="panel">
        <h2>Now and next</h2>
        <List list={list.filter((b) => HOLDS.includes(b.status))} rows={rows} act={act} />
      </section>
    </>
  );
}

function Floor({ rows, act, opening }: Props & { opening: Hours }) {
  const today = now();
  const [date, setDate] = useState(today.date);
  const [minute, setMinute] = useState(() => Math.min(opening.close - 15, Math.max(opening.open, Math.floor(today.minute / 15) * 15)));
  const [picked, setPicked] = useState<string | null>(null);
  const day = rows.filter((b) => b.date === date && HOLDS.includes(b.status));
  const at = (id: string) => day.find((b) => b.table_id === id && overlaps(minute, 15, b.start, b.mins));
  const tones: Record<string, TableTone> = Object.fromEntries(TABLES.map((t) => { const b = at(t.id); return [t.id, !b ? "free" : b.status === "seated" ? "seated" : "booked"]; }));
  return (
    <>
      <section className="panel controls">
        <label>Date<input type="date" value={date} min={addDays(today.date, -7)} max={addDays(today.date, DAYS_AHEAD)} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        <label>Time: <b>{clock(minute)}</b><input type="range" min={opening.open} max={opening.close - 15} step={15} value={minute} onChange={(e) => setMinute(Number(e.target.value))} /></label>
      </section>
      <div className="floor">
        <RoomPicker tones={tones} legend={["free", "booked", "seated", "picked"]} selected={picked} onSelect={setPicked} />
        <section className="panel" aria-live="polite">
          <h2>{picked ? `Table ${picked}` : "Choose a table"}</h2>
          {picked ? <List list={day.filter((b) => b.table_id === picked)} rows={rows} act={act} /> : <p>Tap a table to see who has it and seat, move or cancel them.</p>}
        </section>
      </div>
    </>
  );
}

function Bookings({ rows, act, hours }: Props & { hours: Hours }) {
  const [q, setQ] = useState("");
  const [date, setDate] = useState(() => now().date);
  const [status, setStatus] = useState("");
  const term = q.trim().toLowerCase();
  // A search looks across every date.
  const list = rows.filter((b) => (term ? `${b.name} ${b.ref} ${b.phone}`.toLowerCase().includes(term) : !date || b.date === date) && (!status || b.status === status));
  return (
    <div className="with-form">
      <section className="panel">
        <div className="filters">
          <label>Search<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or reference" /></label>
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        <p className="count">{list.length} {list.length === 1 ? "booking" : "bookings"}{term ? " found" : date ? ` on ${niceDate(date)}` : ""}</p>
        <List list={list} rows={rows} act={act} showDate={!!term || !date} />
      </section>
      <NewBooking rows={rows} act={act} hours={hours} />
    </div>
  );
}

function MenuAdmin({ act }: { act: Act }) {
  const { data, error, reload } = useApi<MenuDish[]>("menu");
  const save = (d: MenuDish, price: number, soldOut: boolean) => act(async () => { await api("PUT", "admin/menu", { id: d.id, price, soldOut }); reload(); }, `${d.name} saved.`);
  if (!data) return <p className="empty">{error || "Loading…"}</p>;
  return COURSES.map((course) => (
    <section key={course} className="panel">
      <h2>{course}</h2>
      <ul className="menu-admin">
        {data.filter((d) => d.course === course).map((d) => (
          <li key={d.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/img/${d.id}-480.webp`} alt="" width={56} height={56} />
            <b>{d.name}</b>
            <form onSubmit={(e) => { e.preventDefault(); save(d, Number(new FormData(e.currentTarget).get("price")), d.soldOut); }}>
              <label>£<input key={d.price} name="price" type="number" min={0.5} max={500} step={0.01} required defaultValue={d.price.toFixed(2)} aria-label={`Price of ${d.name}`} /></label>
              <button>Save</button>
            </form>
            <label className="check"><input type="checkbox" checked={d.soldOut} onChange={(e) => save(d, d.price, e.target.checked)} />Sold out</label>
          </li>
        ))}
      </ul>
    </section>
  ));
}

function HoursAdmin({ hours, act }: { hours: Hours; act: Act }) {
  const [h, set] = useState(hours);
  const [extra, setExtra] = useState("");
  const times = Array.from({ length: 49 }, (_, i) => i * 30);
  return (
    <form className="panel hours" onSubmit={(e) => { e.preventDefault(); act(() => api("PUT", "admin/hours", h), "Opening hours saved. Online booking now follows them."); }}>
      <h2>Opening hours</h2>
      <label>Opens<select value={h.open} onChange={(e) => set({ ...h, open: Number(e.target.value) })}>{times.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></label>
      <label>Closes<select value={h.close} onChange={(e) => set({ ...h, close: Number(e.target.value) })}>{times.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></label>
      <fieldset><legend>Closed every</legend>
        {WEEKDAYS.map((d, i) => <label className="check" key={d}><input type="checkbox" checked={h.closedDays.includes(i)} onChange={(e) => set({ ...h, closedDays: e.target.checked ? [...h.closedDays, i] : h.closedDays.filter((x) => x !== i) })} />{d}</label>)}
      </fieldset>
      <fieldset><legend>Closed on particular dates</legend>
        <div className="row"><input type="date" aria-label="Date to close" min={now().date} value={extra} onChange={(e) => setExtra(e.target.value)} />
          <button type="button" disabled={!extra} onClick={() => { set({ ...h, closedDates: [...new Set([...h.closedDates, extra])].sort() }); setExtra(""); }}>Add date</button></div>
        <ul className="dates">{h.closedDates.map((d) => <li key={d}>{niceDate(d)} <button type="button" onClick={() => set({ ...h, closedDates: h.closedDates.filter((x) => x !== d) })}>Remove</button></li>)}</ul>
      </fieldset>
      <p>A {duration(2)} minute sitting for up to four guests, {duration(5)} minutes for larger parties. Bookings already made stay as they are.</p>
      <button className="btn">Save hours</button>
    </form>
  );
}

export default function Manage() {
  const [tab, setTab] = useState<Tab>("Today");
  const [note, setNote] = useState({ text: "", bad: false, n: 0 });
  const bookings = useApi<Booking[]>("admin/bookings");
  const hours = useApi<Hours>("hours");
  const [resets, setResets] = useState(0);
  const [last, setLast] = useState<Booking[] | null>(null);
  // Keep showing the old list while a fresh one loads.
  if (bookings.data && bookings.data !== last) setLast(bookings.data);
  const rows = bookings.data ?? last;

  const act: Act = async (work, ok) => {
    try {
      await work();
      setNote((x) => ({ text: ok, bad: false, n: x.n + 1 }));
      bookings.reload();
      hours.reload();
      return true;
    } catch (e) {
      setNote((x) => ({ text: (e as Error).message, bad: true, n: x.n + 1 }));
      bookings.reload();
      return false;
    }
  };

  return (
    <div className="manage">
      <aside>
        <Link className="brand" href="/">Nodi</Link>
        <nav aria-label="Management">{TABS.map((t) => <button key={t} aria-current={t === tab ? "page" : undefined} onClick={() => setTab(t)}>{t}</button>)}</nav>
        <div className="aside-foot">
          <button onClick={() => act(() => api("POST", "admin/reset", {}), "Demo data is back to the start.").then((ok) => ok && setResets((n) => n + 1))}>Reset demo data</button>
          <Link href="/">Back to the website</Link>
        </div>
      </aside>
      <main id="main">
        <p className="demo-banner">Demo management with no password, so enter made-up details only. You see your own private copy of the data. A real build has staff logins.</p>
        <h1>{tab}<span>{niceDate(now().date)}, UK time {clock(now().minute)}</span></h1>
        <p key={note.n} className={note.text ? `toast${note.bad ? " bad" : ""}` : "toast off"} role="status">{note.text}</p>
        {bookings.error && <p className="notice" role="alert">{bookings.error} <button className="btn small" onClick={bookings.reload}>Try again</button></p>}
        {!rows || !hours.data ? (!bookings.error && <p className="empty">Opening the book…</p>) : (
          <div key={resets}>
            {tab === "Today" && <Today rows={rows} act={act} opening={hours.data} />}
            {tab === "Floor" && <Floor rows={rows} act={act} opening={hours.data} />}
            {tab === "Bookings" && <Bookings rows={rows} act={act} hours={hours.data} />}
            {tab === "Menu" && <MenuAdmin act={act} />}
            {tab === "Hours" && <HoursAdmin hours={hours.data} act={act} />}
          </div>
        )}
      </main>
    </div>
  );
}
