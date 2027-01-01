"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [["/menu", "Menu"], ["/booking", "My booking"], ["/manage", "Manager demo"]];

/** Public header and footer. Management has its own frame. */
export default function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const check = () => setSolid(scrollY > 40);
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, [path]);

  if (path.startsWith("/manage")) return <>{children}</>;
  return (
    <>
      <header className={solid || path !== "/" ? "top solid" : "top"}>
        <p className="demo-note">Concept demo by <a href="https://lydit.pages.dev">LYD Orbit</a>. The restaurant and bookings are fictional.</p>
        <div className="bar">
          <Link className="brand" href="/">Nodi</Link>
          <nav aria-label="Main">
            {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined}>{label}</Link>)}
            <Link className="btn small" href="/reserve">Book a table</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer>
        <p className="brand">Nodi</p>
        <p>A river kitchen cooking the food of Sylhet. Open every day, 12:00 to 22:30.</p>
        <p>Nodi is not a real restaurant. This site shows what <a href="https://lydit.pages.dev">LYD Orbit</a> builds: the website, online booking and the <Link href="/manage">management screens</Link> behind it.</p>
      </footer>
    </>
  );
}
