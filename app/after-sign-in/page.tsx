import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { destinationApresConnexion } from "@/lib/auth/espaces";
import { getUtilisateur } from "@/lib/auth/session";
import { marquerJetonUtilise } from "@/lib/auth/jetons";
import { ChoisirRestaurant } from "./choisir-restaurant";

export const dynamic = "force-dynamic";

/** Aiguillage après toute connexion : chacun arrive dans l'espace de son rôle. */
export default async function ApresConnexionPage({ searchParams }: { searchParams: Promise<{ via?: string }> }) {
  const { via } = await searchParams;

  // Connexion par QR ou lien : on note le jeton comme utilisé (écran du gérant, F-54).
  // L'utilisateur vient de la session ; « via » ne sert qu'à savoir s'il faut regarder.
  if (via === "token") {
    const utilisateur = await getUtilisateur();
    if (utilisateur) await marquerJetonUtilise(utilisateur.id, (await headers()).get("user-agent"));
  }

  const destination = await destinationApresConnexion();
  if (destination.type === "page") redirect(destination.href);
  if (destination.type === "refus") redirect("/access-denied");

  const t = await getTranslations("connexion");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <ChoisirRestaurant
        textes={{ titre: t("choisirRestaurant"), activation: t("activation"), aucun: t("aucunRestaurant") }}
      />
    </main>
  );
}
