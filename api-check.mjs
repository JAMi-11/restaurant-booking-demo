// End-to-end checks against a running preview: npm run preview, then node api-check.mjs
import assert from "node:assert/strict";

const BASE = process.argv[2] ?? "http://localhost:3002";

function visitor() {
  let cookie = "";
  return async (method, path, body, type = "application/json") => {
    const res = await fetch(`${BASE}/api/${path}`, { method, headers: { cookie, ...(method !== "GET" && { "content-type": type }) }, body: body && JSON.stringify(body) });
    cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return { status: res.status, data: await res.json() };
  };
}

const a = visitor(), b = visitor();
assert.equal((await visitor()("GET", "menu")).status, 401, "only GET hours may start a session");
await a("GET", "hours");
assert.equal((await a("GET", "menu")).data.length, 9);
await b("GET", "hours");

const date = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
const day = (await a("GET", `day?date=${date}&party=2`)).data;
const slot = day.slots.find((s) => s.free.length > 1);
const booking = { date, start: slot.start, party: 2, table: slot.free[0], name: "Test Guest", phone: "07700 900999", note: "" };

const race = await Promise.all(Array.from({ length: 8 }, () => a("POST", "book", booking)));
assert.equal(race.filter((r) => r.status === 200).length, 1, "exactly one of the simultaneous bookings must win");
assert.ok(race.filter((r) => r.status !== 200).every((r) => r.status === 409));
const ref = race.find((r) => r.status === 200).data.ref;

const taken = async () => !(await a("GET", `day?date=${date}&party=2`)).data.slots.find((s) => s.start === slot.start).free.includes(booking.table);
assert.ok(await taken());
assert.equal((await b("POST", "lookup", { ref, phone: booking.phone })).status, 404, "another visitor must not see it");
assert.equal((await a("POST", "lookup", { ref, phone: "07700900000" })).status, 404);
const mine = (await a("POST", "lookup", { ref, phone: booking.phone })).data;
assert.equal(mine.name, "Test Guest");
assert.equal((await b("PATCH", "admin/bookings", { id: mine.id, status: "cancelled" })).status, 404);

// Half an hour later on the same table: the guest's own booking must not block it.
const later = (await a("GET", `day?date=${date}&party=2&ref=${ref}`)).data.slots.find((s) => s.start === slot.start + 30);
assert.ok(later.free.includes(booking.table));
assert.equal((await a("POST", "change", { ref, phone: booking.phone, date, start: later.start, party: 2, table: booking.table })).status, 200);
assert.equal((await a("POST", "change", { ref, phone: booking.phone, date, start: slot.start, party: 2, table: booking.table })).status, 200);
assert.equal((await a("POST", "change", { ref, phone: booking.phone, date, start: slot.start, party: 2, table: slot.free[1] })).status, 200);
assert.ok(!(await taken()), "old table reopens after moving");
assert.equal((await a("POST", "cancel", { ref, phone: booking.phone })).status, 200);
assert.equal((await a("POST", "cancel", { ref, phone: booking.phone })).status, 400);

// The server rejects bad input on its own.
for (const bad of [{ date: "2000-01-01" }, { start: slot.start + 7 }, { party: 9 }, { party: 6, table: "W1" }, { table: "ZZ" }, { name: "x" }, { phone: "abc" }, { note: "x".repeat(201) }])
  assert.equal((await a("POST", "book", { ...booking, ...bad })).status, 400, JSON.stringify(bad));
assert.equal((await a("POST", "book", booking, "text/plain")).status, 415);
assert.equal((await a("POST", "book", null)).status, 400);

await a("PUT", "admin/hours", { open: 720, close: 1350, closedDays: [], closedDates: [date] });
assert.equal((await a("POST", "book", booking)).status, 400, "closed date");
await a("PUT", "admin/menu", { id: "ilish", price: 23, soldOut: true });
assert.deepEqual((await a("GET", "menu")).data.filter((d) => d.id === "ilish").map((d) => [d.price, d.soldOut]), [[23, true]]);
assert.equal((await b("GET", "menu")).data.find((d) => d.id === "ilish").soldOut, false);
await a("POST", "admin/reset", {});
// Staff can move a booking whose start time has already passed, even if hours have changed since.
const old = (await a("GET", "admin/bookings")).data.find((r) => r.status === "confirmed");
await a("PUT", "admin/hours", { open: 0, close: 90, closedDays: [], closedDates: [] });
const others = (await a("GET", "admin/bookings")).data;
const results = [];
for (const id of ["B3", "B2", "R3", "W3", "W4", "R2", "B1"]) if (id !== old.table_id && !results.includes(200)) results.push((await a("PATCH", "admin/bookings", { id: old.id, table: id })).status);
assert.ok(others.length > 50 && results.includes(200), `table move: ${results}`);
await a("POST", "admin/reset", {});
assert.equal((await a("GET", "menu")).data.find((d) => d.id === "ilish").soldOut, false);
console.log("api ok");
