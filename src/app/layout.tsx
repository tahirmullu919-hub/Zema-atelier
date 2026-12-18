import type { Metadata } from "next";
import { Inter, Playfair_Display, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });
const ethiopic = Noto_Sans_Ethiopic({ subsets: ["ethiopic"], weight: ["400", "600", "700"], variable: "--font-ethiopic" });

export const metadata: Metadata = {
  title: "Zema Atelier — Ethiopian Traditional Fashion Marketplace & Agency",
  description: "Verified Habesha Chiffon, Tibeb (Habesha Kemis), and Kaba/Jano tailoring with Ethiopian bank & Telebirr escrow.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable} ${ethiopic.variable}`}>
      <body className="min-h-screen font-sans bg-ivory text-charcoal">{children}</body>
    </html>
  );
}
