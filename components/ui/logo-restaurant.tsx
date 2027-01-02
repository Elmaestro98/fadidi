import Image from "next/image";
import { Store } from "lucide-react";

const TAILLES = { petite: { classes: "size-10", px: 40 }, moyenne: { classes: "size-16", px: 64 }, grande: { classes: "size-24", px: 96 } } as const;

/** Logo d'un restaurant, carré sur fond blanc ; une boutique s'il n'en a pas. Décoratif : le nom est toujours écrit à côté. */
export function LogoRestaurant({ logo, taille = "moyenne", priority = false }: { logo: string | null; taille?: keyof typeof TAILLES; priority?: boolean }) {
  const { classes, px } = TAILLES[taille];
  if (!logo) {
    return (
      <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-field bg-base-200 text-texte-doux ${classes}`}>
        <Store size={px / 2.5} />
      </span>
    );
  }
  return <Image src={`/photos/${logo}`} alt="" width={px} height={px} priority={priority} className={`shrink-0 rounded-field object-cover ${classes}`} />;
}
