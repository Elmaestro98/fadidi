import type { Creneau } from "@prisma/client";
import { ajouterJours } from "@/lib/dates";

/** Calculs de la page publique d'un restaurant : liens et « ouvert maintenant ». Sans base ni réseau. */
export const SOURCES = { image: "IMAGE", lien: "LIEN" } as const;

/** Adresse de la page. `image` : lien posé sur une image du menu, pour compter ces visites à part. */
export const lienPublic = (base: string, slug: string, image = false) => `${base.replace(/\/+$/, "")}/r/${slug}${image ? "?from=image" : ""}`;

/** Le même lien, court à lire : « fadidi.app/r/chez-fatou ». */
export const lienLisible = (lien: string) => lien.replace(/^https?:\/\//, "").replace(/\?.*$/, "");

/** Ouvre WhatsApp avec un message déjà écrit. */
export const lienWhatsapp = (numero: string, texte: string) => `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(texte)}`;

/** Itinéraire vers le restaurant : ouvre l'application de cartes du téléphone. */
export const lienCarte = (lieu: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieu)}`;

type Prix = { prixFcfa: number; nombreRepas: number | null };

/** Prix d'un repas, arrondi au franc. Null pour une formule illimitée ou gratuite. */
export function prixParRepas({ prixFcfa, nombreRepas }: Prix): { montant: number; exact: boolean } | null {
  if (!nombreRepas || prixFcfa === 0) return null;
  return { montant: Math.round(prixFcfa / nombreRepas), exact: prixFcfa % nombreRepas === 0 };
}

/** Formule dont le repas coûte le moins cher ; null s'il n'y a rien à comparer, ou en cas d'égalité. */
export function meilleurPrix(formules: (Prix & { id: string })[]): string | null {
  const comparees = formules.flatMap((f) => (f.nombreRepas && f.prixFcfa > 0 ? [{ id: f.id, prix: f.prixFcfa / f.nombreRepas }] : [])).sort((a, b) => a.prix - b.prix);
  return comparees.length > 1 && comparees[0].prix < comparees[1].prix ? comparees[0].id : null;
}

/** Heures d'un service ; sans `jours`, il est servi tous les jours (Ramadan). */
type Service = { debut: string; fin: string; jours?: number[] } | null;
export type HorairesPublics = Record<Creneau, Service>;

/** Services de ce jour, fermetures retirées, dans l'ordre. */
export function servicesDuJour(horaires: HorairesPublics, jour: Date, fermes: Creneau[]) {
  const numero = jour.getUTCDay() || 7;
  return (["MIDI", "SOIR"] as const).flatMap((creneau) => {
    const s = horaires[creneau];
    return s && !fermes.includes(creneau) && (s.jours?.includes(numero) ?? true) ? [{ creneau, debut: s.debut, fin: s.fin }] : [];
  });
}

export type Ouverture = { etat: "ouvert"; heure: string } | { etat: "bientot"; heure: string } | { etat: "ferme" };

/** Ouvert jusqu'à, ouvre à, ou fermé pour aujourd'hui. L'heure de Dakar est l'heure UTC. */
export function lireOuverture(services: { debut: string; fin: string }[], maintenant: Date): Ouverture {
  const heure = maintenant.toISOString().slice(11, 16);
  const enCours = services.find((s) => s.debut <= heure && heure < s.fin);
  if (enCours) return { etat: "ouvert", heure: enCours.fin };
  const prochain = services.find((s) => s.debut > heure);
  return prochain ? { etat: "bientot", heure: prochain.debut } : { etat: "ferme" };
}

/** Première ouverture après ce jour, dans la semaine qui suit. */
export function prochaineOuverture(horaires: HorairesPublics, jour: Date, fermesLe: (jour: Date) => Creneau[]): { jour: Date; heure: string } | null {
  for (let n = 1; n <= 7; n++) {
    const suivant = ajouterJours(jour, n);
    const premier = servicesDuJour(horaires, suivant, fermesLe(suivant)).at(0);
    if (premier) return { jour: suivant, heure: premier.debut };
  }
  return null;
}
