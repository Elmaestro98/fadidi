# Design system Fadidi

Le dictionnaire visuel de l'application. Source unique : `app/globals.css` (jetons) et `components/ui/` (composants). Catalogue vivant : http://localhost:3000/design pendant `npm run dev` (absent en production).

## Les trois étages

1. **Valeurs de base** : la palette de la charte (cahier, section 7.5) et des maquettes. Elles n'apparaissent que dans `app/globals.css`.
2. **Rôles** : chaque couleur a une mission. Ce sont les seuls noms permis dans le code : `bg-base-100` (fond), `bg-surface` (carte), `text-base-content` (texte), `text-texte-doux` (texte secondaire), `bg-primary` (action principale), `bg-accent` (ambre), `bg-success` / `bg-error` (résultat du scan, erreurs), `border-ligne` (séparateur décoratif).
3. **Composants** (`components/ui/`) : les écrans assemblent des composants et ne retouchent pas leurs couleurs.

Le lint refuse toute couleur en dur dans `app/` et `components/` (hexadécimal, `rgb()`, palette Tailwind comme `bg-red-500`).

## Trois ambiances

| Ambiance | Thème | Où |
|---|---|---|
| claire | `fadidi` (défaut) | client, gérant, super-admin |
| marque | `fadidi-marque` | accueil, connexion par QR, bandeau de l'accueil client |
| nuit | `fadidi-nuit` | scanner, cuisine |

`<Ambiance nom="nuit">` applique une ambiance à une zone ; tous les composants à l'intérieur s'adaptent. Sur fond vert, l'action principale devient ambre.

## Couleurs et contrastes (WCAG, 4,5:1 minimum pour du texte)

| Texte sur fond | Contraste | Usage |
|---|---|---|
| vert sur crème | 11,6 | texte courant |
| texte doux sur crème | 5,9 | texte secondaire |
| vert sur ambre | 6,4 | badge, bouton ambre |
| blanc sur vert validation | 5,0 | scan accepté uniquement |
| blanc sur rouge refus | 6,5 | scan refusé, erreurs |
| texte doux sombre (#B8C9C1) sur vert / nuit | 7,4 / 8,9 | texte secondaire en ambiance marque ou nuit |
| ambre sur crème | **1,8** | **interdit en texte** |
| vert contour sur vert | 3,4 | traits et icônes seulement |
| ligne sur crème | 1,3 | séparateurs décoratifs seulement, jamais le contour d'un champ |

La couleur n'est jamais la seule information : un badge dit l'état en toutes lettres, le résultat du scan a une icône, un mot et une vibration.

## Échelle de texte (7 tailles)

| Classe | Taille | Usage |
|---|---|---|
| `text-mini` | 12 px | légendes, barre du bas |
| `text-petit` | 14 px | texte secondaire, libellés de champ |
| `text-corps` | 16 px | texte courant |
| `text-sous-titre` | 20 px | titre de carte |
| `text-titre` | 28 px | titre d'écran |
| `text-chiffre` | 52 px | compteur de repas, chiffres du tableau de bord |
| `text-geant` | 84 px | écran du QR, résultat du scan |

Titres et grands chiffres en Outfit (`font-titre`), le reste en police système. Les classes Tailwind `text-sm`, `text-xl`… ne s'utilisent plus.

## Arrondis et espacements

| Élément | Arrondi | Classe |
|---|---|---|
| champs, liens de menu | 12 px | `rounded-field` |
| cartes | 20 px | `rounded-box` |
| grands blocs (carte d'abonnement, panneau du scan, barre du bas) | 28 px | `rounded-bloc` |
| boutons, badges, pastilles | pilule | automatique (`.btn`), `rounded-full` |

Espacements sur la grille de 4 px de Tailwind : 4 (icône–texte), 8 (éléments liés), 16 (marge d'écran mobile, intérieur des cartes), 24 (entre sections), 48 (cible tactile, grands blocs). Aplats : pas d'ombre.

## Composants

| Composant | Rôle |
|---|---|
| `Bouton` | variantes principal (une par écran), secondaire (ambre), discret, danger ; tailles normal (48 px) et grand ; état chargement ; `href` pour un lien |
| `Champ` | libellé toujours visible, aide et erreur reliées au champ |
| `Carte` | tons surface, marque, atténué ; `grande` pour le bloc vedette |
| `Badge` | neutre, ambre, succès, erreur |
| `JetonsRepas` | un rond par repas, plein s'il reste à prendre (accueil client) ; 40 au plus |
| `Selection` | liste déroulante avec libellé, même forme que `Champ` |
| `ZoneTexte` | texte de plusieurs lignes, même forme que `Champ` |
| `Fenetre` | question ou petit formulaire par-dessus la page : en bas sur téléphone, au centre sur ordinateur ; `large` pour une grille de photos |
| `Pastille` | photo ou initiales d'une personne : neutre, ambre ; normale, grande ou géante (scan) |
| `Onglets` | pilules qui défilent, un contenu par onglet, sans réseau (jours du menu) ; coche facultative |
| `CartePlat` | un plat partout où il s'affiche : photo d'un bord à l'autre, états sur la photo, nom, description, boutons |
| `PhotoPlat` | photo d'un plat : vignette, carte 4/3 ou affiche 3/2, grise si épuisé ; une icône sans photo |
| `CompteurRepas` | chiffre des repas restants et barre de progression |
| `ResultatScan` | plein bloc vert ou rouge, icône, un mot, vibration |
| `Message` | bandeau info, succès, erreur |
| `Ambiance` | applique claire, marque ou nuit |

Formats (`lib/format.ts`) : `formaterFcfa(25000)` donne « 25 000 FCFA » (refuse un montant non entier), `formaterDate`, `formaterNombre`.

## États et accessibilité

- Contour de focus de 3 px de la couleur du texte, visible dans les trois ambiances (navigation au clavier).
- Cibles tactiles d'au moins 44 px (boutons et champs à 48 px).
- Animations réduites si le téléphone le demande (`prefers-reduced-motion`).
- Bouton en chargement : désactivé, avec indicateur et `aria-busy`.

## Ajouter ou modifier

1. Un besoin nouveau se règle d'abord avec un composant existant.
2. Sinon, nouveau composant dans `components/ui/`, écrit avec les rôles, ajouté au catalogue `/design` dans les trois ambiances.
3. Une nouvelle couleur ou taille ne s'ajoute que dans `app/globals.css`, avec son rôle et son contraste en commentaire, puis dans ce document.
