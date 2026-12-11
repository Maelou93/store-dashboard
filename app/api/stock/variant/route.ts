// Ajoute des lignes de stock (tailles, avec une couleur facultative) à un produit existant.
// Les tailles déjà présentes pour cette couleur sont ignorées.

import { getSession } from "@/lib/auth-server";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

const schema = z.object({
  productId: z.string().min(1),
  /** Liste vide : une ligne sans taille (couleur seule). */
  tailles: z.array(z.string().trim().min(1).max(30)).max(50).default([]),
  couleur: z.string().trim().max(30).optional(),
});

export async function POST(req: NextRequest) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }
  const { productId } = parsed.data;
  const couleur = parsed.data.couleur || null;
  const wanted: (string | null)[] = parsed.data.tailles.length
    ? [...new Set(parsed.data.tailles)]
    : [null];

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) {
    return NextResponse.json({ error: "Produit introuvable" }, { status: 404 });
  }

  const existing = await prisma.productVariant.findMany({
    where: { productId, couleur },
    select: { taille: true },
  });
  const taken = new Set(existing.map((v) => v.taille));
  const toCreate = wanted.filter((t) => !taken.has(t));

  if (toCreate.length === 0) {
    return NextResponse.json({ error: "Ces tailles existent déjà" }, { status: 409 });
  }

  const created = await prisma.$transaction(
    toCreate.map((taille) =>
      prisma.productVariant.create({
        data: { productId, taille, couleur, quantity: 0 },
        select: { id: true, taille: true, couleur: true, couleurHex: true, quantity: true },
      }),
    ),
  );
  return NextResponse.json(created, { status: 201 });
}
