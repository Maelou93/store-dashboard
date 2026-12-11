"use client";

import Image from "next/image";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProductDashboardStore } from "@/store/ProductDashboardStore";
import { TypeProduct } from "@/types/product";
import {
  IconDotsVertical,
  IconMinus,
  IconPlus,
  IconSearch,
  IconTrash,
  IconX,
  IconCheck,
  IconChevronDown,
} from "@tabler/icons-react";
import { groupCollections } from "@/components/dashboard/collections-picker";
import { AppSheet } from "@/components/mobile/app-sheet";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface ProductsTableProps {
  data: TypeProduct[];
  //onDataChange?: () => void;
}

export function ProductsTable({ data }: ProductsTableProps) {
  const products = data;
  const [selectedProducts, setSelectedProducts] = React.useState<Set<string>>(
    new Set()
  );
  const [searchTerm, setSearchTerm] = React.useState("");
  // Collections choisies dans le filtre (bottom sheet), affichées en puces supprimables.
  const [selectedCollections, setSelectedCollections] = React.useState<string[]>([]);
  const [collectionSheetOpen, setCollectionSheetOpen] = React.useState(false);
  // Défilement infini : on affiche PAGE_SIZE produits de plus à chaque fois qu'on arrive en bas.
  const PAGE_SIZE = 20;
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const loadMoreRef = React.useRef<HTMLDivElement>(null);

  // Extraire toutes les collections uniques
  // Collections utilisées par les produits, rangées par type pour le filtre
  // (catégories avec leurs sous-catégories, mises en avant, autres).
  const collectionGroups = React.useMemo(() => {
    const byId = new Map<string, TypeProduct["collections"][number]["collection"]>();
    data.forEach((product) =>
      product.collections.forEach((pc) => byId.set(pc.collection.id, pc.collection))
    );
    const { families, highlights, others } = groupCollections([...byId.values()]);
    return [
      { label: "Genre", items: others.map((c) => ({ nom: c.nom, sub: false })) },
      {
        label: "Catégories",
        items: families.flatMap((f) => [
          { nom: f.family.nom, sub: false },
          ...f.children.map((c) => ({ nom: c.nom, sub: true })),
        ]),
      },
      { label: "Mises en avant", items: highlights.map((c) => ({ nom: c.nom, sub: false })) },
    ].filter((g) => g.items.length > 0);
  }, [data]);

  // États pour les dialogues
  const [isAddCollectionDialogOpen, setIsAddCollectionDialogOpen] =
    React.useState(false);
  const [isRemoveCollectionDialogOpen, setIsRemoveCollectionDialogOpen] =
    React.useState(false);
  const [isDeleteProductDialogOpen, setIsDeleteProductDialogOpen] =
    React.useState(false);
  const [productToDelete, setProductToDelete] =
    React.useState<TypeProduct | null>(null);

  // États pour les actions
  const [availableCollections, setAvailableCollections] = React.useState<
    { id: string; nom: string }[]
  >([]);
  const [selectedCollectionToAdd, setSelectedCollectionToAdd] =
    React.useState<string>("");
  const [selectedCollectionToRemove, setSelectedCollectionToRemove] =
    React.useState<string>("");
  const [isAddingCollection, setIsAddingCollection] = React.useState(false);
  const [isRemovingCollection, setIsRemovingCollection] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Filtrage des données
  const filteredProducts = React.useMemo(() => {
    let filtered = products;

    // Filtre par terme de recherche
    if (searchTerm) {
      filtered = filtered.filter((product) =>
        product.nom.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filtre par collections : il faut une collection choisie dans CHAQUE groupe utilisé
    // (ex. Femmes + Robes = robes pour femmes ; Robes + Jupes = robes ou jupes).
    if (selectedCollections.length > 0) {
      const groups = collectionGroups
        .map((g) => g.items.map((c) => c.nom).filter((n) => selectedCollections.includes(n)))
        .filter((names) => names.length > 0);
      filtered = filtered.filter((product) => {
        const names = new Set(product.collections.map((pc) => pc.collection.nom));
        return groups.every((group) => group.some((n) => names.has(n)));
      });
    }

    return filtered;
  }, [products, searchTerm, selectedCollections, collectionGroups]);

  // Pagination
  const paginatedProducts = React.useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );
  const hasMore = visibleCount < filteredProducts.length;

  // Charge la suite quand le repère en bas de liste devient visible.
  React.useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((n) => n + PAGE_SIZE);
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, paginatedProducts.length]);

  // Hooks
  const { setProduct } = useProductDashboardStore();
  const router = useRouter();

  // Handlers
  const handleSlug = React.useCallback(
    (myProduct: TypeProduct) => {
      setProduct(myProduct);
      router.push(`/produits/${myProduct.id}`);
    },
    [setProduct, router]
  );

  const handleDelete = React.useCallback((product: TypeProduct) => {
    setProductToDelete(product);
    setIsDeleteProductDialogOpen(true);
  }, []);

  const handleSearchChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearchTerm(e.target.value);
      setVisibleCount(PAGE_SIZE);
    },
    []
  );

  const toggleCollectionFilter = React.useCallback((nom: string) => {
    setSelectedCollections((prev) =>
      prev.includes(nom) ? prev.filter((n) => n !== nom) : [...prev, nom]
    );
    setVisibleCount(PAGE_SIZE);
  }, []);

  const clearSearch = React.useCallback(() => {
    setSearchTerm("");
    setVisibleCount(PAGE_SIZE);
  }, []);


  // Gestion de la sélection
  const toggleProductSelection = React.useCallback((productId: string) => {
    setSelectedProducts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  }, []);

  const toggleAllSelection = React.useCallback(() => {
    if (selectedProducts.size === paginatedProducts.length) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(paginatedProducts.map((p) => p.id)));
    }
  }, [selectedProducts.size, paginatedProducts]);

  const selectedProductsList = React.useMemo(
    () => products.filter((p) => selectedProducts.has(p.id)),
    [products, selectedProducts]
  );

  // Actions existantes adaptées
  const confirmDeleteProduct = React.useCallback(async () => {
    if (!productToDelete?.id) {
      toast.error("Erreur: ID de produit manquant");
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(
        `/api/produits/${encodeURIComponent(productToDelete.id)}`,
        {
          method: "DELETE",
        }
      );

      if (response.ok) {
        toast.success("Produit supprimé avec succès", {
          duration: 4000,
          position: "top-center",
        });
        setIsDeleteProductDialogOpen(false);
        setProductToDelete(null);
        //onDataChange?.();
        router.refresh();
      } else {
        let errorMessage = "Erreur lors de la suppression du produit";
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch {
          // Ignore parsing error
        }
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Erreur de suppression du produit:", error);
      toast.error("Erreur de connexion lors de la suppression");
    } finally {
      setIsDeleting(false);
    }
  }, [productToDelete, router]);

  const cancelDeleteProduct = React.useCallback(() => {
    setIsDeleteProductDialogOpen(false);
    setProductToDelete(null);
  }, []);

  // Récupérer les collections disponibles
  React.useEffect(() => {
    const fetchCollections = async () => {
      try {
        const response = await fetch("/api/collections");
        if (response.ok) {
          const collections = await response.json();
          setAvailableCollections(collections);
        }
      } catch (error) {
        console.error("Erreur lors du chargement des collections:", error);
      }
    };

    fetchCollections();
  }, []);

  // Actions pour les collections
  const handleOpenAddCollectionDialog = React.useCallback(() => {
    if (selectedProducts.size === 0) {
      toast.error("Veuillez sélectionner au moins un produit");
      return;
    }
    setIsAddCollectionDialogOpen(true);
  }, [selectedProducts.size]);

  const handleOpenRemoveCollectionDialog = React.useCallback(() => {
    if (selectedProducts.size === 0) {
      toast.error("Veuillez sélectionner au moins un produit");
      return;
    }
    setIsRemoveCollectionDialogOpen(true);
  }, [selectedProducts.size]);

  const handleAddCollectionToSelectedProducts = React.useCallback(async () => {
    if (!selectedCollectionToAdd) {
      toast.error("Veuillez sélectionner une collection");
      return;
    }

    const selectedProductIds = Array.from(selectedProducts);

    setIsAddingCollection(true);
    try {
      const response = await fetch("/api/products/bulk-add-collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productIds: selectedProductIds,
          collectionId: selectedCollectionToAdd,
        }),
      });

      if (response.ok) {
        toast.success(
          `Collection ajoutée à ${selectedProductIds.length} produit(s)`,
          {
            position: "top-center",
          }
        );
        setIsAddCollectionDialogOpen(false);
        setSelectedCollectionToAdd("");
        setSelectedProducts(new Set());
        //onDataChange?.();
        router.refresh();
      } else {
        const error = await response.json();
        toast.error(error.message || "Erreur lors de l'ajout de la collection");
      }
    } catch (error) {
      console.error("Erreur lors de l'ajout de la collection:", error);
      toast.error("Erreur lors de l'ajout de la collection");
    } finally {
      setIsAddingCollection(false);
    }
  }, [selectedCollectionToAdd, selectedProducts, router]);

  const handleRemoveCollectionFromSelectedProducts =
    React.useCallback(async () => {
      if (!selectedCollectionToRemove) {
        toast.error("Veuillez sélectionner une collection");
        return;
      }

      const selectedProductIds = Array.from(selectedProducts);

      setIsRemovingCollection(true);
      try {
        const response = await fetch("/api/products/bulk-remove-collection", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productIds: selectedProductIds,
            collectionId: selectedCollectionToRemove,
          }),
        });

        if (response.ok) {
          toast.success(
            `Collection supprimée de ${selectedProductIds.length} produit(s)`,
            {
              position: "top-center",
            }
          );
          setIsRemoveCollectionDialogOpen(false);
          setSelectedCollectionToRemove("");
          setSelectedProducts(new Set());
          //onDataChange?.();
          router.refresh();
        } else {
          const error = await response.json();
          toast.error(
            error.message || "Erreur lors de la suppression de la collection"
          );
        }
      } catch (error) {
        console.error("Erreur lors de la suppression de la collection:", error);
        toast.error("Erreur lors de la suppression de la collection");
      } finally {
        setIsRemovingCollection(false);
      }
    }, [selectedCollectionToRemove, selectedProducts, router]);

  return (
    <div className="space-y-4">
      {/* Header section */}
      <div className="flex flex-col space-y-4 lg:flex-row lg:items-center lg:justify-between lg:space-y-0">
        <div className="flex flex-col space-y-3 sm:flex-row sm:flex-1 sm:items-center sm:space-x-2 sm:space-y-0">
          <div className="relative">
            <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground max-md:left-3 max-md:top-3.5 max-md:size-5" />
            <Input
              placeholder="Rechercher des produits..."
              value={searchTerm}
              onChange={handleSearchChange}
              className="pl-8 w-full sm:max-w-sm max-md:h-12 max-md:rounded-xl max-md:border-0 max-md:bg-white max-md:pl-9 max-md:text-base max-md:shadow-sm"
            />
            {searchTerm && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearSearch}
                className="absolute right-1 top-1 h-8 w-8 p-0"
              >
                <IconX className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Filtre par collection : bouton qui ouvre un bottom sheet (fenêtre sur ordinateur) */}
          <button
            type="button"
            onClick={() => setCollectionSheetOpen(true)}
            className="flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-white px-3 text-left text-sm shadow-xs sm:w-[200px] max-md:h-12 max-md:rounded-xl max-md:border-0 max-md:text-base max-md:shadow-sm"
          >
            <span className={selectedCollections.length ? "font-medium" : "text-muted-foreground"}>
              {selectedCollections.length
                ? `${selectedCollections.length} collection${selectedCollections.length > 1 ? "s" : ""}`
                : "Toutes les collections"}
            </span>
            <IconChevronDown className="size-4 opacity-50" />
          </button>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:space-x-2 sm:space-y-0">
          {selectedProducts.size > 0 && (
            <div className="flex flex-col space-y-2 sm:flex-row sm:space-x-2 sm:space-y-0">
              <Button
                onClick={handleOpenAddCollectionDialog}
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto text-white cursor-pointer"
              >
                <IconPlus className="mr-2 h-4 w-4" />
                <span className="sm:hidden">
                  Ajouter ({selectedProducts.size})
                </span>
                <span className="hidden sm:inline">
                  Ajouter collection ({selectedProducts.size})
                </span>
              </Button>

              <Button
                onClick={handleOpenRemoveCollectionDialog}
                size="sm"
                variant="destructive"
                className="w-full sm:w-auto cursor-pointer"
              >
                <IconMinus className="mr-2 h-4 w-4 text-white" />
                <span className="sm:hidden text-white">
                  Retirer ({selectedProducts.size})
                </span>
                <span className="hidden sm:inline text-white">
                  Retirer collection ({selectedProducts.size})
                </span>
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="text-sm text-muted-foreground max-md:hidden">
        {selectedProducts.size} sur {filteredProducts.length} produit(s)
        sélectionné(s)
      </div>

      {/* Collections choisies : une puce par collection, la croix la retire */}
      {selectedCollections.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedCollections.map((nom) => (
            <span
              key={nom}
              className="flex h-9 items-center gap-1 rounded-full bg-neutral-900 pr-1 pl-3.5 text-sm font-medium text-white"
            >
              {nom}
              <button
                type="button"
                onClick={() => toggleCollectionFilter(nom)}
                aria-label={`Retirer ${nom}`}
                className="grid size-7 place-items-center rounded-full hover:bg-white/15 active:bg-white/25"
              >
                <IconX className="size-4" />
              </button>
            </span>
          ))}
          {selectedCollections.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setSelectedCollections([]);
                setVisibleCount(PAGE_SIZE);
              }}
              className="h-9 px-2 text-sm font-medium text-neutral-500 underline underline-offset-2"
            >
              Tout effacer
            </button>
          )}
        </div>
      )}

      <AppSheet
        open={collectionSheetOpen}
        onOpenChange={setCollectionSheetOpen}
        title="Collections"
        footer={
          <div className="flex gap-2">
            {selectedCollections.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCollections([]);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="h-12 shrink-0 rounded-xl bg-neutral-100 px-4 font-semibold active:scale-[0.99]"
              >
                Effacer
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollectionSheetOpen(false)}
              className="h-12 flex-1 rounded-xl bg-neutral-900 font-semibold text-white active:scale-[0.99]"
            >
              Voir {filteredProducts.length} produit{filteredProducts.length > 1 ? "s" : ""}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          {collectionGroups.map((group) => (
            <section key={group.label} className="space-y-2">
              <h4 className="text-sm font-semibold">{group.label}</h4>
              <div className="flex flex-wrap gap-2">
                {group.items.map((c) => {
                  const on = selectedCollections.includes(c.nom);
                  return (
                    <button
                      key={c.nom}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleCollectionFilter(c.nom)}
                      className={`flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap active:scale-95 ${
                        on
                          ? "border-neutral-900 bg-neutral-900 text-white"
                          : "border-neutral-200 bg-white"
                      } ${c.sub ? "font-normal" : "font-semibold"}`}
                    >
                      {on && <IconCheck className="size-4" />}
                      {c.nom}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </AppSheet>

      {/* Mobile : liste de cartes, comme dans l'app Stock. Toucher une carte ouvre la fiche en bottom sheet. */}
      <div className="space-y-2 md:hidden">
        <p className="text-sm text-neutral-500">
          {filteredProducts.length} produit{filteredProducts.length > 1 ? "s" : ""}
        </p>
        {paginatedProducts.length === 0 && (
          <p className="py-10 text-center text-neutral-500">
            {searchTerm || selectedCollections.length > 0
              ? "Aucun produit ne correspond aux filtres"
              : "Aucun produit trouvé"}
          </p>
        )}
        {paginatedProducts.map((product) => {
          const hasReduction =
            product.prixReduit != null && product.prixReduit > 0;
          return (
            <div
              key={product.id}
              className="flex items-center gap-1 rounded-2xl bg-white p-2 pr-3 shadow-sm"
            >
              {/* Toucher la carte ouvre la fiche (modifier / supprimer) en bottom sheet. */}
              <button
                type="button"
                onClick={() => handleSlug(product)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[0.99]"
              >
                {/* Photo du produit ; à défaut, la photo de réception (dashboard uniquement) */}
                <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
                  {(product.images?.[0] || product.imageReference) && (
                    <Image
                      src={product.images?.[0] || product.imageReference!}
                      alt={product.nom}
                      fill
                      className="object-cover"
                      sizes="64px"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{product.nom}</p>
                  <p className="truncate text-sm">
                    {hasReduction ? (
                      <>
                        <span className="font-medium text-green-600">
                          {product.prixReduit!.toFixed(2)} €
                        </span>{" "}
                        <span className="text-neutral-400 line-through">
                          {product.prix.toFixed(2)} €
                        </span>
                      </>
                    ) : (
                      <span className="text-neutral-500">
                        {product.prix.toFixed(2)} €
                      </span>
                    )}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {/* Statut sur le site */}
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        product.actif
                          ? "bg-green-100 text-green-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {product.actif ? "Actif" : "Inactif"}
                    </span>
                    {/* Rupture : plus aucune pièce en stock (même règle que l'app Stock) */}
                    {product.variants.reduce((n, v) => n + (v.quantity ?? 0), 0) <= 0 && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                        Rupture
                      </span>
                    )}
                  </div>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Table (ordinateur) */}
      <div className="rounded-md border bg-white dark:bg-card shadow-sm max-md:border-0 max-md:bg-transparent max-md:shadow-none">
        <Table className="max-md:hidden">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <div className="flex items-center justify-center">
                  <Checkbox
                    checked={
                      selectedProducts.size === paginatedProducts.length &&
                      paginatedProducts.length > 0
                    }
                    onCheckedChange={toggleAllSelection}
                    aria-label="Select all"
                  />
                </div>
              </TableHead>
              <TableHead>Image</TableHead>
              <TableHead>Nom</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead className="text-right">Prix</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-muted-foreground text-4xl">📦</span>
                    <p className="text-muted-foreground">
                      {searchTerm || selectedCollections.length > 0
                        ? "Aucun produit ne correspond aux filtres"
                        : "Aucun produit trouvé"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginatedProducts.map((product) => {
                const hasBestSellersCollection = product.collections.some(
                  (pc) =>
                    pc.collection.slug === "best-sellers" ||
                    pc.collection.nom.toLowerCase().includes("best")
                );
                const hasNouveautes = product.collections.some(
                  (pc) =>
                    pc.collection.slug === "nouveautes" ||
                    pc.collection.nom.toLowerCase().includes("nouveauté") ||
                    pc.collection.nom.toLowerCase().includes("nouveautes")
                );
                const hasReduction =
                  product.prixReduit != null && product.prixReduit > 0;

                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex items-center justify-center">
                        <Checkbox
                          checked={selectedProducts.has(product.id)}
                          onCheckedChange={() =>
                            toggleProductSelection(product.id)
                          }
                          aria-label="Select row"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="relative w-12 h-12 rounded-sm overflow-hidden bg-muted">
                        {/* Photo du produit ; à défaut, la photo de réception */}
                        {product.images?.[0] || product.imageReference ? (
                          <Image
                            src={product.images?.[0] || product.imageReference!}
                            alt={product.nom}
                            fill
                            className="object-cover"
                            sizes="48px"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              -
                            </span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium max-w-[200px] truncate">
                        {product.nom}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={product.actif}
                          disabled
                          className={`scale-75 ${
                            product.actif
                              ? "data-[state=checked]:bg-green-500"
                              : ""
                          }`}
                        />
                        <span
                          className={`text-sm font-medium ${
                            product.actif ? "text-green-600" : "text-gray-500"
                          }`}
                        >
                          {product.actif ? "Actif" : "Inactif"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {hasNouveautes && (
                          <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-blue-500 rounded-full">
                            N
                          </span>
                        )}
                        {hasBestSellersCollection && (
                          <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-blue-500 rounded-full">
                            B
                          </span>
                        )}
                        {hasReduction && (
                          <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                            P
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-1">
                        {hasReduction ? (
                          <>
                            <span className="font-semibold text-green-600">
                              {product.prixReduit!.toFixed(2)} €
                            </span>
                            <span className="text-xs text-gray-500 dark:text-gray-400 line-through">
                              {product.prix.toFixed(2)} €
                            </span>
                          </>
                        ) : (
                          <span className="font-semibold">
                            {product.prix.toFixed(2)} €
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                            >
                              <IconDotsVertical className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onClick={() => handleSlug(product)}
                            >
                              Voir détails
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => handleDelete(product)}
                            >
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {/* Repère de chargement : la suite s'affiche toute seule en arrivant en bas */}
        <div ref={loadMoreRef} aria-hidden className="h-px" />
        {hasMore ? (
          <p className="py-4 text-center text-sm text-neutral-400">Chargement…</p>
        ) : (
          filteredProducts.length > PAGE_SIZE && (
            <p className="py-4 text-center text-sm text-neutral-400">
              {filteredProducts.length} produits affichés
            </p>
          )
        )}
      </div>

      {/* Dialog pour ajouter une collection aux produits sélectionnés */}
      <Dialog
        open={isAddCollectionDialogOpen}
        onOpenChange={setIsAddCollectionDialogOpen}
      >
        <DialogContent className="sm:max-w-[425px] max-w-[95vw]">
          <DialogHeader>
            <DialogTitle>Ajouter à une collection</DialogTitle>
            <DialogDescription>
              Sélectionnez une collection à ajouter aux {selectedProducts.size}{" "}
              produit(s) sélectionné(s).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="collection-select">Collection</Label>
              <Select
                value={selectedCollectionToAdd}
                onValueChange={setSelectedCollectionToAdd}
              >
                <SelectTrigger id="collection-select">
                  <SelectValue placeholder="Sélectionner une collection" />
                </SelectTrigger>
                <SelectContent>
                  {availableCollections.map((collection) => (
                    <SelectItem key={collection.id} value={collection.id}>
                      {collection.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Aperçu des produits sélectionnés */}
            <div className="space-y-2">
              <Label>Produits sélectionnés :</Label>
              <div className="max-h-32 overflow-y-auto space-y-1 mt-2">
                {selectedProductsList.map((product) => (
                  <div
                    key={product.id}
                    className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2"
                  >
                    <div className="w-6 h-6 rounded bg-muted flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {product.images?.[0] ? (
                        <Image
                          src={product.images[0]}
                          alt={product.nom}
                          width={24}
                          height={24}
                          className="object-cover rounded"
                          sizes="24px"
                        />
                      ) : (
                        <span className="text-xs">📦</span>
                      )}
                    </div>
                    <span className="truncate">{product.nom}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col space-y-2 sm:flex-row sm:space-y-0 sm:space-x-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsAddCollectionDialogOpen(false);
                setSelectedCollectionToAdd("");
              }}
              disabled={isAddingCollection}
              className="w-full sm:w-auto"
            >
              Annuler
            </Button>
            <Button
              onClick={handleAddCollectionToSelectedProducts}
              disabled={isAddingCollection || !selectedCollectionToAdd}
              className="w-full sm:w-auto"
            >
              {isAddingCollection ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Ajout en cours...
                </>
              ) : (
                <>
                  <IconPlus className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">
                    Ajouter à la collection
                  </span>
                  <span className="sm:hidden">Ajouter</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog pour supprimer une collection des produits sélectionnés */}
      <Dialog
        open={isRemoveCollectionDialogOpen}
        onOpenChange={setIsRemoveCollectionDialogOpen}
      >
        <DialogContent className="sm:max-w-[425px] max-w-[95vw]">
          <DialogHeader>
            <DialogTitle>Retirer d&apos;une collection</DialogTitle>
            <DialogDescription>
              Sélectionnez une collection à retirer des {selectedProducts.size}{" "}
              produit(s) sélectionné(s).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="collection-remove-select">
                Collection à retirer
              </Label>
              <Select
                value={selectedCollectionToRemove}
                onValueChange={setSelectedCollectionToRemove}
              >
                <SelectTrigger id="collection-remove-select">
                  <SelectValue placeholder="Sélectionner une collection à retirer" />
                </SelectTrigger>
                <SelectContent>
                  {availableCollections.map((collection) => (
                    <SelectItem key={collection.id} value={collection.id}>
                      {collection.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Aperçu des produits sélectionnés */}
            <div className="space-y-2">
              <Label>Produits sélectionnés :</Label>
              <div className="max-h-32 overflow-y-auto space-y-1 mt-2">
                {selectedProductsList.map((product) => (
                  <div
                    key={product.id}
                    className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2"
                  >
                    <div className="w-6 h-6 rounded bg-muted flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {product.images?.[0] ? (
                        <Image
                          src={product.images[0]}
                          alt={product.nom}
                          width={24}
                          height={24}
                          className="object-cover rounded"
                          sizes="24px"
                        />
                      ) : (
                        <span className="text-xs">📦</span>
                      )}
                    </div>
                    <span className="truncate">{product.nom}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Avertissement */}
            <div className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-lg p-3">
              <div className="flex items-start">
                <IconTrash className="h-5 w-5 text-orange-600 mr-2 mt-0.5" />
                <div className="text-sm text-orange-800 dark:text-orange-200">
                  <p className="font-medium">Attention</p>
                  <p>
                    Cette action retirera la collection sélectionnée de tous les
                    produits choisis.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col space-y-2 sm:flex-row sm:space-y-0 sm:space-x-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsRemoveCollectionDialogOpen(false);
                setSelectedCollectionToRemove("");
              }}
              disabled={isRemovingCollection}
              className="w-full sm:w-auto"
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={handleRemoveCollectionFromSelectedProducts}
              disabled={isRemovingCollection || !selectedCollectionToRemove}
              className="w-full sm:w-auto"
            >
              {isRemovingCollection ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Suppression en cours...
                </>
              ) : (
                <>
                  <IconTrash className="mr-2 h-4 w-4 text-white" />
                  <span className="hidden sm:inline text-white">
                    Retirer de la collection
                  </span>
                  <span className="sm:hidden text-white">Retirer</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de confirmation de suppression de produit */}
      <Dialog
        open={isDeleteProductDialogOpen}
        onOpenChange={setIsDeleteProductDialogOpen}
      >
        <DialogContent className="sm:max-w-[425px] max-w-[95vw]">
          <DialogHeader>
            <DialogTitle>Supprimer le produit</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir supprimer le produit &quot;
              <span className="font-semibold">{productToDelete?.nom}</span>
              &quot; ? Cette action est irréversible et supprimera toutes les
              données associées.
            </DialogDescription>
          </DialogHeader>

          {/* Aperçu du produit */}
          {productToDelete && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                  {productToDelete.images?.[0] ? (
                    <Image
                      src={productToDelete.images[0]}
                      alt={productToDelete.nom}
                      width={48}
                      height={48}
                      className="object-cover w-full h-full"
                      sizes="48px"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-muted-foreground">📦</span>
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <h4 className="font-medium">{productToDelete.nom}</h4>
                  <p className="text-sm text-muted-foreground">
                    {productToDelete.prixReduit &&
                    productToDelete.prixReduit > 0 ? (
                      <>
                        <span className="font-semibold text-green-600">
                          {productToDelete.prixReduit.toFixed(2)} €
                        </span>
                        <span className="text-xs text-muted-foreground line-through ml-1">
                          {productToDelete.prix.toFixed(2)} €
                        </span>
                      </>
                    ) : (
                      <span className="font-semibold">
                        {productToDelete.prix.toFixed(2)} €
                      </span>
                    )}
                  </p>
                  {productToDelete.collections.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {productToDelete.collections.slice(0, 2).map((pc) => (
                        <span
                          key={pc.collection.id}
                          className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-100 px-1.5 py-0.5 rounded"
                        >
                          {pc.collection.nom}
                        </span>
                      ))}
                      {productToDelete.collections.length > 2 && (
                        <span className="text-xs text-muted-foreground">
                          +{productToDelete.collections.length - 2} autre(s)
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Avertissement */}
              <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-3">
                <div className="flex items-start">
                  <IconTrash className="h-5 w-5 text-red-600 mr-2 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-red-800 dark:text-red-200">
                    <p className="font-medium">Attention</p>
                    <p>
                      Cette action supprimera définitivement ce produit, toutes
                      ses variantes, ses images et toutes les données associées.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex-col space-y-2 sm:flex-row sm:space-y-0 sm:space-x-2">
            <Button
              variant="outline"
              onClick={cancelDeleteProduct}
              disabled={isDeleting}
              className="w-full sm:w-auto"
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteProduct}
              disabled={isDeleting}
              className="w-full sm:w-auto"
            >
              {isDeleting ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Suppression en cours...
                </>
              ) : (
                <>
                  <IconTrash className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Supprimer le produit</span>
                  <span className="sm:hidden">Supprimer</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
