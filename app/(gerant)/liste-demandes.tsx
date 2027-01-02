import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { lireDemandesLien } from "@/lib/auth/demandes-lien";
import { formaterMoment } from "@/lib/format";
import { formaterTelephone } from "@/lib/telephone";
import { EnvoyerLien } from "./envoyer-lien";

/** Clients qui attendent leur lien de connexion (F-13) : tableau de bord et page « Connect ». */
export async function ListeDemandes({ demandes }: { demandes: Awaited<ReturnType<typeof lireDemandesLien>> }) {
  const t = await getTranslations("tableau.liens");
  return (
    <ul className="flex flex-col divide-y divide-ligne">
      {demandes.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span className="min-w-0">
            <Link href={`/subscribers/${c.id}`} className="font-semibold break-words underline-offset-4 hover:underline">
              {c.nom}
            </Link>
            <span className="block text-petit text-texte-doux">{t("quand", { quand: formaterMoment(c.quand) })}</span>
          </span>
          {c.telephone && <EnvoyerLien clientId={c.id} nom={c.nom} telephone={formaterTelephone(c.telephone)} telephone2={c.telephone2 && formaterTelephone(c.telephone2)} />}
        </li>
      ))}
    </ul>
  );
}
