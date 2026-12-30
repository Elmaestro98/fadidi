"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { useClerk } from "@clerk/nextjs";
import { effacerHorsLigne } from "@/lib/hors-ligne/effacer";

/** Bouton « Se déconnecter » : efface les pages gardées dans le téléphone, ferme la session, puis va à l'accueil. */
export function BoutonDeconnexion({ label, className = "btn btn-ghost" }: { label: string; className?: string }) {
  const { signOut } = useClerk();
  const [enCours, setEnCours] = useState(false);
  async function deconnecter() {
    setEnCours(true);
    await effacerHorsLigne();
    await signOut({ redirectUrl: "/" }).catch(() => setEnCours(false));
  }
  return (
    <button type="button" className={className} disabled={enCours} aria-busy={enCours || undefined} onClick={() => void deconnecter()}>
      <LogOut aria-hidden size={18} />
      {label}
    </button>
  );
}
