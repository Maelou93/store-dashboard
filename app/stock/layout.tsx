import type { Metadata, Viewport } from "next";

// Page Stock du dashboard (plus d'app installable à part : le manifest et l'icône sont ceux du dashboard).
export const metadata: Metadata = {
  title: "Stock",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-neutral-100 text-neutral-900">{children}</div>;
}
