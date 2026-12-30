import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

// Design system (docs/design-system.md) : aucune couleur en dur dans les écrans et composants.
// Seuls les rôles du thème (bg-primary, text-texte-doux…) sont permis.
const COULEUR_EN_DUR = String.raw`(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|\b(bg|text|border|fill|stroke|ring|outline|from|to|via)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|\b(bg|text|border|fill|stroke|ring|outline)-(black|white)\b)`;
const MESSAGE_COULEUR = "Couleur en dur interdite : utiliser un rôle du thème Fadidi (bg-primary, text-texte-doux, bg-surface…). Voir docs/design-system.md.";

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    ignores: ["app/layout.tsx"], // themeColor du navigateur : la seule couleur autorisée hors du thème
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=/${COULEUR_EN_DUR}/]`, message: MESSAGE_COULEUR },
        { selector: `TemplateElement[value.raw=/${COULEUR_EN_DUR}/]`, message: MESSAGE_COULEUR },
      ],
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "public/sw.js", // fabriqué par npm run build
      "tmp-init/**",
      "fadidi-maquettes/**",
    ],
  },
];

export default eslintConfig;
