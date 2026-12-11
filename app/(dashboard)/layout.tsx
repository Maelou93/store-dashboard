import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@app/(dashboard)/app-sidebar";
import { BottomNav } from "./bottom-nav";
import { ThemeProvider } from "./theme-provider";

export default function Page({
  children,
  sheet,
}: Readonly<{
  children: React.ReactNode;
  // Pages d'ajout / modification ouvertes en bottom sheet par-dessus la liste (dossier @sheet).
  sheet: React.ReactNode;
}>) {
  return (
    // Thème clair forcé, comme l'app /stock (le sélecteur de thème n'est affiché nulle part).
    <ThemeProvider attribute="class" forcedTheme="light">
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" />
        {/* Sur mobile : fond gris clair et cadres blancs comme /stock, place pour la barre du bas. */}
        <SidebarInset className="mobile-stock-look pb-[calc(68px+env(safe-area-inset-bottom))] max-md:bg-neutral-100 md:pb-0">
          {children}
        </SidebarInset>
        <BottomNav />
        {sheet}
      </SidebarProvider>
    </ThemeProvider>
  );
}
