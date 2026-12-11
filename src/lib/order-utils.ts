import { OrderStatus, StatusConfig } from "@/types/order";
import {
  IconCheck,
  IconClock,
  IconPackage,
  IconTruck,
  IconX,
} from "@tabler/icons-react";

// Configuration des statuts avec leurs propriétés d'affichage
export const STATUS_CONFIG: Record<OrderStatus, StatusConfig> = {
  PENDING: {
    label: "En attente",
    variant: "secondary",
    icon: IconClock,
    color: "text-orange-600",
    description: "La commande est en attente de confirmation",
  },
  CONFIRMED: {
    label: "Payée",
    variant: "default",
    icon: IconCheck,
    color: "text-blue-600",
    description: "La commande a été confirmée",
  },
  PROCESSING: {
    label: "En préparation",
    variant: "secondary",
    icon: IconPackage,
    color: "text-purple-600",
    description: "La commande est en cours de préparation",
  },
  SHIPPED: {
    label: "Expédiée",
    variant: "default",
    icon: IconTruck,
    color: "text-blue-600",
    description: "La commande a été expédiée",
  },
  DELIVERED: {
    label: "Livrée",
    variant: "default",
    icon: IconCheck,
    color: "text-green-600",
    description: "La commande a été livrée",
  },
  CANCELLED: {
    label: "Annulée",
    variant: "destructive",
    icon: IconX,
    color: "text-red-600",
    description: "La commande a été annulée",
  },
};

// Helper pour obtenir la configuration d'un statut
export function getStatusConfig(status: OrderStatus): StatusConfig {
  return STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
}

// Helper pour vérifier si un statut est valide
export function isValidOrderStatus(status: string): status is OrderStatus {
  return Object.keys(STATUS_CONFIG).includes(status);
}

// Helper pour générer un numéro de commande unique
export function generateOrderNumber(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${timestamp}-${random}`;
}

// Helper pour formater le montant en euros
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)}€`;
}

// Helper pour formater la date de commande
export function formatOrderDate(date: Date): string {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Helper pour obtenir la couleur du statut pour les statistiques
export function getStatusColor(status: OrderStatus): string {
  switch (status) {
    case "PENDING":
      return "text-orange-600";
    case "CONFIRMED":
      return "text-blue-600";
    case "PROCESSING":
      return "text-purple-600";
    case "SHIPPED":
      return "text-blue-600";
    case "DELIVERED":
      return "text-green-600";
    case "CANCELLED":
      return "text-red-600";
    default:
      return "text-gray-600";
  }
}

// Ordre de tri des statuts pour l'affichage
export const STATUS_ORDER: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

// ─── Mode de vente / livraison ───────────────────────────────────────────────
// Valeurs du dashboard : "on-site", "hand-delivery", "parcel".
// Le site enregistre aussi des valeurs plus précises (ex. "parcel-france-relais").
export type DeliveryKind = "on-site" | "hand-delivery" | "parcel";

export const DELIVERY_KINDS: { value: DeliveryKind; label: string; hint: string }[] = [
  { value: "on-site", label: "Vente sur place", hint: "À Aulnay" },
  { value: "hand-delivery", label: "Livraison", hint: "En Île-de-France" },
  { value: "parcel", label: "Colis", hint: "Envoi par la poste / relais" },
];

/**
 * Famille du mode de livraison (y compris les valeurs détaillées du site).
 * Sur le site : « hand-delivery-aulnay » = vente sur place (Aulnay),
 * « hand-delivery-idf » = livraison (le reste de l'Île-de-France).
 */
export function deliveryKind(method?: string | null): DeliveryKind | null {
  if (!method) return null;
  if (method === "on-site" || method === "hand-delivery-aulnay") return "on-site";
  if (method.startsWith("hand-delivery")) return "hand-delivery";
  if (method.startsWith("parcel")) return "parcel";
  return null;
}

/** Libellé lisible du mode de livraison. */
export function deliveryLabel(method?: string | null): string | null {
  if (!method) return null;
  const detailed: Record<string, string> = {
    "hand-delivery-aulnay": "Vente sur place",
    "hand-delivery-idf": "Livraison",
    "parcel-france-relais": "Colis · relais",
    "parcel-france-home": "Colis · domicile",
  };
  if (detailed[method]) return detailed[method];
  const kind = deliveryKind(method);
  return kind ? DELIVERY_KINDS.find((k) => k.value === kind)!.label : method;
}

// ─── Statuts selon le mode de vente ──────────────────────────────────────────
// Colis : En attente → Payée → Expédiée (dernier statut)
// Livraison (main à main) : En attente → Payée → Livrée
// Vente sur place : En attente → Payée → Vendue (= statut « DELIVERED » en base)
// + Annulée partout. « En préparation » n'est plus proposé (reste affiché si une commande l'a déjà).
export function statusOptionsFor(method?: string | null, current?: OrderStatus): OrderStatus[] {
  const kind = deliveryKind(method);
  const list: OrderStatus[] =
    kind === "parcel"
      ? ["PENDING", "CONFIRMED", "SHIPPED", "CANCELLED"]
      : kind === "hand-delivery" || kind === "on-site"
        ? ["PENDING", "CONFIRMED", "DELIVERED", "CANCELLED"]
        : ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];
  if (current && !list.includes(current)) {
    return STATUS_ORDER.filter((s) => list.includes(s) || s === current);
  }
  return list;
}

/** Libellé du statut, adapté au mode de vente (ex. « Vendue » pour une vente sur place). */
export function statusLabel(status: OrderStatus, method?: string | null): string {
  if (status === "DELIVERED" && deliveryKind(method) === "on-site") return "Vendue";
  return getStatusConfig(status).label;
}

export function statusDescription(status: OrderStatus, method?: string | null): string {
  if (status === "DELIVERED" && deliveryKind(method) === "on-site") return "La cliente est repartie avec l'article";
  return getStatusConfig(status).description;
}
