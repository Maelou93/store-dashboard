// Ajuste le stock d'une variante : +delta / -delta, ou valeur exacte (set).
// Atomique en base, jamais sous zéro. Renvoie la nouvelle quantité.

import { getSession } from "@/lib/auth-server";
import { nodePrisma as prisma } from "@/lib/prisma/node-client";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

const schema = z.union([
  z.object({ variantId: z.string().min(1), delta: z.number().int().min(-10000).max(10000) }),
  z.object({ variantId: z.string().min(1), set: z.number().int().min(0).max(100000) }),
]);

export async function POST(req: NextRequest) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }
  const body = parsed.data;

  const rows =
    "delta" in body
      ? await prisma.$queryRaw<{ quantity: number }[]>`
          UPDATE "product_variant"
          SET "quantity" = GREATEST("quantity" + ${body.delta}, 0), "updatedAt" = now()
          WHERE "id" = ${body.variantId}
          RETURNING "quantity"`
      : await prisma.$queryRaw<{ quantity: number }[]>`
          UPDATE "product_variant"
          SET "quantity" = ${body.set}, "updatedAt" = now()
          WHERE "id" = ${body.variantId}
          RETURNING "quantity"`;

  if (rows.length === 0) {
    return NextResponse.json({ error: "Variante introuvable" }, { status: 404 });
  }
  return NextResponse.json({ quantity: Number(rows[0].quantity) });
}
