import { getSession } from "@/lib/auth-server";
import { redirect } from "next/navigation";
import StockApp from "./stock-app";

export default async function StockPage() {
  const session = await getSession();
  if (!session) redirect("/connexion?next=/stock");

  return <StockApp />;
}
