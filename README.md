# Fadidi — abonnements repas pour restaurants

> *Fadidi* veut dire « bienvenue » en sérère : chaque jour, l'abonné est accueilli dans son restaurant.

Fadidi est un SaaS multi-restaurants qui remplace le cahier papier des abonnements repas au Sénégal. Le client présente un QR code dynamique, le serveur le scanne, le repas est décompté en moins d'une seconde, et le gérant suit tout sur un tableau de bord. L'application s'installe en PWA et le scan fonctionne sans réseau.

## Fonctionnalités

### V1 — MVP : remplacer le cahier

- Formules « nombre de repas » ou « durée », versionnées (une formule vendue n'est jamais modifiée)
- Abonnements saisis par le gérant, paiement enregistré (espèces, Wave, Orange Money hors application)
- Connexion client sans mot de passe : QR au comptoir, lien WhatsApp, code SMS en secours
- QR repas signé (HMAC), renouvelé toutes les 30 secondes, anti-rejeu, lisible hors ligne
- Scan serveur en moins de 1 seconde, file d'attente hors ligne, recherche manuelle tracée
- Calendrier des fermetures avec prolongation automatique des abonnements
- Tableau de bord du gérant, exports PDF et Excel, journal d'audit
- Super-admin : restaurants, offres SaaS, vue globale

### Versions suivantes

| Version | Contenu |
|---|---|
| V1.5 | Agent IA du gérant, résumé du matin, notifications push, visuel du menu du jour pour WhatsApp, mode Ramadan |
| V2 | Menu du jour, commandes en temps réel, écran cuisine, avis, pause d'abonnement (F-10 : codée, à tester ; demandée par le client, décidée par le gérant), agent IA client |
| V3 | Paiement Wave, Orange Money et Free Money, renouvellement en ligne, facturation SaaS automatique |
| V4 | Abonnements entreprise, parrainage, plusieurs points de vente, stock, marque par restaurant |

## Espaces et rôles

Une seule application, cinq espaces. Chaque rôle ne voit que son espace et, sauf le super-admin, que les données de son restaurant.

| Espace | Utilisateur | Appareil |
|---|---|---|
| Client | L'abonné qui mange | Téléphone |
| Serveur | Personnel de salle ou de caisse | Téléphone |
| Cuisine (V2) | Cuisinier | Tablette |
| Gérant | Propriétaire ou responsable | Ordinateur et téléphone |
| Super-admin | L'éditeur du SaaS | Ordinateur |

## Stack technique

| Couche | Technologie |
|---|---|
| Framework | Next.js 15.5 (App Router, Server Components, Server Actions), React 19, TypeScript 5 strict |
| Design | Tailwind CSS 4, DaisyUI 5, lucide-react, framer-motion, react-toastify |
| Base de données | PostgreSQL sur Neon (région Europe), Prisma 6.5, connexion poolée (PgBouncer) |
| Connexion | Clerk (`@clerk/nextjs`), une organisation par équipe de restaurant, jetons de connexion |
| Cache et sécurité | Upstash Redis (anti-rejeu des QR, limitation de débit, cache), Zod |
| PWA et hors ligne | Serwist, IndexedDB via Dexie, web-push (VAPID) |
| Scan et QR | barcode-detector, qrcode |
| Tableaux et exports | Recharts, jsPDF + jspdf-autotable |
| Visuels | next/og (ImageResponse), Web Share API |
| Fichiers | Stockage S3 (URL pré-signées), sharp |
| IA | Google Gemini via `@google/genai` (modèle flash-lite) |
| Messagerie | WhatsApp Business Cloud API, API SMS Orange |
| Langues | next-intl (français, anglais) |
| Hébergement | Vercel (fonctions en région Paris `cdg1`), Vercel Cron, Sentry |

## Identité visuelle

Logo : le mot « fadidi » en lettres géométriques crème sur fond vert, avec trois points ambre (sur les deux « i » et à côté du « F »). Fichiers à placer dans `public/logo/`.

| Couleur | Code | Usage |
|---|---|---|
| Vert Fadidi (principale) | `#12392E` | Fonds de marque, en-têtes, boutons principaux, texte sur crème |
| Crème | `#FBF3E7` | Fond des écrans, texte et logo sur vert |
| Ambre (accent) | `#F2A93B` | Points du logo, actions secondaires, badges, compteur de repas |
| Vert validation | `#15803D` | Scan accepté uniquement |
| Rouge refus | `#B91C1C` | Scan refusé et erreurs |

- Titres et grands chiffres en **Outfit** (via `next/font`), texte courant en police système.
- L'ambre ne sert jamais pour du texte sur fond crème (contraste insuffisant).
- Manifeste PWA : `theme_color` `#12392E`, `background_color` `#FBF3E7`.

## Démarrage

Prérequis : Node.js 20 ou plus, et des comptes Neon, Clerk et Upstash.

```bash
git clone <url-du-depot>
cd <dossier-du-projet>
npm install
cp .env.example .env.local      # puis remplir les valeurs
npm run db:test                 # vérifie la connexion à Neon
npm run prisma -- migrate dev   # crée les tables dans la base
npm run prisma -- db seed       # remplit un restaurant existant (« chez-fatou ») avec 60 jours de démonstration
npm run dev
```

La commande `prisma` seule lit `.env`, pas `.env.local` : passer toujours par `npm run prisma -- <commande>`, qui charge `.env.local`.

Pour vérifier les réglages et Redis, ouvrir http://localhost:3000/api/health. En production, la même adresse sert à la sonde externe.

Le mode sans réseau (service worker) n'existe qu'après `npm run build`, avec `npm start`. Mise en ligne : [docs/mise-en-ligne.md](docs/mise-en-ligne.md).

L'application tourne sur http://localhost:3000.

La caméra du téléphone n'est accessible qu'en HTTPS : pour tester le scan sur un vrai téléphone, exposer le serveur local en HTTPS, par exemple avec un tunnel.

## Variables d'environnement

Ne jamais committer `.env.local`. Aligner les noms sur ceux de SamaStock s'ils diffèrent.

Adresses Neon (Console Neon > *Connect*, une fois avec *Connection pooling* activé, une fois sans), avec `connect_timeout=15` ajouté pour laisser à la base le temps de se réveiller :

```bash
DATABASE_URL="postgresql://UTILISATEUR:MOT_DE_PASSE@ep-xxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require&channel_binding=require&connect_timeout=15"
DIRECT_URL="postgresql://UTILISATEUR:MOT_DE_PASSE@ep-xxx.REGION.aws.neon.tech/neondb?sslmode=require&channel_binding=require&connect_timeout=15"
```

L'application refuse de démarrer si les deux adresses sont inversées ou sans `sslmode=require` (`lib/env.ts`).

| Variable | Rôle | Version |
|---|---|---|
| `DATABASE_URL` | Connexion PostgreSQL poolée de Neon (hôte en `-pooler`) | V1 |
| `DIRECT_URL` | Connexion directe de Neon (hôte sans `-pooler`), pour les migrations Prisma | V1 |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk | V1 |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Vérification des webhooks Clerk | V1 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Anti-rejeu, limitation de débit, cache | V1 |
| `QR_SIGNING_SECRET` | Clé HMAC des QR repas, jamais envoyée au téléphone | V1 |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Notifications push (`npx web-push generate-vapid-keys`) | V1 |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Photos des plats et des clients, dans un stockage privé Cloudflare R2 (`S3_ENDPOINT` : `https://<compte>.r2.cloudflarestorage.com`) | V1 |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Liens de connexion et rappels | V1 |
| `ORANGE_SMS_CLIENT_ID`, `ORANGE_SMS_CLIENT_SECRET` | Codes SMS de secours, si envoyés par Orange | V1 |
| `CRON_SECRET` | Protection des routes Vercel Cron | V1 |
| `SUPER_ADMIN_EMAILS` | Emails qui ouvrent l'espace super-admin, séparés par des virgules. Elle seule décide ; absente, personne n'y a accès | V1 |
| `APP_URL` | Adresse publique, pour les QR de connexion ; `https://` obligatoire en production | V1 |
| `SENTRY_DSN` | Suivi des erreurs | V1.5 |
| `GEMINI_API_KEY` | Agent IA | V1.5 |

## Configuration de Clerk

Réglages validés au lot 2, sur l'offre gratuite (Hobby) :

1. **Configure → User & authentication** : mot de passe désactivé ; email activé mais facultatif, connexion par code ; Google activé ; téléphone activé à l'inscription seulement (pas de connexion par SMS) ; **nom d'utilisateur activé, facultatif**.
2. **Organizations → Settings** : *Membership optional* (les clients n'ont pas d'organisation) ; création automatique d'une première organisation et création par les utilisateurs **désactivées** (seul Fadidi crée les restaurants) ; slugs activés. Sur l'offre gratuite : 5 membres par organisation, c'est-à-dire l'équipe d'un restaurant (les clients n'en sont pas membres).
3. Rôles Clerk : seulement `org:admin` (gérant) et `org:member` (serveur, cuisine), les rôles personnalisés étant payants. Le vrai rôle vient toujours de la table `Membre`.

