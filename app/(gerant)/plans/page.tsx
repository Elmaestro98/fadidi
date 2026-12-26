import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { StatutAbonnement, type Formule } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerEquipe } from "@/lib/auth/espaces";
import { formaterDate, formaterFcfa } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { archiverFormule } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("formules") };
}

/** Formules du restaurant (F-41) : celles en vente, puis celles retirées. */
export default async function FormulesPage() {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("formules");
  const tPages = await getTranslations("pages");

  const formules = await db.formule.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ archiveeLe: { sort: "desc", nulls: "first" } }, { prixFcfa: "asc" }],
  });
  // Abonnés actifs par famille : une nouvelle version garde les clients des versions précédentes.
  const actifsParFamille = new Map(
    (
      await db.abonnement.groupBy({ by: ["formuleId"], where: { restaurantId: restaurant.id, statut: StatutAbonnement.ACTIF }, _count: true })
    ).map((g) => [g.formuleId, g._count]),
  );
  const actifs = (familleId: string) =>
    formules.filter((f) => f.familleId === familleId).reduce((somme, f) => somme + (actifsParFamille.get(f.id) ?? 0), 0);
  const enVente = formules.filter((f) => f.archiveeLe === null);
  const archivees = formules.filter((f) => f.archiveeLe !== null);

  const details = (f: Formule) =>
    [
      f.nombreRepas === null ? t("resume.illimite") : t("resume.repas", { n: f.nombreRepas }),
      t("resume.validite", { n: f.dureeJours }),
      new Intl.ListFormat("fr").format(f.creneaux.map((c, i) => (i === 0 ? t(`creneaux.${c}`) : t(`creneaux.${c}`).toLowerCase()))),
    ].join(" · ");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-titre">{tPages("formules")}</h1>
          <p className="text-texte-doux">{t("sousTitre", { n: enVente.length })}</p>
        </div>
        <Bouton href="/plans/new">
          <Plus aria-hidden size={20} />
          {t("nouvelle")}
        </Bouton>
      </header>

      {enVente.length === 0 ? (
        <Carte>
          <p className="text-texte-doux">{t("vide")}</p>
        </Carte>
      ) : (
        <ul className="grid gap-4 bureau:grid-cols-2 xl:grid-cols-3">
          {enVente.map((f) => (
            <Carte key={f.id} as="li" className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-sous-titre">{f.nom}</h2>
                <Badge ton={f.type === "DUREE" ? "ambre" : "neutre"}>{t(`types.${f.type}`)}</Badge>
              </div>
              <p className="font-titre text-titre font-semibold tabular-nums">{formaterFcfa(f.prixFcfa)}</p>
              <div className="flex flex-col gap-1 text-petit text-texte-doux">
                <p>{details(f)}</p>
                <p>{t("resume.maxParJour", { n: f.maxParJour })}</p>
                <p className="font-semibold text-base-content">{t("resume.abonnes", { n: actifs(f.familleId) })}</p>
                {f.version > 1 && <p>{t("resume.version", { n: f.version })}</p>}
              </div>
              <div className="mt-auto flex flex-wrap items-start gap-2">
                <Bouton href={`/plans/${f.id}/edit`} variante="secondaire">
                  {t("modifier")}
                </Bouton>
                {/* Confirmation en deux temps, sans fenêtre surgissante. */}
                <details className="group">
                  <summary className="btn btn-ghost list-none">{t("retirer")}</summary>
                  <form action={archiverFormule.bind(null, f.id)} className="mt-2 flex flex-col gap-2">
                    <p className="text-petit text-texte-doux">{t("retirerAide")}</p>
                    <Bouton type="submit" variante="danger">
                      {t("retirerConfirmer")}
                    </Bouton>
                  </form>
                </details>
              </div>
            </Carte>
          ))}
        </ul>
      )}

      {archivees.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sous-titre">{t("archivees")}</h2>
          <Carte as="div" ton="attenue">
            <ul className="flex flex-col divide-y divide-ligne">
              {archivees.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-semibold">{f.nom}</span>
                    <span className="text-texte-doux"> · {t("resume.version", { n: f.version })} · {formaterFcfa(f.prixFcfa)}</span>
                  </span>
                  <span className="text-petit text-texte-doux">{t("archiveeLe", { date: formaterDate(f.archiveeLe!) })}</span>
                </li>
              ))}
            </ul>
          </Carte>
        </section>
      )}
    </div>
  );
}
