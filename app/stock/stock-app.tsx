"use client";

import { groupCollections } from "@/components/dashboard/collections-picker";
import { HighlightsManager } from "@/components/dashboard/highlights-manager";
import { detectSizeGrid, SIZE_GRIDS, sortBySize, type SizeGridKey } from "@/lib/sizes";
import {
  Check,
  ChevronDown,
  LayoutGrid,
  CircleAlert,
  ImageOff,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  Search,
  ShoppingCart,
  TrendingDown,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type Variant = {
  id: string;
  taille: string | null;
  couleur: string | null;
  couleurHex: string | null;
  quantity: number;
};

type Product = {
  id: string;
  nom: string;
  prix: number;
  images: string[];
  /** Photo de réception (jamais affichée sur le site). */
  imageReference: string | null;
  actif: boolean;
  variants: Variant[];
  collectionIds: string[];
};

type Collection = { id: string; nom: string; slug: string; type: string | null; parentId: string | null };

type Filter = "tous" | "rupture" | "faible";

const LOW_STOCK = 2;

const total = (p: Product) => p.variants.reduce((s, v) => s + v.quantity, 0);

const variantLabel = (v: Variant) =>
  [v.taille, v.couleur].filter(Boolean).join(" · ") || "Stock";

function stockTone(qty: number) {
  if (qty <= 0) return "bg-red-100 text-red-700";
  if (qty <= LOW_STOCK) return "bg-amber-100 text-amber-800";
  return "bg-emerald-100 text-emerald-800";
}

export default function StockApp() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("tous");
  // Collections choisies (ids) : champ « Collections » → bottom sheet, puis puces supprimables.
  const [categories, setCategories] = useState<string[]>([]);
  const [pickingCollections, setPickingCollections] = useState(false);
  const [managingHighlights, setManagingHighlights] = useState(false);
  const toggleCategory = (id: string) =>
    setCategories((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/stock", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/connexion?next=/stock";
        return;
      }
      if (!res.ok) throw new Error();
      const data: { products: Product[]; collections: Collection[] } = await res.json();
      setProducts(data.products);
      setCollections(data.collections);
    } catch {
      toast.error("Impossible de charger le stock. Vérifiez la connexion.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Plus de service worker propre à Stock : celui du dashboard (scope /) couvre aussi cette page.
  }, [load]);

  // Produits de la catégorie choisie (ou tous), avant le filtre de stock et la recherche.
  // Groupes du filtre : Genre, Catégories, Mises en avant.
  // Il faut une collection choisie dans chaque groupe utilisé (Femmes + Robes = robes pour femmes),
  // et l'une ou l'autre dans un même groupe (Robes + Jupes).
  const collectionGroups = useMemo(() => {
    const { families, highlights, others } = groupCollections(collections);
    return [
      { label: "Genre", items: others.map((c) => ({ ...c, sub: false })) },
      {
        label: "Catégories",
        items: families.flatMap((f) => [
          { ...f.family, sub: false },
          ...f.children.map((c) => ({ ...c, sub: true })),
        ]),
      },
      { label: "Mises en avant", items: highlights.map((c) => ({ ...c, sub: false })) },
    ].filter((g) => g.items.length > 0);
  }, [collections]);

  const inCategory = useMemo(() => {
    const groups = collectionGroups
      .map((g) => g.items.map((c) => c.id).filter((id) => categories.includes(id)))
      .filter((ids) => ids.length > 0);
    return (products ?? []).filter((p) => groups.every((ids) => ids.some((id) => p.collectionIds.includes(id))));
  }, [products, categories, collectionGroups]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inCategory.filter((p) => {
      if (q && !p.nom.toLowerCase().includes(q)) return false;
      const t = total(p);
      if (filter === "rupture") return t <= 0;
      if (filter === "faible") return t > 0 && t <= LOW_STOCK;
      return true;
    });
  }, [inCategory, query, filter]);

  const counts = useMemo(
    () => ({
      tous: inCategory.length,
      rupture: inCategory.filter((p) => total(p) <= 0).length,
      faible: inCategory.filter((p) => {
        const t = total(p);
        return t > 0 && t <= LOW_STOCK;
      }).length,
    }),
    [inCategory],
  );

  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products ?? []) for (const id of p.collectionIds) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [products]);

  const openProduct = products?.find((p) => p.id === openId) ?? null;

  const title =
    filter === "rupture" ? "En rupture" : filter === "faible" ? "Stock faible" : "Stock";

  /** Met à jour une variante localement (affichage immédiat). */
  const patchVariant = (variantId: string, quantity: number) =>
    setProducts((list) =>
      list?.map((p) => ({
        ...p,
        variants: p.variants.map((v) => (v.id === variantId ? { ...v, quantity } : v)),
      })) ?? null,
    );

  const adjust = async (variant: Variant, body: { delta: number } | { set: number }) => {
    const before = variant.quantity;
    const optimistic = "delta" in body ? Math.max(0, before + body.delta) : body.set;
    patchVariant(variant.id, optimistic);
    if ("vibrate" in navigator) navigator.vibrate(10);
    try {
      const res = await fetch("/api/stock/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: variant.id, ...body }),
      });
      if (!res.ok) throw new Error();
      const { quantity } = await res.json();
      patchVariant(variant.id, quantity);
    } catch {
      patchVariant(variant.id, before);
      toast.error("Modification non enregistrée. Réessayez.");
    }
  };

  const addVariants = async (product: Product, tailles: string[], couleur: string) => {
    const res = await fetch("/api/stock/variant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, tailles, couleur }),
    });
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: null }));
      toast.error(error ?? "Ajout impossible");
      return false;
    }
    const created: Variant[] = await res.json();
    setProducts(
      (list) =>
        list?.map((p) =>
          p.id === product.id ? { ...p, variants: [...p.variants, ...created] } : p,
        ) ?? null,
    );
    toast.success(created.length > 1 ? `${created.length} tailles ajoutées` : "Taille ajoutée");
    return true;
  };

  return (
    <div className="mx-auto max-w-xl pb-[calc(96px+env(safe-area-inset-bottom))]">
      {/* En-tête */}
      <header className="sticky top-0 z-20 bg-neutral-100/95 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3 backdrop-blur">
        <div className="flex items-center justify-between py-2">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="text-sm text-neutral-500">
              {products === null ? "Chargement…" : `${visible.length} produit${visible.length > 1 ? "s" : ""}`}
            </p>
          </div>
          <button
            onClick={load}
            aria-label="Actualiser"
            className="grid size-11 place-items-center rounded-full bg-white shadow-sm active:scale-95"
          >
            <RefreshCw className={`size-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
        <label className="flex h-12 items-center gap-2 rounded-xl bg-white px-3 shadow-sm">
          <Search className="size-5 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un produit"
            className="h-full flex-1 bg-transparent text-base outline-none"
            type="search"
          />
        </label>
        {/* Collections : un champ qui ouvre un bottom sheet */}
        {collections.length > 0 && (
          <button
            type="button"
            onClick={() => setPickingCollections(true)}
            className="mt-2 flex h-12 w-full items-center gap-2 rounded-xl bg-white px-3 text-left shadow-sm active:scale-[0.99]"
          >
            <LayoutGrid className="size-5 text-neutral-400" />
            <span className={`flex-1 text-base ${categories.length ? "font-medium" : "text-neutral-400"}`}>
              {categories.length
                ? `${categories.length} collection${categories.length > 1 ? "s" : ""}`
                : "Toutes les collections"}
            </span>
            <ChevronDown className="size-5 text-neutral-400" />
          </button>
        )}
        {/* Collections choisies : la croix en retire une */}
        {categories.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {categories.map((id) => {
              const c = collections.find((x) => x.id === id);
              if (!c) return null;
              return (
                <span
                  key={id}
                  className="flex h-9 items-center gap-1 rounded-full bg-neutral-900 pr-1 pl-3.5 text-sm font-medium text-white"
                >
                  {c.nom}
                  <button
                    onClick={() => toggleCategory(id)}
                    aria-label={`Retirer ${c.nom}`}
                    className="grid size-7 place-items-center rounded-full active:bg-white/25"
                  >
                    <X className="size-4" />
                  </button>
                </span>
              );
            })}
            {categories.length > 1 && (
              <button
                onClick={() => setCategories([])}
                className="h-9 px-2 text-sm font-medium text-neutral-500 underline underline-offset-2"
              >
                Tout effacer
              </button>
            )}
          </div>
        )}
      </header>

      {/* Liste */}
      <main className="space-y-2 px-4">
        {products === null &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />
          ))}

        {products !== null && visible.length === 0 && (
          <p className="py-16 text-center text-neutral-500">
            {filter === "rupture" ? "Aucun produit en rupture 🎉" : "Aucun produit"}
          </p>
        )}

        {visible.map((p) => {
          const t = total(p);
          return (
            <button
              key={p.id}
              onClick={() => setOpenId(p.id)}
              className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left shadow-sm active:scale-[0.99]"
            >
              <Thumb src={p.images[0] || p.imageReference || undefined} className="size-16 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.nom}</p>
                <p className="truncate text-sm text-neutral-500">
                  {p.variants.length === 0
                    ? "Aucune taille"
                    : p.variants.length <= 4
                      ? sortBySize(p.variants).map(variantLabel).join(", ")
                      : `${p.variants.length} tailles / couleurs`}
                  {!p.actif && " · masqué"}
                </p>
              </div>
              <span
                className={`min-w-12 rounded-xl px-3 py-2 text-center text-lg font-bold tabular-nums ${stockTone(t)}`}
              >
                {t}
              </span>
            </button>
          );
        })}
      </main>

      {/* Menu du bas */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        {/* Ajouter un produit : depuis le dashboard (bouton + de la page Produits). */}
        <div className="mx-auto grid h-[68px] max-w-xl grid-cols-4 items-center">
          {/* Retour au tableau de bord, sur la page des commandes. */}
          <Link
            href="/commandes"
            className="flex h-full min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-neutral-400"
          >
            <ShoppingCart className="size-6" />
            <span className="max-w-full truncate text-[11px] font-medium">Commandes</span>
          </Link>
          {/* Mises en avant : cocher / décocher les produits de Nouveautés, Dernière chance… */}
          <TabButton
            icon={<Sparkles className="size-6" />}
            label="En avant"
            active={managingHighlights}
            onClick={() => setManagingHighlights(true)}
          />
          <TabButton
            icon={<CircleAlert className="size-6" />}
            label="Rupture"
            badge={counts.rupture}
            badgeTone="bg-red-600"
            active={filter === "rupture"}
            onClick={() => setFilter(filter === "rupture" ? "tous" : "rupture")}
          />
          <TabButton
            icon={<TrendingDown className="size-6" />}
            label="Faible"
            badge={counts.faible}
            badgeTone="bg-amber-500"
            active={filter === "faible"}
            onClick={() => setFilter(filter === "faible" ? "tous" : "faible")}
          />
        </div>
      </nav>


      {openProduct && (
        <ProductSheet
          key={openProduct.id}
          product={openProduct}
          // Même type de tailles que celles du produit (lettres, nombres ou pointures).
          sizeGrid={detectSizeGrid(
            openProduct.variants.map((v) => v.taille),
            // Rangé dans Chaussures (famille ou sous-catégorie) → pointures.
            collections.some(
              (c) =>
                openProduct.collectionIds.includes(c.id) &&
                (c.slug === "chaussures" ||
                  collections.find((f) => f.id === c.parentId)?.slug === "chaussures"),
            ),
          )}
          onClose={() => setOpenId(null)}
          onAdjust={adjust}
          onAddVariants={addVariants}
        />
      )}

      {managingHighlights && (
        <Sheet title="Mises en avant" onClose={() => setManagingHighlights(false)}>
          <HighlightsManager
            highlights={collections.filter((c) => c.type === "mise_en_avant")}
            collections={collections}
            products={products ?? []}
            onChange={(productId, collectionId, inside) =>
              setProducts((list) =>
                list
                  ? list.map((p) =>
                      p.id !== productId
                        ? p
                        : {
                            ...p,
                            collectionIds: inside
                              ? [...new Set([...p.collectionIds, collectionId])]
                              : p.collectionIds.filter((id) => id !== collectionId),
                          },
                    )
                  : list,
              )
            }
          />
        </Sheet>
      )}

      {pickingCollections && (
        <Sheet title="Collections" onClose={() => setPickingCollections(false)}>
          <div className="space-y-6">
            {collectionGroups.map((group) => (
              <section key={group.label} className="space-y-2">
                <h3 className="text-sm font-semibold">{group.label}</h3>
                <div className="flex flex-wrap gap-2">
                  {group.items
                    .filter((c) => categories.includes(c.id) || (categoryCounts.get(c.id) ?? 0) > 0)
                    .map((c) => {
                      const on = categories.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          onClick={() => toggleCategory(c.id)}
                          aria-pressed={on}
                          className={`flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap active:scale-95 ${
                            on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white"
                          } ${c.sub ? "font-normal" : "font-semibold"}`}
                        >
                          {on && <Check className="size-4" />}
                          {c.nom}
                          <span className={`tabular-nums ${on ? "text-white/60" : "text-neutral-400"}`}>
                            {categoryCounts.get(c.id) ?? 0}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>
            ))}
            <div className="sticky bottom-0 flex gap-2 bg-white pt-2">
              {categories.length > 0 && (
                <button
                  onClick={() => setCategories([])}
                  className="h-12 shrink-0 rounded-xl bg-neutral-100 px-4 font-semibold active:scale-[0.99]"
                >
                  Effacer
                </button>
              )}
              <button
                onClick={() => setPickingCollections(false)}
                className="h-12 flex-1 rounded-xl bg-neutral-900 font-semibold text-white active:scale-[0.99]"
              >
                Voir {inCategory.length} produit{inCategory.length > 1 ? "s" : ""}
              </button>
            </div>
          </div>
        </Sheet>
      )}

    </div>
  );
}

function TabButton({
  icon,
  label,
  active,
  onClick,
  badge,
  badgeTone = "bg-red-600",
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
  badgeTone?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-full min-w-0 flex-col items-center justify-center gap-0.5 px-1 ${
        active ? "text-neutral-900" : "text-neutral-400"
      }`}
    >
      <span className="relative">
        {icon}
        {!!badge && (
          <span
            className={`absolute -top-1.5 -right-3 min-w-5 rounded-full px-1 text-center text-[11px] leading-5 font-bold text-white ${badgeTone}`}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
      <span className={`max-w-full truncate text-[11px] ${active ? "font-semibold" : "font-medium"}`}>
        {label}
      </span>
    </button>
  );
}

// ─── Composants ────────────────────────────────────────────────────────────

// Image du produit (ou, à défaut, sa photo de réception : voir les appels).
function Thumb({ src, className = "" }: { src?: string; className?: string }) {
  if (!src) {
    return (
      <div className={`grid shrink-0 place-items-center bg-neutral-100 text-neutral-400 ${className}`}>
        <ImageOff className="size-6" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`shrink-0 bg-neutral-100 object-cover ${className}`} />;
}

function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-3xl bg-white">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="truncate text-lg font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-100"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 pt-4 pb-[max(env(safe-area-inset-bottom),20px)]">
          {children}
        </div>
      </div>
    </div>
  );
}