**Comptes clients.** Clerk refuse les numéros du Sénégal (`unsupported_country_code`, testé au lot 2). Un compte client Clerk n'a donc ni téléphone ni email : Fadidi lui donne un nom d'utilisateur technique (`c` suivi de 12 caractères), jamais montré, car un jeton de connexion exige un identifiant. Le numéro reste uniquement dans la base Fadidi (`Utilisateur.telephone`).

**Connexion par QR au comptoir** : jetons de connexion Clerk (sign-in tokens) créés côté serveur (`lib/auth/jetons.ts`), à usage unique, valables 10 minutes, consommés sur `/token` (stratégie `ticket`). Créer un nouveau jeton annule les précédents ; chaque jeton créé est inscrit au journal d'audit.

Lien WhatsApp (F-13) : codé, à tester. Le client demande son lien sur `/connect`, le gérant est prévenu et l'envoie avec son propre WhatsApp (message déjà écrit). Écart voulu avec le cahier 4.7 : pas d'envoi automatique, qui demande l'API payante de Meta.

Reporté : envoi automatique par l'API WhatsApp, code SMS de secours, double authentification du gérant (F-65, écart assumé sur l'offre gratuite, à revoir avant le pilote), webhook `/api/webhooks/clerk`.

### Outil d'administration (développement)

