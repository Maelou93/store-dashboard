"use client";

import { AppSheet } from "@/components/mobile/app-sheet";
import { cn } from "@/lib/utils";
import {
  IconCategory,
  IconCheck,
  IconChevronDown,
  IconPhotoOff,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import { groupCollections, type PickerCollection } from "./collections-picker";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type Highlight = { id: string; nom: string };
type Item = {
  id: string;
  nom: string;
  images: string[];
  /** Photo de réception : affichée seulement si le produit n'a pas encore de photo. */
  imageReference?: string | null;
  actif: boolean;
  collectionIds: string[];
};

// Mises en avant (Dernière chance, Disponible de suite, Nouveautés…), en 3 temps :
// 1. on cherche / parcourt tous les produits ;
// 2. on touche ceux qu'on veut (sélection) ;
// 3. on choisit en bas : « Ajouter à » ou « Retirer de » une rubrique.
// Rien n'est enregistré tant qu'on n'a pas appuyé sur une rubrique, et le message permet d'annuler.
export function HighlightsManager({
  highlights,
  collections,
  products,
  onChange,
}: {
  highlights: Highlight[];
  /** Toutes les collections, pour filtrer la liste (Genre, Catégories, Mises en avant). */
  collections: PickerCollection[];
  products: Item[];
  /** Prévient le parent pour qu'il mette à jour sa propre liste. */
  onChange: (productId: string, collectionId: string, inside: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // Filtre par collections : champ → bottom sheet → puces supprimables (comme sur la vue Stock).
  const [filterIds, setFilterIds] = useState<string[]>([]);
  const [filtering, setFiltering] = useState(false);
  const toggleFilter = (id: string) =>
    setFilterIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const groups = useMemo(() => {
    const { families, highlights: hl, others } = groupCollections(collections);
    return [
      { label: "Genre", items: others.map((c) => ({ ...c, sub: false })) },
      {
        label: "Catégories",
        items: families.flatMap((f) => [{ ...f.family, sub: false }, ...f.children.map((c) => ({ ...c, sub: true }))]),
      },
      { label: "Mises en avant", items: hl.map((c) => ({ ...c, sub: false })) },
    ].filter((g) => g.items.length > 0);
  }, [collections]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) for (const id of p.collectionIds) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [products]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Une collection choisie dans chaque groupe utilisé (Femmes + Robes), l'une ou l'autre dans un groupe.
    const active = groups
      .map((g) => g.items.map((c) => c.id).filter((id) => filterIds.includes(id)))
      .filter((ids) => ids.length > 0);
    return products
      .filter((p) => !q || p.nom.toLowerCase().includes(q))
      .filter((p) => active.every((ids) => ids.some((id) => p.collectionIds.includes(id))));
  }, [products, query, filterIds, groups]);

  const pickedItems = products.filter((p) => picked.includes(p.id));
  const togglePick = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  /** Ajoute ou retire des produits d'une rubrique (et peut s'annuler). */
  const apply = async (h: Highlight, add: boolean, ids: string[], undoable = true) => {
    // Seuls les produits qui changent vraiment.
    const changing = products
      .filter((p) => ids.includes(p.id) && p.collectionIds.includes(h.id) !== add)
      .map((p) => p.id);
    if (changing.length === 0) {
      toast(add ? `Déjà dans « ${h.nom} »` : `Aucun n'est dans « ${h.nom} »`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/products/${add ? "bulk-add-collection" : "bulk-remove-collection"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: changing, collectionId: h.id }),
      });
      if (!res.ok) throw new Error();
      changing.forEach((id) => onChange(id, h.id, add));
      setPicked([]);
      const n = changing.length;
      const message = `${n} produit${n > 1 ? "s" : ""} ${add ? "ajouté" : "retiré"}${n > 1 ? "s" : ""} ${add ? "à" : "de"} « ${h.nom} »`;
      if (undoable) {
        toast.success(message, {
          duration: 8000,
          action: { label: "Annuler", onClick: () => apply(h, !add, changing, false) },
        });
      } else {
        toast.success(message);
      }
    } catch {
      toast.error("Modification non enregistrée, réessayez");
    } finally {
      setBusy(false);
    }
  };

  const shortName = (nom: string) => nom.replace("Disponible de suite", "Dispo de suite");

  return (
    <div className="space-y-3 pb-2">
      {/* 1. Chercher */}
      <label className="flex h-12 items-center gap-2 rounded-xl bg-neutral-100 px-3">
        <IconSearch className="size-5 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un produit"
          className="h-full flex-1 bg-transparent text-base outline-none"
          type="search"
        />
      </label>
      <button
        type="button"
        onClick={() => setFiltering(true)}
        className="flex h-12 w-full items-center gap-2 rounded-xl bg-neutral-100 px-3 text-left active:scale-[0.99]"
      >
        <IconCategory className="size-5 text-neutral-400" />
        <span className={cn("flex-1 text-base", filterIds.length ? "font-medium" : "text-neutral-400")}>
          {filterIds.length
            ? `${filterIds.length} collection${filterIds.length > 1 ? "s" : ""}`
            : "Toutes les collections"}
        </span>
        <IconChevronDown className="size-5 text-neutral-400" />
      </button>
      {filterIds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {filterIds.map((id) => {
            const c = collections.find((x) => x.id === id);
            if (!c) return null;
            return (
              <span
                key={id}
                className="flex h-9 items-center gap-1 rounded-full bg-neutral-900 pr-1 pl-3.5 text-sm font-medium text-white"
              >
                {c.nom}
                <button
                  type="button"
                  onClick={() => toggleFilter(id)}
                  aria-label={`Retirer ${c.nom}`}
                  className="grid size-7 place-items-center rounded-full active:bg-white/25"
                >
                  <IconX className="size-4" />
                </button>
              </span>
            );
          })}
          {filterIds.length > 1 && (
            <button
              type="button"
              onClick={() => setFilterIds([])}
              className="h-9 px-2 text-sm font-medium text-neutral-500 underline underline-offset-2"
            >
              Tout effacer
            </button>
          )}
        </div>
      )}

      <p className="px-1 text-sm text-neutral-500">
        {list.length} produit{list.length > 1 ? "s" : ""} · touchez ceux à ranger, puis choisissez la rubrique en bas.
      </p>

      <AppSheet
        open={filtering}
        onOpenChange={setFiltering}
        title="Collections"
        footer={
          <div className="flex gap-2">
            {filterIds.length > 0 && (
              <button
                type="button"
                onClick={() => setFilterIds([])}
                className="h-12 shrink-0 rounded-xl bg-neutral-100 px-4 font-semibold active:scale-[0.99]"
              >
                Effacer
              </button>
            )}
            <button
              type="button"
              onClick={() => setFiltering(false)}
              className="h-12 flex-1 rounded-xl bg-neutral-900 font-semibold text-white active:scale-[0.99]"
            >
              Voir {list.length} produit{list.length > 1 ? "s" : ""}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.label} className="space-y-2">
              <h4 className="text-sm font-semibold">{g.label}</h4>
              <div className="flex flex-wrap gap-2">
                {g.items
                  .filter((c) => filterIds.includes(c.id) || (counts.get(c.id) ?? 0) > 0)
                  .map((c) => {
                    const on = filterIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleFilter(c.id)}
                        className={cn(
                          "flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap active:scale-95",
                          on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white",
                          c.sub ? "font-normal" : "font-semibold",
                        )}
                      >
                        {on && <IconCheck className="size-4" />}
                        {c.nom}
                        <span className={cn("tabular-nums", on ? "text-white/60" : "text-neutral-400")}>
                          {counts.get(c.id) ?? 0}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </section>
          ))}
        </div>
      </AppSheet>

      {/* 2. Sélectionner */}
      <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200">
        {list.length === 0 && <p className="px-4 py-8 text-center text-sm text-neutral-500">Aucun produit</p>}
        {list.map((p) => {
          const on = picked.includes(p.id);
          const tags = highlights.filter((h) => p.collectionIds.includes(h.id));
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePick(p.id)}
              aria-pressed={on}
              className={cn("flex w-full items-center gap-3 p-2 pr-3 text-left", on ? "bg-neutral-100" : "bg-white")}
            >
              {p.images[0] || p.imageReference ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.images[0] || p.imageReference!} alt="" className="size-14 shrink-0 rounded-lg bg-neutral-100 object-cover" />
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-400">
                  <IconPhotoOff className="size-5" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.nom}</span>
                {/* Où le produit est déjà mis en avant */}
                <span className="mt-1 flex flex-wrap gap-1">
                  {tags.length === 0 && <span className="text-xs text-neutral-400">Pas mis en avant</span>}
                  {tags.map((h) => (
                    <span key={h.id} className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                      {shortName(h.nom)}
                    </span>
                  ))}
                </span>
              </span>
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full border-2",
                  on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300",
                )}
              >
                {on && <IconCheck className="size-4" />}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Ranger : barre collée en bas dès qu'un produit est sélectionné */}
      {picked.length > 0 && (
        <div className="sticky bottom-0 -mx-4 space-y-3 border-t border-neutral-200 bg-white px-4 pt-3 pb-1 shadow-[0_-8px_16px_-12px_rgba(0,0,0,0.25)]">
          <div className="flex items-center justify-between">
            <p className="font-semibold">
              {picked.length} produit{picked.length > 1 ? "s" : ""} sélectionné{picked.length > 1 ? "s" : ""}
            </p>
            <button
              type="button"
              onClick={() => setPicked([])}
              className="flex items-center gap-1 text-sm font-medium text-neutral-500"
            >
              <IconX className="size-4" />
              Désélectionner
            </button>
          </div>
          <div className="space-y-2">
            {highlights.map((h) => {
              const inside = pickedItems.filter((p) => p.collectionIds.includes(h.id)).length;
              const outside = pickedItems.length - inside;
              return (
                <div key={h.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || outside === 0}
                    onClick={() => apply(h, true, picked)}
                    className="h-12 flex-1 truncate rounded-xl bg-neutral-900 px-3 text-sm font-semibold text-white active:scale-[0.99] disabled:opacity-30"
                  >
                    Mettre en {h.nom}
                  </button>
                  <button
                    type="button"
                    disabled={busy || inside === 0}
                    onClick={() => apply(h, false, picked)}
                    aria-label={`Retirer de ${h.nom}`}
                    className="h-12 shrink-0 rounded-xl bg-neutral-100 px-3 text-sm font-semibold text-red-600 active:scale-[0.99] disabled:opacity-30"
                  >
                    Retirer
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
