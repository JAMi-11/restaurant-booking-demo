"use client";
import { COURSES, type MenuDish } from "@/data/menu";
import { useApi } from "@/lib/api";

const HEAT = ["", "Medium heat", "Hot"];

// Cards lean toward the pointer.
const tilt = (e: React.PointerEvent<HTMLElement>) => {
  if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.transform = `perspective(800px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 9}deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 9}deg) translateY(-6px)`;
};
const flat = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; };

export default function MenuList() {
  const { data, error, reload } = useApi<MenuDish[]>("menu");
  if (error) return <p className="notice" role="alert">{error} <button className="btn small" onClick={reload}>Try again</button></p>;
  if (!data) return <p className="notice">Loading the menu…</p>;
  return COURSES.map((course) => (
    <section key={course} className="course">
      <h2>{course}</h2>
      <ul className="dishes">
        {data.filter((d) => d.course === course).map((d) => (
          <li key={d.id} className={d.soldOut ? "dish out" : "dish"} onPointerMove={tilt} onPointerLeave={flat}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/img/${d.id}-480.webp`} alt={d.name} width={480} height={480} loading="lazy" />
            <div>
              <h3>{d.name}</h3>
              <p className="bangla">{d.bangla}{d.heat ? `, ${HEAT[d.heat].toLowerCase()}` : ""}</p>
              <p>{d.text}</p>
              <p className="price">£{d.price.toFixed(2)}{d.soldOut && <span className="tag">Sold out today</span>}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  ));
}
