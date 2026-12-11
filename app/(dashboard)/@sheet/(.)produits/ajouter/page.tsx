import { getSession } from "@/lib/auth-server";
import { RouteSheet } from "@/components/mobile/route-sheet";
import { AddProductForm } from "@app/(dashboard)/produits/ajouter/add-product-form";
import { redirect } from "next/navigation";

// /produits/ajouter ouvert depuis la liste : bottom sheet au lieu d'une page.
export default async function Page() {
  if (!(await getSession())) redirect("/connexion");
  return (
    <RouteSheet title="Nouveau produit">
      <AddProductForm />
    </RouteSheet>
  );
}
