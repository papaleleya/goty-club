// GOTY Club : les affiches à partager (hors maquette).
// Deux images que le navigateur dessine lui-même, dans l'habit « Nuit bleue » du site :
// - le récap d'un tournoi : le GOAT, et le tableau de ses derniers tours, jaquette contre jaquette ;
// - la liste des GOTY : une jaquette par année.
// Rien n'est envoyé nulle part : l'image est fabriquée sur l'appareil de la personne, et c'est elle qui la partage.
// La mise en page est calculée par des fonctions pures, testées (npm test) ; le dessin, lui, a besoin d'un navigateur.

import { adresseJaquette, anneesDe, gotyDe, libelleCompteur } from './logique.js';
import { arbreDuTournoi, etatDuTournoi, nomDeLEdition, nomDuTournoiPartage, parcoursDuVainqueur } from './tournoi.js';
import { nomDeCategorie } from './categories.js';

/** L'adresse du site, écrite en bas de chaque affiche. Un test la compare à celle de outils/publier.js. */
export const ADRESSE_DU_SITE = 'https://papaleleya.github.io/goty-club/';

/** Le nombre de tours que l'affiche d'un tournoi peut montrer, finale comprise : des seizièmes à la finale, 32 jeux. */
export const TOURS_DE_L_AFFICHE = 5;

/** La largeur d'une affiche, en pixels. Sa hauteur dépend de ce qu'elle montre. */
export const LARGEUR = 1080;

const MARGE = 44;
const ENTETE = 128; // le logo et le nom du tournoi
const PIED = 100; // l'adresse du site et le crédit des jaquettes

// Les couleurs de la DA « Nuit bleue » (les mêmes qu'en haut de css/styles.css).
const NUIT = '#0B1033';
const NUIT_CLAIRE = '#141C52';
const NUIT_PROFONDE = '#070A26';
const CLAIR = '#F3F5FF';
const DOUX = '#B9C2F0';
const BLEU = '#AFC3FF';
const ORANGE = '#FFB170';
const ORANGE_SOMBRE = '#B4530F';
const ENCRE = '#0E143F';

const TITRES = 'Montserrat, "Arial Black", sans-serif';
const TEXTE = 'Inter, system-ui, sans-serif';

/** L'étoile du site, dans un carré de 24 de côté (le même tracé que dans index.html). */
const ETOILE = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z';

/** Une jaquette est toujours au format 3 sur 4. */
const hauteurDe = (largeur) => Math.round((largeur * 4) / 3);

// ---------- La mise en page (sans navigateur) ----------

/**
 * Les tailles du tableau d'une affiche, selon le nombre de colonnes de chaque côté de la finale (de 0 à 4) :
 * la largeur d'une jaquette, l'écart entre deux colonnes, la largeur des deux jaquettes de la finale,
 * la place du « VS » entre elles, et l'air laissé entre deux duels.
 */
const TAILLES_DU_TABLEAU = [
  { jaquette: 0, ecart: 0, finale: 210, vs: 96, air: 0 },
  { jaquette: 150, ecart: 46, finale: 176, vs: 64, air: 34 },
  { jaquette: 118, ecart: 32, finale: 136, vs: 44, air: 28 },
  { jaquette: 92, ecart: 27, finale: 96, vs: 30, air: 22 },
  { jaquette: 70, ecart: 22, finale: 84, vs: 32, air: 14 },
];

/** L'espace entre les deux jaquettes d'un duel, posées l'une sous l'autre. */
const ENTRE_DEUX = 6;

/** À partir de quatre rangées par côté, le GOAT se loge au milieu du tableau ; il faut alors au moins cette hauteur. */
const RANGEES_POUR_LE_CENTRE = 4;
const HAUTEUR_AVEC_LE_CENTRE = 1480;

/** Sinon, le GOAT est présenté au-dessus du tableau, dans une bande de cette hauteur. */
const HAUTEUR_DU_HEROS = 500;

/**
 * La mise en page de l'affiche d'un tournoi, d'après son arbre (voir arbreDuTournoi dans js/tournoi.js).
 * Deux allures. Petit tournoi : le GOAT en haut, le tableau dessous. À partir de seize jeux montrés : le tableau
 * prend toute l'affiche et le GOAT se loge en son centre, au-dessus de la finale, comme sur une affiche de tournoi.
 *
 * Renvoie les mesures dont le dessin a besoin, en pixels :
 * - largeur, hauteur : la taille de l'affiche ;
 * - auCentre         : vrai si le GOAT est au centre du tableau ;
 * - colonnes, rangees, rangee : le nombre de colonnes par côté, de rangées, et la hauteur d'une rangée ;
 * - jaquette { w, h }, boite (la hauteur d'un duel : deux jaquettes), ecart ;
 * - finale { w, h, vs, x: [gauche, droite] } : les deux jaquettes de la finale, côte à côte ;
 * - xGauche, xDroite : l'abscisse de chaque colonne, du tour le plus ancien au plus récent ;
 * - tableau { x, y, w, h } : la place du tableau ;
 * - heros { x, y, w, h }   : la place du GOAT ;
 * - suite { x, y, w, h }   : au centre seulement, la place sous la finale (le parcours du GOAT), sinon null.
 */
