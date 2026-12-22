import Image from "next/image";
import { getTranslations } from "next-intl/server";

// Proportions du logo (viewBox 1790,8 × 490,9).
const RATIO = 1790.8 / 490.9;

type LogoProps = {
  /** « vert » sur fond clair, « creme » sur fond vert. */
  variante: "vert" | "creme";
  /** Largeur en pixels ; la hauteur suit les proportions du logo. */
  largeur: number;
  className?: string;
  priority?: boolean;
};

export async function Logo({ variante, largeur, className, priority }: LogoProps) {
  const t = await getTranslations("app");
  return (
    <Image
      src={`/logo/fadidi-logo-${variante}.svg`}
      alt={t("nom")}
      width={largeur}
      height={Math.round(largeur / RATIO)}
      className={className}
      priority={priority}
    />
  );
}
