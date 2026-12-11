"use client";

import { groupCollections, type PickerCollection } from "@/components/dashboard/collections-picker";
import { AppSheet } from "@/components/mobile/app-sheet";
import { DELIVERY_KINDS, deliveryKind, formatPrice, type DeliveryKind } from "@/lib/order-utils";
import { sortBySize } from "@/lib/sizes";
import { cn } from "@/lib/utils";
import {
  IconArrowLeft,
  IconBuildingStore,
  IconCategory,
  IconCheck,
  IconChevronDown,
  IconMinus,
  IconPhotoOff,
  IconPlus,
  IconSearch,
  IconTruckDelivery,
  IconWalk,
  IconX,
} from "@tabler/icons-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface ProductVariant {
  id: string;
  taille?: string | null;
  couleur?: string | null;
  couleurHex?: string | null;
  prix?: number | null;
  quantity: number;
}

interface Product {
  id: string;
  nom: string;
  prix: number;
  prixReduit?: number | null;
  images: string[];
  imageReference?: string | null;
  variants: ProductVariant[];
  collections?: { collection: { id: string } }[];
}

/** Un article de la commande. `prix` est modifiable (autre prix que celui du produit). */
type Line = {
  key: string; // produit + variante
  productId: string;
  variantId: string | null;
  nom: string;
  taille: string | null;
  couleur: string | null;
  image: string | null;
  prixProduit: number;
  prix: string; // saisi librement
  quantite: number;
  max: number; // stock disponible
};

const PAGE = 30;
const toNumber = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
// Prix de vente du produit : prix de la variante, sinon prix réduit s'il existe, sinon prix.
const basePrice = (p: Product, v?: ProductVariant | null) =>
  v?.prix ?? (p.prixReduit && p.prixReduit > 0 ? p.prixReduit : p.prix);

// Nouvelle commande, en 3 temps :
// 1. Articles : on coche les tailles des produits (ronds), comme dans l'app Stock ;
// 2. Total : quantités, prix modifiables, remise éventuelle ;
// 3. Client : informations facultatives.
/** Commande existante à modifier (même formulaire que la création). */
export type EditableOrder = {
  id: string;
  orderNumber: string;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerStreet?: string | null;
  customerPostalCode?: string | null;
  customerCity?: string | null;
  notes?: string | null;
  discountType?: string | null;
  discountValue?: number | null;
  totalAmount: number;
  deliveryMethod?: string | null;
  items: {
    productId: string;
    variantId?: string | null;
    nom: string;
    prix: number;
    quantite: number;
    taille?: string | null;
    couleur?: string | null;
    image?: string | null;
  }[];
};

