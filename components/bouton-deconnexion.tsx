"use client";

import { LogOut } from "lucide-react";
import { SignOutButton } from "@clerk/nextjs";

/** Bouton « Se déconnecter » ; Clerk ferme la session puis renvoie vers l'accueil. */
export function BoutonDeconnexion({ label, className = "btn btn-ghost" }: { label: string; className?: string }) {
  return (
    <SignOutButton>
      <button type="button" className={className}>
        <LogOut aria-hidden size={18} />
        {label}
      </button>
    </SignOutButton>
  );
}
