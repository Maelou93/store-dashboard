import { getSession } from "@/lib/auth-server";
import { RouteSheet } from "@/components/mobile/route-sheet";
import { AddDiscountForm } from "@app/(dashboard)/reductions/ajouter/add-discount-form";
import { redirect } from "next/navigation";

// /reductions/ajouter ouvert depuis la liste : bottom sheet au lieu d'une page.
export default async function Page() {
  if (!(await getSession())) redirect("/connexion");
  return (
    <RouteSheet title="Nouvelle réduction">
      <AddDiscountForm />
    </RouteSheet>
  );
}
