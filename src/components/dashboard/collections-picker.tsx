"use client";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  IconCategory,
  IconCheck,
  IconShirt,
  IconShoe,
  IconShoppingBag,
  IconSunglasses,
  type Icon,
} from "@tabler/icons-react";
import { useMemo, useState } from "react";

export type PickerCollection = {
  id: string;
  nom: string;
  slug: string;
  type?: string | null;
  parentId?: string | null;
};

const FAMILY_ICONS: Record<string, Icon> = {
  vetements: IconShirt,
  chaussures: IconShoe,
  sacs: IconShoppingBag,
  accessoires: IconSunglasses,
};

// Ordre des familles, comme le menu du site.
const FAMILY_ORDER = ["vetements", "chaussures", "sacs", "accessoires"];

/** Range les collections : familles (avec leurs sous-catégories), mises en avant, autres. */
export function groupCollections<T extends PickerCollection>(collections: T[]) {
  const families = collections
    .filter((c) => c.type === "categorie" && !c.parentId)
    .sort((a, b) => {
      const ia = FAMILY_ORDER.indexOf(a.slug);
      const ib = FAMILY_ORDER.indexOf(b.slug);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.nom.localeCompare(b.nom);
    })
    .map((family) => ({
      family,
      children: collections
        .filter((c) => c.parentId === family.id)
        .sort((a, b) => a.nom.localeCompare(b.nom)),
    }));
  const known = new Set(families.flatMap((f) => [f.family.id, ...f.children.map((c) => c.id)]));
  const highlights = collections
    .filter((c) => c.type === "mise_en_avant")
    .sort((a, b) => a.nom.localeCompare(b.nom));
  const others = collections
    .filter((c) => !known.has(c.id) && c.type !== "mise_en_avant")
    .sort((a, b) => a.nom.localeCompare(b.nom));
  return { families, highlights, others };
}

