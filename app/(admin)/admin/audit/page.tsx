import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { lireJournal } from "@/lib/admin/lecture";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Selection } from "@/components/ui/selection";
import { ListeJournal } from "../liste-journal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("journal") };
}

const parametres = z.object({ restaurant: z.string().max(64).catch(""), page: z.coerce.number().int().min(1).max(10_000).catch(1) });

/** Journal d'audit des actions sensibles (F-64). */
export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigerSuperAdmin();
  const { restaurant, page } = parametres.parse(await searchParams);
  const t = await getTranslations("journal");
  const tPages = await getTranslations("pages");
  const [restaurants, { entrees, suite }] = await Promise.all([
    db.restaurant.findMany({ orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    lireJournal(restaurant || null, page),
  ]);
  const adresse = (n: number) => `/admin/audit?${new URLSearchParams({ ...(restaurant && { restaurant }), page: String(n) })}`;

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("journal")}</h1>
        <p className="text-texte-doux">{t("aide")}</p>
      </header>
      <form action="/admin/audit" className="flex flex-wrap items-end gap-3">
        <Selection
          key={restaurant}
          nom="restaurant"
          label={t("restaurant")}
          defaultValue={restaurant}
          className="min-w-0 flex-1 basis-60 bureau:max-w-sm"
          options={[{ valeur: "", texte: t("tous") }, ...restaurants.map((r) => ({ valeur: r.id, texte: r.nom }))]}
        />
        <Bouton type="submit">{t("filtrer")}</Bouton>
      </form>
      <Carte grande as="section" className="min-w-0 animate-apparaitre">
        <ListeJournal entrees={entrees} detail />
      </Carte>
      {(page > 1 || suite) && (
        <nav aria-label={t("pages")} className="flex flex-wrap gap-3">
          {page > 1 && <Bouton href={adresse(page - 1)} variante="discret">{t("recentes")}</Bouton>}
          {suite && <Bouton href={adresse(page + 1)} variante="discret">{t("anciennes")}</Bouton>}
        </nav>
      )}
    </div>
  );
}
