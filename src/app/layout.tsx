import type { Metadata, Viewport } from "next";
import { Gloock, Instrument_Sans } from "next/font/google";
import Chrome from "@/components/Chrome";
import Motion from "@/components/Motion";
import "./globals.css";

const display = Gloock({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: "Nodi, a Bangladeshi river kitchen (concept demo)", template: "%s | Nodi (concept demo)" },
  description: "A concept restaurant website with table booking and management, built by LYD Orbit. The restaurant is fictional.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#151a3d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Chrome>{children}</Chrome>
        <Motion />
      </body>
    </html>
  );
}
