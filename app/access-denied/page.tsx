import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { getUtilisateur } from "@/lib/auth/session";
import { db } from "@/lib/db";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("accesRefuse") };
}

export default async function AccesRefusePage() {
  const t = await getTranslations();
  const utilisateur = await getUtilisateur();
  // Restaurant suspendu par l'éditeur (F-60) : on dit pourquoi l'accès s'est arrêté.
  const suspendu =
    utilisateur && (await db.membre.findFirst({ where: { utilisateurId: utilisateur.id, actif: true, restaurant: { statut: "SUSPENDU" } }, select: { restaurant: { select: { nom: true } } } }));
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <ShieldX aria-hidden size={48} className="text-error" />
      <h1 className="text-titre">{t("accesRefuse.titre")}</h1>
      <p className="text-texte-doux">{suspendu ? t("accesRefuse.suspendu", { nom: suspendu.restaurant.nom }) : t("accesRefuse.message")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-ghost">
          {t("accesRefuse.retour")}
        </Link>
        <BoutonDeconnexion label={t("compte.deconnexion")} />
      </div>
    </main>
  );
}
