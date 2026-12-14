import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";

export const metadata: Metadata = {
  title: "Bhabhi Thulla AI – Personal Strategy Assistant",
  description:
    "Mobile-first offline assistant for tracking physical Bhabhi Thulla games, friend tendencies, and optional move strategy.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Bhabhi Thulla AI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0b2e1f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#071f15] text-slate-50 selection:bg-amber-400/30">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
