# Mettre Fadidi en ligne

À suivre dans l'ordre. Ne jamais coller une clé dans un chat, un email ou GitHub : seulement dans Vercel.

## 1. Avant tout, sur l'ordinateur

Serveur arrêté :

```bash
npm test
npm run test:isolation
npm run build
npm start
```

Essayer un scan, une vente, « Mon QR » sans réseau et un export. Ne pas continuer si une étape échoue.

## Essai en ligne, avec les données de démonstration

Facultatif mais conseillé avant l'étape 2 : il permet d'essayer Fadidi sur de vrais téléphones, car la caméra et l'installation demandent une adresse en `https://`. Gratuit, sans nom de domaine, avec les clés d'essai de `.env.local`.

1. Envoyer le code sur GitHub.
2. Sur Vercel : **Add New → Project**, choisir le dépôt `fadidi`.
3. **Environment Variables** : copier les variables de `.env.local`, sans rien coller ailleurs. Mettre dans `APP_URL` l'adresse prévue, par exemple `https://fadidi.vercel.app`.
4. **Deploy**. Si l'adresse donnée par Vercel est différente, corriger `APP_URL`, puis **Redeploy**.
5. Ouvrir `/api/health`, puis `/sign-in`, et faire les essais de la partie 8.

N'y entrer aucun vrai client : cette adresse partage la base de l'ordinateur. Une nouvelle migration doit être appliquée (`migrate deploy`) avant d'envoyer le code qui s'en sert. Pour les vrais restaurants, reprendre à l'étape 2 avec un **autre projet Vercel**.

## 2. Une base de données pour les vrais restaurants

La base actuelle contient la démonstration « Chez Fatou ». Créer un **nouveau projet Neon** (région Europe, Francfort) pour la production, et garder l'ancien pour les essais.

Copier ses deux adresses (poolée et directe), puis créer les tables. À faire dans un fichier `.env.production.local`, jamais envoyé sur GitHub :

```bash
node --env-file=.env.production.local node_modules/prisma/build/index.js migrate deploy
```

Ne pas lancer `db seed` sur cette base : il la remplirait de faux clients.

## 3. Une base Redis séparée

Créer une deuxième base Upstash pour la production.

## 4. Clerk

Pour de vrais clients, il faut une **instance de production** Clerk, qui demande un nom de domaine à soi (une adresse en `.vercel.app` ne suffit pas). Refaire les réglages décrits dans le README, « Configuration de Clerk », et créer ses propres accès Google.

Les comptes créés pendant les essais ne sont pas repris.

## 5. Vercel

1. Importer le dépôt GitHub. Vercel reconnaît Next.js tout seul.
2. Ajouter les variables ci-dessous, pour l'environnement **Production**.
3. Lancer le déploiement, puis relier le nom de domaine.

| Variable | Valeur |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Les adresses de la base de production |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | La base Redis de production |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Les clés de production (`pk_live_`, `sk_live_`) |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Un **autre** bucket Cloudflare R2 que celui des essais, avec ses propres clés |
| `QR_SIGNING_SECRET` | Une **nouvelle** clé, différente de celle des essais : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `SUPER_ADMIN_EMAILS` | Les emails des super-admins, séparés par des virgules |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Clés des notifications : `npx web-push generate-vapid-keys`. Les changer plus tard oblige chaque client à les réactiver |
| `CRON_SECRET` | Protège les tâches automatiques (8 h, 17 h et 23 h). À créer comme `QR_SIGNING_SECRET`, avec une autre valeur |
| `APP_URL` | L'adresse publique, par exemple `https://fadidi.example` |

`APP_URL` sert à fabriquer les QR de connexion. Si elle manque ou commence par `http://`, Fadidi refuse de démarrer en production.

Sur l'offre gratuite, chaque tâche automatique part à un moment quelconque de son heure : le bilan de 23 h peut arriver à 23 h 50.

L'offre gratuite de Vercel est réservée à un usage non commercial : passer à l'offre Pro avant de facturer un restaurant.

## 6. Le super-admin

Se connecter sur `/sign-in` avec l'email mis dans `SUPER_ADMIN_EMAILS` : l'espace `/admin` s'ouvre. Pour ajouter ou retirer quelqu'un, changer la variable dans Vercel, puis **Redeploy**.

## 7. Surveillance

Une sonde gratuite appelle `https://<domaine>/api/health` toutes les 5 minutes et envoie un email si la réponse n'est pas 200. Cette adresse ne vérifie pas la base, pour la laisser dormir.

## 8. Essais sur de vrais téléphones

- [ ] Android d'entrée de gamme : caméra, lampe, vibration, installation
- [ ] iPhone : caméra, installation, puis ouverture : la connexion est-elle gardée ?
- [ ] Scan en mode avion, puis retour du réseau
- [ ] Temps d'un scan en 4G : moins d'une seconde
- [ ] Double envoi : le même code scanné par deux serveurs ne compte qu'une fois

## 9. Avant le premier vrai restaurant

- [ ] Déclaration à la CDP (loi n° 2008-12 sur les données personnelles) : noms, numéros **et photos** des clients
- [ ] Double authentification du super-admin et des gérants (F-65 ; offre payante de Clerk)
- [ ] Sauvegarde de la base gardée 7 jours au moins, et une restauration essayée
- [ ] Photo prise pour chaque client, avec son accord, et vérifiée au scan
- [ ] Accord écrit avec le restaurant pilote
