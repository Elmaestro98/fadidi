import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { Restaurant } from "@prisma/client";

/** Onglets d'un client de plusieurs restaurants. L'adresse ne fait que choisir parmi ceux de la session. */
export async function ChoixRestaurant({ page, restaurants, choisi }: { page: "/home" | "/my-qr"; restaurants: Restaurant[]; choisi: Restaurant }) {
  if (restaurants.length < 2) return null;
  const t = await getTranslations("accueilClient");
  return (
    <nav aria-label={t("mesRestaurants")} className="flex flex-wrap gap-2">
      {restaurants.map((r) => (
        <Link
          key={r.id}
          href={`${page}?restaurant=${encodeURIComponent(r.slug)}`}
          aria-current={r.id === choisi.id ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-full px-4 font-titre font-semibold ${r.id === choisi.id ? "bg-accent text-accent-content" : "bg-base-200"}`}
        >
          {r.nom}
        </Link>
      ))}
    </nav>
  );
}
