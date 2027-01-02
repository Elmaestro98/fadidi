"use client";

import { useState, useTransition } from "react";
import { Bouton } from "@/components/ui/bouton";

type Props = {
  /** Server Action déjà liée au plat ou au menu ; renvoie un message en cas de refus. */
  action: () => Promise<string | null>;
  label: string;
  /** Libellé complet pour les lecteurs d'écran : « Choisir Yassa poulet ». */
  labelComplet: string;
  /** Message si le téléphone n'a pas de réseau. */
  sansReseau: string;
  discret?: boolean;
};

/** Choisir un plat, ou annuler son choix. */
export function BoutonChoix({ action, label, labelComplet, sansReseau, discret = false }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <>
      <Bouton
        variante={discret ? "discret" : "principal"}
        pleineLargeur
        chargement={enCours}
        aria-label={labelComplet}
        onClick={() => demarrer(async () => setErreur(await action().catch(() => sansReseau)))}
      >
        {label}
      </Bouton>
      {erreur && (
        <p role="alert" className="rounded-field bg-error px-2.5 py-1 text-petit font-semibold text-error-content">
          {erreur}
        </p>
      )}
    </>
  );
}
