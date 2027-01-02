"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useClerk, useSignIn } from "@clerk/nextjs";
import { Bouton } from "@/components/ui/bouton";
import { effacerHorsLigne } from "@/lib/hors-ligne/effacer";

type Textes = { enCours: string; invalide: string; invalideAide: string; absent: string; recevoir: string };

/**
 * Consomme le jeton de connexion (sign-in token Clerk, stratégie « ticket ») puis ouvre la session.
 * Le jeton n'est valable qu'une fois : Clerk le refuse s'il a déjà servi ou s'il a expiré.
 */
export function ConnexionParJeton({ textes }: { textes: Textes }) {
  const jeton = useSearchParams().get("t");
  const router = useRouter();
  const { signIn } = useSignIn();
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const [echec, setEchec] = useState(false);
  const lance = useRef(false);

  useEffect(() => {
    if (!jeton || !isLoaded || !signIn || lance.current) return;
    lance.current = true;

    (async () => {
      // Un autre compte est déjà connecté sur ce téléphone : on le ferme, puis on revient sur ce lien.
      if (isSignedIn) {
        await effacerHorsLigne();
        await clerk.signOut({ redirectUrl: window.location.href });
        // La page n'est pas rechargée : on autorise une nouvelle tentative, qui partira dès que
        // la session sera fermée (isSignedIn passe à false et relance l'effet).
        lance.current = false;
        return;
      }

      // On lit uniquement les erreurs renvoyées : l'objet signIn tenu par le composant peut être périmé
      // juste après l'appel (son statut n'est pas encore à jour).
      const ticket = await signIn.ticket({ ticket: jeton });
      const resultat = ticket.error
        ? ticket
        : await signIn.finalize({
            navigate: async ({ decorateUrl }) => {
              const url = decorateUrl("/after-sign-in?via=token");
              if (url.startsWith("http")) window.location.href = url;
              else router.replace(url);
            },
          });
      if (resultat.error) {
        if (process.env.NODE_ENV === "development") console.error("Connexion par jeton refusée", resultat.error);
        setEchec(true);
      }
    })().catch((erreur: unknown) => {
      if (process.env.NODE_ENV === "development") console.error("Connexion par jeton impossible", erreur);
      setEchec(true);
    });
  }, [jeton, isLoaded, isSignedIn, signIn, clerk, router]);

  if (!jeton) return <p role="alert">{textes.absent}</p>;
  if (echec) {
    return (
      <div role="alert" className="flex max-w-sm flex-col items-center gap-3">
        <p className="font-titre text-sous-titre font-semibold">{textes.invalide}</p>
        <p className="text-texte-doux">{textes.invalideAide}</p>
        <Bouton href="/connect">{textes.recevoir}</Bouton>
      </div>
    );
  }
  return <p aria-live="polite">{textes.enCours}</p>;
}
