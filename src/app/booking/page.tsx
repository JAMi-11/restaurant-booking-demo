import type { Metadata } from "next";
import ClientOnly from "@/components/ClientOnly";
import MyBooking from "@/components/MyBooking";

export const metadata: Metadata = { title: "My booking" };

export default function Page() {
  return (
    <main id="main" className="page narrow">
      <h1>My booking</h1>
      <p className="lead">Enter your reference and phone number to change or cancel.</p>
      <ClientOnly><MyBooking /></ClientOnly>
    </main>
  );
}
