import { accentSur, cadrer, CLAIR, couperLignes, FONCE, FORMATS, grille, POIDS_MAX, texteSur, type FormatAffiche, type ModeleAffiche } from "@/lib/menu/affiche";

import type { ImageQr } from "@/lib/qr/image";

export type PlatAffiche = { id: string; nom: string; description: string | null; photoCle: string | null };
export type Affiche = {
  format: FormatAffiche;
  modele: ModeleAffiche;
  /** Plats dans l'ordre ; le premier est mis en avant par le modèle « vedette ». */
  plats: PlatAffiche[];
  /** Logo carré du restaurant, en haut à droite ; null sans logo. */
  logoCle: string | null;
  couleurs: { principale: string; secondaire: string };
  /** QR code et lien vers la page publique ; null si elle n'est pas en ligne. */
  invitation: { lisible: string; qr: ImageQr } | null;
  textes: { restaurant: string; titre: string; jour: string; service: string; appel: string; adresse: string | null; signature: string; aussi: (plats: string) => string };
};

type Zone = { x: number; y: number; l: number; h: number };
type Style = { graisse: 500 | 700; taille: number; couleur: string; max?: number };
const MARGE = 64;
const ECART = 24;

const photos = new Map<string, Promise<ImageBitmap | null>>();
/** Photo réduite par Next.js, gardée en mémoire : changer de modèle ne la recharge pas. Null si elle manque. */
function chargerPhoto(cle: string | null): Promise<ImageBitmap | null> {
  if (!cle) return Promise.resolve(null);
  let photo = photos.get(cle);
  if (!photo) {
    photo = fetch(`/_next/image?url=${encodeURIComponent(`/photos/${cle}`)}&w=1080&q=75`)
      .then(async (r) => (r.ok ? createImageBitmap(await r.blob()) : null))
      .catch(() => null);
    photos.set(cle, photo);
    // Un échec n'est pas gardé : la prochaine image réessaie.
    void photo.then((p) => p ?? photos.delete(cle));
  }
  return photo;
}

