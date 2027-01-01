// The whole API. Every query is scoped to the visitor's own demo session.
import { addDays, cleanPhone, clock, isClosed, DAYS_AHEAD, DEFAULT_HOURS, duration, freeTables, guestError, HOLDS, isDate, MAX_PARTY, NEXT, now, slots, TABLES, type Booking, type Hours, type Status } from "../../src/lib/booking.ts";
import { DISHES } from "../../src/data/menu.ts";
import { seed } from "../../src/lib/seed.ts";

type Stmt = { bind(...v: unknown[]): Stmt; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> };
type DB = { prepare(sql: string): Stmt; batch(s: Stmt[]): Promise<unknown> };
type Body = Record<string, unknown>;

class Fail extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

const MAX_BOOKINGS = 300;
const TAKEN = "That table has just been taken for this time. Please choose another.";
const COLS = "id, ref, date, start, mins, table_id, party, name, phone, note, status, source";
const HELD = HOLDS.map((s) => `'${s}'`).join(",");
const CLASH = `SELECT 1 FROM bookings x WHERE x.session = ?1 AND x.date = ?2 AND x.table_id = ?3 AND x.status IN (${HELD}) AND x.start < ?4 + ?5 AND x.start + x.mins > ?4`;

const newRef = () => "ND-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");

async function open(db: DB, request: Request, mayStart: boolean) {
  const sid = /(?:^|; )nodi=([0-9a-f-]{36})/.exec(request.headers.get("cookie") ?? "")?.[1];
  if (sid) {
    const row = await db.prepare("SELECT hours FROM sessions WHERE id = ?").bind(sid).first<{ hours: string }>();
    if (row) return { sid, hours: JSON.parse(row.hours) as Hours, cookie: null };
  }
  // A new session writes many rows, so only the call the pages make first may start one.
  if (!mayStart) throw new Fail("Your demo session has ended. Reload the page.", 401);
  const id = crypto.randomUUID();
  await reset(db, id);
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return { sid: id, hours: DEFAULT_HOURS, cookie: `nodi=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${secure}` };
}

async function reset(db: DB, sid: string) {
  const old = Math.floor(Date.now() / 1000) - 90000;
  await db.batch([
    db.prepare("DELETE FROM bookings WHERE session = ?1 OR session IN (SELECT id FROM sessions WHERE created < ?2)").bind(sid, old),
    db.prepare("DELETE FROM menu_state WHERE session = ?1 OR session IN (SELECT id FROM sessions WHERE created < ?2)").bind(sid, old),
    db.prepare("DELETE FROM sessions WHERE id = ?1 OR created < ?2").bind(sid, old),
    db.prepare("INSERT INTO sessions (id, created, hours) VALUES (?, ?, ?)").bind(sid, Math.floor(Date.now() / 1000), JSON.stringify(DEFAULT_HOURS)),
    // One statement for all rows, to stay well inside the database's per-request limits.
    db.prepare(`INSERT INTO bookings (session, ref, date, start, mins, table_id, party, name, phone, note, status, source)
      SELECT ?1, ${["ref", "date", "start", "mins", "table_id", "party", "name", "phone", "note", "status", "source"].map((k) => `json_extract(value, '$.${k}')`).join(", ")} FROM json_each(?2)`)
      .bind(sid, JSON.stringify(seed(now()).map((b) => ({ ...b, ref: newRef() })))),
  ]);
}

const dayBookings = async (db: DB, sid: string, date: string) => (await db.prepare(`SELECT ${COLS} FROM bookings WHERE session = ? AND date = ?`).bind(sid, date).all<Booking>()).results;

async function menu(db: DB, sid: string) {
  const { results } = await db.prepare("SELECT item, price, sold_out FROM menu_state WHERE session = ?").bind(sid).all<{ item: string; price: number; sold_out: number }>();
  return DISHES.map((d) => { const o = results.find((r) => r.item === d.id); return { ...d, price: o?.price ?? d.price, soldOut: !!o?.sold_out }; });
}

