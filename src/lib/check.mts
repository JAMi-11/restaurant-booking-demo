import assert from "node:assert/strict";
import { DEFAULT_HOURS, freeTables, guestError, isDate, now, overlaps, slots, TABLES } from "./booking.ts";
import { seed } from "./seed.ts";

// 2026-12-28 is a Monday.
const today = { date: "2026-12-26", minute: 19 * 60 };
assert.deepEqual(slots("2026-12-28", 2, { ...DEFAULT_HOURS, closedDays: [1] }, today), []);
assert.deepEqual(slots("2026-12-25", 2, DEFAULT_HOURS, today), []);
assert.equal(slots("2026-12-26", 2, DEFAULT_HOURS, today)[0], 19 * 60 + 30);
assert.equal(slots("2026-12-27", 2, DEFAULT_HOURS, today).at(-1), 21 * 60);
assert.equal(slots("2026-12-27", 6, DEFAULT_HOURS, today).at(-1), 20 * 60 + 30);
assert.ok(overlaps(1080, 90, 1140, 90) && !overlaps(1080, 90, 1170, 90));
assert.ok(!freeTables([{ id: 1, table_id: "W1", start: 1080, mins: 90, status: "confirmed" }], 1110, 2).includes("W1"));
assert.ok(freeTables([{ id: 1, table_id: "W1", start: 1080, mins: 90, status: "cancelled" }], 1110, 2).includes("W1"));
assert.deepEqual(freeTables([], 1080, 8), ["B3"]);
assert.ok(isDate("2028-02-29") && !isDate("2026-02-29") && !isDate("tomorrow"));
assert.equal(guestError("Al", "07700 900123", ""), null);
assert.ok(guestError("A", "07700900123", "") && guestError("Al", "123", "") && guestError("Al", "07700900123", "x".repeat(201)));
// Summer time: 23:30 UTC on 30 June is already 1 July in London.
assert.deepEqual(now(new Date("2026-06-30T23:30:00Z")), { date: "2026-07-01", minute: 30 });

const rows = seed(today);
for (const a of rows) for (const b of rows) if (a !== b && a.date === b.date && a.table_id === b.table_id) assert.ok(!overlaps(a.start, a.mins, b.start, b.mins), "seed double-booked a table");
assert.ok(rows.every((r) => TABLES.find((t) => t.id === r.table_id)!.seats >= r.party));
console.log(`booking rules ok, ${rows.length} seed bookings`);
