import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { exigerEquipe } from "@/lib/auth/espaces";
import { Message } from "@/components/ui/message";
import { FormulaireFormule } from "../../formulaire-formule";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("formules") };
}

export default async function ModifierFormulePage({ params }: { params: Promise<{ id: string }> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const { id } = await params;
  const t = await getTranslations("formules");

  // L'id de l'adresse ne sert qu'à choisir parmi les formules DU restaurant de la session (règle absolue 1).
  const formule = await db.formule.findFirst({
    where: { id, restaurantId: restaurant.id, archiveeLe: null },
    include: { _count: { select: { abonnements: true } } },
  });
  if (!formule) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titre">{t("titreModifier", { nom: formule.nom })}</h1>
      {formule._count.abonnements > 0 && (
        <div className="max-w-xl">
          <Message>{t("versionAvertissement", { n: formule._count.abonnements })}</Message>
        </div>
      )}
      <FormulaireFormule
        id={formule.id}
        valeurs={{
          nom: formule.nom,
          type: formule.type,
          prixFcfa: formule.prixFcfa,
          nombreRepas: formule.nombreRepas,
          dureeJours: formule.dureeJours,
          maxParJour: formule.maxParJour,
          creneaux: formule.creneaux,
        }}
      />
    </div>
  );
}
