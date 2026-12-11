"use client";

import { AppSheet } from "@/components/mobile/app-sheet";
import { Switch } from "@/components/ui/switch";
import { SIZE_GRIDS, sizeRank } from "@/lib/sizes";
import { cn } from "@/lib/utils";
import { IconCheck, IconMinus, IconPlus, IconTrash } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

// Une variante telle que les formulaires produit la manipulent (valeurs en texte).
export type VariantValue = {
  taille?: string;
  couleur?: string;
  couleurHex?: string;
  prix?: string;
  quantity?: string;
  stockZeroEnabled?: boolean;
  sku?: string;
};

type Color = { nom: string; hex: string };

export const PRESET_COLORS: Color[] = [
  { nom: "Noir", hex: "#000000" },
  { nom: "Blanc", hex: "#FFFFFF" },
  { nom: "Écru", hex: "#F3EFE0" },
  { nom: "Beige", hex: "#D8C3A5" },
  { nom: "Marron", hex: "#6B4226" },
  { nom: "Gris", hex: "#808080" },
  { nom: "Bleu marine", hex: "#1F2A44" },
  { nom: "Bleu", hex: "#0000FF" },
  { nom: "Vert", hex: "#00FF00" },
  { nom: "Kaki", hex: "#6B6B3A" },
  { nom: "Rouge", hex: "#FF0000" },
  { nom: "Bordeaux", hex: "#6D1A36" },
  { nom: "Rose", hex: "#FFC0CB" },
  { nom: "Violet", hex: "#800080" },
  { nom: "Orange", hex: "#FFA500" },
  { nom: "Jaune", hex: "#FFFF00" },
  { nom: "Doré", hex: "#C9A227" },
  { nom: "Argenté", hex: "#C0C0C0" },
];

const GRIDS = [
  ...SIZE_GRIDS.map((g) => ({ key: g.key as string, label: g.label, sizes: [...g.sizes] as string[] })),
  { key: "autres", label: "Autres", sizes: ["Taille unique", "1", "2", "3", "4", "5", "6"] },
];

const qty = (v: VariantValue) => Math.max(0, parseInt(v.quantity || "0", 10) || 0);
const keyOf = (taille?: string, couleur?: string) =>
  `${(taille || "").toLowerCase()}|${(couleur || "").toLowerCase()}`;

