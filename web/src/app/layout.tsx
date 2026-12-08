import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AgroNexus — Intelligent B2B Agricultural Ecosystem",
  description:
    "Platform B2B rantai pasok dan sistem pendukung keputusan agribisnis cerdas yang menghubungkan koperasi, pemasok, dan agroindustri di Indonesia.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-foreground flex flex-col">
        {children}
      </body>
    </html>
  );
}
