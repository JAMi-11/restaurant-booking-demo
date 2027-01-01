import { TABLES } from "@/lib/booking";

export type TableTone = "free" | "picked" | "booked" | "seated" | "blocked";
export const TONE: Record<TableTone, { colour: string; label: string }> = {
  free: { colour: "#3fbf8f", label: "Free" },
  picked: { colour: "#f0b23c", label: "Selected" },
  booked: { colour: "#6f8dff", label: "Booked" },
  seated: { colour: "#e2603f", label: "Seated" },
  blocked: { colour: "#777c99", label: "Not available" },
};

/** The same room seen from above, as ordinary buttons. */
export default function FloorPlan({ tones, selected, onSelect }: { tones: Record<string, TableTone>; selected?: string | null; onSelect?: (id: string) => void }) {
  return (
    <div className="plan">
      <p className="plan-river">River windows</p>
      {TABLES.map((t) => {
        const tone = t.id === selected ? "picked" : tones[t.id] ?? "free";
        return (
          <button key={t.id} type="button" className={`seat ${tone}`} aria-pressed={t.id === selected} disabled={!onSelect || tone === "blocked"} onClick={() => onSelect?.(t.id)}
            aria-label={`Table ${t.id}, ${t.seats} seats, ${t.area.toLowerCase()}, ${TONE[tone].label.toLowerCase()}`}
            style={{ left: `${50 + t.x * 8.6}%`, top: `${52 + t.z * 11.5}%`, width: `min(${7 + t.seats * 1.1}%, ${52 + t.seats * 7}px)` }}>
            <b>{t.id}</b><span>{t.seats}</span>
          </button>
        );
      })}
    </div>
  );
}
