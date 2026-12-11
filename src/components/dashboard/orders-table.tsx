"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type DeliveryKind,
  deliveryKind,
  deliveryLabel,
  formatPrice,
  getStatusConfig,
  STATUS_CONFIG,
  statusLabel,
} from "@/lib/order-utils";
import { Order, OrderStatus } from "@/types/order";
import {
  IconEdit,
  IconFilter,
  IconPackage,
  IconSearch,
  IconTrash,
  IconX,
  IconBuildingStore,
  IconCheck,
  IconTruckDelivery,
  IconWalk,
} from "@tabler/icons-react";
import { useCallback, useMemo, useState } from "react";
import { ClientDate } from "./client-date";
import { OrderDeleteDialog } from "./order-delete-dialog";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { OrderContact } from "./order-contact";
import { OrderEditSheet } from "./order-edit-sheet";
import { OrderStatusDialog } from "./order-status-dialog";

interface OrdersTableProps {
  orders: Order[];
  onStatusUpdate?: (orderId: string, newStatus: OrderStatus) => void;
  onOrderUpdate?: (orderId: string, updatedOrder: Order) => void;
  onOrderDeleted?: (orderId: string) => void;
}

/**
 * Couleur de l'étiquette de statut. « Vendue » (vente sur place), « Livrée » (livraison)
 * et « Expédiée » (colis) reprennent la couleur de leur mode de vente : violet, bleu et noir.
 */
function statusPill(order: Order): string {
  // « Expédiée » : noir, comme l'étiquette « Colis ».
  if (order.status === "SHIPPED") return "bg-neutral-900 text-white";
  if (order.status === "DELIVERED") {
    const kind = deliveryKind(order.deliveryMethod);
    if (kind === "on-site") return "bg-violet-100 text-violet-800";
    if (kind === "hand-delivery") return "bg-sky-100 text-sky-800";
  }
  return STATUS_PILL[order.status] ?? STATUS_PILL.PENDING;
}

// Couleurs des statuts sur les cartes mobiles (bien visibles).
const STATUS_PILL: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  PROCESSING: "bg-purple-100 text-purple-800",
  SHIPPED: "bg-sky-100 text-sky-800",
  DELIVERED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-700",
};

