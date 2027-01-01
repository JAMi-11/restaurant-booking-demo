"use client";
import Link from "next/link";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { addDays, clock, DAYS_AHEAD, isClosed, MAX_PARTY, niceDate, now, TABLES, type Hours } from "@/lib/booking";
import type { TableTone } from "./FloorPlan";
import RoomPicker from "./RoomPicker";

type Day = { slots: { start: number; free: string[] }[] };

const fromUrl = () => new URLSearchParams(typeof location === "undefined" ? "" : location.search);

export default function Reserve() {
  const [party, setParty] = useState(() => { const n = Number(fromUrl().get("party")); return n >= 1 && n <= MAX_PARTY ? n : 2; });
  const [date, setDate] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [table, setTable] = useState<string | null>(() => fromUrl().get("table"));
  const [form, setForm] = useState({ name: "", phone: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");

  const hours = useApi<Hours>("hours");
  const day = useApi<Day>(date ? `day?date=${date}&party=${party}` : null);
  const slot = day.data?.slots.find((s) => s.start === start);
  const free = slot?.free ?? [];
  const chosen = table && free.includes(table) ? table : null;
  const tones: Record<string, TableTone> = Object.fromEntries(TABLES.map((t) => [t.id, free.includes(t.id) ? "free" : "blocked"]));
  const today = now().date;
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      const { ref } = await api<{ ref: string }>("POST", "book", { date, start, party, table: chosen, ...form });
      setDone(ref);
      scrollTo({ top: 0 });
    } catch (err) {
      setProblem((err as Error).message);
      day.reload();
    }
    setBusy(false);
  }

  if (done) return (
    <div className="ticket" role="status">
      <h2>Your table is booked</h2>
      <p className="ref">{done}</p>
      <dl>
        <dt>When</dt><dd>{niceDate(date!)} at {clock(start!)}</dd>
        <dt>Guests</dt><dd>{party}</dd>
        <dt>Table</dt><dd>{table}</dd>
        <dt>Name</dt><dd>{form.name}</dd>
      </dl>
      <p>Keep this reference. You need it, with your phone number, to change or cancel. This demo sends no message.</p>
      <p className="row"><Link className="btn" href={`/booking?ref=${done}`}>Change or cancel</Link><Link className="btn ghost" href="/manage">See it in management</Link></p>
    </div>
  );

  return (
    <div className="steps">
      <section className="card">
        <h2>Who is coming, and when?</h2>
        <fieldset>
          <legend>Guests</legend>
          <div className="chips">{Array.from({ length: MAX_PARTY }, (_, i) => i + 1).map((n) => <button type="button" key={n} aria-pressed={n === party} onClick={() => { setParty(n); setStart(null); }}>{n}</button>)}</div>
        </fieldset>
        <fieldset>
          <legend>Date</legend>
          <div className="chips scroll">{days.map((d) => <button type="button" key={d} aria-pressed={d === date} disabled={!hours.data || isClosed(d, hours.data)} onClick={() => { setDate(d); setStart(null); }}>{niceDate(d)}</button>)}</div>
          <label className="later">Or a later date
            <input type="date" min={today} max={addDays(today, DAYS_AHEAD)} value={date ?? ""} onChange={(e) => { setDate(e.target.value || null); setStart(null); }} />
          </label>
        </fieldset>
        {hours.error && <p className="notice" role="alert">{hours.error}</p>}
      </section>

      {date && (
        <section className="card">
          <h2>What time?</h2>
          {day.error && <p className="notice" role="alert">{day.error}</p>}
          {!day.data && !day.error && <p>Checking the book…</p>}
          {day.data && !day.data.slots.length && <p>We are not taking bookings for {niceDate(date)}. Please choose another date.</p>}
          <div className="chips">{day.data?.slots.map((s) => <button type="button" key={s.start} aria-pressed={s.start === start} disabled={!s.free.length} onClick={() => setStart(s.start)}>{clock(s.start)}</button>)}</div>
        </section>
      )}

      {slot && (
        <section className="card wide">
          <h2>Choose your table</h2>
          <RoomPicker tones={tones} legend={["free", "picked", "blocked"]} selected={chosen} onSelect={setTable} />
          <p aria-live="polite">{chosen ? `Table ${chosen} is yours for ${clock(start!)}.` : table ? `Table ${table} is not free for this time and party. Pick a lit table.` : "Pick any lit table."}</p>
        </section>
      )}

      {slot && chosen && (
        <form className="card" onSubmit={submit}>
          <h2>Your details</h2>
          <label>Name<input required minLength={2} maxLength={60} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Phone<input required type="tel" maxLength={24} autoComplete="tel" placeholder="07700 900123" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label>Anything we should know? (optional)<textarea maxLength={200} rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          {problem && <p className="notice" role="alert">{problem}</p>}
          <button className="btn" disabled={busy}>{busy ? "Booking…" : `Book table ${chosen}`}</button>
          <p className="small-print">Demo only: please use a made-up name and number.</p>
        </form>
      )}
      {problem && !chosen && <p className="notice" role="alert">{problem}</p>}
    </div>
  );
}
