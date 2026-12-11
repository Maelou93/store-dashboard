import { requireSession } from "@/lib/auth-server";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { createSlug } from "@/lib/utils";
import { Collection } from "@/types/product";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

const variantSchema = z.object({
  taille: z.string().optional(),
  couleur: z.string().optional(),
  couleurHex: z.string().optional(),
  prix: z
    .string()
    .optional()
    .transform((val) => (val ? parseFloat(val) : undefined)),
  quantity: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val) : 0)),
  stockZeroEnabled: z.boolean().optional().default(false),
  sku: z.string().optional(),
});

const productSchema = z.object({
  nom: z.string().min(3),
  description: z.string().optional().default(""),
  prix: z.string().transform((val) => parseFloat(val)),
  prixReduit: z
    .string()
    .optional()
    .transform((val) => (val ? parseFloat(val) : undefined)),
  actif: z.boolean(),
  collections: z.array(z.string()),
  images: z.array(z.string()),
  // Photo de réception (dashboard uniquement). null = retirer la photo.
  imageReference: z.string().nullable().optional(),
  variants: z.array(variantSchema).default([]),
});

export async function POST(
  req: NextRequest,
  {
    params,
  }: {
    params: Promise<{ productId: string }>;
  }
) {
  // Réservé aux utilisateurs connectés au dashboard.
  const denied = await requireSession();
  if (denied) return denied;

  try {
    const { productId } = await params;
    const body = await req.json();
    console.log("Body received:", JSON.stringify(body, null, 2));
    const validatedData = productSchema.parse(body);
    console.log("Validated data:", JSON.stringify(validatedData, null, 2));

    // Récupérer les collections par nom pour obtenir leurs IDs (comme dans route.ts)
    const collections = await prisma.collection.findMany({
      where: {
        nom: {
          in: validatedData.collections,
        },
      },
    });

    // Supprimer les anciennes relations
    await prisma.productCollection.deleteMany({
      where: { productId },
    });

    await prisma.productVariant.deleteMany({
      where: { productId },
    });

    const updatedProduct = await prisma.product.update({
      where: {
        id: productId,
      },
      data: {
        nom: validatedData.nom,
        slug: createSlug(validatedData.nom),
        description: validatedData.description,
        prix: validatedData.prix,
        prixReduit: validatedData.prixReduit || 0,
        actif: validatedData.actif,
        images: validatedData.images,
        // Absent de la requête : on garde la photo actuelle.
        imageReference:
          validatedData.imageReference === undefined
            ? undefined
            : validatedData.imageReference || null,
        collections: {
          create: collections.map((collection: Collection) => ({
            collection: {
              connect: { id: collection.id },
            },
          })),
        },
        variants: {
          create: validatedData.variants.map((variant) => ({
            taille: variant.taille || null,
            couleur: variant.couleur || null,
            couleurHex: variant.couleurHex || null,
            prix: variant.prix,
            quantity: variant.quantity ?? 0,
            stockZeroEnabled: variant.stockZeroEnabled ?? false,
            sku: variant.sku || null,
          })),
        },
      },
      include: {
        variants: true,
        collections: {
          include: {
            collection: true,
          },
        },
      },
    });

    return NextResponse.json(updatedProduct, { status: 200 });
  } catch (error) {
    console.error("Error updating product:", error);
    if (error instanceof z.ZodError) {
      console.error("Zod validation errors:", JSON.stringify(error.issues, null, 2));
      return NextResponse.json(
        { error: "Erreur de validation", details: error.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erreur lors de la modification du produit" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  {
    params,
  }: {
    params: Promise<{ productId: string }>;
  }
) {
  // Réservé aux utilisateurs connectés au dashboard.
  const denied = await requireSession();
  if (denied) return denied;

  try {
    const { productId } = await params;
    // Supprimer les variantes associées
    await prisma.productVariant.deleteMany({
      where: { productId },
    });

    // Supprimer les relations avec les collections
    await prisma.productCollection.deleteMany({
      where: { productId },
    });
    // Supprimer le produit
    await prisma.product.delete({
      where: { id: productId },
    });

    return NextResponse.json(
      { message: "Produit supprimé avec succès" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting product:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression du produit" },
      { status: 500 }
    );
  }
}
