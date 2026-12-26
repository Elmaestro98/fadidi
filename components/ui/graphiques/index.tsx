"use client";

import dynamic from "next/dynamic";

/*
 * Graphiques Recharts, chargés après la page : les chiffres s'affichent d'abord, les courbes ensuite.
 * Chaque graphique remplit son conteneur, qui doit donc avoir une hauteur (h-72…). Ils sont invisibles aux
 * lecteurs d'écran : toujours donner les mêmes valeurs en texte ou en tableau.
 */

const attente = () => <span className="skeleton block size-full rounded-box bg-base-200" />;

export const CourbeJours = dynamic(() => import("./recharts").then((m) => m.CourbeJours), { ssr: false, loading: attente });
export const Barres = dynamic(() => import("./recharts").then((m) => m.Barres), { ssr: false, loading: attente });
export const Anneau = dynamic(() => import("./recharts").then((m) => m.Anneau), { ssr: false, loading: attente });
export const MiniCourbe = dynamic(() => import("./recharts").then((m) => m.MiniCourbe), { ssr: false });
