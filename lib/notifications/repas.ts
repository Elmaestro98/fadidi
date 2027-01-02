import "server-only";
import { getTranslations } from "next-intl/server";
import { envoyer } from "@/lib/notifications/envoi";
import { nuanceRepas } from "@/lib/notifications/regles";

/** « Repas validé, il vous reste 12 repas » : le client sait tout de suite si un repas est décompté sans lui. */
export async function notifierRepas(clientId: string, restaurant: { nom: string; slug: string }, restants: number | null) {
  const t = await getTranslations("notifications.repas");
  await envoyer([
    {
      utilisateurId: clientId,
      message: {
        titre: t("titre", { restaurant: restaurant.nom }),
        corps: t(nuanceRepas(restants), { n: restants ?? 0 }),
        page: `/home?restaurant=${encodeURIComponent(restaurant.slug)}`,
        sujet: `repas:${restaurant.slug}`,
      },
    },
  ]);
}