/** Checks date, time, party and table against the opening hours. Availability is enforced by the write itself. */
function when(body: Body, hours: Hours, walkin = false) {
  const { date, start, party, table } = body;
  if (!isDate(date)) throw new Fail("Choose a date.");
  if (!Number.isInteger(party) || (party as number) < 1 || (party as number) > MAX_PARTY) throw new Fail(`We take online bookings for 1 to ${MAX_PARTY} guests.`);
  const t = TABLES.find((x) => x.id === table);
  if (!t || t.seats < (party as number)) throw new Fail("Choose a table that fits your party.");
  const today = now();
  // A walk-in is seated now, so it is allowed at the current quarter hour.
  if (walkin && (isClosed(today.date, hours) || today.minute < hours.open || today.minute > hours.close - 30))
    throw new Fail(`The restaurant is closed now (UK time ${clock(today.minute)}). Walk-ins can be seated during opening hours.`);
  const ok = walkin ? date === today.date && Number.isInteger(start) && Math.abs((start as number) - today.minute) <= 15 : slots(date, party as number, hours, today).includes(start as number);
  if (!ok) throw new Fail("That time is not open for booking.");
  return { date, start: start as number, party: party as number, table: t.id, mins: duration(party as number) };
}

async function create(db: DB, sid: string, hours: Hours, body: Body, source: Booking["source"]) {
  const problem = guestError(body.name, body.phone, body.note ?? "");
  if (problem) throw new Fail(problem);
  const w = when(body, hours, source === "walkin");
  const count = await db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE session = ?").bind(sid).first<{ n: number }>();
  if ((count?.n ?? 0) >= MAX_BOOKINGS) throw new Fail("This demo is full. Use Reset demo data in management.", 429);
  const ref = newRef();
  const done = await db.prepare(`INSERT INTO bookings (session, date, table_id, start, mins, ref, party, name, phone, note, status, source)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12 WHERE NOT EXISTS (${CLASH})`)
    .bind(sid, w.date, w.table, w.start, w.mins, ref, w.party, (body.name as string).trim(), cleanPhone(body.phone as string), ((body.note as string) ?? "").trim(), source === "walkin" ? "seated" : "confirmed", source).run();
  if (!done.meta.changes) throw new Fail(TAKEN, 409);
  return { ref };
}

async function move(db: DB, sid: string, hours: Hours, b: Booking, body: Body) {
  if (b.status !== "confirmed" && b.status !== "seated") throw new Fail("This booking can no longer be changed.");
  let w;
  if (body.date === undefined && body.start === undefined) {
    // Only the table changes, so a late guest or an edit to opening hours does not block it.
    const t = TABLES.find((x) => x.id === body.table);
    if (!t || t.seats < b.party) throw new Fail("Choose a table that fits the party.");
    w = { date: b.date, start: b.start, party: b.party, table: t.id, mins: b.mins };
  } else {
    if (b.status === "seated") throw new Fail("A seated party can change table, not time.");
    w = when({ date: b.date, start: b.start, party: b.party, table: b.table_id, ...body }, hours);
  }
  const done = await db.prepare(`UPDATE bookings SET date = ?2, table_id = ?3, start = ?4, mins = ?5, party = ?6 WHERE session = ?1 AND id = ?7 AND NOT EXISTS (${CLASH} AND x.id <> ?7)`)
    .bind(sid, w.date, w.table, w.start, w.mins, w.party, b.id).run();
  if (!done.meta.changes) throw new Fail(TAKEN, 409);
  return { ok: true };
}

async function setStatus(db: DB, sid: string, b: Booking, status: unknown) {
  if (!NEXT[b.status].includes(status as Status)) throw new Fail("That status change is not allowed.");
  if (status === "seated" && b.date !== now().date) throw new Fail("Guests can only be seated on the day of the booking.");
  await db.prepare("UPDATE bookings SET status = ? WHERE session = ? AND id = ?").bind(status, sid, b.id).run();
  return { ok: true };
}

async function find(db: DB, sid: string, body: Body) {
  const b = await db.prepare(`SELECT ${COLS} FROM bookings WHERE session = ? AND ref = ? AND phone = ?`)
    .bind(sid, String(body.ref ?? "").trim().toUpperCase(), cleanPhone(String(body.phone ?? ""))).first<Booking>();
  if (!b) throw new Fail("No booking matches that reference and phone number.", 404);
  return b;
}

