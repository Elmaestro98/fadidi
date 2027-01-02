import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Bouton } from "@/components/ui/bouton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("connexion") };
}

// Connexion de l'équipe (gérant : Google ou email et code ; serveur : Google ou email).
// Les clients se connectent par jeton (/token) ; un client arrivé ici est envoyé vers /connect.
export default async function ConnexionPage() {
  const t = await getTranslations("connexion");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <Logo variante="vert" largeur={160} priority />
      <SignIn routing="path" path="/sign-in" />
      <div className="flex flex-col items-center gap-2 text-center">
        <p>{t("vousEtesClient")}</p>
        <Bouton href="/connect" variante="discret">
          {t("recevoirLien")}
        </Bouton>
      </div>
    </main>
  );
}
