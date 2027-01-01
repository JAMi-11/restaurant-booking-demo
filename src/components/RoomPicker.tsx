"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import FloorPlan, { TONE, type TableTone } from "./FloorPlan";
import type { RoomProps } from "./Room3D";
import { useWebgl } from "./useWebgl";

// three.js is large and needs a browser, so it loads only when the room is shown.
const Room3D = dynamic(() => import("./Room3D"), { ssr: false, loading: () => <div className="room3d loading3d">Setting the tables…</div> });

export default function RoomPicker({ legend, ...props }: RoomProps & { legend: TableTone[] }) {
  const [flat, setFlat] = useState<boolean | null>(null);
  const webgl = useWebgl();
  const plan = flat ?? !webgl;
  return (
    <div className="picker">
      <div className="picker-bar">
        <ul className="legend">{legend.map((k) => <li key={k}><i style={{ background: TONE[k].colour }} />{TONE[k].label}</li>)}</ul>
        <div className="toggle" role="group" aria-label="Room view">
          <button type="button" aria-pressed={!plan} disabled={!webgl} onClick={() => setFlat(false)}>3D room</button>
          <button type="button" aria-pressed={plan} onClick={() => setFlat(true)}>Floor plan</button>
        </div>
      </div>
      {plan ? <FloorPlan {...props} /> : <Room3D {...props} />}
    </div>
  );
}