async function route(db: DB, request: Request, path: string, sid: string, hours: Hours) {
  const url = new URL(request.url);
  const method = request.method;
  let body: Body = {};
  if (method !== "GET") {
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Fail("Send JSON.", 415);
    const parsed: unknown = await request.json().catch(() => null);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Fail("Send a JSON object.");
    body = parsed as Body;
  }
  switch (`${method} ${path}`) {
    case "GET menu": return menu(db, sid);
    case "GET hours": return hours;
    case "GET day": {
      // Public availability: times and tables only, never guest details.
      const date = url.searchParams.get("date");
      if (!isDate(date)) throw new Fail("Choose a date.");
      const party = Number(url.searchParams.get("party"));
      if (!Number.isInteger(party) || party < 1 || party > MAX_PARTY) throw new Fail("Choose how many guests.");
      const taken = await dayBookings(db, sid, date);
      // A guest moving their own booking must not be blocked by it.
      const own = taken.find((b) => b.ref === url.searchParams.get("ref"))?.id;
      return { slots: slots(date, party, hours).map((start) => ({ start, free: freeTables(taken, start, party, own) })) };
    }
    case "POST book": return create(db, sid, hours, body, "online");
    case "POST lookup": return find(db, sid, body);
    case "POST cancel": {
      const b = await find(db, sid, body);
      if (b.status !== "confirmed") throw new Fail("This booking can no longer be cancelled.");
      return setStatus(db, sid, b, "cancelled");
    }
    case "POST change": {
      const b = await find(db, sid, body);
      if (b.status !== "confirmed") throw new Fail("This booking can no longer be changed.");
      return move(db, sid, hours, b, { date: body.date, start: body.start, party: body.party, table: body.table });
    }
    case "GET admin/bookings": {
      const { results } = await db.prepare(`SELECT ${COLS} FROM bookings WHERE session = ? AND date BETWEEN ? AND ? ORDER BY date, start, table_id`)
        .bind(sid, addDays(now().date, -7), addDays(now().date, DAYS_AHEAD)).all<Booking>();
      return results;
    }
    case "POST admin/bookings": {
      const source = body.source === "walkin" ? "walkin" : "phone";
      return create(db, sid, hours, { ...body, phone: source === "walkin" && !body.phone ? "0000000" : body.phone }, source);
    }
    case "PATCH admin/bookings": {
      const b = await db.prepare(`SELECT ${COLS} FROM bookings WHERE session = ? AND id = ?`).bind(sid, Number(body.id)).first<Booking>();
      if (!b) throw new Fail("Booking not found.", 404);
      return body.status !== undefined ? setStatus(db, sid, b, body.status) : move(db, sid, hours, b, { table: body.table });
    }
    case "PUT admin/menu": {
      const { id, price, soldOut } = body;
      if (!DISHES.some((d) => d.id === id)) throw new Fail("Unknown dish.", 404);
      if (typeof price !== "number" || !Number.isFinite(price) || price < 0.5 || price > 500 || typeof soldOut !== "boolean") throw new Fail("Enter a price between 0.50 and 500.");
      await db.prepare("INSERT INTO menu_state (session, item, price, sold_out) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (session, item) DO UPDATE SET price = ?3, sold_out = ?4")
        .bind(sid, id, Math.round(price * 100) / 100, soldOut ? 1 : 0).run();
      return { ok: true };
    }
    case "PUT admin/hours": {
      const { open: from, close, closedDays, closedDates } = body as unknown as Hours;
      const time = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1440 && (n as number) % 30 === 0;
      if (!time(from) || !time(close) || close - from < 90) throw new Fail("Closing must be at least 90 minutes after opening, on the half hour.");
      if (!Array.isArray(closedDays) || closedDays.length > 7 || !closedDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) throw new Fail("Choose valid closed days.");
      if (!Array.isArray(closedDates) || closedDates.length > 60 || !closedDates.every(isDate)) throw new Fail("Choose valid closed dates.");
      await db.prepare("UPDATE sessions SET hours = ? WHERE id = ?").bind(JSON.stringify({ open: from, close, closedDays, closedDates }), sid).run();
      return { ok: true };
    }
    case "POST admin/reset": await reset(db, sid); return { ok: true };
  }
  throw new Fail("Not found.", 404);
}

export async function onRequest({ request, env, params }: { request: Request; env: { DB: DB }; params: { path?: string | string[] } }) {
  const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  try {
    const path = [params.path ?? []].flat().join("/");
    const { sid, hours, cookie } = await open(env.DB, request, request.method === "GET" && path === "hours");
    if (cookie) headers.set("set-cookie", cookie);
    const data = await route(env.DB, request, path, sid, hours);
    return new Response(JSON.stringify(data), { headers });
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    return new Response(JSON.stringify({ error: e instanceof Fail ? e.message : "Something went wrong. Please try again." }), { status: e instanceof Fail ? e.status : 500, headers });
  }
}
