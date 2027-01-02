"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { demanderLien } from "@/lib/auth/demandes-lien";
import { telephoneSenegal } from "@/lib/telephone";

/** « Recevoir mon lien » (F-13). Même réponse, aussi vite, que le numéro soit connu ou non : rien n'est révélé. */
export async function recevoirLien(telephone: unknown): Promise<"envoyee" | "numero"> {
  const lecture = z.string().max(30).pipe(telephoneSenegal).safeParse(telephone);
  if (!lecture.success) return "numero";
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  after(() => demanderLien(lecture.data, ip).catch((erreur: unknown) => console.error("Demande de lien impossible", erreur instanceof Error ? erreur.name : "inconnue")));
  return "envoyee";
}
