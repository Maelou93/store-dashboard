"use client";

import { cn } from "@/lib/utils";
import { IconX } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { createContext, useState, useSyncExternalStore } from "react";
import { Drawer as DrawerPrimitive } from "vaul";

const MOBILE_QUERY = "(max-width: 767px)";

// Vrai quand on est déjà dans un bottom sheet : un nouveau sheet ouvert dedans doit être « imbriqué ».
export const InDrawerContext = createContext(false);

function subscribe(cb: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

export function useIsMobileSync() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  );
}

// Page ouverte « par-dessus » la liste, comme dans une app mobile :
// bottom sheet sur téléphone (glisser vers le bas pour fermer), panneau à droite sur ordinateur.
// Fermer revient à la page précédente (router.back), donc le geste « retour » ferme aussi le panneau.
export function RouteSheet({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const isMobile = useIsMobileSync();
  const [open, setOpen] = useState(true);

  const close = () => {
    setOpen(false);
    // Laisse l'animation de fermeture se jouer avant de revenir à la liste.
    setTimeout(() => router.back(), 200);
  };

  return (
    <DrawerPrimitive.Root
      open={open}
      onOpenChange={(o) => !o && close()}
      direction={isMobile ? "bottom" : "right"}
      repositionInputs={false}
    >
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DrawerPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed z-50 flex flex-col bg-neutral-100 text-neutral-900 outline-none",
            isMobile
              ? "inset-x-0 bottom-0 h-[94dvh] rounded-t-3xl"
              : "inset-y-0 right-0 w-full max-w-3xl border-l shadow-xl",
          )}
        >
          {isMobile && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-neutral-300" />}
          <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-2 pb-3">
            <DrawerPrimitive.Title className="truncate text-xl font-bold tracking-tight">
              {title}
            </DrawerPrimitive.Title>
            <button
              type="button"
              onClick={close}
              aria-label="Fermer"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white shadow-sm active:scale-95"
            >
              <IconX className="size-5" />
            </button>
          </div>
          <div
            data-vaul-no-drag
            className={cn(
              "in-sheet flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(env(safe-area-inset-bottom),24px)]",
              className,
            )}
          >
            <InDrawerContext.Provider value={true}>{children}</InDrawerContext.Provider>
          </div>
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    </DrawerPrimitive.Root>
  );
}
