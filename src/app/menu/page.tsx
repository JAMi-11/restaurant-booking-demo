import type { Metadata } from "next";
import MenuList from "@/components/MenuList";

export const metadata: Metadata = { title: "Menu" };

export default function Menu() {
  return (
    <main id="main" className="page">
      <h1 data-intro>Menu</h1>
      <p className="lead" data-intro>Made for sharing. Prices include VAT. Ask us about allergens before you order.</p>
      <MenuList />
    </main>
  );
}
