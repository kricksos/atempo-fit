import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";

import { WebSessionTracker } from "@/components/web-session-tracker";
import { webSessionUsageEnabled } from "@/lib/dashboard-usage-server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Atempo Fit",
  title: "Atempo Fit | Tu plan. Tu ritmo. Tu progreso.",
  description: "Una planificación de entrenamiento y nutrición adaptada a tu situación real.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><Suspense fallback={null}>{webSessionUsageEnabled() && <WebSessionTracker />}</Suspense>{children}</body>
    </html>
  );
}
