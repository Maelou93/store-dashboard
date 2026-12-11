import { getSession } from "@/lib/auth-server";
import { RouteSheet } from "@/components/mobile/route-sheet";
import { AddCollectionForm } from "@app/(dashboard)/collections/ajouter/add-collection-form";
import { redirect } from "next/navigation";

// /collections/ajouter ouvert depuis la liste : bottom sheet au lieu d'une page.
export default async function Page() {
  if (!(await getSession())) redirect("/connexion");
  return (
    <RouteSheet title="Nouvelle collection">
      <AddCollectionForm />
    </RouteSheet>
  );
}
