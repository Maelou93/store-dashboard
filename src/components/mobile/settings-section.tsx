"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconChevronRight, IconX, type Icon } from "@tabler/icons-react";
import { useState } from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import { useIsMobileSync } from "./route-sheet";

// Section de réglages.
// Mobile : une ligne (icône, titre, description, chevron) qui ouvre le contenu en bottom sheet.
// Ordinateur : la carte classique, contenu affiché directement.
export function SettingsSection({
  title,
  description,
  icon: SectionIcon,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  icon: Icon;
  children: React.ReactNode;
}) {
  const isMobile = useIsMobileSync();
  const [open, setOpen] = useState(false);

  if (!isMobile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm active:scale-[0.99]"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-700">
          <SectionIcon className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          {description && (
            <span className="line-clamp-2 text-sm text-neutral-500">{description}</span>
          )}
        </span>
        <IconChevronRight className="size-5 shrink-0 text-neutral-400" />
      </button>

      <DrawerPrimitive.Root open={open} onOpenChange={setOpen} repositionInputs={false}>
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <DrawerPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-x-0 bottom-0 z-50 flex h-[94dvh] flex-col rounded-t-3xl bg-neutral-100 text-neutral-900 outline-none"
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-neutral-300" />
            <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-2 pb-3">
              <DrawerPrimitive.Title className="truncate text-xl font-bold tracking-tight">
                {title}
              </DrawerPrimitive.Title>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-white shadow-sm active:scale-95"
              >
                <IconX className="size-5" />
              </button>
            </div>
            <div
              data-vaul-no-drag
              className="in-sheet flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(env(safe-area-inset-bottom),24px)]"
            >
              <div className="rounded-2xl bg-white p-4 shadow-sm">{children}</div>
            </div>
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Portal>
      </DrawerPrimitive.Root>
    </>
  );
}