// Choix des collections d'un produit, en deux temps :
// 1. la catégorie (une sous-catégorie ajoute aussi sa famille, pour « Tout voir » sur le site) ;
// 2. les mises en avant (Nouveautés, Dernière chance, Disponible de suite).
// La valeur reste la liste des noms de collections, comme attendu par l'API.
export function CollectionsPicker({
  collections,
  value,
  onChange,
}: {
  collections: PickerCollection[];
  value: string[];
  onChange: (names: string[]) => void;
}) {
  const { families, highlights, others } = useMemo(() => groupCollections(collections), [collections]);
  const selected = new Set(value);

  // Famille dont on voit les sous-catégories :
  // - celle qu'on vient de toucher ;
  // - sinon, à l'ouverture, celle où le produit est déjà rangé (Vêtements, Chaussures) ;
  // - rien si le produit est dans Sacs / Accessoires ou dans aucune famille.
  // "none" = on a choisi une famille sans sous-catégories : on referme le cadre.
  const [openId, setOpenId] = useState<string | "none" | undefined>(undefined);
  const openFamily =
    openId === undefined
      ? families.find((f) => f.children.length && selected.has(f.family.nom)) ?? null
      : families.find((f) => f.family.id === openId) ?? null;

  const toggle = (c: PickerCollection) => {
    const next = new Set(value);
    if (next.has(c.nom)) {
      next.delete(c.nom);
      // Retirer une famille retire aussi ses sous-catégories.
      collections.filter((x) => x.parentId === c.id).forEach((x) => next.delete(x.nom));
      // Retirer la dernière sous-catégorie choisie d'une famille retire aussi la famille.
      const parent = collections.find((x) => x.id === c.parentId);
      if (parent && !collections.some((x) => x.parentId === parent.id && next.has(x.nom))) {
        next.delete(parent.nom);
      }
    } else {
      next.add(c.nom);
      // Choisir une sous-catégorie ajoute sa famille.
      const parent = collections.find((x) => x.id === c.parentId);
      if (parent) next.add(parent.nom);
    }
    onChange([...next]);
  };

  const chip = (c: PickerCollection, big = false) => {
    const on = selected.has(c.nom);
    return (
      <button
        key={c.id}
        type="button"
        onClick={() => toggle(c)}
        aria-pressed={on}
        className={cn(
          "flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap active:scale-95",
          big ? "h-11 px-4 text-base" : "h-10 px-3.5 text-sm",
          on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white text-neutral-800",
        )}
      >
        {on && <IconCheck className="size-4" />}
        {c.nom}
      </button>
    );
  };

  return (
    // Séparé des prix au-dessus, et chaque bloc bien espacé.
    <div className="mt-4 space-y-8 border-t border-neutral-200 pt-8">
      {/* En premier : Femmes / Hommes (et toute collection sans type) */}
      {others.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="font-semibold">
              {others.every((c) => ["femmes", "hommes"].includes(c.slug)) ? "Genre" : "Genre et autres"}
            </h3>
            <p className="text-sm text-neutral-500">Pour qui est le produit.</p>
          </div>
          <div className="flex flex-wrap gap-2">{others.map((c) => chip(c, true))}</div>
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h3 className="font-semibold">Catégorie</h3>
          <p className="text-sm text-neutral-500">Ce qu&apos;est le produit. La famille est ajoutée toute seule.</p>
        </div>
        {/* Familles en tuiles ; les sous-catégories de la famille ouverte s'affichent dessous */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {families.map(({ family, children }) => {
            const FamilyIcon = FAMILY_ICONS[family.slug] ?? IconCategory;
            const picked = children.filter((c) => selected.has(c.nom)).length;
            const isSelected = selected.has(family.nom);
            const isOpen = openFamily?.family.id === family.id;
            return (
              <button
                key={family.id}
                type="button"
                aria-pressed={children.length ? isOpen : isSelected}
                onClick={() => {
                  if (children.length) {
                    setOpenId(family.id);
                  } else {
                    toggle(family);
                    setOpenId("none");
                  }
                }}
                className={cn(
                  "relative flex flex-col items-start gap-3 rounded-2xl border p-3 text-left transition-colors active:scale-[0.98]",
                  isSelected ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white",
                  isOpen && !isSelected && "border-neutral-900 ring-1 ring-neutral-900",
                )}
              >
                <FamilyIcon className="size-6" stroke={1.6} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{family.nom}</span>
                  <span className={cn("block text-xs", isSelected ? "text-white/70" : "text-neutral-500")}>
                    {children.length
                      ? picked
                        ? `${picked} choisie${picked > 1 ? "s" : ""}`
                        : `${children.length} sous-catégories`
                      : isSelected
                        ? "Choisie"
                        : "Toucher pour choisir"}
                  </span>
                </span>
                {isSelected && <IconCheck className="absolute top-3 right-3 size-5" />}
              </button>
            );
          })}
        </div>

        {openFamily && openFamily.children.length > 0 && (
          <div className="space-y-3 rounded-2xl bg-neutral-100 p-3">
            <p className="px-1 text-sm font-medium text-neutral-600">{openFamily.family.nom}</p>
            <div className="flex flex-wrap gap-2">{openFamily.children.map((c) => chip(c))}</div>
            {selected.has(openFamily.family.nom) && (
              <button
                type="button"
                onClick={() => toggle(openFamily.family)}
                className="px-1 text-sm font-medium text-neutral-500 underline underline-offset-2"
              >
                Retirer « {openFamily.family.nom} »
              </button>
            )}
          </div>
        )}
      </section>

      {highlights.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="font-semibold">Mises en avant</h3>
            <p className="text-sm text-neutral-500">En plus de la catégorie, pour les rubriques du site.</p>
          </div>
          <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            {highlights.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center justify-between gap-3 px-4 py-4">
                <span className="text-base font-medium">{c.nom}</span>
                {/* Interrupteur agrandi, facile à toucher au doigt */}
                <Switch
                  checked={selected.has(c.nom)}
                  onCheckedChange={() => toggle(c)}
                  className="h-8 w-14 [&>span]:size-7 [&>span]:shadow-sm"
                />
              </label>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}
