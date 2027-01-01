"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { DISHES } from "@/data/menu";

// A turning table of dishes. The one at the front is described alongside.
export default function Susan() {
  const [turn, setTurn] = useState(0);
  const from = useRef<number | null>(null);
  const n = DISHES.length - 1; // the tea glass is not a top-down plate
  const dishes = DISHES.slice(0, n);
  const active = ((turn % n) + n) % n;
  const go = (i: number) => { let d = i - active; if (d > n / 2) d -= n; if (d < -n / 2) d += n; setTurn(turn + d); };
  return (
    <div className="susan">
      <div className="susan-stage"
        onPointerDown={(e) => { from.current = e.clientX; }}
        onPointerUp={(e) => { const d = e.clientX - (from.current ?? e.clientX); if (Math.abs(d) > 40) setTurn(turn - Math.sign(d)); from.current = null; }}>
        <div className="susan-top" style={{ "--spin": `${(-turn * 360) / n}deg` } as React.CSSProperties} />
        {dishes.map((d, i) => {
          const a = ((i - turn) / n) * Math.PI * 2;
          const depth = (Math.cos(a) + 1) / 2;
          return (
            <button key={d.id} className="plate" aria-label={d.name} aria-pressed={i === active} onClick={() => go(i)}
              style={{ left: `${50 + Math.sin(a) * 38}%`, top: `${46 + Math.cos(a) * 27}%`, zIndex: Math.round(depth * 100), transform: `translate(-50%, -50%) scale(${0.46 + depth ** 2 * 0.68})`, filter: `brightness(${0.55 + depth * 0.45})` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/img/${d.id}-480.webp`} alt="" width={480} height={480} draggable={false} />
            </button>
          );
        })}
      </div>
      <div className="susan-text" aria-live="polite">
        <div key={active} className="swap">
          <p className="bangla">{dishes[active].bangla}</p>
          <h3>{dishes[active].name}</h3>
          <p>{dishes[active].text}</p>
        </div>
        <div className="row">
          <button className="round" onClick={() => setTurn(turn - 1)} aria-label="Previous dish">‹</button>
          <button className="round" onClick={() => setTurn(turn + 1)} aria-label="Next dish">›</button>
          <Link className="btn ghost" href="/menu">See the whole menu</Link>
        </div>
      </div>
    </div>
  );
}