function ProductSheet({
  product,
  sizeGrid,
  onClose,
  onAdjust,
  onAddVariants,
}: {
  product: Product;
  /** Type de tailles déjà utilisé par le produit : seule cette grille est proposée. */
  sizeGrid: SizeGridKey | null;
  onClose: () => void;
  onAdjust: (v: Variant, body: { delta: number } | { set: number }) => void;
  onAddVariants: (p: Product, tailles: string[], couleur: string) => Promise<boolean>;
}) {
  const [adding, setAdding] = useState(false);
  const [grid, setGrid] = useState<SizeGridKey | null>(sizeGrid);
  const [picked, setPicked] = useState<string[]>([]);
  const [autre, setAutre] = useState("");
  const [couleur, setCouleur] = useState("");
  const [saving, setSaving] = useState(false);

  // Tailles déjà présentes pour la couleur saisie : grisées dans la grille.
  const taken = product.variants
    .filter((v) => (v.couleur ?? "") === couleur.trim())
    .map((v) => v.taille ?? "");

  const reset = () => {
    setAdding(false);
    setGrid(sizeGrid);
    setPicked([]);
    setAutre("");
    setCouleur("");
  };

  const tailles = [...picked, ...(autre.trim() ? [autre.trim()] : [])];

  return (
    <Sheet title={product.nom} onClose={onClose}>
      <div className="mb-4 flex items-center gap-3">
        {/* Photo du produit ; à défaut, la photo de réception (dashboard uniquement) */}
        <Thumb src={product.images[0] || product.imageReference || undefined} className="size-24 rounded-2xl" />
        <div>
          <p className="text-sm text-neutral-500">Total en stock</p>
          <p className="text-4xl font-bold tabular-nums">{total(product)}</p>
          <p className="text-sm text-neutral-500">{product.prix.toFixed(2)} €</p>
        </div>
      </div>

      <div className="space-y-2">
        {sortBySize(product.variants).map((v) => (
          <VariantRow key={v.id} variant={v} onAdjust={onAdjust} />
        ))}
        {product.variants.length === 0 && (
          <p className="rounded-xl bg-neutral-50 p-4 text-center text-sm text-neutral-500">
            Ce produit n&apos;a pas encore de ligne de stock. Ajoutez une taille ou une couleur.
          </p>
        )}
      </div>

      {adding ? (
        <form
          className="mt-4 space-y-3 rounded-2xl bg-neutral-50 p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (tailles.length === 0 && !couleur.trim()) {
              toast.error("Choisissez au moins une taille");
              return;
            }
            setSaving(true);
            const ok = await onAddVariants(product, tailles, couleur.trim());
            setSaving(false);
            if (ok) reset();
          }}
        >
          <SizePicker
            locked={!!sizeGrid}
            grid={grid}
            onGridChange={(g) => {
              setGrid(g);
              setPicked([]);
            }}
            selected={picked}
            onChange={setPicked}
            disabled={taken}
          />
          <div className="grid grid-cols-2 gap-2">
            <Field label="Autre taille" value={autre} onChange={setAutre} placeholder="ex. 46, 4XL" />
            <Field label="Couleur (option)" value={couleur} onChange={setCouleur} placeholder="ex. Noir" />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="h-12 flex-1 rounded-xl bg-white font-medium shadow-sm"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-12 flex-1 rounded-xl bg-neutral-900 font-semibold text-white disabled:opacity-50"
            >
              {tailles.length > 1 ? `Ajouter ${tailles.length} tailles` : "Ajouter"}
            </button>
          </div>
        </form>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-4 h-12 w-full rounded-xl border-2 border-dashed border-neutral-300 font-medium text-neutral-600"
        >
          + Ajouter des tailles
        </button>
      )}
    </Sheet>
  );
}

