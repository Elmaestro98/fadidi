"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formaterCompact, formaterDecimal } from "@/lib/format";

/*
 * Seul fichier qui importe Recharts. Ne pas l'importer directement : passer par ./index, qui le charge
 * après la page. Les couleurs sont les rôles du thème : les graphiques suivent l'ambiance.
 */

const TEXTE = "var(--color-base-content)";
const DOUX = "var(--color-texte-doux)";
const LIGNE = "var(--color-ligne)";
const ACCENT = "var(--color-accent)";
const GRADUATION = { fill: DOUX, fontSize: 12 };
const MARGES = { top: 12, right: 8, bottom: 0, left: 0 };

function Bulle({ titre, lignes }: { titre: string; lignes: { cle: string; texte: string; couleur?: string }[] }) {
  return (
    <div className="rounded-field bg-neutral px-3 py-2 text-petit text-neutral-content">
      <p>{titre}</p>
      {lignes.map((l) => (
        <p key={l.cle} className="flex items-center gap-2 font-semibold">
          {l.couleur && <span aria-hidden className="size-2.5 rounded-full border border-neutral-content" style={{ background: l.couleur }} />}
          {l.texte}
        </p>
      ))}
    </div>
  );
}

export type PointAire = { cle: string; court: string; titre: string; detail: string; valeur: number };

/** Grande courbe par jour, avec repère de moyenne et détail au survol. */
export function CourbeJours({ points, moyenne }: { points: PointAire[]; moyenne: number | null }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={MARGES} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke={LIGNE} />
        <XAxis dataKey="court" tickLine={false} axisLine={false} minTickGap={28} tickMargin={10} tick={GRADUATION} />
        <YAxis width={44} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={formaterCompact} tick={GRADUATION} />
        <Tooltip
          cursor={{ stroke: DOUX, strokeDasharray: "4 4" }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as PointAire | undefined;
            return active && point ? <Bulle titre={point.titre} lignes={[{ cle: "valeur", texte: point.detail }]} /> : null;
          }}
        />
        {moyenne !== null && <ReferenceLine y={moyenne} stroke={DOUX} strokeDasharray="6 6" />}
        <Area type="monotone" dataKey="valeur" stroke={TEXTE} strokeWidth={2.5} fill={TEXTE} fillOpacity={0.1} activeDot={{ r: 6, fill: ACCENT, stroke: TEXTE, strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export type PointBarres = { libelle: string; principal: number; repere?: number };

/** Barres verticales ; `repere` ajoute une deuxième série à côté (l'habitude, par exemple). */
export function Barres({ points, noms }: { points: PointBarres[]; noms: { principal: string; repere?: string } }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={points} margin={MARGES} barGap={2} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke={LIGNE} />
        <XAxis dataKey="libelle" tickLine={false} axisLine={false} tickMargin={10} tick={GRADUATION} />
        <YAxis width={36} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={formaterCompact} tick={GRADUATION} />
        <Tooltip
          cursor={{ fill: TEXTE, fillOpacity: 0.06 }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as PointBarres | undefined;
            if (!active || !p) return null;
            const lignes = [{ cle: "principal", texte: `${noms.principal} : ${formaterDecimal(p.principal)}`, couleur: ACCENT }];
            if (noms.repere) lignes.push({ cle: "repere", texte: `${noms.repere} : ${formaterDecimal(p.repere ?? 0)}`, couleur: TEXTE });
            return <Bulle titre={p.libelle} lignes={lignes} />;
          }}
        />
        <Bar dataKey="principal" fill={ACCENT} radius={[4, 4, 0, 0]} maxBarSize={28} />
        {noms.repere && <Bar dataKey="repere" fill={TEXTE} radius={[4, 4, 0, 0]} maxBarSize={28} />}
      </BarChart>
    </ResponsiveContainer>
  );
}

export type Part = { cle: string; nom: string; detail: string; valeur: number; /** Rôle du thème : « var(--color-accent) ». */ fill: string };

/** Anneau de répartition. Les noms et les montants doivent être écrits à côté. */
export function Anneau({ parts }: { parts: Part[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart accessibilityLayer={false}>
        <Tooltip
          content={({ active, payload }) => {
            const part = payload?.[0]?.payload as Part | undefined;
            return active && part ? <Bulle titre={part.nom} lignes={[{ cle: part.cle, texte: part.detail, couleur: part.fill }]} /> : null;
          }}
        />
        <Pie data={parts.filter((p) => p.valeur > 0)} dataKey="valeur" nameKey="nom" innerRadius="70%" outerRadius="100%" paddingAngle={2} cornerRadius={4} stroke="none" startAngle={90} endAngle={-270} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Mini-courbe décorative d'un chiffre clé, sans axe ni texte. */
export function MiniCourbe({ valeurs }: { valeurs: number[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={valeurs.map((valeur, i) => ({ i, valeur }))} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
        <Area type="monotone" dataKey="valeur" stroke={ACCENT} strokeWidth={2.5} fill={ACCENT} fillOpacity={0.2} activeDot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