`npm run acces` gère les accès pendant le développement, en plus des écrans du gérant et du super-admin. Il refuse de tourner avec une clé Clerk de production.

```bash
npm run acces -- restaurant "Chez Fatou"                     # crée le restaurant et son organisation Clerk
npm run acces -- role <email> GERANT [slug]                  # GERANT, SERVEUR ou CUISINE ; la personne s'est connectée une fois sur /sign-in
npm run acces -- client "<nom>" "<téléphone>" [slug]         # crée le client et affiche son lien de connexion
npm run acces -- jeton "<téléphone>" [slug]                   # nouveau lien de connexion pour un client
```

Adresses : `/sign-in` (équipe), `/token?t=…` (clients), `/after-sign-in` (aiguillage vers l'espace du rôle), `/access-denied`.

## Structure du projet (proposée)

```
app/
  (client)/        accueil, mon QR, historique
  (serveur)/       scanner, repas du jour
  (cuisine)/       écran des commandes (V2)
  (gerant)/        tableau de bord, formules, abonnés, personnel, fermetures
  (admin)/         super-admin
  api/
    scan/          validation d'un repas
    webhooks/      clerk, whatsapp, paiement (V3)
    cron/          résumé du matin, expirations, avis de fermeture
  manifest.ts
lib/
  auth/            session, rôle, restaurant courant
  qr/              génération et vérification des jetons HMAC
  scan/            règles de validation d'un scan
  fermetures/      calcul des prolongations
  ia/              agent IA et fournisseur.ts (repris de SamaStock)
  messages/        WhatsApp et SMS
prisma/
  schema.prisma
  seed.ts
```

## Règles à respecter dans le code

- Le restaurant courant vient toujours de la session, jamais d'un paramètre envoyé par le navigateur. Chaque requête filtre par `restaurantId`.
- Un repas n'est décompté que par la route de scan, en une seule transaction avec la condition « repas restants > 0 ».
- Aucune suppression réelle : annulations, corrections et prolongations créent de nouvelles lignes, avec leur motif.
- Montants en entiers FCFA (XOF), sans centimes. Dates stockées en UTC, identique à l'heure de Dakar.
- Une formule déjà vendue n'est jamais modifiée : elle est archivée et une nouvelle version est créée.
- Toutes les entrées sont validées côté serveur avec Zod.
- L'agent IA est en lecture seule et passe par des outils. Un seul fichier parle au fournisseur d'IA : `lib/ia/fournisseur.ts`.
- Server Components par défaut ; composants client seulement pour la caméra, le QR et les graphiques.
- Les secrets restent dans les variables d'environnement, jamais dans le code ni dans Git.

## Objectifs de performance (V1)

| Mesure | Objectif |
|---|---|
| Validation d'un scan | < 1 s en 4G, pour 95 % des scans |
| Affichage de l'écran client (LCP) | < 2,5 s en 3G rapide, Android d'entrée de gamme |
| Réactivité aux gestes (INP) | < 200 ms |
| JavaScript au premier affichage | < 200 Ko compressés (espace client et scanner) |
| Connexion d'un client au comptoir | < 30 s, sans mot de passe ni code |

## Avancement de la V1

- [x] Lot 0 – Fondations
- [x] Lot 1 – Design de base
- [x] Lot 2 – Connexion et rôles (QR au comptoir ; WhatsApp et SMS reportés)
- [x] Lot 3 – Base de données
- [x] Lot 4 – Formules et abonnements
- [x] Lot 5 – Espace client
- [x] Lot 6 – Scan et validation
- [x] Lot 7 – Tableau de bord
- [x] Lot 8 – Super-admin
- [ ] Lot 9 – PWA et hors ligne (codé, à tester ; notifications en V1.5)
- [ ] Lot 10 – Mise en production
- [ ] Carnet des paiements des restaurants et période d'essai (super-admin) – codé, à tester ; saisie à la main, la facturation automatique reste en V3
- [ ] Contact, notes privées avec rappel et étapes de démarrage des restaurants (super-admin) – codé, à tester
- [ ] Mode Ramadan (F-53) – codé, à tester : dates, horaires et scan ; un repas de midi se prend à midi ou le soir ; menus « Repas » et « Dîner » ; clients prévenus sur leur accueil 14 jours avant. Écart voulu avec le cahier 5.6 : ni service ni formule « ndogou », ni règle par formule
- [ ] Visuel du menu à partager (F-52) – codé, à tester : 3 modèles, Statut et carré, couleurs du restaurant. Écart voulu : image fabriquée dans le navigateur (canvas) et non avec `next/og`. Logo du restaurant (F-47) : codé, à tester ; choisi dans Réglages, montré au client, sur la page publique et sur ce visuel. Images des 30 derniers jours à republier : codé, à tester (onglet Images du menu). Reste : visites comptées image par image
- [ ] Page publique du restaurant (`/r/<slug>`) – codée, à tester : le gérant la met en ligne dans Réglages ; menu, formules, horaires, WhatsApp, visites sur 30 jours ; QR code et lien sur les images du menu. Seule page où le restaurant vient de l'adresse : ne lire ses données que dans `lib/public/`
- [ ] Notifications (étape 1) – codées, à tester avec `npm run build` puis `npm start` : repas validé, fin d'abonnement (3 jours et 1 jour avant), fermeture et Ramadan la veille ; `npm run rappels` les lance à la main. Gérant : bilan, abonnements qui finissent, menu pas prêt, rythme inhabituel, au choix dans Réglages (`npm run rappels matin`, `npm run rappels soir`). Menu : bouton « Prévenir mes abonnés », une fois par service, aujourd'hui ou demain. Reste : message WhatsApp
- [ ] Reprise des abonnés du cahier (`/subscribers/import`) – codée, à tester : repas restants, dates et prix du cahier ; `Abonnement.repris` les sort du compte des ventes, leur paiement est daté du premier jour. Reste : import Excel
- [ ] Reste à payer – codé, à tester : montant reçu à la vente, versements depuis la fiche, filtre « Reste à payer » ; calculé à partir des paiements (`lib/abonnements/reste.ts`), jamais enregistré
- [ ] Menu et choix des plats (F-49, avancé de la V2) – codé, à tester : plats avec photos, menu du jour, choix du client, plat affiché au scan, totaux du gérant

## Documentation

Le cahier des charges complet (exigences, règles métier, modèle de données, coûts et risques) est à placer dans `docs/Cahier des charges - Fadidi.docx`.

## Conformité

- Déclaration auprès de la CDP (loi sénégalaise n° 2008-12 sur les données personnelles) avant le lancement commercial.
- Recherche d'antériorité puis dépôt de la marque « Fadidi » à l'OAPI (classes 9 et 42).

## Licence

Code propriétaire. © 2026 Mohamed Cheikh Samba. Tous droits réservés.
