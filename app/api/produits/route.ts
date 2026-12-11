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

export async function POST(req: NextRequest) {
  // Réservé aux utilisateurs connectés au dashboard.
  const denied = await requireSession();
  if (denied) return denied;

  try {
    const body = await req.json();
    const validatedData = productSchema.parse(body);

    // Récupérer les collections par nom pour obtenir leurs IDs
    const collections = await prisma.collection.findMany({
      where: {
        nom: {
          in: validatedData.collections,
        },
      },
    });

    const newProduct = await prisma.product.create({
      data: {
        nom: validatedData.nom,
        slug: createSlug(validatedData.nom),
        description: validatedData.description,
        prix: validatedData.prix,
        prixReduit: validatedData.prixReduit,
        actif: validatedData.actif,
        images: validatedData.images,
        imageReference: validatedData.imageReference || null,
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
    });

    return NextResponse.json(newProduct, { status: 201 });
  } catch (error) {
    console.error("Error creating product:", error);
    console.error("Error details:", error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json(
      {
        error: "Erreur lors de la création du produit",
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
