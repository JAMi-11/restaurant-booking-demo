import type { Metadata } from "next";
import ClientOnly from "@/components/ClientOnly";
import Reserve from "@/components/Reserve";

export const metadata: Metadata = { title: "Book a table" };

export default function Page() {
  return (
    <main id="main" className="page">
      <h1>Book a table</h1>
      <p className="lead">Four short steps, and you choose where you sit.</p>
      <ClientOnly><Reserve /></ClientOnly>
    </main>
  );
}
