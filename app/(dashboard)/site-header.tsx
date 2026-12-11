"use client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { IconArrowLeft, IconCirclePlusFilled, IconPlus } from "@tabler/icons-react";
import Link from "next/link";

type PageProps = {
  title: string;
  /** Vue « enfant » (ex. Nouvelle commande) : flèche de retour à gauche vers cette adresse. */
  backHref?: string;
  buttonText?: string;
  buttonUrl?: string;
};

export function SiteHeader(props: PageProps) {
  /* const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const currentPage = segments[segments.length - 1] || "Dashboard";
  const formatPageName = (str: string) => {
    return str
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }; */

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height) max-md:sticky max-md:top-0 max-md:z-20 max-md:h-auto max-md:border-b-0 max-md:bg-neutral-100/95 max-md:pt-[max(env(safe-area-inset-top),12px)] max-md:pb-2 max-md:backdrop-blur">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        {props.backHref ? (
          <Link
            href={props.backHref}
            aria-label="Retour"
            className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full active:bg-neutral-200 md:size-8"
          >
            <IconArrowLeft className="size-6 md:size-5" />
          </Link>
        ) : (
          <>
            {/* Sur mobile, la sidebar s'ouvre avec « Plus » dans la barre du bas. */}
            <SidebarTrigger className="-ml-1 max-md:hidden" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4 max-md:hidden"
            />
          </>
        )}
        <h1 className="text-base font-medium max-md:min-w-0 max-md:truncate max-md:py-2 max-md:text-2xl max-md:font-bold max-md:tracking-tight">
          {props.title}
        </h1>
        {props.buttonText && props.buttonUrl && (
          <div className="ml-auto flex items-center gap-2">
            {/* Ordinateur : bouton avec texte */}
            <Button
              variant="ghost"
              asChild
              size="sm"
              className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground min-w-8 duration-200 ease-linear max-md:hidden"
            >
              <Link href={props.buttonUrl} className="flex gap-2">
                <IconCirclePlusFilled />
                {props.buttonText}
              </Link>
            </Button>
            {/* Mobile : bouton rond « + », comme dans l'app Stock */}
            <Link
              href={props.buttonUrl}
              aria-label={props.buttonText}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-neutral-900 text-white shadow-sm active:scale-95 md:hidden"
            >
              <IconPlus className="size-6" />
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
