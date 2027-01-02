import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { resteRemboursable, valeurRestante } from "@/lib/abonnements/annulation-validation";
import { lireDemandesPause } from "@/lib/abonnements/demandes-pause";
import { actionPause, pauseDuJour } from "@/lib/abonnements/pause-regles";
import { resteAPayer } from "@/lib/abonnements/reste";
import { abonnementCourant, estCorrigeable, statutReel } from "@/lib/abonnements/statut";
import { exigerEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterDate, formaterFcfa, formaterMoment } from "@/lib/format";
import { formaterTelephone } from "@/lib/telephone";
import { Ambiance } from "@/components/ui/ambiance";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { CompteurRepas } from "@/components/ui/compteur-repas";
import { Message } from "@/components/ui/message";
import { Pastille } from "@/components/ui/pastille";
import { photosActives } from "@/lib/photos/stockage";
import { EnvoyerLien } from "../../envoyer-lien";
import { RepondrePause } from "../../repondre-pause";
import { PhotoClient } from "../../photo-client";
import { AnnulerAbonnement } from "./annuler-abonnement";
import { EncaisserReste } from "./encaisser-reste";
import { FormulaireNumeros, TelephonePerdu } from "./connexion-client";
import { FinirPause, MettreEnPause } from "./pause-abonnement";
import { FormulaireCorrection } from "./formulaire-correction";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("abonnes") };
}

const NB_REPAS = 30;
const TONS = { ACTIF: "succes", EPUISE: "ambre", EXPIRE: "erreur", ANNULE: "neutre", A_VENIR: "neutre", EN_PAUSE: "ambre" } as const;