export function miseEnPageDuTournoi(arbre) {
  const colonnes = Math.min(arbre.moities[0].tours.length, TAILLES_DU_TABLEAU.length - 1);
  const taille = TAILLES_DU_TABLEAU[colonnes];
  const rangees = Math.max(arbre.moities[0].rangees, arbre.moities[1].rangees, 1);
  const auCentre = colonnes > 0 && rangees >= RANGEES_POUR_LE_CENTRE;

  const jaquette = { w: taille.jaquette, h: hauteurDe(taille.jaquette) };
  const boite = colonnes > 0 ? 2 * jaquette.h + ENTRE_DEUX : 0;
  const finale = { w: taille.finale, h: hauteurDe(taille.finale), vs: taille.vs, x: [0, 0] };

  const naturelle = Math.max(rangees * (boite + taille.air), finale.h + 60);
  const hauteurDuTableau = auCentre ? Math.max(naturelle, HAUTEUR_AVEC_LE_CENTRE) : naturelle;
  const pas = jaquette.w + taille.ecart;
  const largeurDuTableau = 2 * colonnes * pas + 2 * finale.w + finale.vs;
  const x = Math.round((LARGEUR - largeurDuTableau) / 2);
  const y = ENTETE + (auCentre ? 0 : HAUTEUR_DU_HEROS);

  finale.x = [x + colonnes * pas, x + colonnes * pas + finale.w + finale.vs];
  const xGauche = Array.from({ length: colonnes }, (_, rang) => x + rang * pas);
  const xDroite = Array.from({ length: colonnes }, (_, rang) => finale.x[1] + finale.w + taille.ecart + (colonnes - 1 - rang) * pas);

  // Au centre : entre les deux colonnes les plus proches de la finale, au-dessus et au-dessous d'elle.
  const epaisseur = Math.max(boite, finale.h) / 2 + 28;
  const centre = colonnes > 0 ? { x: xGauche[colonnes - 1], w: xDroite[colonnes - 1] + jaquette.w - xGauche[colonnes - 1] } : null;
  const heros = auCentre
    ? { x: centre.x, y, w: centre.w, h: hauteurDuTableau / 2 - epaisseur }
    : { x: MARGE, y: ENTETE, w: LARGEUR - 2 * MARGE, h: HAUTEUR_DU_HEROS - 36 };
  const suite = auCentre
    ? { x: centre.x, y: y + hauteurDuTableau / 2 + epaisseur, w: centre.w, h: hauteurDuTableau / 2 - epaisseur }
    : null;

  return {
    largeur: LARGEUR,
    hauteur: Math.round(y + hauteurDuTableau + (auCentre ? 30 : 46) + PIED),
    auCentre,
    colonnes,
    rangees,
    rangee: hauteurDuTableau / rangees,
    jaquette,
    boite,
    ecart: taille.ecart,
    finale,
    xGauche,
    xDroite,
    tableau: { x, y, w: largeurDuTableau, h: hauteurDuTableau },
    heros,
    suite,
  };
}

/** L'affiche de la liste vise cette hauteur : à peu près le format 4 sur 5, celui d'une image postée. */
const HAUTEUR_VISEE = 1350;
const COLONNES_MAX = 8;
const TITRE_DE_LA_LISTE = 250; // la place du surtitre, du titre et du compteur
const GOAT_DE_LA_LISTE = 190; // la place du bloc « Mon GOAT », quand il y en a un
const ETIQUETTE_D_ANNEE = 48; // la place de l'année écrite sous chaque jaquette

/**
 * La mise en page de l'affiche de la liste, d'après le nombre de GOTY à montrer : une grille de jaquettes.
 * Le nombre de colonnes est celui qui rapproche le plus l'affiche de la hauteur visée, sans jamais faire
 * plus de rangées que de colonnes (deux jeux se montrent côte à côte, pas l'un sous l'autre).
 * Renvoie { largeur, hauteur, colonnes, rangees, jaquette { w, h }, ecart, grille { y, h }, goat { y, h } ou null }.
 * Les jeux se répartissent ensuite entre les rangées avec repartirEnRangees().
 */
export function miseEnPageDeLaListe(nombre, avecGoat = false) {
  const combien = Math.max(0, Math.floor(nombre));
  const goat = avecGoat ? { y: ENTETE + TITRE_DE_LA_LISTE, h: GOAT_DE_LA_LISTE - 30 } : null;
  const yDeLaGrille = ENTETE + TITRE_DE_LA_LISTE + (avecGoat ? GOAT_DE_LA_LISTE : 0);
  let meilleure = null;
  for (let colonnes = 1; colonnes <= COLONNES_MAX; colonnes += 1) {
    const rangees = Math.max(1, Math.ceil(combien / colonnes));
    if (rangees > colonnes && colonnes < COLONNES_MAX) continue;
    const ecart = colonnes >= 6 ? 14 : 20;
    const w = Math.min(280, Math.floor((LARGEUR - 2 * MARGE - (colonnes - 1) * ecart) / colonnes));
    const h = hauteurDe(w);
    const hauteurDeLaGrille = combien === 0 ? 120 : rangees * (h + ETIQUETTE_D_ANNEE) + (rangees - 1) * ecart;
    const hauteur = yDeLaGrille + hauteurDeLaGrille + 36 + PIED;
    const distance = Math.abs(hauteur - HAUTEUR_VISEE);
    if (!meilleure || distance < meilleure.distance) {
      meilleure = { distance, largeur: LARGEUR, hauteur, colonnes, rangees, jaquette: { w, h }, ecart, grille: { y: yDeLaGrille, h: hauteurDeLaGrille }, goat };
    }
  }
  const { distance, ...page } = meilleure;
  return page;
}

/**
 * Répartit des jeux en rangées de longueurs voisines : 7 jeux sur deux rangées font 4 et 3, pas 5 et 2.
 * Renvoie le nombre de jeux de chaque rangée, de la première à la dernière.
 */
export function repartirEnRangees(nombre, rangees) {
  const combien = Math.max(1, Math.floor(rangees));
  const base = Math.floor(nombre / combien);
  const enPlus = nombre % combien;
  return Array.from({ length: combien }, (_, rang) => base + (rang < enPlus ? 1 : 0));
}

/**
 * Coupe un texte en lignes qui tiennent dans une largeur. « mesurer » rend la largeur d'un bout de texte.
 * S'il faudrait plus de « lignesMax » lignes, la dernière gardée se termine par « … ».
 * Renvoie { lignes, coupe } : les lignes, et si le texte a dû être coupé.
 */
export function couperEnLignes(mesurer, texte, largeur, lignesMax = Infinity) {
  const mots = String(texte).split(/\s+/).filter(Boolean);
  const lignes = [];
  let ligne = '';
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (ligne && mesurer(essai) > largeur) {
      lignes.push(ligne);
      ligne = mot;
    } else {
      ligne = essai;
    }
  }
  if (ligne) lignes.push(ligne);
  if (lignes.length <= lignesMax) return { lignes, coupe: false };

  const gardees = lignes.slice(0, Math.max(1, lignesMax));
  let derniere = gardees[gardees.length - 1];
  while (derniere.length > 1 && mesurer(`${derniere}…`) > largeur) derniere = derniere.slice(0, -1).trimEnd();
  gardees[gardees.length - 1] = `${derniere}…`;
  return { lignes: gardees, coupe: true };
}

