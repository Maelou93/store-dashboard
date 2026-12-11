"use client";

import { IconTrash } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Drawer as DrawerPrimitive } from "vaul";

// Bouton « Supprimer le produit » en bas de la fiche produit, avec confirmation en bottom sheet.
// inSheet : la fiche est elle-même un bottom sheet (ouverte depuis la liste) → confirmation imbriquée,
// et après suppression on referme la fiche pour revenir à la liste.
export function DeleteProductButton({
  productId,
  productName,
  inSheet = false,
}: {
  productId: string;
  productName: string;
  inSheet?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/produits/${encodeURIComponent(productId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        let message = "Erreur lors de la suppression du produit";
        try {
          const data = await res.json();
          message = data.error || data.message || message;
        } catch {
          // réponse sans JSON
        }
        throw new Error(message);
      }
      toast.success("Produit supprimé");
      setOpen(false);
      if (inSheet) {
        router.back();
        setTimeout(() => router.refresh(), 300);
      } else {
        router.push("/produits");
        router.refresh();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur lors de la suppression du produit");
      setDeleting(false);
    }
  };

  const Root = inSheet ? DrawerPrimitive.NestedRoot : DrawerPrimitive.Root;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-red-600 shadow-sm active:scale-[0.99] active:bg-red-50"
      >
        <IconTrash className="size-5" />
        Supprimer le produit
      </button>

      <Root open={open} onOpenChange={(o) => !deleting && setOpen(o)} repositionInputs={false}>
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <DrawerPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-xl flex-col rounded-t-3xl bg-white px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),20px)] text-neutral-900 outline-none"
          >
            <div className="mx-auto mb-4 h-1.5 w-10 shrink-0 rounded-full bg-neutral-300" />
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-red-50 text-red-600">
              <IconTrash className="size-7" />
            </div>
            <DrawerPrimitive.Title className="mt-3 text-center text-lg font-bold">
              Supprimer ce produit ?
            </DrawerPrimitive.Title>
            <p className="mt-1 text-center text-sm text-neutral-500">
              « {productName.trim()} » sera supprimé définitivement, avec ses tailles et son stock.
            </p>
            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="h-12 w-full rounded-xl bg-red-600 font-semibold text-white active:scale-[0.99] disabled:opacity-60"
              >
                {deleting ? "Suppression…" : "Supprimer"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={deleting}
                className="h-12 w-full rounded-xl bg-neutral-100 font-semibold active:scale-[0.99]"
              >
                Annuler
              </button>
            </div>
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Portal>
      </Root>
    </>
  );
}
