import { RegisterServiceWorker } from "@/components/pwa/register-service-worker";
import { cn } from "@/lib/utils";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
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
  title: "IW Store – Administration",
  description: "Tableau de bord de la boutique",
  applicationName: "IW Store",
  manifest: "/dashboard.webmanifest",
  appleWebApp: { capable: true, title: "IW Store", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <html lang="fr" suppressHydrationWarning>
        <head />
        <body
          className={cn(
            geistSans.variable,
            geistMono.variable,
            "antialiased",
            "h-full"
          )}
          suppressHydrationWarning={true}
        >
          {children}
          {/* Sur mobile, les notifications passent au-dessus de la barre de navigation du bas. */}
          <Toaster mobileOffset={{ bottom: "calc(4rem + env(safe-area-inset-bottom) + 12px)" }} />
          <RegisterServiceWorker />
        </body>
      </html>
    </>
  );
}