/**
 * Comme couperEnLignes, mais avec des lignes de longueurs voisines : « GRAN TURISMO 7 » sur deux lignes donne
 * « GRAN » puis « TURISMO 7 », pas « GRAN TURISMO » puis un « 7 » tout seul. On resserre la largeur tant que
 * le nombre de lignes ne change pas.
 */
export function couperEnLignesEquilibrees(mesurer, texte, largeur, lignesMax = Infinity) {
  const depart = couperEnLignes(mesurer, texte, largeur, lignesMax);
  if (depart.coupe || depart.lignes.length < 2) return depart;
  const tient = (essai, limite) =>
    !essai.coupe && essai.lignes.length === depart.lignes.length && essai.lignes.every((ligne) => mesurer(ligne) <= limite);
  let trop = 0; // une largeur trop étroite
  let assez = largeur; // une largeur qui convient
  for (let tour = 0; tour < 14; tour += 1) {
    const milieu = (trop + assez) / 2;
    if (tient(couperEnLignes(mesurer, texte, milieu, lignesMax), milieu)) assez = milieu;
    else trop = milieu;
  }
  return couperEnLignes(mesurer, texte, assez, lignesMax);
}

/** Le nom court d'un tour, écrit au-dessus de sa colonne : « Seizièmes de finale » devient « 16es ». */
export function nomCourtDuTour(nom) {
  const courts = {
    'Tour préliminaire': 'Prélim.',
    'Seizièmes de finale': '16es',
    'Huitièmes de finale': '8es',
    'Quarts de finale': 'Quarts',
    'Demi-finales': 'Demies',
    Finale: 'Finale',
  };
  return courts[nom] || String(nom).replace(/ de finale$/, '');
}

/** « Élu parmi 32 jeux de la catégorie RPG, en 31 duels. », avec le numéro de l'édition à partir de la deuxième. */
export function phraseDuSacre(tournoi, edition = 0) {
  const nombre = tournoi.participants.length;
  const duels = Math.max(nombre - 1, 0);
  let parmi = `${nombre} jeux`;
  if (tournoi.source === 'liste') parmi = `mes ${nombre} GOTY`;
  else if (tournoi.categorie) parmi = `${nombre} jeux de la catégorie ${nomDeCategorie(tournoi.categorie)}`;
  else if (tournoi.auHasard) parmi = `${nombre} jeux tirés au sort`;
  const debut = edition > 1 ? `${nomDeLEdition(edition)}. ` : '';
  return `${debut}Élu parmi ${parmi}, en ${duels} duel${duels > 1 ? 's' : ''}.`;
}

// ---------- Les outils de dessin (dans un navigateur) ----------