function VariantRow({
  variant,
  onAdjust,
}: {
  variant: Variant;
  onAdjust: (v: Variant, body: { delta: number } | { set: number }) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    const n = parseInt(value, 10);
    if (!Number.isNaN(n) && n >= 0 && n !== variant.quantity) onAdjust(variant, { set: n });
    setEditing(false);
  };

  return (
    <div className="flex items-center gap-2 rounded-2xl bg-neutral-50 p-2">
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-2">
        {variant.couleurHex && (
          <span
            className="size-4 shrink-0 rounded-full border"
            style={{ backgroundColor: variant.couleurHex }}
          />
        )}
        <span className="truncate font-medium">{variantLabel(variant)}</span>
      </div>

      <button
        onClick={() => onAdjust(variant, { delta: -1 })}
        disabled={variant.quantity <= 0}
        aria-label="Retirer 1"
        className="grid size-14 place-items-center rounded-xl bg-white text-neutral-900 shadow-sm active:scale-95 disabled:opacity-30"
      >
        <Minus className="size-6" />
      </button>

      {editing ? (
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          inputMode="numeric"
          className="h-14 w-16 rounded-xl border-2 border-neutral-900 text-center text-2xl font-bold tabular-nums outline-none"
        />
      ) : (
        <button
          onClick={() => {
            setValue(String(variant.quantity));
            setEditing(true);
          }}
          aria-label="Saisir la quantité"
          className={`h-14 w-16 rounded-xl text-2xl font-bold tabular-nums ${stockTone(variant.quantity)}`}
        >
          {variant.quantity}
        </button>
      )}

      <button
        onClick={() => onAdjust(variant, { delta: 1 })}
        aria-label="Ajouter 1"
        className="grid size-14 place-items-center rounded-xl bg-neutral-900 text-white shadow-sm active:scale-95"
      >
        <Plus className="size-6" />
      </button>
    </div>
  );
}

