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
| `QR_SIGNING_SECRET` | Une **nouvelle** clé, différente de celle des essais : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `APP_URL` | L'adresse publique, par exemple `https://fadidi.example` |

`APP_URL` sert à fabriquer les QR de connexion. Si elle manque ou commence par `http://`, Fadidi refuse de démarrer en production.

L'offre gratuite de Vercel est réservée à un usage non commercial : passer à l'offre Pro avant de facturer un restaurant.

## 6. Le premier super-admin

`npm run acces` refuse de toucher à la production. Se connecter une fois sur `/sign-in`, puis exécuter dans l'éditeur SQL de Neon, avec son propre email :

```sql
UPDATE "Utilisateur" SET "estSuperAdmin" = true WHERE email = 'mon@email';
```

Neon doit répondre qu'**une seule** ligne a changé.

## 7. Surveillance

Une sonde gratuite appelle `https://<domaine>/api/health` toutes les 5 minutes et envoie un email si la réponse n'est pas 200. Cette adresse ne vérifie pas la base, pour la laisser dormir.

## 8. Essais sur de vrais téléphones

- [ ] Android d'entrée de gamme : caméra, lampe, vibration, installation
- [ ] iPhone : caméra, installation, puis ouverture : la connexion est-elle gardée ?
- [ ] Scan en mode avion, puis retour du réseau
- [ ] Temps d'un scan en 4G : moins d'une seconde
- [ ] Double envoi : le même code scanné par deux serveurs ne compte qu'une fois

## 9. Avant le premier vrai restaurant

- [ ] Déclaration à la CDP (loi n° 2008-12 sur les données personnelles)
- [ ] Double authentification du super-admin et des gérants (F-65 ; offre payante de Clerk)
- [ ] Sauvegarde de la base gardée 7 jours au moins, et une restauration essayée
- [ ] Photo du client affichée au scan (attend le stockage Cloudflare)
- [ ] Accord écrit avec le restaurant pilote
