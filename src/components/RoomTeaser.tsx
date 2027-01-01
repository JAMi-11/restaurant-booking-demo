"use client";
import Link from "next/link";
import { useState } from "react";
import { TABLES } from "@/lib/booking";
import RoomPicker from "./RoomPicker";

export default function RoomTeaser() {
  const [picked, setPicked] = useState<string | null>(null);
  const t = TABLES.find((x) => x.id === picked);
  return (
    <>
      <RoomPicker tones={{}} legend={["free", "picked"]} selected={picked} onSelect={setPicked} />
      <p className="teaser-line" aria-live="polite">
        {t ? `Table ${t.id} seats ${t.seats} ${t.area === "Window" ? "beside the river windows" : t.area === "Booth" ? "in a cushioned booth" : "in the middle of the room"}.` : "Tap a table to look closer."}
        <Link className="btn" href={t ? `/reserve?table=${t.id}&party=${Math.min(t.seats, 2)}` : "/reserve"}>{t ? `Book table ${t.id}` : "Book a table"}</Link>
      </p>
    </>
  );
}
