"use client";

import { useSidebar } from "@/components/ui/sidebar";
import {
  IconBuildingWarehouse,
  IconDots,
  IconPackage,
  IconRosetteDiscount,
  IconShoppingCart,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { title: "Commandes", url: "/commandes", icon: IconShoppingCart },
  { title: "Produits", url: "/produits", icon: IconPackage },
  { title: "Stock", url: "/stock", icon: IconBuildingWarehouse },
  { title: "Réductions", url: "/reductions", icon: IconRosetteDiscount },
];

// Barre de navigation fixe en bas de l'écran, sur mobile uniquement.
// Même style que la barre de l'app /stock (blanche, icônes grises, active en noir).
// « Plus » ouvre la sidebar pour les autres pages (collections, personnaliser, menu, déconnexion).
export function BottomNav() {
  const pathname = usePathname();
  const { openMobile, setOpenMobile } = useSidebar();

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-xl grid-cols-5 items-center">
        {items.map((item) => {
          const active = pathname === item.url || pathname.startsWith(`${item.url}/`);
          return (
            <Link
              key={item.url}
              href={item.url}
              aria-current={active ? "page" : undefined}
              className={tabClass(active)}
            >
              <item.icon className="size-6" />
              <span className={labelClass(active)}>{item.title}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpenMobile(!openMobile)}
          aria-expanded={openMobile}
          className={tabClass(openMobile)}
        >
          <IconDots className="size-6" />
          <span className={labelClass(openMobile)}>Plus</span>
        </button>
      </div>
    </nav>
  );
}

function tabClass(active: boolean) {
  return `flex h-full min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 ${
    active ? "text-neutral-900" : "text-neutral-400"
  }`;
}

function labelClass(active: boolean) {
  return `max-w-full truncate text-[11px] ${active ? "font-semibold" : "font-medium"}`;
}