/** Fiche client : abonnements, repas, paiements, corrections (F-44), et correction de compteur (F-45). */
export default async function FicheClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const { id } = await params;
  const t = await getTranslations("abonnes");
  const tPause = await getTranslations("pause");

  // Le client doit appartenir au restaurant de la session, et chaque liste est filtrée par ce restaurant :
  // une personne cliente de deux restaurants ne montre à chacun que ce qui le concerne (règle absolue 1).
  const membre = await db.membre.findFirst({
    where: { utilisateurId: id, restaurantId: restaurant.id, role: Role.CLIENT },
    select: { createdAt: true, actif: true, photoCle: true, utilisateur: { select: { nom: true, telephone: true, telephone2: true } } },
  });
  if (!membre) notFound();
  const client = membre.utilisateur;
  const duClient = { restaurantId: restaurant.id, abonnement: { clientId: id } };

  const [abonnements, repas, paiements, corrections] = await Promise.all([
    db.abonnement.findMany({ where: { restaurantId: restaurant.id, clientId: id }, orderBy: { createdAt: "desc" }, include: { venduPar: { select: { nom: true } }, pauses: { where: { annuleeLe: null }, orderBy: { dateDebut: "asc" } } } }),
    db.repas.findMany({
      where: { restaurantId: restaurant.id, clientId: id },
      orderBy: { dateHeure: "desc" },
      take: NB_REPAS,
      select: { id: true, dateHeure: true, creneau: true, mode: true, serveur: { select: { nom: true } }, corrections: { select: { id: true }, take: 1 } },
    }),
    db.paiement.findMany({ where: duClient, orderBy: { payeLe: "desc" }, include: { encaissePar: { select: { nom: true } }, abonnement: { select: { nomFormule: true } } } }),
    db.correction.findMany({ where: duClient, orderBy: { createdAt: "desc" }, include: { auteur: { select: { nom: true } }, abonnement: { select: { nomFormule: true } } } }),
  ]);
  const demande = abonnements.some((a) => statutReel(a) === "ACTIF") ? (await lireDemandesPause(restaurant.id)).get(id) : undefined;
  const courant = abonnementCourant(abonnements);
  const auj = aujourdhui();
  const pauseCourante = courant && pauseDuJour(courant.pauses, auj);
  const restes = new Map(abonnements.map((a) => [a.id, resteAPayer(a, paiements.filter((p) => p.abonnementId === a.id))]));
  const du = [...restes.values()].reduce((n, r) => n + r, 0);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/subscribers" className="flex min-h-11 items-center gap-2 self-start font-semibold">
        <ArrowLeft aria-hidden size={20} />
        {t("fiche.retour")}
      </Link>
      {!membre.actif && <Message>{t("fiche.retire")}</Message>}

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_2fr]">
        <Ambiance nom="marque" as="section" className="flex flex-col gap-6 rounded-bloc p-5 bureau:p-6">
          <div className="flex items-center gap-4">
            <Pastille nom={client.nom} photo={membre.photoCle} ton="ambre" grande />
            <div className="min-w-0">
              <h1 className="text-titre break-words">{client.nom}</h1>
              {[client.telephone, client.telephone2].filter((n) => n !== null).map((n) => (
                <p key={n}>{formaterTelephone(n)}</p>
              ))}
            </div>
          </div>
          {du > 0 && (
            <p className="flex flex-wrap justify-between gap-x-4 rounded-box bg-accent p-4 font-semibold text-accent-content">
              <span>{t("fiche.reste")}</span>
              <span className="tabular-nums">{formaterFcfa(du)}</span>
            </p>
          )}
          {courant && (
            <>
              {courant.repasRestants !== null && courant.nombreRepas !== null ? (
                <CompteurRepas restants={courant.repasRestants} total={courant.nombreRepas} />
              ) : (
                <p className="font-titre text-sous-titre font-semibold text-accent">{t("fiche.illimite")}</p>
              )}
              <dl className="flex flex-col gap-2.5">
                {[
                  [t("fiche.statut"), t(`statuts.${statutReel(courant)}`)],
                  ...(statutReel(courant) === "A_VENIR" ? [[t("fiche.debut"), formaterDate(courant.dateDebut)]] : []),
                  ...(pauseCourante ? [[tPause("jusquau"), formaterDate(pauseCourante.dateFin)]] : []),
                  [t("fiche.fin"), formaterDate(courant.dateFin)],
                  [t("fiche.dernierRepas"), repas.length > 0 ? formaterMoment(repas[0].dateHeure) : t("fiche.jamais")],
                ].map(([libelle, valeur]) => (
                  <div key={libelle} className="flex justify-between gap-4">
                    <dt>{libelle}</dt>
                    <dd className="text-right font-semibold">{valeur}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <div className="flex flex-col gap-2">
            <Bouton href={`/subscriptions/new?client=${id}`}>{t(courant ? "fiche.renouveler" : "fiche.vendre")}</Bouton>
            {courant && (
              <Bouton href={`/subscriptions/${courant.id}/connect`} variante="discret">
                {t("fiche.connecter")}
              </Bouton>
            )}
          </div>
          <p className="text-petit">{t("fiche.clientDepuis", { date: formaterDate(membre.createdAt) })}</p>
        </Ambiance>

        <div className="flex min-w-0 flex-col gap-5">
          {demande && !demande.refusee && (
            <Carte grande as="section" className="flex flex-col gap-3">
              <div>
                <h2 className="text-sous-titre">{tPause("demande.recue")}</h2>
                <p>{tPause("ligne", { debut: formaterDate(demande.dateDebut), fin: formaterDate(demande.dateFin), motif: tPause(`motifs.${demande.motif}`) })}</p>
                <p className="text-petit text-texte-doux">{tPause("demande.aide")}</p>
              </div>
              <RepondrePause clientId={id} nom={client.nom} />
            </Carte>
          )}
          <Section titre={t("fiche.abonnements")} vide={abonnements.length === 0 ? t("fiche.aucunAbonnement") : null}>
            {abonnements.map((a) => {
              const statut = statutReel(a);
              const paye = resteRemboursable(paiements.filter((p) => p.abonnementId === a.id));
              const valeur = valeurRestante(a, paye);
              const reste = restes.get(a.id) ?? 0;
              return (
                <li key={a.id} className="flex flex-col gap-2 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sous-titre">{a.nomFormule}</h3>
                    <span className="flex flex-wrap gap-2">
                      {a.repris && <Badge>{t("fiche.repris")}</Badge>}
                      <Badge ton={TONS[statut]}>{t(`statuts.${statut}`)}</Badge>
                    </span>
                  </div>
                  <p className="text-texte-doux">{t("fiche.du", { debut: formaterDate(a.dateDebut), fin: formaterDate(a.dateFin) })}</p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-petit">
                    <dt className="text-texte-doux">{t("colonnes.restants")}</dt>
                    <dd className="font-semibold tabular-nums">{a.repasRestants === null ? t("illimite") : `${a.repasRestants} / ${a.nombreRepas}`}</dd>
                    <dt className="text-texte-doux">{t("fiche.prix")}</dt>
                    <dd className="font-semibold tabular-nums">{formaterFcfa(a.prixFcfa)}</dd>
                    {reste > 0 && (
                      <>
                        <dt className="text-texte-doux">{t("fiche.reste")}</dt>
                        <dd className="font-semibold tabular-nums">{formaterFcfa(reste)}</dd>
                      </>
                    )}
                    <dt className="text-texte-doux">{t(a.repris ? "fiche.reprisPar" : "fiche.vendu")}</dt>
                    <dd>{a.venduPar.nom}</dd>
                  </dl>
                  {a.pauses.map((p) => {
                    const action = statut === "ANNULE" || statut === "EXPIRE" ? null : actionPause(p, auj);
                    return (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-base-100 px-3 py-2">
                        <p className="text-petit">{tPause("ligne", { debut: formaterDate(p.dateDebut), fin: formaterDate(p.dateFin), motif: tPause(`motifs.${p.motif}`) })}</p>
                        {action && <FinirPause pauseId={p.id} action={action} />}
                      </div>
                    );
                  })}
                  {a.annuleLe && a.motifAnnulation && <p className="text-petit">{t("fiche.annulation", { date: formaterDate(a.annuleLe), motif: a.motifAnnulation })}</p>}
                  {reste > 0 && <EncaisserReste cle={randomUUID()} abonnementId={a.id} formule={a.nomFormule} reste={reste} resteAffiche={formaterFcfa(reste)} />}
                  {estCorrigeable(a) && <FormulaireCorrection abonnementId={a.id} cle={randomUUID()} />}
                  {statut === "ACTIF" && !a.pauses.some((p) => p.dateFin >= auj) && <MettreEnPause abonnementId={a.id} formule={a.nomFormule} aujourdhui={ecrireJour(auj)} />}
                  {(statut === "ACTIF" || statut === "EN_PAUSE" || statut === "A_VENIR") && (
                    <AnnulerAbonnement
                      abonnementId={a.id}
                      formule={a.nomFormule}
                      paye={paye > 0 ? formaterFcfa(paye) : null}
                      valeur={valeur !== null && a.repasRestants !== null ? { repas: a.repasRestants, montant: formaterFcfa(valeur) } : null}
                    />
                  )}
                </li>
              );
            })}
          </Section>

          {photosActives() && membre.actif && (
            <Carte grande as="section" className="flex flex-col gap-3">
              <h2 className="text-sous-titre">{t("fiche.photo")}</h2>
              <PhotoClient clientId={id} nom={client.nom} photo={membre.photoCle} />
            </Carte>
          )}

          <Carte grande as="section" className="flex flex-col gap-2">
            <h2 className="text-sous-titre">{t("fiche.connexion")}</h2>
            {membre.actif && client.telephone && <EnvoyerLien clientId={id} nom={client.nom} telephone={formaterTelephone(client.telephone)} telephone2={client.telephone2 && formaterTelephone(client.telephone2)} />}
            <FormulaireNumeros clientId={id} telephone={client.telephone ? formaterTelephone(client.telephone) : ""} telephone2={client.telephone2 ? formaterTelephone(client.telephone2) : ""} />
            <TelephonePerdu clientId={id} nom={client.nom} />
          </Carte>

          <Section titre={t("fiche.corrections")} vide={corrections.length === 0 ? t("fiche.aucuneCorrection") : null}>
            {corrections.map((c) => (
              <Ligne
                key={c.id}
                titre={c.motif}
                detail={`${c.abonnement.nomFormule} · ${formaterMoment(c.createdAt)} · ${t("fiche.par", { nom: c.auteur.nom })}`}
                valeur={`${c.variation > 0 ? "+" : "−"} ${t("fiche.variation", { n: Math.abs(c.variation) })}`}
              />
            ))}
          </Section>

          <Section titre={t("fiche.paiements")} vide={paiements.length === 0 ? t("fiche.aucunPaiement") : null}>
            {paiements.map((p) => {
              const rembourse = p.nature === "REMBOURSEMENT";
              return (
                <Ligne
                  key={p.id}
                  titre={rembourse ? `${t("fiche.remboursement")} · ${p.abonnement.nomFormule}` : p.abonnement.nomFormule}
                  detail={[t(`fiche.moyens.${p.moyen}`), p.reference, formaterMoment(p.payeLe), t("fiche.par", { nom: p.encaissePar.nom })].filter(Boolean).join(" · ")}
                  valeur={`${rembourse ? "− " : ""}${formaterFcfa(p.montantFcfa)}`}
                />
              );
            })}
          </Section>

          <Section titre={t("fiche.repas")} vide={repas.length === 0 ? t("fiche.aucunRepas") : null} aide={repas.length === NB_REPAS ? t("fiche.limite", { n: NB_REPAS }) : undefined}>
            {repas.map((x) => (
              <Ligne
                key={x.id}
                titre={formaterMoment(x.dateHeure)}
                detail={t("fiche.repasLigne", { serveur: x.serveur.nom }) + (x.mode === "MANUEL" ? ` · ${t("fiche.manuel")}` : "") + (x.corrections.length > 0 ? ` · ${t("fiche.repasAnnule")}` : "")}
                valeur={t(`fiche.creneaux.${x.creneau}`)}
              />
            ))}
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ titre, vide, aide, children }: { titre: string; vide: string | null; aide?: string; children: React.ReactNode }) {
  return (
    <Carte grande as="section">
      <h2 className="text-sous-titre">{titre}</h2>
      {aide && <p className="text-petit text-texte-doux">{aide}</p>}
      {vide ? <p className="mt-2 text-texte-doux">{vide}</p> : <ul className="flex flex-col divide-y divide-ligne">{children}</ul>}
    </Carte>
  );
}

function Ligne({ titre, detail, valeur }: { titre: string; detail: string; valeur: string }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <span className="min-w-0">
        <span className="block font-semibold break-words">{titre}</span>
        <span className="block text-petit text-texte-doux">{detail}</span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{valeur}</span>
    </li>
  );
}
