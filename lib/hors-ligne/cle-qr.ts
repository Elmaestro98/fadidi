/*
 * Clé des QR du client, gardée dans IndexedDB pour ouvrir « Mon QR » sans réseau (F-03). C'est une clé que le
 * navigateur sait utiliser mais ne laisse pas relire. Un téléphone bloqué est toujours refusé au scan.
 * Écrit sans Dexie, pour ne pas alourdir l'espace client.
 */
export type CleQr = { utilisateurId: string; appareilId: string; cle: CryptoKey; /** Écart entre l'heure du serveur et celle du téléphone. */ decalage: number };

const BASE = "fadidi-qr";
const TABLE = "cles";

function attendre<T>(demande: IDBRequest<T>): Promise<T> {
  return new Promise((resoudre, rejeter) => {
    demande.onsuccess = () => resoudre(demande.result);
    demande.onerror = () => rejeter(demande.error);
  });
}

async function avecTable<T>(mode: IDBTransactionMode, faire: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const ouverture = indexedDB.open(BASE, 1);
  ouverture.onupgradeneeded = () => ouverture.result.createObjectStore(TABLE, { keyPath: "utilisateurId" });
  const base = await attendre(ouverture);
  try {
    return await attendre(faire(base.transaction(TABLE, mode).objectStore(TABLE)));
  } finally {
    base.close();
  }
}

export const lireCle = (utilisateurId: string): Promise<CleQr | undefined> => avecTable("readonly", (t) => t.get(utilisateurId) as IDBRequest<CleQr | undefined>);
export const garderCle = (cle: CleQr) => avecTable("readwrite", (t) => t.put(cle));
export const effacerCles = () => avecTable("readwrite", (t) => t.clear());