export function OrdersTable({
  orders,
  onStatusUpdate,
  onOrderUpdate,
  onOrderDeleted,
}: OrdersTableProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  // Filtre par mode de vente : tous, vente sur place, livraison, colis (ou sans mode).
  const [modeFilter, setModeFilter] = useState<"all" | DeliveryKind | "none">("all");
  const [currentPage, setCurrentPage] = useState(0);
  const pageSize = 10;

  const handleStatusClick = useCallback((order: Order) => {
    setSelectedOrder(order);
    setIsStatusDialogOpen(true);
  }, []);

  const handleStatusUpdate = useCallback(
    (orderId: string, newStatus: OrderStatus) => {
      if (onStatusUpdate) {
        onStatusUpdate(orderId, newStatus);
      }
    },
    [onStatusUpdate]
  );

  // Changement de statut en un toucher (ex. « Livrée »), avec possibilité d'annuler.
  const [quickSaving, setQuickSaving] = useState<string | null>(null);
  const setStatusQuick = useCallback(
    async (order: Order, status: OrderStatus, undoable = true) => {
      const previous = order.status as OrderStatus;
      setQuickSaving(order.id);
      try {
        const res = await fetch(`/api/orders/${order.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (!res.ok) throw new Error();
        handleStatusUpdate(order.id, status);
        const label = statusLabel(status, order.deliveryMethod);
        const name = order.customerName || `#${order.orderNumber}`;
        if (undoable) {
          toast.success(`${name} : ${label}`, {
            duration: 8000,
            action: {
              label: "Annuler",
              onClick: () => setStatusQuick({ ...order, status }, previous, false),
            },
          });
        } else {
          toast.success(`${name} : ${label}`);
        }
      } catch {
        toast.error("Statut non modifié, réessayez");
      } finally {
        setQuickSaving(null);
      }
    },
    [handleStatusUpdate]
  );

  // Modifier : même vue que « Nouvelle commande » (page avec flèche retour).
  const router = useRouter();
  const handleEditClick = useCallback(
    (order: Order) => router.push(`/commandes/${order.id}/modifier`),
    [router]
  );

  const handleOrderUpdate = useCallback(
    (orderId: string, updatedOrder: Order) => {
      if (onOrderUpdate) {
        onOrderUpdate(orderId, updatedOrder);
      }
    },
    [onOrderUpdate]
  );

  const handleDeleteClick = useCallback((order: Order) => {
    setSelectedOrder(order);
    setIsDeleteDialogOpen(true);
  }, []);

  const handleOrderDeleted = useCallback(
    (orderId: string) => {
      if (onOrderDeleted) {
        onOrderDeleted(orderId);
      }
    },
    [onOrderDeleted]
  );

  // Filtrage des données
  const filteredOrders = useMemo(() => {
    let filtered = orders;

    // Filtre par terme de recherche
    if (searchTerm) {
      filtered = filtered.filter(
        (order) =>
          order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
          order.customerName
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase()) ||
          order.customerEmail?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filtre par statut
    if (statusFilter !== "all") {
      filtered = filtered.filter((order) => order.status === statusFilter);
    }

    // Filtre par mode de vente
    if (modeFilter !== "all") {
      filtered = filtered.filter(
        (order) => (deliveryKind(order.deliveryMethod) ?? "none") === modeFilter
      );
    }

    return filtered;
  }, [orders, searchTerm, statusFilter, modeFilter]);

  // Nombre de commandes par mode de vente (pour les boutons du filtre).
  const modeCounts = useMemo(() => {
    const m: Record<string, number> = { all: orders.length };
    orders.forEach((o) => {
      const k = deliveryKind(o.deliveryMethod) ?? "none";
      m[k] = (m[k] ?? 0) + 1;
    });
    return m;
  }, [orders]);

  // Pagination
  const paginatedOrders = useMemo(() => {
    const start = currentPage * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearchTerm(e.target.value);
      setCurrentPage(0);
    },
    []
  );

  const handleStatusFilterChange = useCallback((value: string) => {
    setStatusFilter(value);
    setCurrentPage(0);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchTerm("");
    setCurrentPage(0);
  }, []);

  const nextPage = useCallback(() => {
    if (currentPage < totalPages - 1) {
      setCurrentPage((prev) => prev + 1);
    }
  }, [currentPage, totalPages]);

  const prevPage = useCallback(() => {
    if (currentPage > 0) {
      setCurrentPage((prev) => prev - 1);
    }
  }, [currentPage]);

  return (
    <>
      {/* Filtres */}
      <div className="flex flex-col space-y-4 p-4 bg-white dark:bg-card border rounded-lg mb-6 lg:flex-row lg:items-center lg:justify-between lg:space-y-0 max-md:mb-3 max-md:space-y-2 max-md:border-0 max-md:bg-transparent max-md:p-0">
        <div className="flex flex-col space-y-3 sm:flex-row sm:flex-1 sm:items-center sm:space-x-2 sm:space-y-0">
          <div className="flex items-center gap-2 max-md:hidden">
            <IconFilter className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Filtres:
            </span>
          </div>

          <div className="relative">
            <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground max-md:left-3 max-md:top-3.5 max-md:size-5" />
            <Input
              placeholder="Rechercher par client, numéro..."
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

          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium hidden sm:block">Statut:</span>
            <Select
              value={statusFilter}
              onValueChange={handleStatusFilterChange}
            >
              <SelectTrigger className="w-full sm:w-[180px] max-md:!h-12 max-md:rounded-xl max-md:border-0 max-md:bg-white max-md:text-base max-md:shadow-sm">
                <SelectValue placeholder="Tous les statuts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {Object.entries(STATUS_CONFIG).map(([status, config]) => (
                  <SelectItem key={status} value={status}>
                    <div className="flex items-center gap-2">
                      <config.icon className="h-4 w-4" />
                      {config.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="text-sm text-gray-500 dark:text-gray-400 max-md:text-neutral-500">
          {filteredOrders.length} sur {orders.length} commande(s)
        </div>
      </div>

      {/* Tri par mode de vente : une puce par mode, avec sa couleur et son nombre */}
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
        {(
          [
            { value: "all", label: "Toutes", Icon: null },
            { value: "on-site", label: "Vente sur place", Icon: IconBuildingStore },
            { value: "hand-delivery", label: "Livraison", Icon: IconWalk },
            { value: "parcel", label: "Colis", Icon: IconTruckDelivery },
            { value: "none", label: "Sans mode", Icon: null },
          ] as const
        )
          .filter((m) => m.value === "all" || (modeCounts[m.value] ?? 0) > 0 || modeFilter === m.value)
          .map((m) => {
            const on = modeFilter === m.value;
            const tone =
              m.value === "on-site"
                ? "bg-violet-600 text-white"
                : m.value === "hand-delivery"
                  ? "bg-sky-600 text-white"
                  : "bg-neutral-900 text-white";
            return (
              <button
                key={m.value}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setModeFilter(m.value);
                  setCurrentPage(0);
                }}
                className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap active:scale-95 ${
                  on ? tone : "bg-white text-neutral-700 shadow-sm"
                }`}
              >
                {m.Icon && <m.Icon className="size-4" />}
                {m.label}
                <span className={`tabular-nums ${on ? "text-white/70" : "text-neutral-400"}`}>
                  {modeCounts[m.value] ?? 0}
                </span>
              </button>
            );
          })}
      </div>

      {/* Mobile : liste de cartes, comme dans l'app Stock. Toucher une carte ouvre la commande. */}
      <div className="space-y-4 md:hidden">
        {paginatedOrders.length === 0 && (
          <p className="py-10 text-center text-neutral-500">
            {searchTerm || statusFilter !== "all"
              ? "Aucune commande ne correspond aux filtres"
              : "Aucune commande trouvée"}
          </p>
        )}
        {paginatedOrders.map((order) => {
          const statusConfig = getStatusConfig(order.status);
          const StatusIcon = statusConfig.icon;
          return (
            <div
              key={order.id}
              // Bande de couleur à gauche selon le mode de vente, bordure et ombre pour bien séparer les cartes.
              className={`relative overflow-hidden rounded-2xl border border-neutral-200 bg-white p-4 pl-5 shadow-md ${
                order.status === "CANCELLED" ? "opacity-60" : ""
              }`}
            >
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 w-1.5 ${DELIVERY_STRIPE[deliveryKind(order.deliveryMethod) ?? "none"]}`}
              />
              <button
                type="button"
                onClick={() => handleEditClick(order)}
                className="block w-full text-left active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {/* Mode de vente en premier, bien visible */}
                    <DeliveryBadge method={order.deliveryMethod} />
                    <p className="truncate font-semibold">
                      {order.customerName || "Client anonyme"}
                    </p>
                    <p className="truncate text-sm text-neutral-500">
                      #{order.orderNumber} ·{" "}
                      <ClientDate date={order.createdAt} />
                    </p>
                  </div>
                  <span className="shrink-0 text-lg font-bold tabular-nums">
                    {formatPrice(order.totalAmount)}
                  </span>
                </div>
              </button>
              {/* Téléphone (WhatsApp) puis adresse (Waze) */}
              <OrderContact
                className="mt-2"
                phone={order.customerPhone}
                street={order.customerStreet}
                postalCode={order.customerPostalCode}
                city={order.customerCity}
              />
              <div className="mt-3 flex items-center gap-2">
                {/* Statut bien visible ; le toucher permet de le changer */}
                <button
                  type="button"
                  onClick={() => handleStatusClick(order)}
                  aria-label={`Statut : ${statusLabel(order.status, order.deliveryMethod)}. Changer le statut`}
                  className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold active:scale-95 ${statusPill(order)}`}
                >
                  <StatusIcon className="size-5" />
                  {statusLabel(order.status, order.deliveryMethod)}
                </button>
                <span className="truncate text-sm text-neutral-500">
                  {order.items.length} article{order.items.length > 1 ? "s" : ""}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteClick(order)}
                  aria-label="Supprimer la commande"
                  className="ml-auto grid size-9 shrink-0 place-items-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-600"
                >
                  <IconTrash className="size-5" />
                </button>
              </div>
              {/* Étape suivante en un toucher, selon le mode de vente */}
              {(() => {
                const next = nextQuickAction(order);
                if (!next) return null;
                return (
                  <button
                    type="button"
                    disabled={quickSaving === order.id}
                    onClick={() => setStatusQuick(order, next.status)}
                    className={`mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white active:scale-[0.99] disabled:opacity-50 ${next.className}`}
                  >
                    <next.Icon className="size-5" />
                    {quickSaving === order.id ? "Enregistrement…" : next.label}
                  </button>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Table (ordinateur) */}
      <div className="border rounded-lg bg-white dark:bg-card shadow-sm max-md:mt-3 max-md:border-0 max-md:bg-transparent max-md:shadow-none">
        <Table className="max-md:hidden">
          <TableHeader>
            <TableRow>
              <TableHead className="font-semibold">N° Commande</TableHead>
              <TableHead className="font-semibold">Client</TableHead>
              <TableHead className="font-semibold">Email</TableHead>
              <TableHead className="font-semibold">Statut</TableHead>
              <TableHead className="font-semibold">Articles</TableHead>
              <TableHead className="font-semibold">Réduction</TableHead>
              <TableHead className="font-semibold">Montant total</TableHead>
              <TableHead className="font-semibold">Mode de livraison</TableHead>
              <TableHead className="font-semibold">Date</TableHead>
              <TableHead className="font-semibold text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedOrders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8">
                  <div className="flex flex-col items-center gap-2">
                    <IconPackage className="h-12 w-12 text-gray-400 dark:text-gray-500" />
                    <p className="text-gray-500 dark:text-gray-400">
                      {searchTerm || statusFilter !== "all"
                        ? "Aucune commande ne correspond aux filtres"
                        : "Aucune commande trouvée"}
                    </p>
                    <p className="text-sm text-gray-400 dark:text-gray-500">
                      {searchTerm || statusFilter !== "all"
                        ? "Essayez de modifier vos critères de recherche"
                        : "Les commandes apparaîtront ici une fois créées"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginatedOrders.map((order) => {
                const statusConfig = getStatusConfig(order.status);
                const StatusIcon = statusConfig.icon;

                return (
                  <TableRow key={order.id}>
                    <TableCell>
                      <span className="font-medium">#{order.orderNumber}</span>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {order.customerName || "Client anonyme"}
                      </div>
                    </TableCell>
                    <TableCell>
                      {order.customerEmail ? (
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {order.customerEmail}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400 dark:text-gray-500">
                          -
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="p-0 h-auto"
                        onClick={() => handleStatusClick(order)}
                      >
                        <Badge
                          variant={statusConfig.variant}
                          className="cursor-pointer"
                        >
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusLabel(order.status, order.deliveryMethod)}
                        </Badge>
                      </Button>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {order.items.length} article
                        {order.items.length > 1 ? "s" : ""}
                      </span>
                    </TableCell>
                    <TableCell>
                      {order.discountAmount && order.discountAmount > 0 ? (
                        <div className="text-sm">
                          <span className="text-green-600 font-medium">
                            -{formatPrice(order.discountAmount)}
                          </span>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {order.discountType === "percentage"
                              ? `${order.discountValue}%`
                              : `${formatPrice(order.discountValue || 0)}`}
                          </div>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400 dark:text-gray-500">
                          -
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {order.deliveryMethod ? (
                        <span className="text-sm">
                          {deliveryLabel(order.deliveryMethod)}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400 dark:text-gray-500">
                          -
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ClientDate
                        date={order.createdAt}
                        className="text-sm text-muted-foreground"
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          className="cursor-pointer"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditClick(order)}
                        >
                          <IconEdit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClick(order)}
                          className="text-red-600 hover:text-red-700 cursor-pointer"
                        >
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {filteredOrders.length > pageSize && (
          <div className="flex items-center justify-between px-4 py-3 border-t max-md:border-0 max-md:px-0">
            <div className="text-sm text-gray-700 dark:text-gray-300">
              Page {currentPage + 1} sur {totalPages}
              <span className="max-md:hidden"> ({filteredOrders.length} résultat(s))</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={prevPage}
                disabled={currentPage === 0}
              >
                Précédent
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={nextPage}
                disabled={currentPage >= totalPages - 1}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </div>

      {selectedOrder && (
        <>
          <OrderStatusDialog
            isOpen={isStatusDialogOpen}
            onClose={() => {
              setIsStatusDialogOpen(false);
              setSelectedOrder(null);
            }}
            orderId={selectedOrder.id}
            currentStatus={selectedOrder.status}
            deliveryMethod={selectedOrder.deliveryMethod}
            orderNumber={selectedOrder.orderNumber}
            onStatusUpdate={handleStatusUpdate}
          />

          <OrderEditSheet
            isOpen={isEditSheetOpen}
            onClose={() => {
              setIsEditSheetOpen(false);
              setSelectedOrder(null);
            }}
            order={selectedOrder}
            onOrderUpdate={handleOrderUpdate}
          />

          <OrderDeleteDialog
            isOpen={isDeleteDialogOpen}
            onClose={() => {
              setIsDeleteDialogOpen(false);
              setSelectedOrder(null);
            }}
            order={selectedOrder}
            onOrderDeleted={handleOrderDeleted}
          />
        </>
      )}
    </>
  );
}

// Étiquette du mode de vente (sur place / main à main / colis), en couleur pour la repérer vite.
const DELIVERY_STYLE: Record<string, { className: string; Icon: typeof IconCheck }> = {
  "on-site": { className: "bg-violet-100 text-violet-800", Icon: IconBuildingStore },
  "hand-delivery": { className: "bg-sky-100 text-sky-800", Icon: IconWalk },
  parcel: { className: "bg-neutral-900 text-white", Icon: IconTruckDelivery },
};

function DeliveryBadge({ method }: { method?: string | null }) {
  const kind = deliveryKind(method);
  const label = deliveryLabel(method);
  if (!kind || !label) return null;
  const { className, Icon } = DELIVERY_STYLE[kind];
  return (
    <span className={`mb-1.5 inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-sm font-bold ${className}`}>
      <Icon className="size-4" />
      {label}
    </span>
  );
}

/**
 * Bouton rapide d'une commande, selon son mode de vente :
 * - Colis : « Marquer comme expédiée » (dernier statut) ;
 * - Livraison (en main propre) : « Marquer comme livrée » ;
 * - Vente sur place : « Marquer comme vendue » (la cliente est repartie avec) ;
 * - sans mode : « Marquer comme livrée ».
 * Rien une fois la commande livrée ou annulée.
 */
function nextQuickAction(order: Order): {
  status: OrderStatus;
  label: string;
  className: string;
  Icon: typeof IconCheck;
} | null {
  if (order.status === "DELIVERED" || order.status === "CANCELLED") return null;
  const kind = deliveryKind(order.deliveryMethod);
  // Même couleur que l'étiquette du mode de vente (en plein) : violet, bleu ou noir.
  // Colis : « Expédiée » est le dernier statut, plus de bouton ensuite.
  if (kind === "parcel") {
    return order.status === "SHIPPED"
      ? null
      : { status: "SHIPPED", label: "Marquer comme expédiée", className: "bg-neutral-900", Icon: IconTruckDelivery };
  }
  if (kind === "on-site") {
    return { status: "DELIVERED", label: "Marquer comme vendue", className: "bg-violet-600", Icon: IconCheck };
  }
  if (kind === "hand-delivery") {
    return { status: "DELIVERED", label: "Marquer comme livrée", className: "bg-sky-600", Icon: IconCheck };
  }
  return { status: "DELIVERED", label: "Marquer comme livrée", className: "bg-green-600", Icon: IconCheck };
}

// Couleur de la bande à gauche des cartes : même teinte que l'étiquette du mode de vente.
const DELIVERY_STRIPE: Record<string, string> = {
  "on-site": "bg-violet-500",
  "hand-delivery": "bg-sky-500",
  parcel: "bg-neutral-900",
  none: "bg-neutral-200",
};