export default function AddOrderForm({ order }: { order?: EditableOrder } = {}) {
  const editing = !!order;
  const router = useRouter();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  // Produit ouvert dans le bottom sheet, avec les quantités choisies par variante.
  const [sheetProduct, setSheetProduct] = useState<Product | null>(null);
  const [draft, setDraft] = useState<Record<string, number>>({});
  // Filtre par collections (Genre, Catégories, Mises en avant).
  const [collections, setCollections] = useState<PickerCollection[]>([]);
  const [filterIds, setFilterIds] = useState<string[]>([]);
  const [filtering, setFiltering] = useState(false);
  // Vue « Ajouter un article » : ouverte quand l'adresse contient ?article=1.
  // On passe par window.history.pushState avec une vraie URL (méthode prise en charge par Next.js),
  // pour que le geste « retour » du téléphone la ferme sans casser la navigation.
  const searchParams = useSearchParams();
  const picking = searchParams.get("article") === "1";
  const pushedPicker = useRef(false);
  const setPicking = (open: boolean) => {
    if (open) {
      pushedPicker.current = true;
      window.history.pushState(null, "", `${window.location.pathname}?article=1`);
    } else {
      closePicker();
    }
  };
  const closePicker = () => {
    if (pushedPicker.current) {
      pushedPicker.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };
  // Pas de défilement de la page derrière la vue.
  useEffect(() => {
    if (!picking) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [picking]);
  // En modification : articles, réduction et client repris de la commande.
  const [lines, setLines] = useState<Line[]>(() =>
    (order?.items ?? []).map((it) => ({
      key: `${it.productId}:${it.variantId ?? "-"}`,
      productId: it.productId,
      variantId: it.variantId ?? null,
      nom: it.nom,
      taille: it.taille ?? null,
      couleur: it.couleur ?? null,
      image: it.image ?? null,
      prixProduit: it.prix,
      prix: String(it.prix),
      quantite: it.quantite,
      max: Infinity,
    })),
  );
  // Quantités déjà réservées par cette commande (elles s'ajoutent au stock disponible).
  const reserved = useMemo(() => {
    const m = new Map<string, number>();
    (order?.items ?? []).forEach((it) => {
      const k = it.variantId ?? `p:${it.productId}`;
      m.set(k, (m.get(k) ?? 0) + it.quantite);
    });
    return m;
  }, [order]);
  // Réduction de départ en modification. Les commandes du site enregistrent les articles au prix normal
  // alors que la cliente a payé le prix réduit : l'écart entre les articles et le total payé est repris
  // en réduction (€), pour que le total ne change pas tant qu'on ne touche à rien.
  const initialDiscount = (() => {
    if (!order) return { type: "amount" as const, value: "" };
    const itemsSum = order.items.reduce((s, it) => s + it.prix * it.quantite, 0);
    if (order.discountType === "percentage" && order.discountValue) {
      const expected = itemsSum * (1 - order.discountValue / 100);
      if (Math.abs(expected - order.totalAmount) < 0.01) {
        return { type: "percentage" as const, value: String(order.discountValue) };
      }
    }
    const gap = Math.round((itemsSum - order.totalAmount) * 100) / 100;
    return { type: "amount" as const, value: gap > 0 ? String(gap) : "" };
  })();
  const [discountType, setDiscountType] = useState<"percentage" | "amount">(initialDiscount.type);
  const [discountValue, setDiscountValue] = useState(initialDiscount.value);
  // En modification, le bloc client s'ouvre s'il contient déjà des informations.
  const [showClient, setShowClient] = useState(
    !!(order?.customerName || order?.customerPhone || order?.customerStreet || order?.customerEmail),
  );
  const [client, setClient] = useState(() => {
    // Le nom en base est « Prénom Nom » : premier mot = prénom, le reste = nom.
    const parts = (order?.customerName ?? "").trim().split(/\s+/).filter(Boolean);
    return {
      nom: parts.slice(1).join(" "),
      prenom: parts[0] ?? "",
      customerPhone: order?.customerPhone ?? "",
      customerEmail: order?.customerEmail ?? "",
      customerStreet: order?.customerStreet ?? "",
      customerPostalCode: order?.customerPostalCode ?? "",
      customerCity: order?.customerCity ?? "",
      notes: order?.notes ?? "",
    };
  });
  const [saving, setSaving] = useState(false);
  // Mode de vente : sur place, main à main ou colis (repris de la commande en modification).
  const [delivery, setDelivery] = useState<DeliveryKind | null>(deliveryKind(order?.deliveryMethod));

  // En modification : une fois les produits chargés, limite chaque quantité au stock disponible
  // (stock actuel + ce que cette commande réserve déjà).
  useEffect(() => {
    if (!products || !editing) return;
    setLines((prev) =>
      prev.map((l) => {
        const v = products.find((p) => p.id === l.productId)?.variants.find((x) => x.id === l.variantId);
        return v ? { ...l, max: v.quantity + (reserved.get(v.id) ?? 0) } : l;
      }),
    );
  }, [products, editing, reserved]);

  useEffect(() => {
    fetch("/api/collections")
      .then((r) => (r.ok ? r.json() : []))
      .then(setCollections)
      .catch(() => {});
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : []))
      .then(setProducts)
      .catch(() => setProducts([]));
  }, []);

  // Sections du filtre : Genre, puis une section par famille (Vêtements, Chaussures, Sacs, Accessoires).
  // Pas de mises en avant ici. `logic` sert au filtrage : Genre d'un côté, toutes les catégories de l'autre.
  const groups = useMemo(() => {
    const { families, others } = groupCollections(collections);
    return [
      { label: "Genre", logic: "genre", items: others.map((c) => ({ ...c, sub: false })) },
      ...families.map((f) => ({
        label: f.family.nom,
        logic: "categorie",
        items: [{ ...f.family, sub: false }, ...f.children.map((c) => ({ ...c, sub: true }))],
      })),
    ].filter((g) => g.items.length > 0);
  }, [collections]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products ?? []) for (const pc of p.collections ?? []) m.set(pc.collection.id, (m.get(pc.collection.id) ?? 0) + 1);
    return m;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Une famille cochée avec ses sous-catégories filtre sur les sous-catégories seulement
    // (Vêtements + Ensembles = les ensembles, pas tous les vêtements).
    const effective = filterIds.filter(
      (id) => !collections.some((c) => c.parentId === id && filterIds.includes(c.id)),
    );
    // Genre ET catégorie (Femmes + Robes) ; dans les catégories, l'une ou l'autre (Robes ou Baskets).
    const active = ["genre", "categorie"]
      .map((logic) =>
        groups
          .filter((g) => g.logic === logic)
          .flatMap((g) => g.items.map((c) => c.id))
          .filter((id) => effective.includes(id)),
      )
      .filter((ids) => ids.length > 0);
    return (products ?? [])
      .filter((p) => !q || p.nom.toLowerCase().includes(q))
      .filter((p) => {
        const ids = new Set((p.collections ?? []).map((pc) => pc.collection.id));
        return active.every((g) => g.some((id) => ids.has(id)));
      });
  }, [products, query, filterIds, groups, collections]);

  // Comme dans la fiche produit : choisir une sous-catégorie coche sa famille,
  // décocher la dernière sous-catégorie décoche la famille, décocher la famille décoche ses sous-catégories.
  const toggleFilter = (id: string) => {
    setFilterIds((prev) => {
      const next = new Set(prev);
      const c = collections.find((x) => x.id === id);
      const childrenOf = (fid: string) => collections.filter((x) => x.parentId === fid).map((x) => x.id);
      if (next.has(id)) {
        next.delete(id);
        childrenOf(id).forEach((x) => next.delete(x));
        if (c?.parentId && !childrenOf(c.parentId).some((x) => next.has(x))) next.delete(c.parentId);
      } else {
        next.add(id);
        if (c?.parentId) next.add(c.parentId);
      }
      return [...next];
    });
    setShown(PAGE);
  };

  /** Ouvre le bottom sheet d'un produit avec les quantités déjà dans la commande. */
  const openProduct = (p: Product) => {
    const d: Record<string, number> = {};
    lines.filter((l) => l.productId === p.id).forEach((l) => (d[l.variantId ?? "-"] = l.quantite));
    setDraft(d);
    setSheetProduct(p);
  };

  /** Enregistre les quantités du bottom sheet dans la commande (en gardant les prix modifiés). */
  const confirmProduct = () => {
    const p = sheetProduct;
    if (!p) return;
    const rows: (ProductVariant | null)[] = p.variants.length ? p.variants : [null];
    setLines((prev) => {
      const others = prev.filter((l) => l.productId !== p.id);
      const mine = rows
        .filter((v) => (draft[v?.id ?? "-"] ?? 0) > 0)
        .map((v) => {
          const key = keyOf(p.id, v?.id ?? null);
          const existing = prev.find((l) => l.key === key);
          const price = basePrice(p, v);
          return {
            key,
            productId: p.id,
            variantId: v?.id ?? null,
            nom: p.nom.trim(),
            taille: v?.taille ?? null,
            couleur: v?.couleur ?? null,
            image: p.images[0] || p.imageReference || null,
            prixProduit: price,
            prix: existing?.prix ?? String(price),
            quantite: draft[v?.id ?? "-"],
            max: v ? v.quantity + (reserved.get(v.id) ?? 0) : Infinity,
          };
        });
      return [...others, ...mine];
    });
    setSheetProduct(null);
    closePicker();
  };

  const keyOf = (productId: string, variantId: string | null) => `${productId}:${variantId ?? "-"}`;

  const update = (key: string, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const subtotal = lines.reduce((s, l) => s + toNumber(l.prix) * l.quantite, 0);
  const discountNum = toNumber(discountValue);
  const discountAmount =
    discountType === "percentage" ? (subtotal * Math.min(discountNum, 100)) / 100 : Math.min(discountNum, subtotal);
  const total = Math.max(0, subtotal - discountAmount);
  const articles = lines.reduce((s, l) => s + l.quantite, 0);

  const submit = async () => {
    if (lines.length === 0) return toast.error("Ajoutez au moins un article");
    if (!delivery) return toast.error("Choisissez le mode de vente");
    if (total <= 0) return toast.error("Le total doit être supérieur à 0 €");
    if (client.customerEmail && !/^\S+@\S+\.\S+$/.test(client.customerEmail)) {
      setShowClient(true);
      return toast.error("Email du client invalide");
    }
    setSaving(true);
    try {
      const orderNumber =
        order?.orderNumber ??
        `CMD-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      const res = await fetch(editing ? `/api/orders/${order!.id}` : "/api/orders", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          // Prénom + nom regroupés dans le nom du client (un seul champ en base).
          customerName: [client.prenom.trim(), client.nom.trim()].filter(Boolean).join(" ") || undefined,
          ...Object.fromEntries(
            Object.entries(client)
              .filter(([k]) => k !== "nom" && k !== "prenom")
              .map(([k, v]) => [k, v.trim() || undefined]),
          ),
          // Garde la valeur détaillée du site (ex. colis relais) si le mode n'a pas changé.
          deliveryMethod:
            order?.deliveryMethod && deliveryKind(order.deliveryMethod) === delivery ? order.deliveryMethod : delivery,
          subtotalAmount: subtotal,
          discountType: discountAmount > 0 ? discountType : undefined,
          discountValue: discountAmount > 0 ? discountNum : undefined,
          discountAmount: discountAmount > 0 ? discountAmount : undefined,
          totalAmount: total,
          items: lines.map((l) => ({
            productId: l.productId,
            variantId: l.variantId,
            nom: l.nom,
            prix: toNumber(l.prix),
            quantite: l.quantite,
            taille: l.taille,
            couleur: l.couleur,
            image: l.image,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Erreur lors de l'enregistrement de la commande");
      }
      toast.success(editing ? "Commande modifiée" : "Commande créée");
      router.push("/commandes");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur lors de l'enregistrement de la commande");
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8 pb-6">
      {/* ─── 1. Articles ─────────────────────────────────────────────── */}
      <section className="space-y-3">
        <StepTitle
          n={1}
          title="Articles"
          hint={lines.length ? "Ajustez la quantité ou le prix de chaque article." : "Aucun article pour l'instant."}
        />
        {lines.length > 0 && (
          <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-sm">
            {lines.map((l) => {
              const changed = toNumber(l.prix) !== l.prixProduit;
              return (
                <div key={l.key} className="space-y-2 p-3">
                  <div className="flex items-start gap-3">
                    {l.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.image} alt="" className="size-12 shrink-0 rounded-lg bg-neutral-100 object-cover" />
                    ) : (
                      <span className="size-12 shrink-0 rounded-lg bg-neutral-100" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{l.nom}</p>
                      <p className="text-sm text-neutral-500">
                        {[l.taille, l.couleur].filter(Boolean).join(" · ") || "Article"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                      aria-label={`Retirer ${l.nom}`}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-600"
                    >
                      <IconX className="size-5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Quantité */}
                    <div className="flex items-center gap-1 rounded-xl bg-neutral-100 p-1">
                      <button
                        type="button"
                        aria-label="Retirer 1"
                        disabled={l.quantite <= 1}
                        onClick={() => update(l.key, { quantite: l.quantite - 1 })}
                        className="grid size-9 place-items-center rounded-lg bg-white shadow-sm disabled:opacity-30"
                      >
                        <IconMinus className="size-4" />
                      </button>
                      <span className="w-8 text-center font-bold tabular-nums">{l.quantite}</span>
                      <button
                        type="button"
                        aria-label="Ajouter 1"
                        disabled={l.quantite >= l.max}
                        onClick={() => update(l.key, { quantite: l.quantite + 1 })}
                        className="grid size-9 place-items-center rounded-lg bg-white shadow-sm disabled:opacity-30"
                      >
                        <IconPlus className="size-4" />
                      </button>
                    </div>
                    {/* Prix unitaire, modifiable */}
                    <label className="ml-auto flex h-11 items-center gap-1 rounded-xl border border-neutral-200 bg-white px-3 focus-within:border-neutral-900">
                      <input
                        inputMode="decimal"
                        value={l.prix}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => update(l.key, { prix: e.target.value.replace(/[^\d.,]/g, "") })}
                        aria-label={`Prix de ${l.nom}`}
                        className="w-16 bg-transparent text-right text-base font-semibold tabular-nums outline-none"
                      />
                      <span className="text-neutral-500">€</span>
                    </label>
                  </div>
                  {changed && (
                    <p className="text-xs text-neutral-500">
                      Prix modifié (prix du produit : {formatPrice(l.prixProduit)}){" "}
                      <button
                        type="button"
                        onClick={() => update(l.key, { prix: String(l.prixProduit) })}
                        className="font-medium underline underline-offset-2"
                      >
                        rétablir
                      </button>
                    </p>
                  )}
                </div>
              );
            })}

          </div>
        )}
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 bg-white text-base font-semibold text-neutral-800 active:scale-[0.99]"
        >
          <IconPlus className="size-5" />
          Ajouter un article
        </button>

        {/* Vue « Ajouter un article » (plein écran, flèche retour) : recherche, collections, puis le produit */}
        {picking && (
          <div className="fixed inset-0 z-40 flex flex-col bg-neutral-100">
            <header className="flex shrink-0 items-center gap-1 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2">
              <button
                type="button"
                onClick={closePicker}
                aria-label="Retour"
                className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full active:bg-neutral-200"
              >
                <IconArrowLeft className="size-6" />
              </button>
              <h1 className="truncate py-2 text-2xl font-bold tracking-tight">Ajouter un article</h1>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-[max(env(safe-area-inset-bottom),24px)]">
        <label className="flex h-12 items-center gap-2 rounded-xl bg-white px-3 shadow-sm">
          <IconSearch className="size-5 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
            placeholder="Rechercher un produit"
            className="h-full flex-1 bg-transparent text-base outline-none"
            type="search"
          />
        </label>

        {/* Filtre par collections : champ → bottom sheet → puces supprimables */}
        <button
          type="button"
          onClick={() => setFiltering(true)}
          className="flex h-12 w-full items-center gap-2 rounded-xl bg-white px-3 text-left shadow-sm active:scale-[0.99]"
        >
          <IconCategory className="size-5 text-neutral-400" />
          <span className={cn("flex-1 text-base", filterIds.length ? "font-medium" : "text-neutral-400")}>
            {filterIds.length ? `${filterIds.length} collection${filterIds.length > 1 ? "s" : ""}` : "Toutes les collections"}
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
          </div>
        )}

        {/* Produits : toucher ouvre le bottom sheet des variantes */}
        <div className="space-y-2">
          {products === null && <p className="py-8 text-center text-sm text-neutral-500">Chargement…</p>}
          {products !== null && filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-neutral-500">Aucun produit</p>
          )}
          {filtered.slice(0, shown).map((p) => {
            const inOrder = lines.filter((l) => l.productId === p.id).reduce((n, l) => n + l.quantite, 0);
            const stock = p.variants.reduce((n, v) => n + Math.max(0, v.quantity), 0);
            const img = p.images[0] || p.imageReference;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => openProduct(p)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl bg-white p-2 pr-3 text-left shadow-sm active:scale-[0.99]",
                  inOrder > 0 && "ring-2 ring-neutral-900",
                )}
              >
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img} alt="" className="size-16 shrink-0 rounded-xl bg-neutral-100 object-cover" />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
                    <IconPhotoOff className="size-5" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.nom}</span>
                  <span className="block text-sm text-neutral-500">
                    {formatPrice(basePrice(p))}
                    {p.variants.length > 0 && ` · ${stock > 0 ? `${stock} en stock` : "rupture"}`}
                  </span>
                </span>
                {inOrder > 0 ? (
                  <span className="grid min-w-9 place-items-center rounded-full bg-neutral-900 px-2 py-1 text-sm font-bold text-white">
                    ×{inOrder}
                  </span>
                ) : (
                  <IconPlus className="size-5 shrink-0 text-neutral-400" />
                )}
              </button>
            );
          })}
          {filtered.length > shown && (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className="h-11 w-full rounded-xl bg-white text-sm font-semibold text-neutral-700 shadow-sm active:scale-[0.99]"
            >
              Voir plus de produits ({filtered.length - shown})
            </button>
          )}
        </div>

        {/* Bottom sheet des collections */}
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
                Voir {filtered.length} produit{filtered.length > 1 ? "s" : ""}
              </button>
            </div>
          }
        >
          <div className="space-y-6">
            {groups.map((g) => {
              const visible = g.items.filter((c) => filterIds.includes(c.id) || (counts.get(c.id) ?? 0) > 0);
              if (visible.length === 0) return null;
              // Familles : la famille sert de titre (avec son nombre), ses sous-catégories sont dessous.
              const family = g.logic === "categorie" ? visible.find((c) => !c.sub) : undefined;
              const rows = family ? visible.filter((c) => c.sub) : visible;
              const row = (c: (typeof visible)[number], title = false) => {
                const on = filterIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleFilter(c.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left active:bg-neutral-50",
                      title && "bg-neutral-50",
                    )}
                  >
                    <span className={cn("min-w-0 flex-1 truncate", title ? "text-base font-bold" : "font-medium")}>
                      {c.nom}
                    </span>
                    <span className="text-sm text-neutral-400 tabular-nums">{counts.get(c.id) ?? 0}</span>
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
              };
              return (
                <section key={g.label} className="space-y-2">
                  {!family && (
                    <h4 className="px-1 text-xs font-semibold tracking-wide text-neutral-500 uppercase">{g.label}</h4>
                  )}
                  <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                    {family && row(family, true)}
                    {rows.map((c) => row(c))}
                  </div>
                </section>
              );
            })}
          </div>
        </AppSheet>

        {/* Bottom sheet d'un produit : ses variantes en grand, avec la quantité de chacune */}
        <AppSheet
          open={!!sheetProduct}
          onOpenChange={(o) => !o && setSheetProduct(null)}
          title={sheetProduct?.nom.trim() ?? ""}
          footer={
            sheetProduct && (
              <ProductSheetFooter
                count={Object.values(draft).reduce((n, q) => n + q, 0)}
                hadLines={lines.some((l) => l.productId === sheetProduct.id)}
                onConfirm={confirmProduct}
              />
            )
          }
        >
          {sheetProduct && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {sheetProduct.images[0] || sheetProduct.imageReference ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sheetProduct.images[0] || sheetProduct.imageReference!}
                    alt=""
                    className="size-24 shrink-0 rounded-2xl bg-neutral-100 object-cover"
                  />
                ) : (
                  <span className="grid size-24 shrink-0 place-items-center rounded-2xl bg-neutral-100 text-neutral-400">
                    <IconPhotoOff className="size-6" />
                  </span>
                )}
                <div>
                  <p className="text-sm text-neutral-500">Prix</p>
                  <p className="text-2xl font-bold tabular-nums">{formatPrice(basePrice(sheetProduct))}</p>
                </div>
              </div>

              <div className="space-y-2">
                {(sheetProduct.variants.length
                  ? sortBySize(
                      sheetProduct.variants.map((v) => ({ ...v, taille: v.taille ?? null, couleur: v.couleur ?? null })),
                    )
                  : [null]
                ).map((v) => {
                  const id = v?.id ?? "-";
                  const qty = draft[id] ?? 0;
                  const max = v ? Math.max(0, v.quantity + (reserved.get(v.id) ?? 0)) : 99;
                  const out = !!v && v.quantity <= 0;
                  return (
                    <div
                      key={id}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border p-3",
                        qty > 0 ? "border-neutral-900 bg-white" : "border-neutral-200 bg-white",
                        out && "opacity-50",
                      )}
                    >
                      {v?.couleurHex && (
                        <span
                          className="size-7 shrink-0 rounded-full border border-black/10"
                          style={{ background: v.couleurHex }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-2xl leading-tight font-bold">{v ? v.taille || "Sans taille" : "Quantité"}</p>
                        <p className={cn("truncate text-sm", out ? "text-red-600" : "text-neutral-500")}>
                          {v ? [v.couleur, out ? "Rupture" : `${v.quantity} en stock`].filter(Boolean).join(" · ") : "Produit sans taille"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Retirer 1"
                          disabled={qty <= 0}
                          onClick={() => setDraft({ ...draft, [id]: qty - 1 })}
                          className="grid size-11 place-items-center rounded-full bg-neutral-100 active:scale-95 disabled:opacity-30"
                        >
                          <IconMinus className="size-5" />
                        </button>
                        <span className={cn("w-9 text-center text-2xl font-bold tabular-nums", qty === 0 && "text-neutral-300")}>
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Ajouter 1"
                          disabled={qty >= max}
                          onClick={() => setDraft({ ...draft, [id]: qty + 1 })}
                          className="grid size-11 place-items-center rounded-full bg-neutral-900 text-white active:scale-95 disabled:opacity-30"
                        >
                          <IconPlus className="size-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </AppSheet>
            </div>
          </div>
        )}
      </section>

      {/* ─── 2. Mode de vente ───────────────────────────────────────── */}
      <section className="space-y-3">
        <StepTitle n={2} title="Mode de vente" />
        <div className="grid grid-cols-3 gap-2">
          {DELIVERY_KINDS.map((k) => {
            const on = delivery === k.value;
            const Icon = k.value === "on-site" ? IconBuildingStore : k.value === "hand-delivery" ? IconWalk : IconTruckDelivery;
            return (
              <button
                key={k.value}
                type="button"
                aria-pressed={on}
                onClick={() => setDelivery(k.value)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-center active:scale-[0.98]",
                  on ? "border-neutral-900 bg-neutral-900 text-white" : "border-transparent bg-white shadow-sm",
                )}
              >
                <Icon className="size-7" stroke={1.6} />
                <span className="text-sm leading-tight font-semibold">{k.label}</span>
                <span className={cn("text-[11px] leading-tight", on ? "text-white/70" : "text-neutral-500")}>
                  {k.hint}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── 3. Total ────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <StepTitle n={3} title="Total" hint={lines.length ? undefined : "Ajoutez un article pour voir le total."} />
        {lines.length > 0 && (
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
            {/* Remise + total */}
            <div className="space-y-3 bg-neutral-50 p-3">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-neutral-600">
                  Sous-total · {articles} article{articles > 1 ? "s" : ""}
                </span>
                <span className="font-medium tabular-nums">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-neutral-700">Réduction</span>
                <div className="flex items-center gap-1">
                  <input
                    inputMode="decimal"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value.replace(/[^\d.,]/g, ""))}
                    placeholder="0"
                    aria-label="Réduction sur le total"
                    className="h-10 w-16 rounded-lg border border-neutral-200 bg-white px-2 text-right text-base tabular-nums outline-none focus:border-neutral-900"
                  />
                  <div className="flex rounded-lg bg-neutral-200/70 p-0.5">
                    {/* € d'abord (choisi par défaut), puis % */}
                    {(["amount", "percentage"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDiscountType(t)}
                        className={cn(
                          "h-9 w-9 rounded-md text-sm font-semibold",
                          discountType === t ? "bg-white shadow-sm" : "text-neutral-500",
                        )}
                      >
                        {t === "percentage" ? "%" : "€"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-sm text-green-700">
                  <span>Réduction</span>
                  <span className="tabular-nums">−{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-neutral-200 pt-3">
                <span className="text-lg font-bold">Total</span>
                <span className="text-2xl font-bold tabular-nums">{formatPrice(total)}</span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ─── 4. Client (facultatif) ──────────────────────────────────── */}
      <section className="space-y-3">
        <button type="button" onClick={() => setShowClient((v) => !v)} className="w-full text-left">
          <StepTitle
            n={4}
            title="Client"
            hint="Facultatif : nom, téléphone, adresse…"
            right={<IconChevronDown className={cn("size-5 text-neutral-400 transition", showClient && "rotate-180")} />}
          />
        </button>
        {showClient && (
          <div className="space-y-3 rounded-2xl bg-white p-3 shadow-sm">
            {/* Identité, puis adresse, puis contact et notes */}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nom" value={client.nom} onChange={(v) => setClient({ ...client, nom: v })} />
              <Field label="Prénom" value={client.prenom} onChange={(v) => setClient({ ...client, prenom: v })} />
            </div>
            <Field
              label="Adresse"
              value={client.customerStreet}
              onChange={(v) => setClient({ ...client, customerStreet: v })}
            />
            <div className="grid grid-cols-[1fr_2fr] gap-3">
              <Field
                label="Code postal"
                value={client.customerPostalCode}
                onChange={(v) => setClient({ ...client, customerPostalCode: v })}
              />
              <Field label="Ville" value={client.customerCity} onChange={(v) => setClient({ ...client, customerCity: v })} />
            </div>
            <Field
              label="Téléphone"
              type="tel"
              value={client.customerPhone}
              onChange={(v) => setClient({ ...client, customerPhone: v })}
            />
            <Field
              label="Email"
              type="email"
              value={client.customerEmail}
              onChange={(v) => setClient({ ...client, customerEmail: v })}
            />
            <label className="block space-y-1">
              <span className="text-sm font-medium text-neutral-600">Notes</span>
              <textarea
                value={client.notes}
                onChange={(e) => setClient({ ...client, notes: e.target.value })}
                rows={3}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-base outline-none focus:border-neutral-900"
              />
            </label>
          </div>
        )}
      </section>

      <button
        type="button"
        onClick={submit}
        disabled={saving || lines.length === 0 || !delivery}
        className="h-14 w-full rounded-xl bg-neutral-900 text-base font-semibold text-white active:scale-[0.99] disabled:opacity-30"
      >
        {saving
          ? "Enregistrement…"
          : !lines.length
            ? "Ajoutez des articles"
            : !delivery
              ? "Choisissez le mode de vente"
              : editing
              ? `Enregistrer · ${formatPrice(total)}`
              : `Créer la commande · ${formatPrice(total)}`}
      </button>
    </div>
  );
}

function StepTitle({ n, title, hint, right }: { n: number; title: string; hint?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral-900 text-sm font-bold text-white">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold">{title}</h2>
        {hint && <p className="text-sm text-neutral-500">{hint}</p>}
      </div>
      {right}
    </div>
  );
}


function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-neutral-600">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-base outline-none focus:border-neutral-900"
      />
    </label>
  );
}

function ProductSheetFooter({
  count,
  hadLines,
  onConfirm,
}: {
  count: number;
  hadLines: boolean;
  onConfirm: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onConfirm}
      disabled={count === 0 && !hadLines}
      className={cn(
        "h-12 w-full rounded-xl font-semibold active:scale-[0.99] disabled:opacity-30",
        count === 0 && hadLines ? "bg-red-50 text-red-600" : "bg-neutral-900 text-white",
      )}
    >
      {count === 0
        ? hadLines
          ? "Retirer de la commande"
          : "Choisissez une quantité"
        : `${hadLines ? "Mettre à jour" : "Ajouter"} · ${count} article${count > 1 ? "s" : ""}`}
    </button>
  );
}
