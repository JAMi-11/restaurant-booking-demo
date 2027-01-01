"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Everything is readable without this; it only adds entrance and scroll movement.
export default function Motion() {
  const path = usePathname();
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      if (document.querySelector("[data-intro]")) gsap.from("[data-intro]", { y: 40, opacity: 0, duration: 1.1, stagger: 0.14, ease: "power3.out" });
      gsap.utils.toArray<HTMLElement>("[data-unveil]").forEach((el) =>
        gsap.from(el, { clipPath: "inset(16% 10% 16% 10% round 200px)", duration: 1.4, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 82%", once: true } }));
      gsap.utils.toArray<HTMLElement>("[data-drift] img").forEach((el) =>
        gsap.fromTo(el, { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: "none", scrollTrigger: { trigger: el.parentElement, scrub: true } }));
    });
  }, { dependencies: [path], revertOnUpdate: true });
  return null;
}