/** Dessine l'image du menu et la rend en JPEG, ou null si le téléphone n'y arrive pas. */
export async function dessinerAffiche(affiche: Affiche): Promise<Blob | null> {
  const { format, modele, plats, textes } = affiche;
  const { largeur, hauteur, haut, bas, photosMax } = FORMATS[format];
  const { principale, secondaire } = affiche.couleurs;
  const texte = texteSur(principale);
  const accent = accentSur(secondaire, principale);

  const toile = document.createElement("canvas");
  toile.width = largeur;
  toile.height = hauteur;
  const c = toile.getContext("2d");
  if (!c) return null;

  const famille = `${getComputedStyle(document.body).getPropertyValue("--font-outfit") || "system-ui"}, system-ui, sans-serif`;
  await Promise.all([500, 700].map((g) => document.fonts.load(`${g} 40px ${famille}`))).catch(() => []);
  const police = (graisse: 500 | 700, taille: number) => {
    c.font = `${graisse} ${taille}px ${famille}`;
  };
  const lignesDe = (t: string, l: number, max: number) => couperLignes(t, l, max, (s) => c.measureText(s).width);
  /** Écrit sous `y` et renvoie le bas du texte. */
  const ecrire = (t: string, x: number, y: number, l: number, o: Style) => {
    police(o.graisse, o.taille);
    c.fillStyle = o.couleur;
    c.textBaseline = "top";
    const lignes = lignesDe(t, l, o.max ?? 1);
    lignes.forEach((ligne, i) => c.fillText(ligne, x, y + i * o.taille * 1.2));
    return y + lignes.length * o.taille * 1.2;
  };
  const arrondi = (z: Zone, rayon: number) => {
    c.beginPath();
    c.roundRect(z.x, z.y, z.l, z.h, rayon);
  };

  const utile = largeur - 2 * MARGE;
  const grand = format === "statut";
  const jour = textes.jour.charAt(0).toUpperCase() + textes.jour.slice(1);
  /** Fait chevaucher une couleur unie et une photo, pour que le texte posé dessus se lise. `paliers` : position, puis opacité. */
  const voile = (z: Zone, couleur: string, paliers: [number, number][]) => {
    const degrade = c.createLinearGradient(0, z.y, 0, z.y + z.h);
    for (const [position, opacite] of paliers) degrade.addColorStop(position, `${couleur}${Math.round(opacite * 255).toString(16).padStart(2, "0")}`);
    c.fillStyle = degrade;
    c.fillRect(z.x, z.y, z.l, z.h);
  };
  const remplir = (photo: ImageBitmap, z: Zone) => {
    const cadre = cadrer(photo.width, photo.height, z);
    c.drawImage(photo, cadre.x, cadre.y, cadre.l, cadre.h, z.x, z.y, z.l, z.h);
  };
  const disque = (x: number, y: number, rayon: number, opacite: number) => {
    c.save();
    c.globalAlpha = opacite;
    c.fillStyle = secondaire;
    c.beginPath();
    c.arc(x, y, rayon, 0, 2 * Math.PI);
    c.fill();
    c.restore();
  };

  c.fillStyle = principale;
  c.fillRect(0, 0, largeur, hauteur);
  disque(largeur - 40, grand ? 180 : 60, grand ? 330 : 230, 0.12);
  disque(20, hauteur - 60, grand ? 260 : 170, 0.08);

  const logo = await chargerPhoto(affiche.logoCle);
  const coteLogo = logo ? (grand ? 150 : 100) : 0;
  /** Largeur laissée au texte écrit à côté du logo. */
  const aCoteDuLogo = utile - (logo ? coteLogo + ECART : 0);
  const poserLogo = () => {
    if (!logo) return;
    const z = { x: largeur - MARGE - coteLogo, y: haut, l: coteLogo, h: coteLogo };
    c.save();
    arrondi(z, 24);
    c.clip();
    remplir(logo, z);
    c.restore();
  };

  /** Jour, puis service dans une pilule, sur une même ligne si tout tient. Renvoie le bas. */
  const jourEtService = (y: number, couleur: string) => {
    const tailleJour = grand ? 46 : 36;
    const taillePilule = grand ? 38 : 30;
    const h = taillePilule * 1.8;
    police(500, tailleJour);
    const lJour = c.measureText(jour).width;
    police(700, taillePilule);
    const service = lignesDe(textes.service, utile - 56, 1)[0] ?? "";
    const l = c.measureText(service).width + 56;
    const cote = lJour + 28 + l <= utile;
    ecrire(jour, MARGE, cote ? y + (h - tailleJour) / 2 : y, utile, { graisse: 500, taille: tailleJour, couleur });
    const pilule = { x: cote ? MARGE + lJour + 28 : MARGE, y: cote ? y : y + tailleJour * 1.2 + 12, l, h };
    arrondi(pilule, h / 2);
    c.fillStyle = secondaire;
    c.fill();
    police(700, taillePilule);
    c.fillStyle = texteSur(secondaire);
    c.textBaseline = "middle";
    c.fillText(service, pilule.x + 28, pilule.y + h / 2 + 2);
    return pilule.y + h;
  };

  // Pied : appel à l'abonnement, adresse, signature.
  const tailleAppel = grand ? 44 : 34;
  const taillePied = grand ? 32 : 26;
  // Des carrés d'un nombre entier de pixels : le code reste net, même recompressé par WhatsApp.
  const { invitation } = affiche;
  const carre = invitation ? Math.floor((grand ? 230 : 170) / invitation.qr.cote) : 0;
  const coteQr = invitation ? carre * invitation.qr.cote : 0;
  const hTextes = tailleAppel * 1.25 + taillePied * 1.3 * (invitation && textes.adresse ? 2 : 1);
  const debutPied = Math.floor(hauteur - bas - Math.max(coteQr, hTextes));
  police(500, taillePied);
  const lSignature = c.measureText(textes.signature).width;
  if (invitation) {
    const x = largeur - MARGE - coteQr;
    // Toujours noir sur blanc, quelles que soient les couleurs du restaurant : c'est ce que les téléphones lisent le mieux.
    c.fillStyle = "#ffffff";
    arrondi({ x, y: debutPied, l: coteQr, h: coteQr }, 20);
    c.fill();
    c.save();
    c.translate(x, debutPied);
    c.scale(carre, carre);
    c.fillStyle = "#000000";
    c.fill(new Path2D(invitation.qr.trace));
    c.restore();
    const l = utile - coteQr - 36;
    let yTexte = debutPied + Math.max(0, (coteQr - hTextes) / 2);
    yTexte = ecrire(textes.appel, MARGE, yTexte, l, { graisse: 700, taille: tailleAppel, couleur: accent });
    yTexte = ecrire(invitation.lisible, MARGE, yTexte + tailleAppel * 0.05, l, { graisse: 700, taille: taillePied, couleur: texte });
    if (textes.adresse) ecrire(textes.adresse, MARGE, yTexte, l, { graisse: 500, taille: taillePied, couleur: texte });
  } else {
    ecrire(textes.appel, MARGE, debutPied, utile, { graisse: 700, taille: tailleAppel, couleur: accent });
    if (textes.adresse) ecrire(textes.adresse, MARGE, debutPied + tailleAppel * 1.25, utile - lSignature - 40, { graisse: 500, taille: taillePied, couleur: texte });
    ecrire(textes.signature, largeur - MARGE - lSignature, debutPied + tailleAppel * 1.25, lSignature + 4, { graisse: 500, taille: taillePied, couleur: texte });
  }
  const finContenu = debutPied - (grand ? 48 : 28);

  /** Un plat en photo plein cadre, son nom posé dessus. Sans photo, le nom occupe la case. */
  const carte = async (plat: PlatAffiche, z: Zone, taille: number) => {
    const photo = await chargerPhoto(plat.photoCle);
    const l = z.l - 56;
    const tailleDetail = Math.max(24, taille * 0.55);
    police(700, taille);
    const hNom = lignesDe(plat.nom, l, 2).length * taille * 1.2;
    police(500, tailleDetail);
    // La description seulement dans une case large : ailleurs elle serait trop petite.
    const hDetail = plat.description && z.l > utile * 0.7 ? lignesDe(plat.description, l, 2).length * tailleDetail * 1.2 + 4 : 0;
    const h = hNom + hDetail;
    c.save();
    arrondi(z, 40);
    c.clip();
    c.fillStyle = secondaire;
    c.fillRect(z.x, z.y, z.l, z.h);
    let yNom = z.y + (z.h - h) / 2;
    let couleur = texteSur(secondaire);
    if (photo) {
      remplir(photo, z);
      yNom = z.y + z.h - h - 24;
      couleur = CLAIR;
      const debut = Math.max(z.y, yNom - 110);
      const hVoile = z.y + z.h - debut;
      voile({ x: z.x, y: debut, l: z.l, h: hVoile }, FONCE, [[0, 0], [(yNom - debut) / hVoile, 0.74], [1, 0.94]]);
    }
    ecrire(plat.nom, z.x + 28, yNom, l, { graisse: 700, taille, couleur, max: 2 });
    if (hDetail > 0) ecrire(plat.description ?? "", z.x + 28, yNom + hNom + 4, l, { graisse: 500, taille: tailleDetail, couleur, max: 2 });
    c.restore();
  };

  /** Plats en lignes, avec leur photo ronde, aussi grands que la place le permet. Deux colonnes s'il y en a beaucoup. */
  const liste = async (choisis: PlatAffiche[], z: Zone, tailleMax: number) => {
    const images = await Promise.all(choisis.map((p) => chargerPhoto(p.photoCle)));
    const colonnes = choisis.length > (grand ? 8 : 5) ? 2 : 1;
    const lColonne = (z.l - (colonnes - 1) * 48) / colonnes;
    const rangs = Math.ceil(choisis.length / colonnes);
    const avecPhotos = images.some(Boolean);

    const mesurer = (taille: number, o: { details: boolean; ronds: boolean; max: number }) => {
      const rond = o.ronds && avecPhotos ? taille * 2.1 : 0;
      const retrait = rond > 0 ? rond + taille * 0.5 : 36;
      const l = lColonne - retrait;
      const tailleDetail = taille * 0.55;
      const plats = choisis.map((p) => {
        police(700, taille);
        const nom = lignesDe(p.nom, l, o.max).length * taille * 1.2;
        police(500, tailleDetail);
        const detail = o.details && p.description ? lignesDe(p.description, l, 2).length * tailleDetail * 1.2 : 0;
        return { nom, detail };
      });
      const hauteurs = Array.from({ length: rangs }, (_, r) => Math.max(rond, ...plats.slice(r * colonnes, (r + 1) * colonnes).map((m) => m.nom + m.detail)));
      const ecart = taille * 0.45;
      return { taille, tailleDetail, rond, retrait, l, max: o.max, plats, hauteurs, ecart, total: hauteurs.reduce((n, h) => n + h, 0) + ecart * (rangs - 1) };
    };
    // On enlève d'abord les descriptions, puis les photos, avant de rendre les noms trop petits.
    const essais = [
      { details: true, ronds: true, max: 2, min: 44 },
      { details: false, ronds: true, max: 2, min: 34 },
      { details: false, ronds: false, max: 1, min: 20 },
    ];
    let m = mesurer(20, essais[2]);
    recherche: for (const essai of essais) {
      for (let taille = tailleMax; taille >= essai.min; taille -= 2) {
        const mesure = mesurer(taille, essai);
        if (mesure.total <= z.h) {
          m = mesure;
          break recherche;
        }
      }
    }
    // La place qui reste aère les lignes, sans les disperser.
    const ecart = m.ecart + (rangs > 1 ? Math.min(m.taille * 0.7, Math.max(0, z.h - m.total) / (rangs - 1)) : 0);
    let yRang = z.y;
    for (const [r, h] of m.hauteurs.entries()) {
      for (let k = 0; k < colonnes; k++) {
        const i = r * colonnes + k;
        const plat = choisis[i];
        if (!plat) break;
        const x = z.x + k * (lColonne + 48);
        const { nom, detail } = m.plats[i];
        const yNom = yRang + (h - nom - detail) / 2;
        if (m.rond > 0) {
          const photo = images[i];
          const rond = { x, y: yRang + (h - m.rond) / 2, l: m.rond, h: m.rond };
          c.save();
          arrondi(rond, m.rond / 2);
          c.fillStyle = secondaire;
          c.fill();
          c.clip();
          if (photo) remplir(photo, rond);
          c.restore();
          if (!photo) {
            const initiale = plat.nom.charAt(0).toUpperCase();
            police(700, m.taille);
            c.fillStyle = texteSur(secondaire);
            c.textBaseline = "middle";
            c.fillText(initiale, x + (m.rond - c.measureText(initiale).width) / 2, rond.y + m.rond / 2 + 2);
          }
        } else {
          c.fillStyle = accent;
          arrondi({ x, y: yNom + m.taille * 0.1, l: 10, h: nom + detail - m.taille * 0.2 }, 5);
          c.fill();
        }
        ecrire(plat.nom, x + m.retrait, yNom, m.l, { graisse: 700, taille: m.taille, couleur: texte, max: m.max });
        if (detail > 0) ecrire(plat.description ?? "", x + m.retrait, yNom + nom, m.l, { graisse: 500, taille: m.tailleDetail, couleur: texte, max: 2 });
      }
      yRang += h + ecart;
    }
  };

  /** Restaurant, « Au menu », jour et service. Renvoie la place laissée aux plats. */
  const entete = (): Zone => {
    poserLogo();
    let y = ecrire(textes.restaurant, MARGE, haut, aCoteDuLogo, { graisse: 700, taille: grand ? 48 : 38, couleur: accent });
    y = ecrire(textes.titre, MARGE, y, aCoteDuLogo, { graisse: 700, taille: grand ? 132 : 88, couleur: texte });
    y = jourEtService(y + 8, texte) + (grand ? 48 : 30);
    return { x: MARGE, y, l: utile, h: finContenu - y };
  };

  if (modele === "liste") await liste(plats, entete(), grand ? 76 : 60);
  else if (modele === "vedette") {
    const [premier, ...autres] = plats;
    const photo = await chargerPhoto(premier.photoCle);
    // La photo occupe tout le haut, puis se fond dans la couleur du restaurant.
    const h = hauteur * (autres.length > 0 ? 0.5 : 0.62);
    const zonePhoto = { x: 0, y: 0, l: largeur, h };
    if (photo) {
      remplir(photo, zonePhoto);
      voile({ ...zonePhoto, h: haut + (grand ? 260 : 190) }, FONCE, [[0, 0.8], [0.7, 0.66], [1, 0]]);
      const fondu = grand ? 300 : 170;
      voile({ x: 0, y: h - fondu, l: largeur, h: fondu + 1 }, principale, [[0, 0], [0.75, 0.85], [1, 1]]);
    }
    const surPhoto = photo ? CLAIR : texte;
    poserLogo();
    const y = ecrire(textes.restaurant, MARGE, haut, aCoteDuLogo, { graisse: 700, taille: grand ? 56 : 42, couleur: surPhoto });
    const finEntete = jourEtService(Math.max(y, haut + coteLogo) + 8, surPhoto);
    // Sans photo, le nom du plat suit directement l'en-tête.
    let yPlat = photo ? h - (grand ? 30 : 16) : finEntete + (grand ? 160 : 40);
    yPlat = ecrire(textes.titre, MARGE, yPlat, utile, { graisse: 700, taille: grand ? 44 : 32, couleur: accent });
    yPlat = ecrire(premier.nom, MARGE, yPlat, utile, { graisse: 700, taille: grand ? 96 : 64, couleur: texte, max: 2 });
    if (premier.description) yPlat = ecrire(premier.description, MARGE, yPlat + 4, utile, { graisse: 500, taille: grand ? 40 : 28, couleur: texte, max: grand ? 2 : 1 });
    const suite: Zone = { x: MARGE, y: yPlat + (grand ? 44 : 20), l: utile, h: finContenu - yPlat - (grand ? 44 : 20) };
    if (autres.length > 0 && autres.length <= (grand ? 4 : 2)) await liste(autres, suite, grand ? 52 : 38);
    else if (autres.length > 0) ecrire(textes.aussi(autres.map((p) => p.nom).join(", ")), suite.x, suite.y, suite.l, { graisse: 500, taille: grand ? 40 : 28, couleur: texte, max: Math.max(1, Math.floor(suite.h / (grand ? 48 : 34))) });
  } else {
    const zone = entete();
    // Un nombre impair de plats met le premier en grand : autant que ce soit un plat avec photo.
    const ordre = [...plats].sort((a, b) => Number(b.photoCle !== null) - Number(a.photoCle !== null));
    const montres = ordre.slice(0, photosMax);
    const reste = ordre.slice(photosMax);
    const tailleReste = grand ? 34 : 28;
    const hReste = reste.length > 0 ? tailleReste * 2.4 + 20 : 0;
    const cases = grille(montres.length, { ...zone, h: zone.h - hReste }, ECART);
    for (const [i, p] of montres.entries()) await carte(p, cases[i], cases[i].l > utile * 0.7 ? (grand ? 60 : 42) : grand ? 42 : 32);
    if (reste.length > 0) ecrire(textes.aussi(reste.map((p) => p.nom).join(", ")), zone.x, zone.y + zone.h - hReste + 20, zone.l, { graisse: 500, taille: tailleReste, couleur: texte, max: 2 });
  }

  let image: Blob | null = null;
  for (const qualite of [0.88, 0.78, 0.68, 0.55, 0.4]) {
    image = await new Promise<Blob | null>((finir) => toile.toBlob(finir, "image/jpeg", qualite));
    if (!image || image.size <= POIDS_MAX) break;
  }
  return image;
}
