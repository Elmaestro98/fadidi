/** Notifications côté téléphone. « indisponible » : navigateur trop ancien, iPhone sans installation, ou service worker absent (npm run dev). */
export type EtatPush = "indisponible" | "refuse" | "inactif" | "actif";

const ATTENTE_MS = 5_000;

/** Service worker prêt, ou null s'il n'arrive pas : sans lui, aucune notification possible. */
async function lireServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return null;
  return Promise.race([navigator.serviceWorker.ready, new Promise<null>((finir) => setTimeout(() => finir(null), ATTENTE_MS))]);
}

const lireAbonnement = async () => (await (await lireServiceWorker())?.pushManager.getSubscription()) ?? null;

export async function lireEtatPush(): Promise<{ etat: EtatPush; abonnement: PushSubscriptionJSON | null }> {
  const sw = await lireServiceWorker();
  if (!sw) return { etat: "indisponible", abonnement: null };
  if (Notification.permission === "denied") return { etat: "refuse", abonnement: null };
  const abonnement = await sw.pushManager.getSubscription();
  return { etat: abonnement ? "actif" : "inactif", abonnement: abonnement?.toJSON() ?? null };
}

function decoderCle(cle: string): Uint8Array<ArrayBuffer> {
  const texte = atob(cle.replace(/-/g, "+").replace(/_/g, "/"));
  const octets = new Uint8Array(texte.length);
  for (let i = 0; i < texte.length; i++) octets[i] = texte.charCodeAt(i);
  return octets;
}

/** Demande l'autorisation, puis abonne ce téléphone. Null si la personne refuse. À appeler depuis un appui sur un bouton. */
export async function abonnerPush(clePublique: string): Promise<PushSubscriptionJSON | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const sw = await lireServiceWorker();
  if (!sw) return null;
  // Un ancien abonnement fait avec une autre clé bloquerait le nouveau.
  await (await sw.pushManager.getSubscription())?.unsubscribe();
  return (await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decoderCle(clePublique) })).toJSON();
}

/** Ce téléphone ne reçoit plus rien. Renvoie son ancienne adresse d'envoi. */
export async function desabonnerPush(): Promise<string | null> {
  const abonnement = await lireAbonnement();
  await abonnement?.unsubscribe();
  return abonnement?.endpoint ?? null;
}
