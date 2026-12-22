import { Ambiance } from "@/components/ui/ambiance";

type EcranVideProps = {
  titre: string;
  message: string;
  /** Fond vert nuit, pour le scanner et la cuisine. */
  sombre?: boolean;
};

/** Écran provisoire des lots 1 à 8 : titre de la page et lot qui la construira. */
export function EcranVide({ titre, message, sombre = false }: EcranVideProps) {
  const contenu = (
    <>
      <h1 className="text-titre">{titre}</h1>
      <p className="mt-2 text-texte-doux">{message}</p>
    </>
  );
  if (!sombre) return <section>{contenu}</section>;
  return (
    <Ambiance nom="nuit" as="section" className="min-h-dvh p-6">
      {contenu}
    </Ambiance>
  );
}
