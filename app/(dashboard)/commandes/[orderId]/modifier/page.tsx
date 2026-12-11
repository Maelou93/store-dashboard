import { getSession } from "@/lib/auth-server";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { SiteHeader } from "@app/(dashboard)/site-header";
import AddOrderForm from "@app/(dashboard)/commandes/ajouter/add-order-form";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

// Modifier une commande : même vue que « Nouvelle commande », pré-remplie.
export default async function Page(props: { params: Promise<{ orderId: string }> }) {
  if (!(await getSession())) redirect("/connexion");
  const { orderId } = await props.params;
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) notFound();

  return (
    <>
      <SiteHeader title="Modifier la commande" backHref="/commandes" />
      <div className="px-4 py-4 lg:px-6">
        <p className="mx-auto mb-4 max-w-2xl text-sm text-neutral-500">#{order.orderNumber}</p>
        <AddOrderForm
          order={{
            id: order.id,
            orderNumber: order.orderNumber,
            customerName: order.customerName,
            customerPhone: order.customerPhone,
            customerEmail: order.customerEmail,
            customerStreet: order.customerStreet,
            customerPostalCode: order.customerPostalCode,
            customerCity: order.customerCity,
            notes: order.notes,
            discountType: order.discountType,
            discountValue: order.discountValue,
            totalAmount: order.totalAmount,
            deliveryMethod: order.deliveryMethod,
            items: order.items.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              nom: i.nom,
              prix: i.prix,
              quantite: i.quantite,
              taille: i.taille,
              couleur: i.couleur,
              image: i.image,
            })),
          }}
        />
      </div>
    </>
  );
}
