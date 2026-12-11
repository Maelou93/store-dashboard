"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Order, OrderStatus } from "@/types/order";
import { OrdersTable } from "./orders-table";
import { OrdersStats } from "./orders-stats";

interface OrdersDashboardProps {
  initialOrders: Order[];
}

export function OrdersDashboard({ initialOrders }: OrdersDashboardProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);

  // Fonction pour mettre à jour le statut d'une commande
  const handleStatusUpdate = (orderId: string, newStatus: OrderStatus) => {
    setOrders((prevOrders) =>
      prevOrders.map((order) =>
        order.id === orderId ? { ...order, status: newStatus } : order
      )
    );
  };

  // Fonction pour mettre à jour une commande complète
  const handleOrderUpdate = (orderId: string, updatedOrder: Order) => {
    setOrders((prevOrders) =>
      prevOrders.map((order) =>
        order.id === orderId ? updatedOrder : order
      )
    );
  };

  // Fonction pour supprimer une commande
  const handleOrderDeleted = (orderId: string) => {
    setOrders((prevOrders) =>
      prevOrders.filter((order) => order.id !== orderId)
    );
  };

  return (
    <>
      {/* Statistiques dynamiques */}
      <OrdersStats orders={orders} />

      {/* Table des commandes */}
      {/* Sur mobile, pas de cadre autour de la liste : les commandes sont déjà des cartes. */}
      <Card data-flat className="max-md:gap-0 max-md:border-0 max-md:bg-transparent max-md:py-0 max-md:shadow-none">
        <CardHeader className="max-md:hidden">
          <CardTitle>Liste des commandes</CardTitle>
          <CardDescription>
            Gérez toutes les commandes de votre boutique
          </CardDescription>
        </CardHeader>
        <CardContent className="max-md:px-0">
          <OrdersTable
            orders={orders}
            onStatusUpdate={handleStatusUpdate}
            onOrderUpdate={handleOrderUpdate}
            onOrderDeleted={handleOrderDeleted}
          />
        </CardContent>
      </Card>
    </>
  );
}