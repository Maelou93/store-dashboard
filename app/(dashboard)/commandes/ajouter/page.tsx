import { getSession } from "@/lib/auth-server";
import { SiteHeader } from "@app/(dashboard)/site-header";
import { redirect } from "next/navigation";
import AddOrderForm from "./add-order-form";

export default async function Page() {
  const session = await getSession();
  if (!session) {
    redirect("/connexion");
  }
  return (
    <>
      <SiteHeader title="Nouvelle commande" backHref="/commandes" />
      <div className="px-4 py-4 lg:px-6">
        <AddOrderForm />
      </div>
    </>
  );
}
