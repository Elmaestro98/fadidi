"use client";

import { useState } from "react";
import { FileSpreadsheet, FileText, HandPlatter, Users, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";

type Type = "repas" | "encaissements" | "abonnes";
type Format = "pdf" | "excel";
export type Periode = { cle: "mois" | "moisDernier" | "semaine"; debut: string; fin: string };

const TYPES = [
  { type: "repas", Icone: HandPlatter },
  { type: "encaissements", Icone: Wallet },
  { type: "abonnes", Icone: Users },
] as const;
const ERREURS = ["acces", "periode", "vide", "trop"] as const;

/** Choix du contenu, de la période et du format, puis téléchargement (F-48). */
export function FormulaireExport({ periodes, aujourdhui }: { periodes: Periode[]; aujourdhui: string }) {
  const t = useTranslations("exports");
  const [type, setType] = useState<Type>("repas");
  const [dates, setDates] = useState({ debut: periodes[0].debut, fin: periodes[0].fin });
  const [enCours, setEnCours] = useState<Format | null>(null);
  const [retour, setRetour] = useState<{ ok: boolean; texte: string } | null>(null);

  async function telecharger(format: Format) {
    setEnCours(format);
    setRetour(null);
    try {
      const reponse = await fetch("/api/exports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, format, ...dates }) });
      if (!reponse.ok) {
        const { erreur } = (await reponse.json().catch(() => ({}))) as { erreur?: string };
        setRetour({ ok: false, texte: t(`erreurs.${ERREURS.find((e) => e === erreur) ?? "serveur"}`) });
        return;
      }
      const nom = /filename="([^"]+)"/.exec(reponse.headers.get("Content-Disposition") ?? "")?.[1] ?? `fadidi-${type}`;
      const adresse = URL.createObjectURL(await reponse.blob());
      const lien = document.createElement("a");
      lien.href = adresse;
      lien.download = nom;
      document.body.append(lien);
      lien.click();
      lien.remove();
      // Laisse au navigateur le temps de lire le fichier avant de le libérer.
      setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
      setRetour({ ok: true, texte: t("pret", { nom }) });
    } catch {
      setRetour({ ok: false, texte: t("erreurs.reseau") });
    } finally {
      setEnCours(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="grid animate-apparaitre gap-4 bureau:grid-cols-3">
        <legend className="mb-3 text-sous-titre font-semibold">{t("quoi")}</legend>
        {TYPES.map(({ type: valeur, Icone }) => (
          <label
            key={valeur}
            className={`flex cursor-pointer flex-col gap-3 rounded-bloc p-5 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 ${type === valeur ? "bg-primary text-primary-content" : "bg-surface hover:bg-base-200"}`}
          >
            <span className="flex items-center justify-between">
              <Icone aria-hidden size={24} />
              <input type="radio" name="type" value={valeur} checked={type === valeur} onChange={() => setType(valeur)} className="radio border-current" />
            </span>
            <span>
              <span className="block font-titre text-sous-titre font-semibold">{t(`types.${valeur}.titre`)}</span>
              <span className="block text-petit">{t(`types.${valeur}.aide`)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {type !== "abonnes" && (
        <Carte grande as="section" className="flex animate-apparaitre flex-col gap-4">
          <h2 className="text-sous-titre">{t("periode")}</h2>
          <div className="flex flex-wrap gap-2">
            {periodes.map((p) => {
              const choisie = p.debut === dates.debut && p.fin === dates.fin;
              return (
                <button
                  key={p.cle}
                  type="button"
                  aria-pressed={choisie}
                  onClick={() => setDates({ debut: p.debut, fin: p.fin })}
                  className={`min-h-11 cursor-pointer rounded-field px-4 font-titre font-semibold transition-colors ${choisie ? "bg-primary text-primary-content" : "bg-base-200 hover:bg-base-300"}`}
                >
                  {t(`periodes.${p.cle}`)}
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ nom="debut" type="date" label={t("debut")} value={dates.debut} max={dates.fin} onChange={(e) => setDates((d) => ({ ...d, debut: e.target.value }))} />
            <Champ nom="fin" type="date" label={t("fin")} value={dates.fin} min={dates.debut} max={aujourdhui} onChange={(e) => setDates((d) => ({ ...d, fin: e.target.value }))} />
          </div>
        </Carte>
      )}

      <Carte grande as="section" className="flex animate-apparaitre flex-col gap-4 [animation-delay:80ms]">
        <TitreSection icone={<FileText size={20} />} titre={t("telecharger")} aide={t("formats")} />
        <div role="status">{retour && <Message ton={retour.ok ? "succes" : "erreur"}>{retour.texte}</Message>}</div>
        <div className="flex flex-wrap gap-3">
          <Bouton taille="grand" chargement={enCours === "excel"} disabled={enCours !== null} onClick={() => void telecharger("excel")}>
            <FileSpreadsheet aria-hidden size={22} />
            {t("excel")}
          </Bouton>
          <Bouton taille="grand" variante="secondaire" chargement={enCours === "pdf"} disabled={enCours !== null} onClick={() => void telecharger("pdf")}>
            <FileText aria-hidden size={22} />
            {t("pdf")}
          </Bouton>
        </div>
        <p className="text-petit text-texte-doux">{t("confidentiel")}</p>
      </Carte>
    </div>
  );
}
