# Maquettes Fadidi

Référence visuelle et fonctionnelle de Fadidi, abonnements repas pour restaurants. 18 écrans en HTML, à ouvrir directement dans un navigateur : commencer par `index.html`.

## Contenu du dossier

| Dossier | Contenu |
|---|---|
| `site/`, `gerant/`, `client/`, `serveur/`, `cuisine/` | Un fichier HTML par écran |
| `captures/` | Une image PNG par écran, même nom que le fichier HTML |
| `assets/tokens.css`, `assets/tokens.json` | Couleurs, espacements, arrondis et polices |
| `assets/logo/` | Logo vert pour fond clair, logo crème pour fond vert (PNG transparent) |
| `assets/plats/` | Six plats illustrés en SVG |
| `assets/polices/` | Outfit, police variable, avec sa licence |
| `assets/maquette.js` | Moteur qui rend les maquettes cliquables |

## Comment lire un fichier

1. Le commentaire en haut donne le titre, l'espace, la route, la version, les états et la capture.
2. `<template id="ecran">` contient la mise en page. Des titres `<!-- ===== Nom ===== -->` séparent les sections.
3. Le script final contient les données d'exemple et l'état de l'écran.

| Dans la maquette | En React |
|---|---|
| `<template data-pour="liste" data-nom="x">` | `liste.map((x) => ...)` |
| `<template data-si="condition">` | `condition && ...` |
| `{{ x.nom }}` | `{x.nom}` |
| `data-clic`, `data-saisie`, `data-envoi` | `onClick`, `onChange`, `onSubmit` |
| `state` et `donnees()` | `useState` et valeurs calculées |

## Écrans

### Site public

| Fichier | Écran | Route proposée | Version |
|---|---|---|---|
| `site/01-site-public.html` | Site public | `/` | Hors versions du README |

### Gérant, ordinateur et téléphone

| Fichier | Écran | Route proposée | Version |
|---|---|---|---|
| `gerant/01-tableau-de-bord.html` | Tableau de bord | `/tableau-de-bord` | V1, sauf réservations (V2) et assistant (V1.5) |
| `gerant/02-vendre-un-abonnement.html` | Vendre un abonnement | `/abonnements/nouveau` | V1 |
| `gerant/03-abonnes.html` | Abonnés | `/abonnes` | V1, sauf pause (V2) |
| `gerant/04-menu-et-cuisine.html` | Menu et cuisine | `/menu` | V2, affiche WhatsApp en V1.5 |
| `gerant/05-fermetures.html` | Fermetures | `/fermetures` | V1 |
| `gerant/06-tableau-de-bord-telephone.html` | Tableau de bord sur téléphone | `/tableau-de-bord` | V1 |

### Client, téléphone

| Fichier | Écran | Route proposée | Version |
|---|---|---|---|
| `client/01-accueil.html` | Accueil du client | `/accueil` | V1, sauf réservation et pause (V2), renouvellement (V3) |
| `client/02-mon-qr.html` | Mon QR | `/mon-qr` | V1 |
| `client/03-mes-repas.html` | Mes repas | `/historique` | V1, sauf avis (V2) |
| `client/04-mettre-en-pause.html` | Mettre en pause | `/pause` | V2 |
| `client/05-renouveler.html` | Renouveler | `/renouveler` | V3 |
| `client/06-profil.html` | Profil | `/profil` | V1, sauf préférences en cuisine (V2) et parrainage (V4) |

### Serveur, téléphone

| Fichier | Écran | Route proposée | Version |
|---|---|---|---|
| `serveur/01-scanner.html` | Scanner | `/scanner` | V1 |
| `serveur/02-scan-accepte.html` | Scan accepté | `/scanner (résultat)` | V1 |
| `serveur/03-scan-refuse.html` | Scan refusé | `/scanner (résultat)` | V1 |
| `serveur/04-recherche-manuelle.html` | Recherche manuelle | `/recherche` | V1 |

### Cuisine, tablette

| Fichier | Écran | Route proposée | Version |
|---|---|---|---|
| `cuisine/01-repas-a-servir.html` | Repas à servir | `/cuisine` | V2 |

## Consignes pour le développement

- Reproduire l'apparence et les comportements, pas le code : refaire les écrans en composants Next.js, Tailwind CSS 4 et DaisyUI 5. Ne pas reprendre `assets/maquette.js` ni les styles en ligne.
- Regarder la capture PNG et lire le fichier HTML avant de coder un écran.
- Utiliser les couleurs de `assets/tokens.css`, sans en inventer d'autres.
- Extraire les éléments répétés : menu du gérant, navigation du client, carte de repas restants, jetons, bouton, badge de scan.
- Remplacer les données d'exemple (Chez Fatou, Awa Diop, montants, dates) par les données de la base. Les QR affichés sont fictifs.
- Remplacer les icônes SVG par lucide-react : ce sont les mêmes tracés.
- Respecter les versions du tableau. Ne pas coder une fonction V2, V3 ou V4 pendant la V1 sans demande explicite.
- Les règles métier du README principal du projet et du cahier des charges passent avant les maquettes.

## Règles visuelles

- **Jetons repas :** un point plein ambre est un repas restant, un cercle vide un repas pris. Toujours à côté du nombre en grand.
- **Résultat d'un scan :** toujours une icône et un mot, « Accepté » ou « Refusé », en plus de la couleur. Un refus donne sa raison.
- **Vert de validation et rouge de refus :** réservés aux scans, aux expirations et aux erreurs.
- **Ambre :** jamais en couleur de texte sur fond crème ou blanc.
- **Titres et chiffres :** Outfit, graisse 600. Texte courant : police système.
- **Arrondis dans les maquettes :** 26 à 30 px pour les cartes, 14 à 18 px pour les boutons et les champs.
- **Cibles tactiles :** 44 px au minimum, 56 px ou plus pour les actions principales.
- **Pages du gérant :** elles s'adaptent au téléphone. Le menu latéral passe en haut sous 900 px.
- **Écrans client et serveur :** dessinés à 390 × 844 px. Les rendre fluides sur les autres tailles.

## Pas encore décidé

- Fermeture du midi seulement : prolonger tous les abonnements, ou seulement les formules du midi ? La maquette les prolonge tous.
- Récompense du parrainage. « Un repas chacun » est un exemple.
- Repas restants ajoutés au renouvellement. La maquette suppose que oui.
- Tarifs de Fadidi, absents du site public.

## Pas encore dessiné

Formules, Personnel, Exports, Réglages, Super-admin, connexion, autres motifs de refus d'un scan.
