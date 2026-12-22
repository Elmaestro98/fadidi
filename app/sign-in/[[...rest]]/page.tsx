import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("connexion") };
}

// Connexion de l'équipe (gérant : Google ou email et code ; serveur : Google ou email).
// Les clients ne passent pas par ici : ils se connectent par jeton (/token).
export default function ConnexionPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <Logo variante="vert" largeur={160} priority />
      <SignIn routing="path" path="/sign-in" />
    </main>
  );
}
