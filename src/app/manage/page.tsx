import type { Metadata } from "next";
import ClientOnly from "@/components/ClientOnly";
import Manage from "@/components/Manage";

export const metadata: Metadata = { title: "Management" };

export default function Page() {
  return <ClientOnly><Manage /></ClientOnly>;
}
