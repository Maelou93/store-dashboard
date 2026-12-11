"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { IconX } from "@tabler/icons-react";
import { useContext } from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import { InDrawerContext, useIsMobileSync } from "./route-sheet";

// Petit panneau d'action : bottom sheet sur mobile (imbriqué si on est déjà dans un sheet),
// fenêtre centrée sur ordinateur. `footer` reste collé en bas (bouton principal).
export function AppSheet({
  open,
  onOpenChange,
  title,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const isMobile = useIsMobileSync();
  const nested = useContext(InDrawerContext);

  const header = (Title: React.ElementType) => (
    <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-2 pb-3">
      <Title className="truncate text-lg font-bold tracking-tight">{title}</Title>
      <button
        type="button"
        onClick={() => onOpenChange(false)}
        aria-label="Fermer"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-100 active:scale-95"
      >
        <IconX className="size-5" />
      </button>
    </div>
  );

  const body = (
    <InDrawerContext.Provider value={true}>
      <div data-vaul-no-drag className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        {children}
      </div>
      {footer && (
        <div className="shrink-0 border-t border-neutral-100 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
          {footer}
        </div>
      )}
    </InDrawerContext.Provider>
  );

  if (!isMobile) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          className="flex max-h-[85vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 pt-2 sm:max-w-lg"
        >
          {header(DialogTitle)}
          {body}
        </DialogContent>
      </Dialog>
    );
  }

  const Root = nested ? DrawerPrimitive.NestedRoot : DrawerPrimitive.Root;
  return (
    <Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DrawerPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-3xl bg-white text-neutral-900 outline-none"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-neutral-300" />
          {header(DrawerPrimitive.Title)}
          {body}
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    </Root>
  );
}
