"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { addDays, clock, DAYS_AHEAD, niceDate, now, STATUS_LABEL, type Booking } from "@/lib/booking";

type Day = { slots: { start: number; free: string[] }[] };

export default function MyBooking() {
  const [ref, setRef] = useState(() => (typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("ref") ?? ""));
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [message, setMessage] = useState("");
  const day = useApi<Day>(booking && date ? `day?date=${date}&party=${booking.party}&ref=${booking.ref}` : null);
  const times = day.data?.slots.filter((s) => s.free.length) ?? [];

  async function load() {
    const found = await api<Booking>("POST", "lookup", { ref, phone });
    setBooking(found);
    setDate("");
    setStart("");
  }
  const run = (work: () => Promise<unknown>, ok = "") => { setMessage(""); work().then(() => ok && setMessage(ok), (e: Error) => setMessage(e.message)); };

  return (
    <>
      <form className="card" onSubmit={(e) => { e.preventDefault(); setBooking(null); run(load); }}>
        <label>Reference<input required value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ND-XXXXX" autoCapitalize="characters" /></label>
        <label>Phone<input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
        <button className="btn">Find my booking</button>
      </form>
      {message && <p className="notice" role="status">{message}</p>}
      {booking && (
        <section className="card">
          <h2>{niceDate(booking.date)} at {clock(booking.start)}</h2>
          <p>{booking.name}, {booking.party} guests, table {booking.table_id}. Status: <strong>{STATUS_LABEL[booking.status]}</strong>.</p>
          {booking.status === "confirmed" && (
            <>
              <label>New date<input type="date" min={now().date} max={addDays(now().date, DAYS_AHEAD)} value={date} onChange={(e) => { setDate(e.target.value); setStart(""); }} /></label>
              {date && (
                <label>New time
                  <select value={start} onChange={(e) => setStart(e.target.value)}>
                    <option value="">{day.data ? (times.length ? "Choose a time" : "Nothing free on this date") : "Checking…"}</option>
                    {times.map((s) => <option key={s.start} value={s.start}>{clock(s.start)}</option>)}
                  </select>
                </label>
              )}
              <p className="row">
                <button className="btn" disabled={!start} onClick={() => run(async () => {
                  const free = times.find((s) => s.start === Number(start))!.free;
                  const table = free.includes(booking.table_id) ? booking.table_id : free[0];
                  await api("POST", "change", { ref, phone, date, start: Number(start), party: booking.party, table });
                  await load();
                  setMessage(table === booking.table_id ? `Your booking has moved. You keep table ${table}.` : `Your booking has moved. Your table is now ${table}, as ${booking.table_id} was not free.`);
                })}>Move booking</button>
                <button className="btn ghost" onClick={() => run(async () => { await api("POST", "cancel", { ref, phone }); await load(); }, "Your booking is cancelled.")}>Cancel booking</button>
              </p>
            </>
          )}
        </section>
      )}
    </>
  );
}
