# CLAUDE.md — Fadidi

Instructions pour Claude Code sur ce dépôt. Lire aussi `README.md` (installation, variables d'environnement) et le cahier des charges dans `docs/`, qui fait foi pour les règles métier.

## Le projet

Fadidi (« bienvenue » en sérère) est un SaaS multi-restaurants qui remplace le cahier papier des abonnements repas au Sénégal. Le client présente un QR code dynamique, le serveur le scanne, le repas est décompté en moins d'une seconde, le gérant suit tout sur un tableau de bord. Une seule application Next.js, cinq espaces : client, serveur, cuisine (V2), gérant, super-admin.

Version en cours : **V1 (MVP)**. Ne pas coder de fonctionnalité V1.5 ou suivante sans demande explicite ; les identifiants F-xx et leur version sont dans le cahier des charges, section 4.

## Commandes

```bash
npm run dev                 # serveur de développement
npm run build               # build de production (doit passer avant tout commit)
npm run lint
npx tsc --noEmit            # vérification des types
npm run db:test             # vérifie la connexion à la base Neon
npm run prisma -- migrate dev --name <nom>   # nouvelle migration
npm run prisma -- db seed   # remplit le restaurant « chez-fatou » (SEED_RESTAURANT, SEED_CLIENTS)
npm test                    # tests (node:test) des calculs métier
npm run test:isolation      # un restaurant ne lit ni ne modifie un autre (vraie base, tout est annulé à la fin)
npm run prisma -- studio
```

Toujours passer par `npm run prisma -- …` : ce script charge `.env.local`, que `npx prisma` seul ne lit pas.

Après une modification, lancer au minimum `npx tsc --noEmit` et `npm run lint`.

## Stack

Next.js 15.5 (App Router, Server Components, Server Actions), React 19, TypeScript strict, Tailwind CSS 4 + DaisyUI 5, Prisma 6.5 sur PostgreSQL (Neon, connexion poolée ; `DIRECT_URL` pour les migrations), Clerk, Upstash Redis, Zod, Serwist + Dexie (PWA et hors ligne), web-push, next-intl, Recharts, jsPDF, next/og, Google Gemini via `@google/genai` (V1.5). Hébergement Vercel, région `cdg1`.

Ne pas ajouter de dépendance sans le signaler et sans raison claire ; vérifier d'abord si la stack couvre déjà le besoin.

## Organisation du code

```
app/(client) (serveur) (cuisine) (gerant) (admin)   un groupe de routes par espace
app/api/scan        seule route qui décompte un repas
app/api/webhooks    clerk, whatsapp, paiement (V3)
app/api/cron        tâches Vercel Cron (protégées par CRON_SECRET)
lib/auth            session, rôle, restaurant courant
lib/qr              génération et vérification HMAC des QR
lib/scan            règles de validation d'un scan
lib/fermetures      calcul des prolongations
lib/ia              agent IA ; seul fournisseur.ts appelle le fournisseur
lib/messages        WhatsApp et SMS
prisma/             schema.prisma, seed.ts
```

## Règles absolues

Ces règles protègent l'argent et les données des restaurants. Ne jamais les contourner, même pour « simplifier » ou pour un test.

1. **Isolation multi-restaurants.** Le `restaurantId` vient toujours de la session côté serveur (via `lib/auth`), jamais d'un paramètre, d'un formulaire ou d'une URL. Toute requête Prisma sur une donnée de restaurant filtre par `restaurantId`.
2. **Rôle vérifié côté serveur** dans chaque Server Action et route API, à partir de la table `Membre`. Masquer un bouton dans l'interface ne suffit jamais.
3. **Le décompte d'un repas** se fait uniquement dans `app/api/scan`, en une seule transaction Prisma avec la condition `repasRestants > 0` dans le `where` de l'update. Jamais de lecture puis écriture séparées.
4. **Anti-rejeu.** Un jeton de QR déjà consommé est refusé (clé Redis `SET NX` avec expiration). La clé `QR_SIGNING_SECRET` ne quitte jamais le serveur.
5. **Aucune suppression réelle.** Annulation, correction et prolongation créent de nouvelles lignes avec motif, auteur et date. Pas de `delete` sur `Abonnement`, `Repas`, `Paiement`, `Correction`, `Prolongation`, `JournalAudit`.
6. **Formules versionnées.** Une formule déjà vendue n'est jamais modifiée : on l'archive et on crée une nouvelle version.
7. **Argent et dates.** Montants en entiers FCFA (XOF), sans décimales ni `float`. Dates stockées en UTC (identique à l'heure de Dakar, sans heure d'été).
8. **Validation Zod** de toute entrée côté serveur.
9. **Secrets** uniquement dans les variables d'environnement. Ne jamais lire, afficher ni committer `.env.local`.
10. **Agent IA en lecture seule**, via des outils typés, toujours limité au restaurant de la session.

Les actions sensibles (correction de compteur, annulation, changement de rôle, changement de numéro, révocation d'appareil) écrivent dans `JournalAudit`.

## Règles métier à connaître

- Ordre de validation d'un scan (cahier, section 5.4) : scanneur membre actif du restaurant → jeton valide et non utilisé → abonnement actif → restaurant non fermé sur ce créneau → créneau autorisé → maximum par jour non atteint → repas restants > 0 → décompte. Refuser au premier échec avec un motif lisible.
- Fermetures (section 5.6) : chaque jour fermé recule la date de fin des abonnements actifs couverts. Une fermeture d'un seul créneau ne prolonge que les abonnements dont tous les créneaux autorisés sont fermés.
- Connexion (section 4.7) : clients sans mot de passe (QR au comptoir, lien WhatsApp, SMS en secours) via les sign-in tokens de Clerk, à usage unique et de courte durée. Les clients ne sont **pas** membres des organisations Clerk : seule l'équipe du restaurant l'est.

## Conventions

- **Langue.** Interface en français, textes via next-intl (pas de chaîne en dur dans les composants). Le vocabulaire métier reste en français dans le code (`Abonnement`, `Formule`, `repasRestants`, `Fermeture`) ; le reste en anglais courant (`getSession`, `isValid`). Les chemins d'URL sont en anglais (`/dashboard`, `/sign-in`, `/subscriptions/new`), les textes affichés restent en français.
- **Composants.** Server Components par défaut. `"use client"` seulement pour la caméra, le QR, les graphiques et les formulaires interactifs.
- **Mutations** par Server Actions, sauf le scan, les webhooks et le cron (routes API).
- **Performance.** Le public est sur Android d'entrée de gamme en 3G/4G : espace client et scanner sous 200 Ko de JavaScript au premier affichage, images via `next/image`, pas de bibliothèque lourde côté client.
- **Charte graphique.** Utiliser uniquement les couleurs du thème DaisyUI `fadidi` : `primary` #12392E (vert), `base-100` #FBF3E7 (crème), `accent` #F2A93B (ambre), `success` #15803D et `error` #B91C1C réservés au résultat du scan et aux erreurs. Jamais de couleur en dur dans les composants. L'ambre ne sert jamais pour du texte sur fond crème. Titres et grands chiffres en Outfit (`next/font`), texte courant en police système. Coins arrondis (champs 12 px, cartes 20 px, grands blocs 28 px, boutons et badges en pilule), aplats, icônes lucide. Les couleurs d'un restaurant ne s'appliquent qu'à ses visuels du menu du jour.
- **Design system.** Lire `docs/design-system.md` avant de créer un écran. Construire avec les composants de `components/ui/` et les rôles du thème (`bg-surface`, `text-texte-doux`…), les tailles de texte nommées (`text-petit`, `text-titre`, `text-chiffre`…) et les trois ambiances (`<Ambiance nom="claire|marque|nuit">`). Pas de `text-sm`, `rounded-[14px]` ni valeur inventée. Tout nouveau composant va dans le catalogue `/design`, dans les trois ambiances. Montants et dates via `lib/format.ts`.
- **Accessibilité.** Cibles tactiles d'au moins 44 px, contrastes suffisants ; le résultat d'un scan se comprend d'un coup d'œil (couleur, icône, vibration).
- **Commits** courts, au présent, en français (« Ajoute le calendrier des fermetures »).

## Ne pas faire

- Ne pas stocker de données de restaurant dans `localStorage` (sauf la file d'attente hors ligne du scanner, dans IndexedDB via Dexie).
- Ne pas appeler l'API de Clerk, WhatsApp ou Gemini depuis un composant client.
- Ne pas changer le schéma Prisma sans créer de migration.
- Ne pas modifier une migration déjà appliquée.
- Ne pas désactiver une règle ESLint ni utiliser `any` pour faire passer un build.

## En cas de doute

Si une demande contredit une règle absolue ou le cahier des charges, le signaler avant de coder. Si le cahier des charges ne tranche pas, proposer une option et demander.
