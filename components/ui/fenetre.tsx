"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";

type FenetreProps = {
  titre: string;
  /** Plus large sur ordinateur : pour une grille de photos. */
  large?: boolean;
  onFermer: () => void;
  children: React.ReactNode;
};

/**
 * Fenêtre posée sur la page : en bas de l'écran sur téléphone, au centre sur ordinateur. Elle s'ouvre dès qu'elle
 * est affichée ; la croix, la touche Échap et un appui à côté appellent `onFermer`, qui doit la retirer.
 */
export function Fenetre({ titre, large = false, onFermer, children }: FenetreProps) {
  const t = useTranslations("ui");
  const fenetre = useRef<HTMLDialogElement>(null);
  const idTitre = useId();
  useEffect(() => {
    if (!fenetre.current?.open) fenetre.current?.showModal();
  }, []);

  return (
    <dialog ref={fenetre} aria-labelledby={idTitre} onClose={onFermer} className="modal modal-bottom bureau:modal-middle">
      <div className={`modal-box flex flex-col gap-4 bg-surface text-left text-base-content ${large ? "bureau:max-w-4xl" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <h2 id={idTitre} className="min-w-0 self-center text-sous-titre break-words whitespace-normal">
            {titre}
          </h2>
          <button type="button" aria-label={t("fermer")} onClick={() => fenetre.current?.close()} className="btn btn-ghost btn-square shrink-0">
            <X aria-hidden size={20} />
          </button>
        </div>
        {children}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button tabIndex={-1} aria-hidden>
          {t("fermer")}
        </button>
      </form>
    </dialog>
  );
}

/** Bouton qui ouvre une fenêtre d'exemple (catalogue /design). */
export function ExempleFenetre({ label, texte }: { label: string; texte: string }) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        {label}
      </Bouton>
      {ouverte && (
        <Fenetre titre={label} onFermer={() => setOuverte(false)}>
          <p>{texte}</p>
        </Fenetre>
      )}
    </>
  );
}
