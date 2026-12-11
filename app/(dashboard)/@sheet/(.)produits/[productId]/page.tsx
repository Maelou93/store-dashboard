import { getSession } from "@/lib/auth-server";
import { RouteSheet } from "@/components/mobile/route-sheet";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { EditProductForm } from "@app/(dashboard)/produits/[productId]/edit-product-form";
import { DeleteProductButton } from "@app/(dashboard)/produits/[productId]/delete-product-button";
import { redirect } from "next/navigation";

// Fiche produit ouverte depuis la liste : bottom sheet au lieu d'une page.
export default async function Page(props: { params: Promise<{ productId: string }> }) {
  if (!(await getSession())) redirect("/connexion");
  const { productId } = await props.params;
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { collections: { include: { collection: true } }, variants: true },
  });
  return (
    <RouteSheet title={product ? product.nom : "Produit introuvable"}>
      {product ? (
        <>
          <EditProductForm product={product} />
          {/* Supprimer, en bas de la fiche */}
          <DeleteProductButton productId={product.id} productName={product.nom} inSheet />
        </>
      ) : (
        <p className="py-10 text-center text-neutral-500">Produit introuvable</p>
      )}
    </RouteSheet>
  );
}