// Éditeur de variantes, pensé pour le téléphone :
// - « Ajouter des tailles » : on choisit une couleur, on coche plusieurs tailles, une quantité → tout est créé d'un coup ;
// - dans la liste, le stock se règle directement avec − / + ;
// - toucher une variante ouvre son détail (taille, couleur, stock à 0, supprimer).
export function VariantsEditor({
  value,
  onChange,
}: {
  value: VariantValue[];
  onChange: (variants: VariantValue[]) => void;
}) {
  const variants = useMemo(() => value || [], [value]);
  const [customColors, setCustomColors] = useState<Color[]>([]);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);

  // Couleurs proposées : prédéfinies + celles déjà utilisées sur le produit + celles ajoutées ici.
  const colors = useMemo(() => {
    const list = [...PRESET_COLORS];
    const add = (c: Color) => {
      if (c.nom && !list.some((x) => x.nom.toLowerCase() === c.nom.toLowerCase())) list.push(c);
    };
    variants.forEach((v) => v.couleur && add({ nom: v.couleur, hex: v.couleurHex || "#CCCCCC" }));
    customColors.forEach(add);
    return list;
  }, [variants, customColors]);

  const hexOf = (nom?: string) => colors.find((c) => c.nom === nom)?.hex;

  // Affichage trié (taille puis couleur), en gardant l'index réel de chaque variante.
  const rows = useMemo(
    () =>
      variants
        .map((v, index) => ({ v, index }))
        .sort(
          (a, b) =>
            sizeRank(a.v.taille ?? null) - sizeRank(b.v.taille ?? null) ||
            (a.v.taille ?? "").localeCompare(b.v.taille ?? "") ||
            (a.v.couleur ?? "").localeCompare(b.v.couleur ?? ""),
        ),
    [variants],
  );

  const update = (index: number, patch: Partial<VariantValue>) =>
    onChange(variants.map((v, i) => (i === index ? { ...v, ...patch } : v)));

  const remove = (index: number) => onChange(variants.filter((_, i) => i !== index));

  const totalStock = variants.reduce((n, v) => n + qty(v), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Tailles et stock</h3>
          <p className="text-sm text-neutral-500">
            {variants.length === 0
              ? "Aucune variante pour l'instant"
              : `${variants.length} variante${variants.length > 1 ? "s" : ""} · ${totalStock} en stock`}
          </p>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          {rows.map(({ v, index }) => (
            <div key={index} className="flex items-center gap-2 py-2 pr-2 pl-3">
              <button
                type="button"
                onClick={() => setEditing(index)}
                className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left"
              >
                <span
                  className="size-6 shrink-0 rounded-full border border-neutral-300"
                  style={{ background: v.couleurHex || hexOf(v.couleur) || "transparent" }}
                />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{v.taille || "Sans taille"}</span>
                  <span className="block truncate text-xs text-neutral-500">
                    {v.couleur || "Sans couleur"}
                    {v.stockZeroEnabled && " · stock à 0"}
                  </span>
                </span>
              </button>
              <Stepper value={qty(v)} onChange={(n) => update(index, { quantity: String(n) })} />
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 font-semibold text-neutral-700 active:scale-[0.99] active:bg-neutral-50"
      >
        <IconPlus className="size-5" />
        Ajouter des tailles
      </button>

      <AddVariantsSheet
        open={adding}
        onOpenChange={setAdding}
        colors={colors}
        existing={variants}
        onAddColor={(c) => setCustomColors((prev) => [...prev, c])}
        onAdd={(added) => {
          onChange([...variants, ...added]);
          setAdding(false);
        }}
      />

      <EditVariantSheet
        variant={editing !== null ? variants[editing] : null}
        others={variants.filter((_, i) => i !== editing)}
        colors={colors}
        onAddColor={(c) => setCustomColors((prev) => [...prev, c])}
        onClose={() => setEditing(null)}
        onSave={(patch) => {
          if (editing !== null) update(editing, patch);
          setEditing(null);
        }}
        onDelete={() => {
          if (editing !== null) remove(editing);
          setEditing(null);
        }}
      />
    </div>
  );
}

// ─── Ajout groupé ──────────────────────────────────────────────────────────

function AddVariantsSheet({
  open,
  onOpenChange,
  colors,
  existing,
  onAddColor,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  colors: Color[];
  existing: VariantValue[];
  onAddColor: (c: Color) => void;
  onAdd: (variants: VariantValue[]) => void;
}) {
  // Tailles cochées, dans l'ordre du choix, et pour chacune sa couleur et son stock.
  const [picked, setPicked] = useState<string[]>([]);
  const [perSize, setPerSize] = useState<Record<string, { couleur: string; hex?: string; quantity: number }>>({});

  const taken = new Set(existing.map((v) => keyOf(v.taille, v.couleur)));
  const ordered = [...picked].sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b));
  const settings = (t: string) => perSize[t] ?? { couleur: "", quantity: 1 };
  const isDuplicate = (t: string) => taken.has(keyOf(t, settings(t).couleur));
  const blocked = ordered.some(isDuplicate);

  const pick = (list: string[]) => {
    // Une nouvelle taille reprend la couleur et le stock de la dernière choisie (souvent les mêmes).
    const last = picked.length ? settings(picked[picked.length - 1]) : undefined;
    setPerSize((prev) => {
      const next = { ...prev };
      list.forEach((t) => {
        if (!next[t]) next[t] = last ? { ...last } : { couleur: "", quantity: 1 };
      });
      return next;
    });
    setPicked(list);
  };

  const set = (t: string, patch: Partial<{ couleur: string; hex?: string; quantity: number }>) =>
    setPerSize((prev) => ({ ...prev, [t]: { ...settings(t), ...patch } }));

  const applyToAll = (from: string) => {
    const src = settings(from);
    setPerSize((prev) => {
      const next = { ...prev };
      picked.forEach((t) => (next[t] = { ...src }));
      return next;
    });
  };

  const reset = () => {
    setPicked([]);
    setPerSize({});
  };

  const submit = () => {
    onAdd(
      ordered.map((taille) => {
        const { couleur, hex, quantity } = settings(taille);
        return {
          taille,
          couleur: couleur || undefined,
          couleurHex: couleur ? hex ?? colors.find((c) => c.nom === couleur)?.hex : undefined,
          quantity: String(quantity),
          stockZeroEnabled: false,
          prix: "",
          sku: "",
        };
      }),
    );
    reset();
  };

  return (
    <AppSheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
      title="Ajouter des tailles"
      footer={
        <button
          type="button"
          onClick={submit}
          disabled={picked.length === 0 || blocked}
          className="h-12 w-full rounded-xl bg-neutral-900 font-semibold text-white active:scale-[0.99] disabled:opacity-30"
        >
          {picked.length === 0
            ? "Choisissez des tailles"
            : blocked
            ? "Une variante existe déjà"
            : `Ajouter ${picked.length} taille${picked.length > 1 ? "s" : ""}`}
        </button>
      }
    >
      <div className="space-y-6">
        <Section title="1. Tailles" hint="Touchez pour en choisir plusieurs">
          <SizePicker multiple value={picked} onChange={pick} />
        </Section>

        {ordered.length > 0 && (
          <Section title="2. Couleur et stock de chaque taille">
            <div className="space-y-4">
              {ordered.map((t, i) => {
                const { couleur, quantity } = settings(t);
                const dup = isDuplicate(t);
                return (
                  <div
                    key={t}
                    className={cn(
                      "space-y-4 rounded-2xl border bg-white p-4",
                      dup ? "border-red-300" : "border-neutral-200",
                    )}
                  >
                    {/* Taille */}
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-2xl leading-none font-bold">{t}</p>
                      <p className={cn("truncate text-sm", dup ? "text-red-600" : "text-neutral-500")}>
                        {dup
                          ? `Existe déjà${couleur ? ` en ${couleur}` : ""}`
                          : couleur || "Sans couleur"}
                      </p>
                    </div>

                    {/* Couleur */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">Couleur</p>
                      <ColorPicker
                        colors={colors}
                        value={couleur}
                        onChange={(c, h) => set(t, { couleur: c, hex: h })}
                        onAddColor={onAddColor}
                        allowNone
                      />
                      {dup && (
                        <p className="text-sm text-red-600">Choisissez une autre couleur pour cette taille.</p>
                      )}
                    </div>

                    {/* Stock */}
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-neutral-100 p-2 pl-4">
                      <span className="text-sm font-medium text-neutral-600">Stock</span>
                      <Stepper value={quantity} onChange={(n) => set(t, { quantity: n })} large />
                    </div>

                    {i === 0 && ordered.length > 1 && (
                      <button
                        type="button"
                        onClick={() => applyToAll(t)}
                        className="h-11 w-full rounded-xl border border-neutral-200 text-sm font-semibold text-neutral-700 active:scale-[0.99] active:bg-neutral-50"
                      >
                        Appliquer cette couleur et ce stock à toutes les tailles
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </Section>
        )}
      </div>
    </AppSheet>
  );
}

// ─── Détail d'une variante ─────────────────────────────────────────────────

function EditVariantSheet({
  variant,
  others,
  colors,
  onAddColor,
  onClose,
  onSave,
  onDelete,
}: {
  variant: VariantValue | null;
  others: VariantValue[];
  colors: Color[];
  onAddColor: (c: Color) => void;
  onClose: () => void;
  onSave: (patch: Partial<VariantValue>) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState<VariantValue | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openedFor, setOpenedFor] = useState<VariantValue | null>(null);

  // Nouvelle variante ouverte : on repart de ses valeurs.
  if (variant !== openedFor) {
    setOpenedFor(variant);
    setDraft(variant ? { ...variant } : null);
    setConfirmDelete(false);
  }

  const current = draft ?? variant;
  const duplicate =
    !!current && others.some((o) => keyOf(o.taille, o.couleur) === keyOf(current.taille, current.couleur));

  return (
    <AppSheet
      open={!!variant}
      onOpenChange={(o) => !o && onClose()}
      title={current ? [current.taille, current.couleur].filter(Boolean).join(" · ") || "Variante" : "Variante"}
      footer={
        <div className="space-y-2">
          {duplicate && (
            <p className="text-center text-sm text-red-600">Cette taille existe déjà dans cette couleur.</p>
          )}
          <button
            type="button"
            disabled={!current || duplicate}
            onClick={() => current && onSave(current)}
            className="h-12 w-full rounded-xl bg-neutral-900 font-semibold text-white active:scale-[0.99] disabled:opacity-30"
          >
            Valider
          </button>
          <button
            type="button"
            onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
            className={cn(
              "flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold active:scale-[0.99]",
              confirmDelete ? "bg-red-600 text-white" : "bg-neutral-100 text-red-600",
            )}
          >
            <IconTrash className="size-5" />
            {confirmDelete ? "Confirmer la suppression" : "Supprimer cette variante"}
          </button>
        </div>
      }
    >
      {current && (
        <div className="space-y-6">
          <Section title="Stock">
            <div className="flex items-center justify-between rounded-2xl bg-neutral-100 p-2 pl-4">
              <span className="text-sm text-neutral-600">Quantité disponible</span>
              <Stepper
                value={qty(current)}
                onChange={(n) => setDraft({ ...current, quantity: String(n) })}
                large
              />
            </div>
            <label className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-neutral-100 px-4 py-3">
              <span className="text-sm text-neutral-600">Stock à 0</span>
              <Switch
                checked={!!current.stockZeroEnabled}
                onCheckedChange={(checked) => setDraft({ ...current, stockZeroEnabled: checked })}
                className="data-[state=checked]:bg-red-500"
              />
            </label>
          </Section>

          <Section title="Taille">
            <SizePicker
              value={current.taille ? [current.taille] : []}
              onChange={(list) => setDraft({ ...current, taille: list[0] })}
            />
          </Section>

          <Section title="Couleur">
            <ColorPicker
              colors={colors}
              value={current.couleur || ""}
              onChange={(c, h) =>
                setDraft({ ...current, couleur: c || undefined, couleurHex: c ? h : undefined })
              }
              onAddColor={onAddColor}
              allowNone
            />
          </Section>
        </div>
      )}
    </AppSheet>
  );
}

// ─── Briques ───────────────────────────────────────────────────────────────

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold">{title}</h4>
        {hint && <span className="text-xs text-neutral-400">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Stepper({
  value,
  onChange,
  large = false,
}: {
  value: number;
  onChange: (n: number) => void;
  large?: boolean;
}) {
  const btn = cn(
    "grid shrink-0 place-items-center rounded-full bg-white shadow-sm active:scale-95 disabled:opacity-30",
    large ? "size-11" : "size-9",
  );
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Retirer 1"
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className={cn(btn, !large && "bg-neutral-100 shadow-none")}
      >
        <IconMinus className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(Math.max(0, parseInt(e.target.value || "0", 10) || 0))}
        aria-label="Quantité"
        className={cn(
          "[appearance:textfield] rounded-lg bg-transparent text-center font-bold tabular-nums outline-none focus:bg-white [&::-webkit-inner-spin-button]:appearance-none",
          large ? "h-11 w-12 text-xl" : "h-9 w-10 text-base",
          value === 0 && "text-red-600",
        )}
      />
      <button
        type="button"
        aria-label="Ajouter 1"
        onClick={() => onChange(value + 1)}
        className={cn(btn, !large && "bg-neutral-100 shadow-none")}
      >
        <IconPlus className="size-4" />
      </button>
    </div>
  );
}

function SizePicker({
  value,
  onChange,
  multiple = false,
  isTaken,
}: {
  value: string[];
  onChange: (sizes: string[]) => void;
  multiple?: boolean;
  isTaken?: (taille: string) => boolean;
}) {
  // Ouvre la grille qui contient la taille déjà choisie.
  const initial = GRIDS.find((g) => value[0] && g.sizes.includes(value[0]))?.key ?? GRIDS[0].key;
  const [gridKey, setGridKey] = useState(initial);
  const [other, setOther] = useState("");
  const grid = GRIDS.find((g) => g.key === gridKey) ?? GRIDS[0];

  const toggle = (t: string) => {
    if (!multiple) return onChange([t]);
    onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);
  };

  const free = grid.sizes.filter((t) => !isTaken?.(t));
  const allPicked = free.length > 0 && free.every((t) => value.includes(t));

  // Taille hors grille déjà choisie (ex. « 46 ») : on l'affiche pour qu'elle reste visible.
  const extra = value.filter((t) => !GRIDS.some((g) => g.sizes.includes(t)));

  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
        {GRIDS.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setGridKey(g.key)}
            className={cn(
              "shrink-0 grow rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap",
              g.key === gridKey ? "bg-white shadow-sm" : "text-neutral-500",
            )}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {[...extra, ...grid.sizes].map((t) => {
          const taken = isTaken?.(t);
          const on = value.includes(t);
          return (
            <button
              key={t}
              type="button"
              disabled={taken}
              onClick={() => toggle(t)}
              className={cn(
                "relative h-12 rounded-xl border text-sm font-semibold active:scale-95",
                t.length > 4 && "col-span-2",
                on
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-200 bg-white text-neutral-900",
                taken && "border-dashed bg-neutral-50 text-neutral-300",
              )}
            >
              {t}
              {taken && <IconCheck className="absolute top-1 right-1 size-3.5 text-neutral-400" />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        {multiple && free.length > 0 && (
          <button
            type="button"
            onClick={() =>
              onChange(allPicked ? value.filter((t) => !free.includes(t)) : [...new Set([...value, ...free])])
            }
            className="h-10 shrink-0 rounded-xl bg-neutral-100 px-3 text-sm font-medium active:scale-95"
          >
            {allPicked ? "Tout retirer" : "Tout choisir"}
          </button>
        )}
        <input
          value={other}
          onChange={(e) => setOther(e.target.value)}
          placeholder="Autre taille…"
          className="h-10 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3 text-base outline-none focus:border-neutral-900"
        />
        <button
          type="button"
          disabled={!other.trim() || isTaken?.(other.trim())}
          onClick={() => {
            const t = other.trim();
            if (!value.includes(t)) onChange(multiple ? [...value, t] : [t]);
            setOther("");
          }}
          className="h-10 shrink-0 rounded-xl bg-neutral-900 px-3 text-sm font-semibold text-white active:scale-95 disabled:opacity-30"
        >
          OK
        </button>
      </div>
      {isTaken && grid.sizes.some((t) => isTaken(t)) && (
        <p className="text-xs text-neutral-400">Les tailles en pointillés existent déjà dans cette couleur.</p>
      )}
    </div>
  );
}

function ColorPicker({
  colors,
  value,
  onChange,
  onAddColor,
  allowNone = false,
}: {
  colors: Color[];
  value: string;
  onChange: (nom: string, hex?: string) => void;
  onAddColor: (c: Color) => void;
  allowNone?: boolean;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#888888");
  const rowRef = useRef<HTMLDivElement>(null);

  // Fait défiler la ligne pour que la couleur choisie soit visible.
  useEffect(() => {
    const row = rowRef.current;
    const on = row?.querySelector<HTMLElement>("[data-selected=true]");
    if (row && on) {
      const left = on.offsetLeft - row.offsetLeft;
      if (left < row.scrollLeft || left + on.offsetWidth > row.scrollLeft + row.clientWidth) {
        row.scrollLeft = Math.max(0, left - 12);
      }
    }
  }, [value]);

  const chip = (on: boolean) =>
    cn(
      "flex shrink-0 items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm font-medium whitespace-nowrap active:scale-95",
      "h-10",
      on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white",
    );

  return (
    <div className="space-y-3">
      {/* Une seule ligne qui défile à l'horizontale, pour laisser la place aux tailles. */}
      <div
        ref={rowRef}
        className={cn(
          "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]",
          "-mx-4 px-4",
        )}
      >
        {allowNone && (
          <button
            type="button"
            data-selected={!value}
            onClick={() => onChange("")}
            className={cn(chip(!value), "pl-3.5")}
          >
            Sans couleur
          </button>
        )}
        {colors.map((c) => (
          <button
            key={c.nom}
            type="button"
            data-selected={value === c.nom}
            onClick={() => onChange(c.nom, c.hex)}
            className={chip(value === c.nom)}
          >
            <span
              className="size-7 rounded-full border border-black/10"
              style={{ background: c.hex }}
            />
            {c.nom}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className={cn(chip(false), "pl-3.5 border-dashed")}
        >
          <IconPlus className="size-4" />
          Autre
        </button>
      </div>

      {creating && (
        <div className="flex items-center gap-2 rounded-2xl bg-neutral-100 p-2">
          <input
            type="color"
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            aria-label="Teinte"
            className="size-10 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nom (ex. Vert sapin)"
            className="h-10 min-w-0 flex-1 rounded-xl bg-white px-3 text-base outline-none"
          />
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => {
              const nom = name.trim();
              const known = colors.find((c) => c.nom.toLowerCase() === nom.toLowerCase());
              if (known) onChange(known.nom, known.hex);
              else {
                onAddColor({ nom, hex });
                onChange(nom, hex);
              }
              setName("");
              setCreating(false);
            }}
            className="h-10 shrink-0 rounded-xl bg-neutral-900 px-3 text-sm font-semibold text-white active:scale-95 disabled:opacity-30"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}