/** Choix d'une grille (vêtements, 30–45, chaussures) puis des tailles à cocher. */
function SizePicker({
  grid,
  onGridChange,
  selected,
  onChange,
  disabled = [],
  allowNone = false,
  locked = false,
}: {
  /** Le produit a déjà un type de tailles : on n'affiche que cette grille, sans onglets. */
  locked?: boolean;
  grid: SizeGridKey | null;
  onGridChange: (g: SizeGridKey | null) => void;
  selected: string[];
  onChange: (sizes: string[]) => void;
  disabled?: string[];
  allowNone?: boolean;
}) {
  const current = SIZE_GRIDS.find((g) => g.key === grid);
  const available = current ? current.sizes.filter((s) => !disabled.includes(s)) : [];
  const allPicked = available.length > 0 && available.every((s) => selected.includes(s));

  const toggle = (size: string) =>
    onChange(
      selected.includes(size)
        ? selected.filter((s) => s !== size)
        : // Garde l'ordre de la grille
          current!.sizes.filter((s) => s === size || selected.includes(s)),
    );

  const tabs: { key: SizeGridKey | null; label: string }[] = [
    ...(allowNone ? [{ key: null, label: "Sans taille" }] : []),
    ...SIZE_GRIDS.map((g) => ({ key: g.key, label: g.label })),
  ];

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-neutral-600">
        {locked && current ? `Tailles · ${current.label}` : "Tailles"}
      </span>
      <div className={`flex gap-1 rounded-xl bg-neutral-200/70 p-1 ${locked ? "hidden" : ""}`}>
        {tabs.map((t) => (
          <button
            key={t.key ?? "none"}
            type="button"
            onClick={() => onGridChange(t.key)}
            className={`h-10 flex-1 rounded-lg px-1 text-sm font-medium transition ${
              grid === t.key ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {current && (
        <>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {current.sizes.map((size) => {
              const isTaken = disabled.includes(size);
              const on = selected.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  disabled={isTaken}
                  onClick={() => toggle(size)}
                  aria-pressed={on}
                  className={`h-12 rounded-xl text-base font-semibold transition active:scale-95 ${
                    isTaken
                      ? "bg-neutral-100 text-neutral-300 line-through"
                      : on
                        ? "bg-neutral-900 text-white"
                        : "border border-neutral-200 bg-white text-neutral-800"
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
          {available.length > 0 && (
            <button
              type="button"
              onClick={() => onChange(allPicked ? [] : available)}
              className="mt-2 text-sm font-medium text-neutral-600 underline underline-offset-2"
            >
              {allPicked ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
          )}
        </>
      )}
    </div>
  );
}


function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-neutral-600">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        className="h-12 w-full rounded-xl border border-neutral-200 bg-white px-3 text-base outline-none focus:border-neutral-900"
      />
    </label>
  );
}
