// Invented bookings around the current date, so the management screens are never empty.
import { addDays, duration, freeTables, TABLES, type Booking } from "./booking.ts";

const NAMES = ["Amelia Hart", "Rahim Uddin", "Priya Shah", "Tom Ellery", "Nusrat Jahan", "Daniel Okafor", "Sofia Marin", "Imran Chowdhury", "Grace Lin", "Oliver Penn", "Farhana Begum", "Lucas Meyer", "Hannah Cole", "Arif Hussain", "Maya Fernandes"];
const NOTES = ["", "", "", "Window if possible", "Birthday", "One high chair", "No nuts, please"];
const TIMES = [720, 780, 840, 1020, 1080, 1110, 1140, 1170, 1200, 1230];

export function seed(today: { date: string; minute: number }): Omit<Booking, "id" | "ref">[] {
  const out: Omit<Booking, "id" | "ref">[] = [];
  let n = 7;
  const roll = (m: number) => (n = (n * 48271) % 2147483647) % m;
  for (let day = -1; day <= 6; day++) {
    const date = addDays(today.date, day);
    const want = day === 0 ? 22 : 9;
    for (let i = 0; i < want; i++) {
      const start = TIMES[roll(TIMES.length)];
      const party = [2, 2, 2, 3, 4, 4, 5, 6][roll(8)];
      const same = out.filter((b) => b.date === date).map((b, id) => ({ ...b, id, status: "confirmed" as const }));
      const free = freeTables(same, start, party).sort((a, b) => TABLES.find((t) => t.id === a)!.seats - TABLES.find((t) => t.id === b)!.seats);
      if (!free.length) continue;
      const mins = duration(party);
      const past = day < 0 || (day === 0 && start + mins <= today.minute);
      const here = day === 0 && !past && start <= today.minute;
      out.push({
        date, start, mins, table_id: free[0], party,
        name: NAMES[roll(NAMES.length)], phone: `07700900${String(100 + roll(900))}`, note: NOTES[roll(NOTES.length)],
        status: past ? (roll(9) ? "completed" : "noshow") : here ? "seated" : "confirmed",
        source: roll(3) ? "online" : "phone",
      });
    }
  }
  return out;
}
