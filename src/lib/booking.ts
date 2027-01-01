// Booking rules shared by the server (functions/) and the browser.

export const ZONE = "Europe/London";
export const DAYS_AHEAD = 60;
export const MAX_PARTY = 8;
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type TableDef = { id: string; seats: number; x: number; z: number; area: "Window" | "Room" | "Booth" };

// Metres on the dining room floor. The river windows run along the back wall (negative z).
export const TABLES: TableDef[] = [
  { id: "W1", seats: 2, x: -4.5, z: -2.9, area: "Window" },
  { id: "W2", seats: 2, x: -2.2, z: -2.9, area: "Window" },
  { id: "W3", seats: 4, x: 0.4, z: -2.9, area: "Window" },
  { id: "W4", seats: 4, x: 3.3, z: -2.9, area: "Window" },
  { id: "R1", seats: 2, x: -4.3, z: 0, area: "Room" },
  { id: "R2", seats: 4, x: -1.7, z: 0, area: "Room" },
  { id: "R3", seats: 6, x: 1.4, z: 0, area: "Room" },
  { id: "R4", seats: 2, x: 4.4, z: 0, area: "Room" },
  { id: "B1", seats: 4, x: -4, z: 2.8, area: "Booth" },
  { id: "B2", seats: 6, x: -1, z: 2.8, area: "Booth" },
  { id: "B3", seats: 8, x: 2.9, z: 2.8, area: "Booth" },
];

export type Hours = { open: number; close: number; closedDays: number[]; closedDates: string[] };
export const DEFAULT_HOURS: Hours = { open: 12 * 60, close: 22 * 60 + 30, closedDays: [], closedDates: [] };

export type Status = "confirmed" | "seated" | "completed" | "noshow" | "cancelled";
export const STATUS_LABEL: Record<Status, string> = { confirmed: "Booked", seated: "Seated", completed: "Completed", noshow: "No-show", cancelled: "Cancelled" };
export const NEXT: Record<Status, Status[]> = { confirmed: ["seated", "noshow", "cancelled"], seated: ["completed"], completed: [], noshow: [], cancelled: [] };
export const HOLDS: Status[] = ["confirmed", "seated"];

export type Booking = { id: number; ref: string; date: string; start: number; mins: number; table_id: string; party: number; name: string; phone: string; note: string; status: Status; source: "online" | "phone" | "walkin" };

export const duration = (party: number) => (party > 4 ? 120 : 90);
export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const overlaps = (a: number, aMins: number, b: number, bMins: number) => a < b + bMins && b < a + aMins;

/** The restaurant's own date and minute of day, whatever the visitor's clock says. */
export function now(at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && addDays(s, 0) === s;
export const niceDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const isClosed = (date: string, h: Hours) => h.closedDays.includes(weekday(date)) || h.closedDates.includes(date);

/** Start times that can still be booked on a date: every half hour, finishing by closing time. */
export function slots(date: string, party: number, h: Hours, today = now()): number[] {
  if (date < today.date || date > addDays(today.date, DAYS_AHEAD) || isClosed(date, h)) return [];
  const out: number[] = [];
  for (let t = h.open; t + duration(party) <= h.close; t += 30) if (date > today.date || t > today.minute) out.push(t);
  return out;
}

export function freeTables(taken: Pick<Booking, "id" | "table_id" | "start" | "mins" | "status">[], start: number, party: number, ignore?: number): string[] {
  return TABLES.filter((t) => t.seats >= party && !taken.some((b) => b.id !== ignore && b.table_id === t.id && HOLDS.includes(b.status) && overlaps(start, duration(party), b.start, b.mins))).map((t) => t.id);
}

export const cleanPhone = (s: string) => s.replace(/[^\d+]/g, "");

/** Returns a message the guest can act on, or null. */
export function guestError(name: unknown, phone: unknown, note: unknown): string | null {
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) return "Enter a name of 2 to 60 characters.";
  if (typeof phone !== "string" || !/^\+?\d{7,15}$/.test(cleanPhone(phone)) || phone.length > 24) return "Enter a phone number with 7 to 15 digits.";
  if (typeof note !== "string" || note.length > 200) return "Keep the note under 200 characters.";
  return null;
}