/** Trace un rectangle aux coins arrondis, sans le remplir. */
function arrondi(ctx, x, y, w, h, rayon) {
  const r = Math.max(0, Math.min(rayon, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** L'étoile du site, centrée sur un point. */
function etoile(ctx, cx, cy, taille, couleur) {
  ctx.save();
  ctx.translate(cx - taille / 2, cy - taille / 2);
  ctx.scale(taille / 24, taille / 24);
  ctx.fillStyle = couleur;
  ctx.fill(new Path2D(ETOILE));
  ctx.restore();
}

/** L'espace entre les lettres, pour les étiquettes en capitales. Sans effet sur un navigateur qui ne sait pas faire. */
function espacer(ctx, pixels) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${pixels}px`;
}

/** Règle la police : la graisse, la taille, la famille, et l'espace entre les lettres. */
function police(ctx, graisse, taille, famille, espace = 0) {
  ctx.font = `${graisse} ${taille}px ${famille}`;
  espacer(ctx, espace);
}

/** Une lueur ronde, de la couleur donnée (trois nombres) au transparent. */
function lueur(ctx, x, y, rayon, couleur, force) {
  const degrade = ctx.createRadialGradient(x, y, 0, x, y, rayon);
  degrade.addColorStop(0, `rgba(${couleur}, ${force})`);
  degrade.addColorStop(1, `rgba(${couleur}, 0)`);
  ctx.fillStyle = degrade;
  ctx.fillRect(x - rayon, y - rayon, 2 * rayon, 2 * rayon);
}

/** Le fond : la nuit du site, ses trois lueurs et un semis d'étincelles (toujours le même, d'une affiche à l'autre). */
function dessinerLeFond(ctx, largeur, hauteur) {
  const nuit = ctx.createLinearGradient(0, 0, 0, hauteur);
  nuit.addColorStop(0, NUIT);
  nuit.addColorStop(0.5, NUIT_CLAIRE);
  nuit.addColorStop(1, NUIT);
  ctx.fillStyle = nuit;
  ctx.fillRect(0, 0, largeur, hauteur);
  lueur(ctx, largeur * 0.1, hauteur * 0.08, largeur * 0.75, '74, 108, 255', 0.34);
  lueur(ctx, largeur * 0.98, hauteur * 0.45, largeur * 0.8, '140, 96, 255', 0.24);
  lueur(ctx, largeur * 0.25, hauteur * 0.95, largeur * 0.85, '255, 142, 68', 0.15);

  let graine = 20261129;
  const hasard = () => {
    graine = (graine * 1664525 + 1013904223) % 4294967296;
    return graine / 4294967296;
  };
  for (let rang = 0; rang < Math.round(hauteur / 12); rang += 1) {
    const x = hasard() * largeur;
    const y = hasard() * hauteur;
    const rayon = 0.8 + hasard() * 1.7;
    ctx.fillStyle = `rgba(243, 245, 255, ${(0.1 + hasard() * 0.4).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, rayon, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/** L'en-tête : le logo à gauche, et à droite une pastille qui dit de quoi parle l'affiche. */
function dessinerLEntete(ctx, mention) {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  etoile(ctx, MARGE + 20, 64, 40, ORANGE);
  police(ctx, 900, 34, TITRES, 1.5);
  ctx.fillStyle = CLAIR;
  ctx.fillText('GOTY CLUB', MARGE + 52, 66);
  const logo = ctx.measureText('GOTY CLUB').width + 52;

  // La pastille rétrécit si son texte est long, pour ne pas toucher le logo.
  const texte = mention.toUpperCase();
  const place = LARGEUR - 2 * MARGE - logo - 40;
  let taille = 22;
  police(ctx, 700, taille, TEXTE, 2.4);
  while (taille > 14 && ctx.measureText(texte).width + 44 > place) {
    taille -= 1;
    police(ctx, 700, taille, TEXTE, 2.4);
  }
  const largeur = Math.min(ctx.measureText(texte).width + 44, place);
  const x = LARGEUR - MARGE - largeur;
  arrondi(ctx, x, 40, largeur, 52, 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();
  ctx.fillStyle = BLEU;
  ctx.fillText(texte, x + 22, 67, largeur - 40);
  espacer(ctx, 0);
}

/** Le pied : l'invitation à venir sur le site, et le crédit des jaquettes. */
function dessinerLePied(ctx, hauteur, invitation) {
  const y = hauteur - 46;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(MARGE, hauteur - PIED + 10, LARGEUR - 2 * MARGE, 1.5);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  police(ctx, 400, 24, TEXTE);
  ctx.fillStyle = DOUX;
  ctx.fillText(invitation, MARGE, y);
  const avance = ctx.measureText(`${invitation} `).width;
  police(ctx, 700, 24, TEXTE);
  ctx.fillStyle = ORANGE;
  ctx.fillText(ADRESSE_DU_SITE.replace(/^https?:\/\//, '').replace(/\/$/, ''), MARGE + avance, y);
  ctx.textAlign = 'right';
  police(ctx, 400, 20, TEXTE);
  ctx.fillStyle = DOUX;
  ctx.fillText('Jaquettes : IGDB', LARGEUR - MARGE, y);
  ctx.textAlign = 'left';
}

/**
 * Écrit des lignes l'une sous l'autre. « haut » est le haut de la première ligne ; renvoie le bas de la dernière.
 * Chaque ligne est resserrée si, malgré tout, elle dépasse de la largeur donnée (un mot très long).
 */
function ecrireLesLignes(ctx, lignes, x, haut, taille, interligne, largeur) {
  ctx.textBaseline = 'alphabetic';
  lignes.forEach((ligne, rang) => ctx.fillText(ligne, x, haut + taille * 0.82 + rang * interligne, largeur));
  return haut + taille + (lignes.length - 1) * interligne;
}

/**
 * Trouve la plus grande taille à laquelle un titre tient dans la largeur et le nombre de lignes donnés.
 * À la plus petite, il est coupé avec « … » s'il le faut. Laisse la police réglée sur la taille retenue.
 */
function ajusterLeTitre(ctx, texte, largeur, lignesMax, tailles, graisse = 900) {
  let retenu = null;
  for (const taille of tailles) {
    police(ctx, graisse, taille, TITRES);
    const coupe = couperEnLignesEquilibrees((bout) => ctx.measureText(bout).width, texte, largeur, lignesMax);
    retenu = { taille, lignes: coupe.lignes };
    if (!coupe.coupe && coupe.lignes.every((ligne) => ctx.measureText(ligne).width <= largeur)) break;
  }
  return retenu;
}

/** Un texte sur une seule ligne, coupé avec « … » s'il est trop long. */
function surUneLigne(ctx, texte, largeur) {
  return couperEnLignes((bout) => ctx.measureText(bout).width, texte, largeur, 1).lignes[0] || '';
}

// ---------- Les jaquettes ----------

/** Le temps laissé à une jaquette pour arriver. Passé ce délai, l'étoile du site prend sa place. */
const DELAI_D_UNE_IMAGE = 12000;

/** Transforme un fichier d'image reçu en une image que le dessin sait poser. */
async function imageDepuis(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      // certains navigateurs refusent certains fichiers : on passe par une balise image
    }
  }
  return new Promise((resoudre) => {
    const adresse = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(adresse);
      resoudre(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(adresse);
      resoudre(null);
    };
    image.src = adresse;
  });
}

/**
 * Va chercher une jaquette chez IGDB de façon à pouvoir la dessiner dans une image (le navigateur exige pour ça
 * un accord du serveur, que les balises image de la page ne demandent pas). Si le navigateur ressort de sa mémoire
 * une copie reçue sans cet accord, un second essai demande la même image à une adresse qu'il n'a jamais vue.
 * Renvoie null si l'image n'arrive pas.
 */
async function chargerLImage(adresse) {
  if (!adresse || typeof fetch !== 'function') return null;
  for (const essai of [adresse, `${adresse}?affiche=1`]) {
    const controle = typeof AbortController === 'function' ? new AbortController() : null;
    const minuteur = controle ? setTimeout(() => controle.abort(), DELAI_D_UNE_IMAGE) : null;
    try {
      const reponse = await fetch(essai, {
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controle ? controle.signal : undefined,
      });
      if (!reponse.ok) continue;
      const image = await imageDepuis(await reponse.blob());
      if (image) return image;
    } catch {
      // réseau coupé, accord refusé ou délai dépassé : on tente l'adresse suivante, puis on fait sans
    } finally {
      if (minuteur !== null) clearTimeout(minuteur);
    }
  }
  return null;
}

/** Charge les jaquettes d'une liste de jeux, une seule fois chacune. Renvoie une table : id du jeu → image ou null. */
async function chargerLesJaquettes(jaquettes, jeux, taille = 'cover_big') {
  const uniques = new Map();
  for (const jeu of jeux) if (jeu && !uniques.has(jeu.id)) uniques.set(jeu.id, null);
  await Promise.all(
    [...uniques.keys()].map(async (id) => {
      uniques.set(id, await chargerLImage(adresseJaquette(jaquettes, id, taille)));
    }),
  );
  return uniques;
}

/**
 * Pose une jaquette dans un cadre aux coins arrondis, rognée comme le fait le site (le cadre est rempli, le
 * surplus est coupé). Sans image : l'étoile du site et le titre du jeu, pour qu'on sache lequel c'est.
 * « eteinte » assombrit la jaquette (un jeu éliminé) ; « anneau » et « epaisseur » lui donnent un contour.
 */
function dessinerLaJaquette(ctx, image, jeu, x, y, w, h, reglages = {}) {
  const rayon = reglages.rayon ?? Math.max(6, Math.round(w * 0.1));
  ctx.save();
  arrondi(ctx, x, y, w, h, rayon);
  ctx.clip();
  ctx.fillStyle = NUIT_PROFONDE;
  ctx.fillRect(x, y, w, h);
  if (image && image.width > 0 && image.height > 0) {
    const echelle = Math.max(w / image.width, h / image.height);
    const largeur = w / echelle;
    const hauteur = h / echelle;
    ctx.drawImage(image, (image.width - largeur) / 2, (image.height - hauteur) / 2, largeur, hauteur, x, y, w, h);
  } else {
    etoile(ctx, x + w / 2, y + h * 0.34, Math.min(w, h) * 0.26, 'rgba(175, 195, 255, 0.4)');
    if (jeu && jeu.title) {
      const taille = Math.max(11, Math.round(w * 0.11));
      police(ctx, 700, taille, TEXTE);
      ctx.fillStyle = DOUX;
      ctx.textAlign = 'center';
      const coupe = couperEnLignes((bout) => ctx.measureText(bout).width, jeu.title, w - 12, 3);
      ecrireLesLignes(ctx, coupe.lignes, x + w / 2, y + h * 0.56, taille, taille * 1.2, w - 8);
      ctx.textAlign = 'left';
    }
  }
  if (reglages.eteinte) {
    ctx.fillStyle = `rgba(9, 12, 44, ${reglages.eteinte})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  if (reglages.anneau) {
    const epaisseur = reglages.epaisseur || 2;
    ctx.lineWidth = epaisseur;
    ctx.strokeStyle = reglages.anneau;
    arrondi(ctx, x + epaisseur / 2, y + epaisseur / 2, w - epaisseur, h - epaisseur, rayon);
    ctx.stroke();
  }
}

/** Une lueur orange derrière un cadre : celle du jeu élu, comme l'anneau du site. */
function halo(ctx, x, y, w, h, rayon, force = 0.55) {
  ctx.save();
  ctx.shadowColor = `rgba(255, 150, 80, ${force})`;
  ctx.shadowBlur = 38;
  ctx.fillStyle = `rgba(255, 150, 80, ${force})`;
  arrondi(ctx, x, y, w, h, rayon);
  ctx.fill();
  ctx.restore();
}

/** Attend que les polices du site soient prêtes pour les textes à écrire, lettres accentuées comprises. */
async function attendreLesPolices(textes) {
  if (!document.fonts || typeof document.fonts.load !== 'function') return;
  const tout = textes.filter(Boolean).join(' ');
  try {
    await Promise.all([
      document.fonts.load('900 40px Montserrat', tout),
      document.fonts.load('800 40px Montserrat', tout),
      document.fonts.load('700 24px Inter', tout),
      document.fonts.load('400 24px Inter', tout),
    ]);
  } catch {
    // sans les polices du site, le navigateur écrit avec les siennes
  }
}

/** Une toile de la taille voulue, et son pinceau. */
function nouvelleToile(largeur, hauteur) {
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  return { toile, ctx: toile.getContext('2d') };
}

// ---------- L'affiche d'un tournoi ----------

const TRAIT = 'rgba(175, 195, 255, 0.42)';

/** Un trait du tableau, en angles droits, d'un point à l'autre en passant par une verticale. */
function trait(ctx, x1, y1, xMilieu, x2, y2, duVainqueur) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(xMilieu, y1);
  ctx.lineTo(xMilieu, y2);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = duVainqueur ? 4 : 2.5;
  ctx.strokeStyle = duVainqueur ? ORANGE : TRAIT;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Le tableau : les traits d'abord, puis les duels (deux jaquettes l'une sous l'autre), puis la finale au milieu. */
function dessinerLeTableau(ctx, arbre, page, images) {
  const { jaquette, finale, rangee, boite } = page;
  const yFinale = page.tableau.y + page.tableau.h / 2;
  const idDuGoat = arbre.vainqueur.id;
  const cotes = arbre.moities.map((moitie, cote) => ({
    moitie,
    x: cote === 0 ? page.xGauche : page.xDroite,
    // Le bord d'une colonne tourné vers la finale, et celui tourné vers l'extérieur.
    versLeCentre: (x) => (cote === 0 ? x + jaquette.w : x),
    versLeDehors: (x) => (cote === 0 ? x : x + jaquette.w),
    y: (hauteur) => page.tableau.y + ((page.rangees - moitie.rangees) / 2 + hauteur) * rangee,
  }));

  // 1. Les traits. Ceux par où le GOAT est passé sont orange, par-dessus les autres.
  for (const orange of [false, true]) {
    cotes.forEach((cote, numero) => {
      cote.moitie.tours.forEach((tour, rang) => {
        for (const duel of tour.duels) {
          if (rang > 0) {
            for (const lien of duel.liens) {
              const origine = cote.moitie.tours[rang - 1].duels.find((autre) => Math.abs(autre.milieu - lien) < 0.01);
              const duVainqueur = Boolean(origine && origine.duVainqueur);
              if (duVainqueur !== orange) continue;
              const depart = cote.versLeCentre(cote.x[rang - 1]);
              const arrivee = cote.versLeDehors(cote.x[rang]);
              trait(ctx, depart, cote.y(lien), (depart + arrivee) / 2, arrivee, cote.y(duel.milieu), duVainqueur);
            }
          }
          // Le dernier tour de ce côté rejoint la finale.
          if (rang === cote.moitie.tours.length - 1 && duel.duVainqueur === orange) {
            const depart = cote.versLeCentre(cote.x[rang]);
            const arrivee = numero === 0 ? finale.x[0] : finale.x[1] + finale.w;
            trait(ctx, depart, cote.y(duel.milieu), (depart + arrivee) / 2, arrivee, yFinale, duel.duVainqueur);
          }
        }
      });
    });
  }

  // 2. Les duels : le jeu gardé en pleine lumière, l'autre assombri. Celui du GOAT a son anneau orange.
  const poser = (jeu, x, y, w, h, garde, reglages = {}) => {
    const duGoat = garde && jeu.id === idDuGoat;
    if (duGoat && reglages.halo) halo(ctx, x, y, w, h, Math.round(w * 0.1));
    dessinerLaJaquette(ctx, images.get(jeu.id), jeu, x, y, w, h, {
      eteinte: garde ? 0 : reglages.eteinte || 0.56,
      anneau: duGoat ? ORANGE : garde ? 'rgba(243, 245, 255, 0.6)' : 'rgba(243, 245, 255, 0.14)',
      epaisseur: duGoat ? Math.max(3, Math.round(w * 0.04)) : 1.5,
    });
  };
  for (const cote of cotes) {
    cote.moitie.tours.forEach((tour, rang) => {
      for (const duel of tour.duels) {
        const y = cote.y(duel.milieu);
        // Un voile derrière les deux jaquettes : on voit d'un coup d'œil qu'elles forment un duel.
        arrondi(ctx, cote.x[rang] - 5, y - boite / 2 - 5, jaquette.w + 10, boite + 10, Math.round(jaquette.w * 0.1) + 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        poser(duel.gauche, cote.x[rang], y - boite / 2, jaquette.w, jaquette.h, duel.choix === 'g');
        poser(duel.droite, cote.x[rang], y + ENTRE_DEUX / 2, jaquette.w, jaquette.h, duel.choix === 'd');
      }
    });
  }

  // 3. Le nom de chaque tour, au-dessus de sa colonne.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  police(ctx, 700, page.colonnes >= 4 ? 14 : 16, TEXTE, 1.2);
  ctx.fillStyle = BLEU;
  cotes.forEach((cote) => {
    cote.moitie.tours.forEach((tour, rang) => {
      ctx.fillText(nomCourtDuTour(tour.nom).toUpperCase(), cote.x[rang] + jaquette.w / 2, page.tableau.y - 16, jaquette.w + page.ecart - 6);
    });
  });

  // 4. La finale, côte à côte au milieu.
  const yDuHaut = yFinale - finale.h / 2;
  poser(arbre.finale.gauche, finale.x[0], yDuHaut, finale.w, finale.h, arbre.finale.choix === 'g', { halo: true, eteinte: 0.4 });
  poser(arbre.finale.droite, finale.x[1], yDuHaut, finale.w, finale.h, arbre.finale.choix === 'd', { halo: true, eteinte: 0.4 });
  police(ctx, 900, Math.round(finale.vs * 0.42), TITRES);
  ctx.fillStyle = BLEU;
  ctx.fillText('VS', finale.x[0] + finale.w + finale.vs / 2, yFinale + 1);
  police(ctx, 700, page.colonnes >= 3 ? 16 : 20, TEXTE, 2.4);
  ctx.fillStyle = ORANGE;
  ctx.fillText(arbre.finale.nom.toUpperCase(), finale.x[0] + finale.w + finale.vs / 2, yDuHaut - 20);
  espacer(ctx, 0);
  ctx.textAlign = 'left';
}

/** Le GOAT en haut de l'affiche : sa jaquette dans un cadre clair penché, comme au sacre, et son nom à côté. */
function dessinerLeHerosEnHaut(ctx, zone, jeu, image, phrase) {
  // Le cadre clair, penché de trois degrés.
  const cadre = { w: 292, h: 432 };
  const cx = zone.x + 22 + cadre.w / 2;
  const cy = zone.y + zone.h / 2 + 4;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-3 * Math.PI) / 180);
  ctx.shadowColor = 'rgba(2, 4, 26, 0.55)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 20;
  arrondi(ctx, -cadre.w / 2, -cadre.h / 2, cadre.w, cadre.h, 22);
  ctx.fillStyle = CLAIR;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  dessinerLaJaquette(ctx, image, jeu, -cadre.w / 2 + 14, -cadre.h / 2 + 14, cadre.w - 28, hauteurDe(cadre.w - 28), { rayon: 12 });
  etoile(ctx, -cadre.w / 2 + 30, cadre.h / 2 - 30, 22, ORANGE_SOMBRE);
  police(ctx, 700, 19, TEXTE, 2.2);
  ctx.fillStyle = ORANGE_SOMBRE;
  ctx.textBaseline = 'middle';
  ctx.fillText('MON GOAT', -cadre.w / 2 + 48, cadre.h / 2 - 29);
  espacer(ctx, 0);
  ctx.restore();

  // Le texte, centré en hauteur dans la bande.
  const x = zone.x + cadre.w + 78;
  const largeur = zone.x + zone.w - x;
  const titre = ajusterLeTitre(ctx, jeu.title.toUpperCase(), largeur, 4, [84, 74, 64, 56, 48, 42]);
  const interligne = Math.round(titre.taille * 0.98);
  police(ctx, 400, 26, TEXTE);
  const phrases = couperEnLignes((bout) => ctx.measureText(bout).width, phrase, largeur, 3).lignes;
  const hauteur = 30 + 26 + titre.taille + (titre.lignes.length - 1) * interligne + 26 + 30 + 18 + 26 + (phrases.length - 1) * 36;
  let y = zone.y + Math.max(0, (zone.h - hauteur) / 2);

  ctx.fillStyle = ORANGE;
  ctx.fillRect(x, y + 12, 34, 3);
  police(ctx, 700, 22, TEXTE, 3);
  ctx.fillStyle = BLEU;
  ctx.textBaseline = 'middle';
  ctx.fillText('ET MON GOAT EST…', x + 48, y + 14);
  espacer(ctx, 0);
  y += 30 + 26;

  police(ctx, 900, titre.taille, TITRES);
  ctx.fillStyle = CLAIR;
  y = ecrireLesLignes(ctx, titre.lignes, x, y, titre.taille, interligne, largeur) + 26;

  police(ctx, 700, 30, TEXTE);
  const details = surUneLigne(ctx, jeu.studio ? `${jeu.annee} · ${jeu.studio}` : String(jeu.annee), largeur);
  y = ecrireLesLignes(ctx, [details], x, y, 30, 36, largeur) + 18;

  police(ctx, 400, 26, TEXTE);
  ctx.fillStyle = DOUX;
  ecrireLesLignes(ctx, phrases, x, y, 26, 36, largeur);
}

/** Le GOAT au centre du tableau : sa jaquette, son nom et la phrase du sacre, l'un sous l'autre. */
function dessinerLeHerosAuCentre(ctx, zone, jeu, image, phrase) {
  const milieu = zone.x + zone.w / 2;
  const largeur = zone.w - 12;
  const hauteurDeJaquette = Math.min(336, Math.round(zone.h * 0.52));
  const largeurDeJaquette = Math.round((hauteurDeJaquette * 3) / 4);

  const titre = ajusterLeTitre(ctx, jeu.title.toUpperCase(), largeur, 3, [44, 40, 36, 32, 28, 25]);
  const interligne = Math.round(titre.taille * 1.02);
  police(ctx, 400, 20, TEXTE);
  const phrases = couperEnLignes((bout) => ctx.measureText(bout).width, phrase, largeur, 3).lignes;
  const hauteur = 30 + 16 + hauteurDeJaquette + 22 + titre.taille + (titre.lignes.length - 1) * interligne + 14 + 24 + 12 + 20 + (phrases.length - 1) * 27;
  let y = zone.y + Math.max(6, (zone.h - hauteur) / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  police(ctx, 700, 20, TEXTE, 3);
  ctx.fillStyle = ORANGE;
  const mention = 'MON GOAT';
  const demi = ctx.measureText(mention).width / 2;
  etoile(ctx, milieu - demi - 18, y + 14, 22, ORANGE);
  ctx.fillText(mention, milieu + 12, y + 15);
  espacer(ctx, 0);
  y += 30 + 16;

  const x = Math.round(milieu - largeurDeJaquette / 2);
  halo(ctx, x, y, largeurDeJaquette, hauteurDeJaquette, 18, 0.6);
  dessinerLaJaquette(ctx, image, jeu, x, y, largeurDeJaquette, hauteurDeJaquette, { rayon: 18, anneau: CLAIR, epaisseur: 5 });
  y += hauteurDeJaquette + 22;

  police(ctx, 900, titre.taille, TITRES);
  ctx.fillStyle = CLAIR;
  y = ecrireLesLignes(ctx, titre.lignes, milieu, y, titre.taille, interligne, largeur) + 14;

  police(ctx, 700, 22, TEXTE);
  const details = surUneLigne(ctx, jeu.studio ? `${jeu.annee} · ${jeu.studio}` : String(jeu.annee), largeur);
  y = ecrireLesLignes(ctx, [details], milieu, y, 22, 28, largeur) + 12;

  police(ctx, 400, 20, TEXTE);
  ctx.fillStyle = DOUX;
  ecrireLesLignes(ctx, phrases, milieu, y, 20, 27, largeur);
  ctx.textAlign = 'left';
}

/** Sous la finale, quand le GOAT est au centre : son parcours, un jeu battu par tour. */
function dessinerLeParcours(ctx, zone, parcours, mention) {
  const milieu = zone.x + zone.w / 2;
  const largeur = zone.w - 12;
  const pied = mention ? 62 : 0;
  const pas = Math.min(64, (zone.h - 70 - pied) / Math.max(parcours.length, 1));
  const hauteur = 44 + parcours.length * pas + pied;
  let y = zone.y + Math.max(8, (zone.h - hauteur) / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  police(ctx, 700, 20, TEXTE, 3);
  ctx.fillStyle = ORANGE;
  ctx.fillText('SON PARCOURS', milieu, y + 12);
  y += 44;

  for (const etape of parcours) {
    police(ctx, 700, 14, TEXTE, 1.6);
    ctx.fillStyle = BLEU;
    ctx.fillText(etape.tour.toUpperCase(), milieu, y + pas * 0.24, largeur);
    police(ctx, 700, Math.min(23, Math.round(pas * 0.38)), TEXTE);
    ctx.fillStyle = CLAIR;
    ctx.fillText(surUneLigne(ctx, etape.battu.title, largeur), milieu, y + pas * 0.64, largeur);
    y += pas;
  }
  if (mention) {
    police(ctx, 400, 18, TEXTE);
    ctx.fillStyle = DOUX;
    const lignes = couperEnLignes((bout) => ctx.measureText(bout).width, mention, largeur, 2).lignes;
    ecrireLesLignes(ctx, lignes, milieu, y + 14, 18, 24, largeur);
  }
  espacer(ctx, 0);
  ctx.textAlign = 'left';
}

/**
 * Dessine l'affiche d'un tournoi terminé et la renvoie (une toile, « canvas »).
 * « edition » est le numéro de cette édition dans le palmarès (1 pour la première).
 */
export async function dessinerLAfficheDuTournoi({ tournoi, edition = 0, jaquettes }) {
  const arbre = arbreDuTournoi(tournoi, TOURS_DE_L_AFFICHE);
  if (!arbre) throw new Error('Le tournoi n\'est pas terminé.');
  const etat = etatDuTournoi(tournoi);
  const page = miseEnPageDuTournoi(arbre);
  const parcours = parcoursDuVainqueur(tournoi);
  const goat = arbre.vainqueur;
  const phrase = phraseDuSacre(tournoi, edition);
  const mention = `${nomDuTournoiPartage(tournoi)} · ${arbre.nombre} jeux`;

  const montres = [arbre.finale.gauche, arbre.finale.droite];
  for (const moitie of arbre.moities) for (const tour of moitie.tours) for (const duel of tour.duels) montres.push(duel.gauche, duel.droite);
  const [images, enGrand] = await Promise.all([
    chargerLesJaquettes(jaquettes, montres),
    chargerLImage(adresseJaquette(jaquettes, goat.id, 'cover_big_2x')),
    attendreLesPolices([goat.title.toUpperCase(), goat.studio, phrase, mention.toUpperCase(), ...parcours.map((etape) => etape.battu.title), ...montres.map((jeu) => jeu.title)]),
  ]);

  const { toile, ctx } = nouvelleToile(page.largeur, page.hauteur);
  dessinerLeFond(ctx, page.largeur, page.hauteur);
  dessinerLEntete(ctx, mention);
  if (!page.auCentre) {
    // Un voile de verre derrière le tableau, comme les blocs du site.
    arrondi(ctx, MARGE, page.tableau.y - 44, LARGEUR - 2 * MARGE, page.tableau.h + 74, 30);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();
  }
  dessinerLeTableau(ctx, arbre, page, images);
  const image = enGrand || images.get(goat.id);
  if (page.auCentre) {
    dessinerLeHerosAuCentre(ctx, page.heros, goat, image, phrase);
    const coupe = arbre.coupes > 0 ? `Le tableau montre les ${arbre.montres} derniers jeux du tournoi.` : '';
    dessinerLeParcours(ctx, page.suite, parcours, coupe);
  } else {
    dessinerLeHerosEnHaut(ctx, page.heros, goat, image, phrase);
  }
  dessinerLePied(ctx, page.hauteur, 'Fais ton tournoi sur');
  return toile;
}

// ---------- L'affiche de la liste ----------

/**
 * Dessine l'affiche de la liste des GOTY et la renvoie (une toile, « canvas ») : une jaquette par année élue.
 * « goat » est le GOAT de la liste, s'il y en a un (voir goatDeLaListe dans js/tournoi.js).
 */
export async function dessinerLAfficheDeLaListe({ nommes, liste, goat = null, jaquettes }) {
  const annees = anneesDe(nommes);
  const elus = annees.map((annee) => ({ annee, jeu: gotyDe(nommes, liste, annee) })).filter((ligne) => ligne.jeu);
  const page = miseEnPageDeLaListe(elus.length, Boolean(goat));
  const compteur = libelleCompteur(elus.length, annees.length);
  const periode = annees.length > 0 ? `${annees[0]} – ${annees[annees.length - 1]}` : '';

  const [images, imageDuGoat] = await Promise.all([
    chargerLesJaquettes(jaquettes, elus.map((ligne) => ligne.jeu), page.jaquette.w > 200 ? 'cover_big_2x' : 'cover_big'),
    goat ? chargerLImage(adresseJaquette(jaquettes, goat.id, 'cover_big')) : null,
    attendreLesPolices(['MA LISTE DE GOTY LE PALMARÈS MON GOAT', compteur, goat ? goat.title.toUpperCase() : '', goat ? goat.studio : '', ...elus.map((ligne) => ligne.jeu.title)]),
  ]);

  const { toile, ctx } = nouvelleToile(page.largeur, page.hauteur);
  dessinerLeFond(ctx, page.largeur, page.hauteur);
  dessinerLEntete(ctx, periode);

  // Le titre : le surtitre du site, « Ma liste de GOTY », et le compteur.
  let y = ENTETE + 14;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(MARGE, y + 12, 34, 3);
  police(ctx, 700, 22, TEXTE, 3);
  ctx.fillStyle = BLEU;
  ctx.textBaseline = 'middle';
  ctx.fillText('LE PALMARÈS', MARGE + 48, y + 14);
  espacer(ctx, 0);
  y += 48;
  const titre = ajusterLeTitre(ctx, 'MA LISTE DE GOTY', LARGEUR - 2 * MARGE, 1, [96, 88, 80, 72, 64]);
  ctx.fillStyle = CLAIR;
  y = ecrireLesLignes(ctx, titre.lignes, MARGE, y, titre.taille, titre.taille, LARGEUR - 2 * MARGE) + 22;
  police(ctx, 700, 28, TEXTE);
  ctx.fillStyle = ORANGE;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(compteur, MARGE, y + 24);

  // Le GOAT de la liste, dans un bloc de verre.
  if (page.goat && goat) {
    const bloc = { x: MARGE, y: page.goat.y, w: LARGEUR - 2 * MARGE, h: page.goat.h };
    arrondi(ctx, bloc.x, bloc.y, bloc.w, bloc.h, 26);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();
    const h = bloc.h - 32;
    const w = Math.round((h * 3) / 4);
    halo(ctx, bloc.x + 16, bloc.y + 16, w, h, 12, 0.45);
    dessinerLaJaquette(ctx, imageDuGoat, goat, bloc.x + 16, bloc.y + 16, w, h, { rayon: 12, anneau: ORANGE, epaisseur: 3 });
    const x = bloc.x + 16 + w + 26;
    const largeur = bloc.x + bloc.w - x - 24;
    etoile(ctx, x + 11, bloc.y + 38, 22, ORANGE);
    police(ctx, 700, 19, TEXTE, 2.6);
    ctx.fillStyle = ORANGE;
    ctx.textBaseline = 'middle';
    ctx.fillText('MON GOAT', x + 30, bloc.y + 39);
    espacer(ctx, 0);
    const nom = ajusterLeTitre(ctx, goat.title.toUpperCase(), largeur, 1, [42, 38, 34, 30, 26], 800);
    ctx.fillStyle = CLAIR;
    ecrireLesLignes(ctx, nom.lignes, x, bloc.y + 60, nom.taille, nom.taille, largeur);
    police(ctx, 400, 22, TEXTE);
    ctx.fillStyle = DOUX;
    const details = `${goat.annee}${goat.studio ? ` · ${goat.studio}` : ''}${goat.parmi ? ` · élu parmi ${goat.parmi} GOTY` : ''}`;
    ecrireLesLignes(ctx, [surUneLigne(ctx, details, largeur)], x, bloc.y + bloc.h - 46, 22, 26, largeur);
  }

  // La grille : une jaquette par année élue, l'année dessous. La dernière rangée est centrée.
  const { w, h } = page.jaquette;
  if (elus.length === 0) {
    police(ctx, 400, 30, TEXTE);
    ctx.fillStyle = DOUX;
    ctx.textBaseline = 'middle';
    ctx.fillText('Pas encore de GOTY. Ta liste commence ici.', MARGE, page.grille.y + 50);
  }
  const tailleDeLAnnee = w >= 200 ? 34 : w >= 130 ? 28 : 24;
  const parRangee = repartirEnRangees(elus.length, page.rangees);
  let rangee = 0;
  let place = 0; // la place du jeu dans sa rangée
  elus.forEach((ligne) => {
    if (place >= parRangee[rangee]) {
      rangee += 1;
      place = 0;
    }
    const largeurDeLaRangee = parRangee[rangee] * w + (parRangee[rangee] - 1) * page.ecart;
    const x = Math.round((LARGEUR - largeurDeLaRangee) / 2) + place * (w + page.ecart);
    const yDeLaCase = page.grille.y + rangee * (h + ETIQUETTE_D_ANNEE + page.ecart);
    place += 1;
    dessinerLaJaquette(ctx, images.get(ligne.jeu.id), ligne.jeu, x, yDeLaCase, w, h, { anneau: 'rgba(243, 245, 255, 0.28)', epaisseur: 1.5 });
    police(ctx, 900, tailleDeLAnnee, TITRES);
    ctx.fillStyle = ORANGE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ligne.annee), x + w / 2, yDeLaCase + h + ETIQUETTE_D_ANNEE / 2 + 1);
    ctx.textAlign = 'left';
  });

  dessinerLePied(ctx, page.hauteur, 'Fais ta liste sur');
  return toile;
}
