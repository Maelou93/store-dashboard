"use client";

import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { groupCollections, type PickerCollection } from "./collections-picker";

export type CollectionKind = "categorie" | "mise_en_avant" | "autre";

const KINDS: { value: CollectionKind; label: string; hint: string }[] = [
  { value: "categorie", label: "Catégorie", hint: "Ce qu'est le produit (Robes, Baskets, Sacs…)" },
  { value: "mise_en_avant", label: "Mise en avant", hint: "Nouveautés, Dernière chance, Disponible de suite…" },
  { value: "autre", label: "Genre", hint: "Femmes, Hommes" },
];

// Type d'une collection et, pour une catégorie, sa famille (Vêtements, Chaussures…).
export function CollectionTypeFields({
  kind,
  parentId,
  onChange,
  excludeId,
}: {
  kind: CollectionKind;
  parentId: string | null;
  onChange: (value: { kind: CollectionKind; parentId: string | null }) => void;
  /** En modification : la collection elle-même ne peut pas être sa propre famille. */
  excludeId?: string;
}) {
  const [collections, setCollections] = useState<PickerCollection[]>([]);

  useEffect(() => {
    fetch("/api/collections")
      .then((r) => (r.ok ? r.json() : []))
      .then(setCollections)
      .catch(() => {});
  }, []);

  const families = groupCollections(collections).families.map((f) => f.family).filter((f) => f.id !== excludeId);

  const option = (on: boolean) =>
    cn(
      "rounded-xl border px-4 py-3 text-left active:scale-[0.99]",
      on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white",
    );

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">Type de collection</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => onChange({ kind: k.value, parentId: k.value === "categorie" ? parentId : null })}
              className={option(kind === k.value)}
            >
              <span className="block font-semibold">{k.label}</span>
              <span className={cn("block text-xs", kind === k.value ? "text-white/70" : "text-neutral-500")}>
                {k.hint}
              </span>
            </button>
          ))}
        </div>
      </div>

      {kind === "categorie" && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Famille</p>
          <div className="flex flex-wrap gap-2">
            {[{ id: "", nom: "Aucune : c'est une famille" }, ...families].map((f) => {
              const on = (parentId ?? "") === f.id;
              return (
                <button
                  key={f.id || "none"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ kind, parentId: f.id || null })}
                  className={cn(
                    "h-10 rounded-full border px-4 text-sm font-medium active:scale-95",
                    on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white",
                  )}
                >
                  {f.nom}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
