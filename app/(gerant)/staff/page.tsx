import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { formaterTelephone } from "@/lib/telephone";
import { Ambiance } from "@/components/ui/ambiance";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Pastille } from "@/components/ui/pastille";
import { changerRole, retirer } from "./actions";
import { FormulairePersonne } from "./formulaire-personne";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("personnel") };
}

/** Équipe du restaurant : ajouter, connecter, changer de rôle, retirer l'accès (F-46). */
export default async function PersonnelPage() {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("personnel");
  const tPages = await getTranslations("pages");
  const tRoles = await getTranslations("roles");

  const membres = await db.membre.findMany({
    where: { restaurantId: restaurant.id, actif: true, role: { not: Role.CLIENT } },
    select: { id: true, role: true, utilisateurId: true, utilisateur: { select: { nom: true, telephone: true, email: true } } },
    orderBy: [{ role: "desc" }, { createdAt: "asc" }],
  });
  const connexions = await db.jetonConnexion.groupBy({
    by: ["utilisateurId"],
    where: { restaurantId: restaurant.id, utilisateurId: { in: membres.map((m) => m.utilisateurId) }, utiliseLe: { not: null } },
  });
  const connectes = new Set(connexions.map((c) => c.utilisateurId));

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("personnel")}</h1>
        <p className="text-texte-doux">{t("sousTitre")}</p>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Carte grande as="section" className="min-w-0">
          <h2 className="text-sous-titre">{t("equipe")}</h2>
          <ul className="flex flex-col divide-y divide-ligne">
            {membres.map(({ id, role, utilisateurId, utilisateur: { nom, telephone, email } }) => {
              const gerable = role === Role.SERVEUR || role === Role.CUISINE;
              const autreRole = role === Role.SERVEUR ? Role.CUISINE : Role.SERVEUR;
              return (
                <li key={id} className="flex flex-col gap-3 py-4 last:pb-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <Pastille nom={nom} />
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="font-semibold break-words">{nom}</p>
                      <p className="text-petit text-texte-doux">{utilisateurId === utilisateur.id ? t("vous") : telephone ? formaterTelephone(telephone) : t("sansNumero")}</p>
                    </div>
                    {gerable && !connectes.has(utilisateurId) && !email && <Badge ton="ambre">{t("pasConnecte")}</Badge>}
                    <Badge>{tRoles(role)}</Badge>
                  </div>
                  {gerable && (
                    <div className="flex flex-wrap items-start gap-2">
                      <Bouton href={`/staff/${id}/connect`} variante="secondaire">
                        {t("connecter")}
                        <span className="sr-only"> : {nom}</span>
                      </Bouton>
                      <details className="min-w-0 flex-1 basis-60">
                        <summary className="btn btn-ghost list-none">
                          {t("options")}
                          <span className="sr-only"> : {nom}</span>
                        </summary>
                        <div className="mt-3 flex flex-col items-start gap-3 rounded-box bg-base-200 p-4">
                          <form action={changerRole.bind(null, id, autreRole)}>
                            <Bouton type="submit">{t(`changer.${autreRole}`)}</Bouton>
                          </form>
                          <details>
                            <summary className="btn btn-ghost list-none">{t("retirer")}</summary>
                            <form action={retirer.bind(null, id)} className="mt-2 flex flex-col items-start gap-3">
                              <p>{t("retirerAide", { nom })}</p>
                              <Bouton type="submit" variante="danger">
                                {t("retirerConfirmer")}
                              </Bouton>
                            </form>
                          </details>
                        </div>
                      </details>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Carte>
        <Ambiance nom="marque" as="section" className="flex min-w-0 flex-col gap-5 rounded-bloc p-5 bureau:p-6">
          <h2 className="text-titre">{t("ajouter")}</h2>
          <FormulairePersonne />
        </Ambiance>
      </div>
    </div>
  );
}
