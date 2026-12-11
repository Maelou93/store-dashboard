import { getSession } from "@/lib/auth-server";
import { RouteSheet } from "@/components/mobile/route-sheet";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { EditCollectionForm } from "@app/(dashboard)/collections/[collectionId]/edit-collection-form";
import { redirect } from "next/navigation";

// Collection ouverte depuis la liste : bottom sheet au lieu d'une page.
export default async function Page(props: { params: Promise<{ collectionId: string }> }) {
  if (!(await getSession())) redirect("/connexion");
  const { collectionId } = await props.params;
  const collection = await prisma.collection.findUnique({ where: { id: collectionId } });
  return (
    <RouteSheet title={collection ? collection.nom : "Collection introuvable"}>
      {collection ? (
        <EditCollectionForm collection={collection} />
      ) : (
        <p className="py-10 text-center text-neutral-500">Collection introuvable</p>
      )}
    </RouteSheet>
  );
}
