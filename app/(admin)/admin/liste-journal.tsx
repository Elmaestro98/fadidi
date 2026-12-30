import { useTranslations } from "next-intl";
import { lireChangements } from "@/lib/admin/changements";
import type { EntreeJournal } from "@/lib/admin/lecture";
import { formaterMoment } from "@/lib/format";

/** Lignes du journal d'audit (F-64) : qui a fait quoi, où et quand. */
export function ListeJournal({ entrees, detail = false }: { entrees: EntreeJournal[]; detail?: boolean }) {
  const t = useTranslations("journal");
  if (entrees.length === 0) return <p className="text-texte-doux">{t("vide")}</p>;
  return (
    <ul className="flex flex-col divide-y divide-ligne">
      {entrees.map((e) => {
        const cle = `actions.${e.action}` as Parameters<typeof t.has>[0];
        const changements = detail ? lireChangements(e.avant, e.apres) : [];
        return (
          <li key={e.id} className="flex flex-col gap-1 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              {/* Une action ajoutée plus tard sans texte s'affiche sous son nom technique. */}
              <p className="font-semibold">{t.has(cle) ? t(cle as Parameters<typeof t>[0]) : e.action}</p>
              <p className="text-petit text-texte-doux">{formaterMoment(e.createdAt)}</p>
            </div>
            <p className="text-petit text-texte-doux">
              {e.restaurant?.nom ?? t("global")} · {e.auteur?.nom || t("systeme")}
            </p>
            {changements.length > 0 && (
              <details>
                <summary className="btn btn-ghost list-none">{t("detail")}</summary>
                <dl className="mt-1 flex flex-col gap-1 rounded-box bg-base-200 p-4 text-petit">
                  {changements.map((c) => (
                    <div key={c.cle} className="flex flex-wrap gap-x-2">
                      <dt className="text-texte-doux">{c.cle}</dt>
                      <dd className="min-w-0 break-all">{c.avant === null ? c.apres : t("change", { avant: c.avant, apres: c.apres ?? t("rien") })}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
