import { CircleCheck, Circle, MessageCircle, NotebookPen, Phone, Rocket } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { FicheRestaurant } from "@/lib/admin/lecture";
import { aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterDate } from "@/lib/format";
import { formaterTelephone } from "@/lib/telephone";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { TitreSection } from "@/components/ui/titre-section";
import { rangerNote } from "../actions";
import { ModifierContact, NouvelleNote } from "../gestion-suivi";

/** Étapes d'un nouveau restaurant jusqu'à son premier repas ; disparaît quand tout est fait. */
export async function Demarrage({ etapes }: { etapes: FicheRestaurant["demarrage"] }) {
  const faites = etapes.filter((e) => e.fait).length;
  if (faites === etapes.length) return null;
  const t = await getTranslations("admin.suivi");
  const prochaine = etapes.find((e) => !e.fait)?.cle;
  return (
    <Carte grande as="section" className="flex animate-apparaitre flex-col gap-5">
      <TitreSection icone={<Rocket size={20} />} titre={t("demarrage")} aide={t("demarrageAide", { faites, total: etapes.length })} />
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {etapes.map(({ cle, fait }) => {
          const Icone = fait ? CircleCheck : Circle;
          return (
            <li key={cle} className={`flex items-start gap-3 rounded-field p-4 ${cle === prochaine ? "bg-accent text-accent-content" : "bg-base-200"}`}>
              <Icone aria-hidden size={20} className="mt-0.5 shrink-0" />
              <span>
                <span className="block font-semibold">{t(`etapes.${cle}`)}</span>
                <span className="text-petit">{t(fait ? "fait" : cle === prochaine ? "prochaine" : "aFaire")}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </Carte>
  );
}

/** Numéro à joindre et notes privées du super-admin. */
export async function ContactEtNotes({ restaurant }: { restaurant: FicheRestaurant }) {
  const t = await getTranslations("admin.suivi");
  const { id, contactNom, contactTelephone: telephone, membres, notes } = restaurant;
  const auj = aujourdhui();
  const ouvertes = notes.filter((n) => n.regleeLe === null);
  const reglees = notes.filter((n) => n.regleeLe !== null);

  const ligne = (n: (typeof notes)[number]) => (
    <li key={n.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <p className="break-words whitespace-pre-line">{n.texte}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-petit text-texte-doux">
          {t("ecriteLe", { date: formaterDate(n.createdAt) })}
          {n.rappelLe && !n.regleeLe && <Badge ton={n.rappelLe <= auj ? "ambre" : "neutre"}>{t("rappelLe", { date: formaterDate(n.rappelLe) })}</Badge>}
        </p>
      </div>
      <form action={rangerNote.bind(null, id, n.id, n.regleeLe === null)}>
        <Bouton type="submit" variante="discret">
          {t(n.regleeLe ? "rouvrir" : "regler")}
        </Bouton>
      </form>
    </li>
  );

  return (
    <div className="grid animate-apparaitre items-start gap-5 bureau:grid-cols-2">
      <Carte grande as="section" className="flex min-w-0 flex-col gap-4">
        <TitreSection icone={<Phone size={20} />} titre={t("contact")} aide={t("contactAide")} />
        {telephone ? (
          <>
            <div>
              {contactNom && <p className="font-semibold break-words">{contactNom}</p>}
              <p className="font-titre text-sous-titre tabular-nums">{formaterTelephone(telephone)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* Pas de WhatsApp sur un numéro fixe (33). */}
              {!telephone.startsWith("+22133") && (
                <a href={`https://wa.me/${telephone.slice(1)}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  <MessageCircle aria-hidden size={18} />
                  {t("whatsapp")}
                </a>
              )}
              <a href={`tel:${telephone}`} className="btn btn-ghost">
                <Phone aria-hidden size={18} />
                {t("appeler")}
              </a>
            </div>
          </>
        ) : (
          <p className="text-texte-doux">{t("sansContact")}</p>
        )}
        <div>
          <ModifierContact restaurantId={id} nom={contactNom ?? membres.at(0)?.utilisateur.nom ?? ""} telephone={telephone ? formaterTelephone(telephone) : ""} />
        </div>
      </Carte>

      <Carte grande as="section" className="flex min-w-0 flex-col gap-4">
        <TitreSection icone={<NotebookPen size={20} />} titre={t("notes")} aide={t("notesAide")} />
        <div>
          <NouvelleNote restaurantId={id} aujourdhui={ecrireJour(auj)} />
        </div>
        {ouvertes.length === 0 ? <p className="text-texte-doux">{t("aucuneNote")}</p> : <ul className="flex flex-col divide-y divide-ligne">{ouvertes.map(ligne)}</ul>}
        {reglees.length > 0 && (
          <details>
            <summary className="btn btn-ghost list-none">{t("reglees", { n: reglees.length })}</summary>
            <ul className="flex flex-col divide-y divide-ligne">{reglees.map(ligne)}</ul>
          </details>
        )}
      </Carte>
    </div>
  );
}
