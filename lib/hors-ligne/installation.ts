/** Événement d'Android et de Chrome, absent des types standard : le navigateur propose d'installer le site. */
type Proposition = Event & { prompt(): Promise<unknown> };

/** « bouton » : installation en un clic ; « iphone » et « menu » : à faire à la main ; « aucune » : déjà installée. */
export type Installation = "inconnue" | "aucune" | "bouton" | "iphone" | "menu";

const PLUS_TARD = "fadidi-installer-plus-tard";
const PAUSE_MS = 30 * 24 * 60 * 60_000;

let proposition: Proposition | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

/** À appeler tôt : le navigateur n'envoie sa proposition qu'une fois par page. */
export function ecouterInstallation() {
  const recevoir = (e: Event) => {
    e.preventDefault();
    proposition = e as Proposition;
    prevenir();
  };
  const terminer = () => {
    proposition = null;
    prevenir();
  };
  window.addEventListener("beforeinstallprompt", recevoir);
  window.addEventListener("appinstalled", terminer);
  return () => {
    window.removeEventListener("beforeinstallprompt", recevoir);
    window.removeEventListener("appinstalled", terminer);
  };
}

export function suivreInstallation(prevenu: () => void) {
  abonnes.add(prevenu);
  return () => void abonnes.delete(prevenu);
}

export function lireInstallation(): Installation {
  const appareil = navigator as Navigator & { standalone?: boolean };
  if (appareil.standalone || window.matchMedia("(display-mode: standalone)").matches) return "aucune";
  if (proposition) return "bouton";
  // Un iPad se présente comme un Mac, mais avec un écran tactile.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return "iphone";
  return "menu";
}

export async function installer() {
  const p = proposition;
  proposition = null;
  await p?.prompt();
  prevenir();
}

export function estRemiseAPlusTard(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(PLUS_TARD) ?? 0) < PAUSE_MS;
  } catch {
    return false;
  }
}

export function remettreAPlusTard() {
  try {
    localStorage.setItem(PLUS_TARD, String(Date.now()));
  } catch {
    // Stockage bloqué : l'invitation reviendra à la prochaine visite.
  }
  prevenir();
}
