import "server-only";
import { randomUUID } from "node:crypto";
import { AwsClient } from "aws4fetch";
import { z } from "zod";
import { estJpeg, NOM_PHOTO, TAILLE_MAX, type DossierPhotos } from "@/lib/photos/regles";

/*
 * Photos des plats et des clients chez Cloudflare R2 (compatible S3). Le stockage reste privé : elles passent par
 * app/photos/[nom] (plats) et app/api/client-photos/[nom] (clients, après vérification de la personne). Les réglages sont vérifiés ici et non dans lib/env.ts : sans eux, seules les photos manquent.
 */
const reglages = z.object({
  // L'adresse affichée par Cloudflare finit parfois par le nom du bucket : on ne garde que le serveur.
  S3_ENDPOINT: z.url({ protocol: /^https$/ }).transform((v) => new URL(v).origin),
  S3_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
});

const DELAI_MS = 15_000;

/** Null tant que les quatre variables S3_… ne sont pas remplies correctement. */
function ouvrir() {
  const lecture = reglages.safeParse(process.env);
  if (!lecture.success) return null;
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID: accessKeyId, S3_SECRET_ACCESS_KEY: secretAccessKey } = lecture.data;
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 2 });
  const appeler = (dossier: DossierPhotos, nom: string, init: RequestInit = {}) =>
    client.fetch(`${S3_ENDPOINT}/${S3_BUCKET}/${dossier}/${nom}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(DELAI_MS) });
  return appeler;
}

export const photosActives = () => ouvrir() !== null;

/** Range une photo et renvoie son nom, ou null si le fichier n'est pas une photo JPEG acceptable. Lance une erreur si Cloudflare refuse. */
export async function rangerPhoto(dossier: DossierPhotos, fichier: File): Promise<string | null> {
  if (fichier.size === 0 || fichier.size > TAILLE_MAX) return null;
  const octets = new Uint8Array(await fichier.arrayBuffer());
  if (!estJpeg(octets)) return null;
  const appeler = ouvrir();
  if (!appeler) throw new Error("Stockage des photos non réglé");
  const nom = `${randomUUID()}.jpg`;
  const reponse = await appeler(dossier, nom, { method: "PUT", body: octets, headers: { "Content-Type": "image/jpeg" } });
  if (!reponse.ok) throw new Error(`Photo refusée par le stockage (${reponse.status})`);
  return nom;
}

/** Efface une photo remplacée. Un échec est sans gravité : le fichier reste seulement inutile. */
export async function effacerPhoto(dossier: DossierPhotos, nom: string): Promise<void> {
  if (!NOM_PHOTO.test(nom)) return;
  await ouvrir()?.(dossier, nom, { method: "DELETE" }).catch(() => console.error("Ancienne photo non effacée"));
}

export async function lirePhoto(dossier: DossierPhotos, nom: string): Promise<Response | null> {
  return (await ouvrir()?.(dossier, nom)) ?? null;
}
