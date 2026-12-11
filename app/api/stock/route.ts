// API de l'app Stock (/stock) : liste des produits avec leur stock par variante,
// et création rapide d'un produit à partir d'une photo.

import { getSession } from "@/lib/auth-server";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { createSlug } from "@/lib/utils";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

const unauthorized = () => NextResponse.json({ error: "Non autorisé" }, { status: 401 });

export async function GET() {
  if (!(await getSession())) return unauthorized();

  const [rows, collections] = await Promise.all([
    prisma.product.findMany({
      select: {
        id: true,
        nom: true,
        prix: true,
        images: true,
        imageReference: true,
        actif: true,
        variants: {
          select: { id: true, taille: true, couleur: true, couleurHex: true, quantity: true },
          orderBy: { createdAt: "asc" },
        },
        collections: { select: { collectionId: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.collection.findMany({
      select: { id: true, nom: true, slug: true, type: true, parentId: true },
      orderBy: { nom: "asc" },
    }),
  ]);

  const products = rows.map(({ collections: links, ...p }) => ({
    ...p,
    collectionIds: links.map((l) => l.collectionId),
  }));

  return NextResponse.json({ products, collections });
}

const quantitySchema = z.number().int().min(0).max(100000);

const createSchema = z.object({
  nom: z.string().trim().min(2, "Nom trop court"),
  prix: z.number().min(0),
  image: z.string().url().optional(),
  /** Une ligne de stock par taille. Vide : une seule ligne sans taille, avec `quantity`. */
  variants: z
    .array(z.object({ taille: z.string().trim().min(1).max(30), quantity: quantitySchema }))
    .max(50)
    .default([]),
  quantity: quantitySchema.default(0),
  collectionIds: z.array(z.string().min(1)).max(20).default([]),
});

export async function POST(req: NextRequest) {
  if (!(await getSession())) return unauthorized();

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }
  const { nom, prix, image, quantity } = parsed.data;

  // Une même taille ne peut apparaître qu'une fois (contrainte unique produit/taille/couleur).
  const byTaille = new Map<string, number>();
  for (const v of parsed.data.variants) byTaille.set(v.taille, v.quantity);
  const variants =
    byTaille.size > 0
      ? [...byTaille].map(([taille, quantity]) => ({ taille, quantity }))
      : [{ taille: null, quantity }];

  // Slug unique : on ajoute un suffixe court si le nom existe déjà.
  let slug = createSlug(nom);
  if (await prisma.product.findFirst({ where: { slug }, select: { id: true } })) {
    slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const product = await prisma.product.create({
    data: {
      nom,
      slug,
      prix,
      images: image ? [image] : [],
      actif: true,
      variants: { create: variants },
      collections: {
        create: [...new Set(parsed.data.collectionIds)].map((collectionId) => ({
          collection: { connect: { id: collectionId } },
        })),
      },
    },
    select: { id: true },
  });

  return NextResponse.json(product, { status: 201 });
}
