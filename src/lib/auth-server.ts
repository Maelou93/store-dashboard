import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "./auth"; // path to your Better Auth server instance

export const getSession = async () => {
  const session = await auth.api.getSession({
    headers: await headers(), // you need to pass the headers object.
  });

  return session;
};

export const getUser = async () => {
  const session = await getSession();
  return session?.user;
};

/**
 * Pour les routes API : renvoie une réponse 401 si personne n'est connecté au dashboard,
 * sinon null (la route peut continuer).
 */
export const requireSession = async () => {
  const session = await getSession();
  return session ? null : NextResponse.json({ error: "Non autorisé" }, { status: 401 });
};
