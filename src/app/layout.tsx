import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  display: "swap",
});

const jbmono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jbmono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Founders Sprint — ship something real in 15 days",
  description:
    "15 days. One thing shipped. A daily email that knows your goal and will not let you coast.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: browser extensions inject attributes onto <html>
    // (e.g. data-scribe-recorder-ready) before React hydrates. This scopes the
    // ignore to <html>'s own attributes only.
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${bricolage.variable} ${hanken.variable} ${jbmono.variable} grain`}
      >
        <div className="emberglow" aria-hidden />
        {children}
      </body>
    </html>
  );
}
