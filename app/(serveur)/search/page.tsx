import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { formaterJour } from "@/lib/format";
import { chercherClients } from "@/lib/scan/clients";
import { formaterTelephone } from "@/lib/telephone";
import { Carte } from "@/components/ui/carte";
import { Pastille } from "@/components/ui/pastille";
import { ValiderRepas } from "./valider-repas";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("recherche") };
}

const saisie = z.string().trim().max(80).catch("");

type Abonnement = NonNullable<Awaited<ReturnType<typeof chercherClients>>["clients"][number]["abonnement"]>;

/** Client sans téléphone : le chercher et valider son repas à la main (F-25, maquette serveur/04). */
export default async function RecherchePage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { restaurant } = await exigerEquipe("serveur");
  const t = await getTranslations("rechercheServeur");
  const q = saisie.parse((await searchParams).q);
  const { total, clients } = await chercherClients(restaurant.id, q);

  function etat(a: Abonnement | null) {
    if (!a) return t("aucunAbonnement");
    if (a.statut === "EXPIRE") return t("expire", { date: formaterJour(a.dateFin) });
    if (a.statut === "EPUISE") return t("epuise");
    if (a.statut === "EN_PAUSE") return t("enPause", { date: formaterJour(a.pauses[0].dateFin) });
    if (a.repasRestants === null) return t("illimite");
    return t(a.statut === "A_VENIR" ? "suivant" : "reste", { n: a.repasRestants, total: a.nombreRepas ?? 0 });
  }

  return (
    <main className="flex min-h-dvh flex-col gap-4 px-4 pt-5 pb-5">
      <header className="flex items-center gap-3">
        <Link href="/scanner" aria-label={t("retour")} className="flex size-12 shrink-0 items-center justify-center rounded-field bg-surface">
          <ArrowLeft aria-hidden size={22} />
        </Link>
        <h1 className="text-titre">{t("titre")}</h1>
      </header>

      <search>
        <form action="/search" className="flex gap-2">
          <input
            type="search"
            name="q"
            defaultValue={q}
            key={q}
            aria-label={t("champ")}
            placeholder={t("champ")}
            maxLength={80}
            autoComplete="off"
            className="input min-w-0 flex-1 border-texte-doux bg-surface text-corps"
          />
          <button type="submit" aria-label={t("chercher")} className="btn btn-primary btn-square">
            <Search aria-hidden size={20} />
          </button>
        </form>
      </search>

      <p role="status" className="text-petit text-texte-doux">
        {q ? t("trouves", { n: total }) : t(clients.length > 0 ? "recents" : "aucunRecent")}
        {total > clients.length && q ? ` ${t("precisez", { n: clients.length })}` : ""}
      </p>

      <ul className="flex flex-1 flex-col gap-2.5">
        {clients.map((c) => {
          const possible = c.abonnement?.statut === "ACTIF" || c.abonnement?.statut === "A_VENIR";
          return (
            <Carte key={c.id} as="li" className="flex flex-wrap items-center justify-between gap-3">
              <Pastille nom={c.nom} photo={c.photo} grande />
              <div className="min-w-0 flex-1">
                <p className="font-titre text-sous-titre font-semibold break-words">{c.nom}</p>
                {c.telephone && <p className="text-petit text-texte-doux">{formaterTelephone(c.telephone)}</p>}
                <p className={`font-semibold ${possible ? "" : "text-error"}`}>{etat(c.abonnement)}</p>
              </div>
              {possible && <ValiderRepas clientId={c.id} nom={c.nom} cle={randomUUID()} />}
            </Carte>
          );
        })}
      </ul>

      <p className="text-petit text-texte-doux">{t("trace")}</p>
    </main>
  );
}
