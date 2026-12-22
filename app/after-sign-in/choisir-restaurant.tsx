"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useOrganizationList } from "@clerk/nextjs";

type Textes = { titre: string; activation: string; aucun: string };

/**
 * Un membre de l'équipe s'est connecté sans restaurant actif dans sa session :
 * on active son organisation Clerk (une seule : automatiquement ; plusieurs : il choisit),
 * puis le serveur refait l'aiguillage. Les droits restent vérifiés côté serveur dans Membre.
 */
export function ChoisirRestaurant({ textes }: { textes: Textes }) {
  const router = useRouter();
  const { orgId } = useAuth();
  const { isLoaded, setActive, userMemberships } = useOrganizationList({ userMemberships: true });
  const lance = useRef(false);

  const organisations = isLoaded ? userMemberships.data.map((m) => m.organization) : [];
  const unique = organisations.length === 1 ? organisations[0] : null;
  // Sécurité anti-boucle : si l'organisation est déjà active, le refus vient des droits, pas de la session.
  const activationAuto = unique !== null && unique.id !== orgId;

  useEffect(() => {
    if (!activationAuto || !unique || !setActive || lance.current) return;
    lance.current = true;
    setActive({ organization: unique.id }).then(() => router.refresh());
  }, [activationAuto, unique, setActive, router]);

  async function choisir(id: string) {
    if (!setActive) return;
    await setActive({ organization: id });
    router.refresh();
  }

  if (!isLoaded || activationAuto) return <p aria-live="polite">{textes.activation}</p>;
  if (organisations.length === 0 || unique) return <p role="alert">{textes.aucun}</p>;

  return (
    <>
      <h1 className="text-titre">{textes.titre}</h1>
      <ul className="flex w-full max-w-sm flex-col gap-2">
        {organisations.map((organisation) => (
          <li key={organisation.id}>
            <button type="button" onClick={() => choisir(organisation.id)} className="btn btn-primary w-full">
              {organisation.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
