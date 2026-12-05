// GOTY Club : l'ouverture d'un booster, telle qu'elle se joue dans la page.
// Le sachet attend au milieu de la scène. On clique : il tremble, sa languette s'arrache, une lumière en sort
// (de la couleur de la plus belle carte), puis les cinq cartes, face cachée. On les retourne ensuite, et chaque
// rareté a son effet, de plus en plus fort :
// - une SR : un anneau de lumière et une lueur d'argent ;
// - une SSR : avant qu'elle se retourne, la lueur monte de l'argent à l'or (le suspense : on ne sait pas où elle
//   s'arrêtera), puis un anneau et quelques confettis dorés ;
// - une UR : la lueur monte jusqu'au violet, la page s'assombrit, la carte s'envole, fait le tour de l'écran en
//   semant des étincelles, puis vient s'ouvrir en grand au milieu, dans un éclair et une gerbe de confettis
//   (voir « L'envol », plus bas) ;
// - une LR : la page s'assombrit, des rayons tournent, la carte monte au milieu de l'écran en tremblant, puis
//   s'y retourne dans un éclair, avec une fanfare. Quelques LR ont en plus leur propre ambiance, ou une
//   cinématique : un film qui prend tout l'écran juste avant que la carte se retourne, puis recule au fond de
//   la scène et y reste, pâle, pendant que sa musique continue (voir « La cinématique », plus bas).
//
// Une carte retournée reste « vivante » tant qu'elle est en scène : elle brille sans arrêt (voir eveiller dans
// js/carte-jeu.js). Ailleurs dans le site, les cartes sont au repos.
//
// Ce module ne décide de rien : les cartes sont tirées par js/cartes.js, et c'est l'écran qui les lui donne.
// Deux façons de retourner les cartes : 'pile' (une par une, la plus belle en dernier) ou 'rangee' (les cinq
// posées côte à côte, on retourne celle qu'on veut).

import { RARETES } from './cartes.js';
import { creerBooster } from './booster.js';
import { creerCarteJeu, eveiller, retourner } from './carte-jeu.js';
import { animationsReduites, creer } from './dom.js';
import { AMBIANCES, AMBIANCE_DES_CARTES, COUPS_NORDIQUES, SONS_DES_CARTES } from './sons-cartes.js';

// Les raretés qui ont leur effet, par leur place dans RARETES. Une R et une RR se retournent sans rien de plus.
const rangDe = (id) => RARETES.findIndex((rarete) => rarete.id === id);
const LR = rangDe('lr');
const UR = rangDe('ur');
const SSR = rangDe('ssr');
const SR = rangDe('sr');

/** Ce que la scène dit sous les cartes, selon le moment. */
const CONSIGNES = {
  attente: "Clique sur le booster pour l'ouvrir.",
  premiere: 'Clique pour retourner la première carte.',
  suivante: 'Clique pour passer à la suivante.',
  derniere: 'Clique pour voir tes cinq cartes.',
  rangee: 'Clique sur une carte pour la retourner.',
};

const attendre = (duree) => new Promise((suite) => setTimeout(suite, duree));

/** Le temps qu'on laisse au film d'une cinématique pour finir d'arriver avant de s'en passer. */
const ATTENTE_DU_FILM = 2500;

/** L'entrée du film : il sort de la lumière et sa musique monte. Le même temps que « cine-lumiere » dans la feuille de style. */
const ENTREE_DU_FILM = 1400;

/**
 * Le retour vers l'invocation : le film recule au fond de la scène, qui réapparaît devant lui. Le même temps que
 * « ouverture-revient » et que le grossissement de « .ouverture__ecran » dans la feuille de style.
 */
const RETOUR_DU_FILM = 3600;

/** La part du retour au bout de laquelle la carte se retourne : la scène est alors revenue à moitié. */
const PART_DU_RETOUR_AVANT_LA_CARTE = 0.42;

/** Ce qu'il reste de l'image du film à la fin du retour, quand il est passé derrière la scène : de 0 à 1. */
const FILM_EN_FOND = 0.4;

/** Ce qu'il reste du voile de nuit à la fin du retour : de 0 à 1. */
const NUIT_EN_FOND = 0.62;

/** Quand on quitte la scène pendant un film : le temps que mettent son image et sa musique à s'éteindre. */
const EXTINCTION_DU_FILM = 700;

/** Le temps pendant lequel la page doit rester cachée pour qu'on éteigne le film : un instant ne compte pas. */
const ATTENTE_PAGE_CACHEE = 1500;

/** Le volume du film, de 0 à 1. */
const VOLUME_DU_FILM = 0.85;

/** Ce que dit le bouton du film : tant que le film a tout l'écran, puis quand il est passé en fond. */
const BOUTONS_DU_FILM = { ecran: 'Passer', fond: 'Arrêter le film' };

/** Sans moment choisi, un film garde tout l'écran pendant sa moitié, et jamais plus que ce temps-là, en secondes. */
const PLEIN_ECRAN_MAX = 14;

/**
 * Pendant l'ambiance, la musique descend à cette part de son volume et y reste : tant que la personne est sur
 * l'écran, elle continue de l'entendre.
 */
export const MUSIQUE_EN_FOND = 0.55;

/** Le temps que la musique met à descendre à ce niveau, en secondes. */
const DESCENTE_DE_LA_MUSIQUE = 10;

/** Le fondu final : la musique s'éteint pendant les dernières secondes du film. */
const FONDU_FINAL = 8;

/**
 * Là où un film commence, en secondes. « voulu » : le début choisi pour ce film, s'il y en a un (14 secondes
 * pour celui de Cyberpunk 2077, dont on saute la première scène). Sinon, et si ce début ne veut rien dire ou
 * tombe après la fin, le film commence à zéro.
 */
export function debutDuFilm(duree, voulu) {
  if (!Number.isFinite(voulu) || voulu <= 0) return 0;
  if (Number.isFinite(duree) && duree > 0 && voulu >= duree) return 0;
  return voulu;
}

/**
 * Là où un film finit, en secondes. « voulu » : la fin choisie pour ce film, s'il y en a une (50 secondes pour
 * celui de World of Warcraft, dont on ne montre pas la suite). Elle doit tomber après son début (« debut ») et
 * avant sa vraie fin : sinon, le film va jusqu'au bout. Tout ce qui se règle sur la fin d'un film (le moment
 * du retour, le fondu de la musique, l'image qui s'efface) se règle sur cette fin-là.
 */
export function finDuFilm(duree, voulu, debut = 0) {
  const bout = Number.isFinite(duree) && duree > 0 ? duree : 0;
  if (!Number.isFinite(voulu) || voulu <= 0 || voulu <= debutDuFilm(duree, debut)) return bout;
  return bout > 0 ? Math.min(voulu, bout) : voulu;
}

/**
 * Le moment d'un film, en secondes, où il recule au fond de la scène pour laisser revenir l'invocation.
 * « voulu » : le moment choisi pour ce film, s'il y en a un (13,5 secondes pour celui de Skyrim) ; il doit
 * tomber après le début du film. Sinon, le film garde l'écran pendant la moitié de ce qu'il a à montrer,
 * 14 secondes au plus : un film qui commence à 14 secondes recule à 28. « duree » : là où le film finit
 * (sa durée, ou la fin qu'on lui a choisie : voir finDuFilm).
 */
export function momentDuRetour(duree, voulu, debut = 0) {
  if (!Number.isFinite(duree) || duree <= 0) return 0;
  const depart = debutDuFilm(duree, debut);
  if (Number.isFinite(voulu) && voulu > depart) return Math.min(voulu, duree);
  return depart + Math.min((duree - depart) * 0.5, PLEIN_ECRAN_MAX);
}

/**
 * La bande de cinéma où passe un film : toute la largeur de la fenêtre, et en hauteur cette part de la largeur,
 * au plus. La même forme que « .ouverture__ecran » dans la feuille de style.
 */
const HAUTEUR_DE_LA_BANDE = 0.75;

/** Un film remplit la bande tant qu'elle ne lui coupe pas plus que cette part de sa hauteur. */
const PART_COUPEE_MAX = 0.1;

/** En fond, l'écran du film ne grossit jamais plus que ça : au-delà, l'image n'est plus qu'une bouillie. */
const ZOOM_MAX = 2.6;

const mesuresValables = (...mesures) => mesures.every((mesure) => Number.isFinite(mesure) && mesure > 0);

/**
 * La façon de montrer un film tant qu'il a l'écran : 'plein' (il remplit la bande de cinéma, quitte à y perdre
 * ses bords) ou 'entier' (on le voit tout entier, avec de la nuit autour). Un film large remplit la bande : il
 * n'y perd qu'un peu de ses côtés. Un film carré ou tout en hauteur y perdrait son haut et son bas, là où sont
 * souvent son titre et ses textes (le logo du clip de GTA V était coupé) : on le montre en entier.
 * « film » et « fenetre » : { largeur, hauteur }. « voulu » : 'plein' ou 'entier', pour choisir soi-même.
 * Sans mesures (le film n'a pas encore dit sa taille), il remplit la bande, comme avant.
 */
export function cadrageDuFilm(film, fenetre, voulu) {
  if (!film || !fenetre || !mesuresValables(film.largeur, film.hauteur, fenetre.largeur, fenetre.hauteur)) return 'plein';
  if (voulu === 'plein' || voulu === 'entier') return voulu;
  const bande = fenetre.largeur / Math.min(fenetre.hauteur, fenetre.largeur * HAUTEUR_DE_LA_BANDE);
  const forme = film.largeur / film.hauteur;
  // Un film moins large que la bande y garde sa largeur, et perd en haut et en bas cette part de sa hauteur.
  const coupe = 1 - forme / bande;
  return coupe > PART_COUPEE_MAX ? 'entier' : 'plein';
}

/**
 * De combien grossir l'écran du film pour qu'il couvre toute la fenêtre quand il passe en fond : un rien de
 * plus que le strict nécessaire, et jamais plus que ZOOM_MAX. « ecran » et « fenetre » : { largeur, hauteur }.
 */
export function zoomDuFond(ecran, fenetre) {
  if (!ecran || !fenetre || !mesuresValables(ecran.largeur, ecran.hauteur, fenetre.largeur, fenetre.hauteur)) return 1.5;
  const couvrir = Math.max(fenetre.largeur / ecran.largeur, fenetre.hauteur / ecran.hauteur);
  return Math.min(ZOOM_MAX, Math.max(1, couvrir * 1.04));
}

/**
 * Le volume de la musique pendant l'ambiance, de 1 à 0. « ecoule » : les secondes passées depuis le retour ;
 * « duree » : ce que dure l'ambiance, c'est-à-dire ce qu'il restait du film. La musique descend d'abord en
 * douceur jusqu'à un peu plus de la moitié de son volume (MUSIQUE_EN_FOND) et y reste. Dans les dernières
 * secondes du film, elle s'éteint en fondu. Une ambiance courte partage son temps entre les deux.
 */
export function volumeDeLAmbiance(ecoule, duree) {
  if (!Number.isFinite(ecoule) || !Number.isFinite(duree) || duree <= 0 || ecoule >= duree) return 0;
  const temps = Math.max(0, ecoule);
  const descente = Math.min(DESCENTE_DE_LA_MUSIQUE, duree * 0.5);
  const fondu = Math.min(FONDU_FINAL, duree * 0.5);
  const part = Math.min(1, temps / descente);
  const niveau = 1 - (1 - MUSIQUE_EN_FOND) * (1 - (1 - part) ** 2); // elle baisse d'abord franchement, puis se pose
  const fin = Math.min(1, (duree - temps) / fondu);
  return niveau * fin ** 1.3;
}

// ---------- L'envol : une carte qui s'ouvre en grand, au milieu de l'écran ----------
// Une UR quitte sa place, fait le tour de l'écran, puis vient se poser au milieu, en grand : c'est là qu'elle se
// retourne. Une LR y monte en tremblant pendant son grand moment. Les deux regagnent ensuite leur place.

/** Avant qu'une belle carte se retourne, la lueur monte d'une couleur à la suivante : le temps d'un palier. */
const PALIER = 170;

/** L'envol d'une UR, en millisecondes : le tour de l'écran, puis la carte qui grossit au milieu. */
const VOL = 1350;
const ARRIVEE_EN_GRAND = 330;

/** Une fois au milieu : un souffle avant qu'elle se retourne, le temps de la regarder, puis son retour à sa place. */
const SOUFFLE = 160;
const TENUE_EN_GRAND = 1250;
const RETOUR_A_SA_PLACE = 480;

/** Le temps que met une LR à monter au milieu de l'écran, en tremblant, avant de se retourner. */
const MONTEE_D_UNE_LR = 1350;

/** En grand, une carte ne grossit jamais plus que ça : au-delà, sa jaquette deviendrait floue. */
const GROSSISSEMENT_MAX = 1.5;

/** La part de la fenêtre qu'une carte en grand peut prendre, en largeur et en hauteur. */
const PLACE_EN_GRAND = { largeur: 0.84, hauteur: 0.72 };

/** Une carte est 1,4 fois plus haute que large (voir « .carte-jeu » dans la feuille de style). */
const FORME_D_UNE_CARTE = 1.4;

/** En vol, la carte rapetisse comme si elle s'éloignait : de cette part de sa taille, au plus loin. */
const RECUL_EN_VOL = 0.4;

/**
 * Au plus loin, elle ne prend jamais plus que cette part de la largeur de l'écran : sur un téléphone, elle
 * rapetisse davantage, pour garder la place de tourner.
 */
const LARGEUR_EN_VOL = 0.32;

/**
 * Jusqu'où son centre s'approche d'un bord, en parts de sa largeur et de sa hauteur : dans un virage serré, un
 * coin de la carte peut frôler le bord de l'écran et en dépasser d'un rien, jamais plus.
 */
const MARGE_EN_VOL = { largeur: 0.38, hauteur: 0.42 };

/** En vol, elle penche dans ses virages : jusqu'à cet angle, en degrés. */
const PENCHE_EN_VOL = 24;

/** Les couleurs des confettis d'une belle carte : l'or d'une SSR, le violet d'une UR. Les autres gardent celles du site. */
const CONFETTIS = {
  ssr: ['#FFD45E', '#FFF3B4', '#FFFFFF', '#FFB170'],
  ur: ['#B4A6FF', '#E9E2FF', '#FFFFFF', '#8F7BFF', '#FFD45E'],
};

/** De 0 à 1, en douceur : lent au départ, lent à l'arrivée. */
const adoucir = (part) => {
  const t = Math.min(1, Math.max(0, part));
  return t * t * (3 - 2 * t);
};

/**
 * De combien grossir une carte pour la montrer « en grand » au milieu de l'écran. « carte » : sa largeur à
 * l'échelle 1, en pixels ; « fenetre » : { largeur, hauteur }, ce qu'on voit de l'écran. Elle y tient avec de la
 * marge, ne grossit jamais plus que GROSSISSEMENT_MAX, et ne rapetisse jamais : sur un tout petit écran, elle
 * garde sa taille. Sans mesures : 1.
 */
export function echelleEnGrand(carte, fenetre) {
  if (!fenetre || !mesuresValables(carte, fenetre.largeur, fenetre.hauteur)) return 1;
  const parLaLargeur = (fenetre.largeur * PLACE_EN_GRAND.largeur) / carte;
  const parLaHauteur = (fenetre.hauteur * PLACE_EN_GRAND.hauteur) / (carte * FORME_D_UNE_CARTE);
  return Math.max(1, Math.min(GROSSISSEMENT_MAX, parLaLargeur, parLaHauteur));
}

/**
 * Le chemin de l'envol d'une UR : la carte quitte sa place, fait le tour de l'écran (un grand huit couché, qui
 * passe à droite et à gauche, en haut et en bas), puis vient se poser au milieu, où elle grossit d'un coup.
 * Une liste d'étapes { t, x, y, angle, echelle } : l'instant de l'étape, de 0 à 1, le centre de la carte (en
 * pixels, mesurés depuis le centre de la scène), son inclinaison en degrés, et sa taille.
 * - depart  : { x, y, angle, echelle }, là où la carte est posée ;
 * - cadre   : { gauche, droite, haut, bas }, les bords de ce qu'on voit de l'écran, depuis le centre de la scène ;
 * - arrivee : { x, y, echelle }, le milieu de l'écran et la taille de la carte en grand ;
 * - carte   : la largeur d'une carte à l'échelle 1 ;
 * - sens    : 1 ou -1, le côté par lequel elle part (à droite ou à gauche). Sans lui, elle part du côté opposé à
 *             celui où elle est posée : son premier virage est le plus large. Vers le haut ou vers le bas, c'est
 *             toujours ainsi : posée dans le haut de l'écran, elle plonge d'abord ;
 * - pas     : le nombre d'étapes.
 * En vol, la carte reste à l'écran : au plus près d'un bord, un coin le frôle (voir MARGE_EN_VOL). Des mesures qui
 * ne veulent rien dire ne font jamais planter : elle reste alors où elle est.
 */
export function cheminDeLEnvol(depart, cadre, arrivee, carte, sens = 0, pas = 40) {
  const nombre = (valeur, defaut = 0) => (Number.isFinite(valeur) ? valeur : defaut);
  const taille = (valeur) => (nombre(valeur) > 0 ? valeur : 1);
  const d = depart || {};
  const a = arrivee || {};
  const c = cadre || {};
  const p0 = { x: nombre(d.x), y: nombre(d.y), angle: nombre(d.angle), echelle: taille(d.echelle) };
  const but = { x: nombre(a.x, p0.x), y: nombre(a.y, p0.y), echelle: taille(a.echelle) };
  const bords = { gauche: nombre(c.gauche, but.x), droite: nombre(c.droite, but.x), haut: nombre(c.haut, but.y), bas: nombre(c.bas, but.y) };
  const largeur = Math.max(0, nombre(carte));
  const cote = sens < 0 || (!(sens > 0) && p0.x > but.x) ? -1 : 1;
  const plonge = p0.y < but.y ? 1 : -1;
  const etapes = Math.max(8, Math.floor(nombre(pas, 40)));
  const partDuVol = VOL / (VOL + ARRIVEE_EN_GRAND);
  // Sa taille au plus loin : plus petite qu'au départ, et jamais trop large pour l'écran.
  const vue = { largeur: Math.max(0, bords.droite - bords.gauche), hauteur: Math.max(0, bords.bas - bords.haut) };
  const auPlusLoin = largeur > 0 && vue.largeur > 0 ? Math.min(p0.echelle * (1 - RECUL_EN_VOL), (vue.largeur * LARGEUR_EN_VOL) / largeur) : p0.echelle * (1 - RECUL_EN_VOL);
  const tenir = (valeur, min, max) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, valeur)));
  const chemin = [{ t: 0, ...p0 }];
  for (let k = 1; k <= etapes; k += 1) {
    const t = k / etapes;
    if (t > partDuVol) {
      // L'arrivée : elle est au milieu, redressée, et grossit d'un coup, en dépassant sa taille d'un rien.
      const pose = (t - partDuVol) / (1 - partDuVol);
      const elan = 1 + 1.9 * (pose - 1) ** 3 + 0.9 * (pose - 1) ** 2;
      chemin.push({ t, x: but.x, y: but.y, angle: 0, echelle: p0.echelle + (but.echelle - p0.echelle) * elan });
      continue;
    }
    // Le vol. Sa taille : elle rapetisse en s'éloignant, puis revient.
    const vol = t / partDuVol;
    const echelle = p0.echelle - (p0.echelle - auPlusLoin) * Math.sin(Math.PI * vol);
    const marge = { x: largeur * echelle * MARGE_EN_VOL.largeur, y: largeur * echelle * FORME_D_UNE_CARTE * MARGE_EN_VOL.hauteur };
    // Son chemin : elle glisse de sa place vers le milieu de l'écran, autour duquel elle dessine son huit. Le
    // huit s'ouvre peu à peu au départ, et se referme avant l'arrivée.
    const ampleur = adoucir(vol / 0.14) * (1 - adoucir((vol - 0.74) / 0.26));
    const tour = 2 * Math.PI * vol;
    const glisse = adoucir(vol / 0.45);
    const demiLargeur = Math.max(0, vue.largeur / 2 - marge.x);
    const demiHauteur = Math.max(0, vue.hauteur / 2 - marge.y);
    const x = p0.x + (but.x - p0.x) * glisse + cote * ampleur * demiLargeur * Math.sin(tour);
    const y = p0.y + (but.y - p0.y) * glisse + plonge * ampleur * demiHauteur * 0.85 * Math.sin(2 * tour);
    chemin.push({
      t,
      x: tenir(x, bords.gauche + marge.x, bords.droite - marge.x),
      y: tenir(y, bords.haut + marge.y, bords.bas - marge.y),
      // Elle penche dans ses virages, et se redresse pour arriver.
      angle: p0.angle * (1 - adoucir(vol / 0.15)) + cote * PENCHE_EN_VOL * ampleur * Math.cos(tour),
      echelle,
    });
  }
  return chemin;
}

/**
 * Prépare la scène d'ouverture dans « zone » (un bloc vide).
 * - sons, fete            : les sons et les confettis du site (voir js/sons.js et js/fete.js) ;
 * - jaquettes             : le contenu de data/jaquettes.json ;
 * - cinematiques          : les cartes qui ont un film, { idDeLaCarte: adresseDuFilm }. Pour choisir soi-même où
 *                           le film commence, où il finit et le moment du retour à l'invocation :
 *                           { idDeLaCarte: { film: adresse, debut: secondes, fin: secondes, retour: secondes } },
 *                           et si on veut « cadrage » : 'plein' ou 'entier' (voir cadrageDuFilm) ;
 * - surDemande            : appelée quand la personne demande à ouvrir le booster affiché ;
 * - surFin                : appelée quand les cinq cartes sont retournées ;
 * - sonsEnregistres       : pour jouer des sons enregistrés à la place des sons fabriqués. Une fonction qui
 *                           reçoit le nom d'un son de la scène ('retourne', 'ssr', 'palier2'…) et rend ses pistes
 *                           (voir jouerFichiers dans js/sons.js), ou null pour garder le son fabriqué. Une liste
 *                           vide veut dire que ce moment se passe de son. Les écrans du site donnent les sons
 *                           de SONS_ENREGISTRES (js/sons-cartes.js) ; la page d'essai des cartes, ses candidats.
 */
export function creerOuverture(zone, { sons, fete, jaquettes = null, cinematiques = {}, surDemande = () => {}, surFin = () => {}, sonsEnregistres = null }) {
  zone.classList.add('ouverture');
  const nuit = creer('div', 'ouverture__nuit');
  const scene = creer('div', 'ouverture__scene');
  const rayons = creer('div', 'ouverture__rayons');
  const halo = creer('div', 'ouverture__halo');
  const aura = creer('div', 'ouverture__aura');
  const eclat = creer('div', 'ouverture__eclat');
  const socle = creer('div', 'ouverture__booster');
  const flash = creer('div', 'ouverture__flash');
  const annonce = creer('p', 'ouverture__annonce');
  const rareteAnnoncee = creer('span', 'ouverture__annonce-rarete');
  const titreAnnonce = creer('span', 'ouverture__annonce-titre');
  const consigne = creer('p', 'ouverture__consigne');
  // La cinématique : un film par-dessus toute la page, et son bouton. Le bouton est posé à part du film : il
  // reste devant la scène quand le film passe derrière elle.
  const cine = creer('div', 'ouverture__cine');
  const ecran = creer('div', 'ouverture__ecran');
  const film = document.createElement('video');
  const passer = creer('button', 'ouverture__passer', 'Passer');
  film.className = 'ouverture__film';
  film.playsInline = true;
  film.preload = 'auto';
  film.setAttribute('aria-hidden', 'true');
  passer.type = 'button';
  passer.hidden = true;
  cine.hidden = true;
  ecran.append(film);
  cine.append(ecran);
  for (const decor of [nuit, rayons, halo, aura, eclat, flash]) decor.setAttribute('aria-hidden', 'true');
  annonce.setAttribute('role', 'status');
  annonce.append(rareteAnnoncee, titreAnnonce);
  scene.append(rayons, halo, aura, eclat, socle, flash);
  scene.tabIndex = 0;
  scene.setAttribute('role', 'button');
  zone.replaceChildren(nuit, scene, annonce, consigne, cine, passer);

  let etat = 'vide'; // 'vide', 'attente' (le booster attend), 'ouverture' (il s'ouvre), 'cartes' (on les retourne), 'fini'
  let mode = 'pile';
  let tirage = []; // les cartes du booster ouvert : [{ carte, nouvelle, exemplaires }]
  let places = []; // le bloc de chaque carte dans la scène
  let devoilees = new Set(); // les rangs des cartes déjà retournées
  let courante = 0; // en pile : le rang de la carte du dessus
  let occupe = false; // vrai pendant un effet : les clics attendent
  let rafale = false; // vrai pendant « Tout retourner », pauses comprises : rien d'autre ne retourne une carte
  let enCours = 0; // le nombre de cartes en train de se retourner : la scène n'est finie que lorsqu'il retombe à zéro
  let texteDAttente = CONSIGNES.attente; // ce que la scène dit sous le booster fermé (voir direEnAttente)
  let seance = 0; // le numéro de l'ouverture en cours : un effet qui finit après une remise à zéro est ignoré
  let finAutomatique = 0;
  const films = new Map(); // id de carte → la promesse de son film, chargé une seule fois
  const filmsPrets = new Map(); // id de carte → l'adresse en mémoire de son film, une fois arrivé
  const filmsAmorces = new Set(); // les films déjà lancés une fois par un geste, depuis que la page est ouverte
  let finDuPleinEcran = null; // tant qu'un film a tout l'écran : la fonction qui lance le retour à l'invocation
  let retourDuFilm = null; // pendant le retour et l'ambiance : { depart, reste }, en secondes du film
  let finChoisie = 0; // la fin choisie pour le film qui joue, en secondes du film ; 0 s'il va jusqu'au bout
  let horlogeDuFilm = 0; // règle le volume du film, de son entrée à sa fin
  let gardeDuFilm = 0; // la minuterie qui fait avancer les choses même si le film cale
  let finDuRetour = 0; // la minuterie qui retire la classe du retour, une fois la scène revenue
  let extinction = 0; // l'horloge qui éteint un film qu'on quitte
  let fondus = []; // les animations qui effacent le film et le voile de nuit
  let filmQuitte = false; // vrai si on a quitté le film pendant qu'il avait l'écran : pas de retour à jouer

  const reduit = () => animationsReduites();
  const pause = (duree) => attendre(reduit() ? 0 : duree);
  const jouer = (nom) => {
    // Des pistes : ce moment a son son enregistré, ou s'en passe si la liste est vide. Si son fichier n'est pas
    // encore arrivé, rien ne joue : on ne mélange pas les sons enregistrés et les sons fabriqués.
    const pistes = sonsEnregistres ? sonsEnregistres(nom) : null;
    if (Array.isArray(pistes) && typeof sons.jouerFichiers === 'function') {
      sons.jouerFichiers(pistes);
      return;
    }
    sons.jouerNotes(SONS_DES_CARTES[nom]);
  };

  /** Les tailles de la scène : elle dit à la feuille de style la largeur d'une carte et celle du booster. */
  function geometrie() {
    const largeur = scene.clientWidth;
    const hauteur = scene.clientHeight;
    const carte = Math.round(Math.min(largeur * 0.56, 250, hauteur * 0.44));
    // Un peu plus grand depuis que les sachets sont des dessins (220 px au plus avant) : on doit voir ce qu'ils montrent.
    const booster = Math.round(Math.min(largeur * 0.56, 240, hauteur * 0.52));
    scene.style.setProperty('--carte', `${carte}px`);
    scene.style.setProperty('--booster', `${booster}px`);
    return { largeur, hauteur, carte, booster };
  }

  function regler(place, { x, y, angle = 0, echelle = 1, z = 1 }) {
    place.style.setProperty('--x', `${x.toFixed(1)}px`);
    place.style.setProperty('--y', `${y.toFixed(1)}px`);
    place.style.setProperty('--angle', `${angle}deg`);
    place.style.setProperty('--echelle', echelle.toFixed(3));
    place.style.setProperty('--z', z);
  }

  /** Les cinq cartes côte à côte (sur deux lignes si l'écran est étroit). */
  function placerEnRangee(g) {
    const nombre = places.length;
    const large = g.largeur >= 640;
    const parLigne = large ? nombre : Math.min(3, nombre);
    const lignes = Math.ceil(nombre / parLigne);
    const ecart = large ? 18 : 12;
    const entreLignes = 36; // la place de l'étiquette posée sur chaque carte
    let largeur = Math.min(large ? 190 : 150, (g.largeur - 32 - (parLigne - 1) * ecart) / parLigne);
    largeur = Math.min(largeur, (g.hauteur - 34 - (lignes - 1) * entreLignes) / lignes / 1.4);
    places.forEach((place, rang) => {
      const ligne = Math.floor(rang / parLigne);
      const dansLaLigne = ligne === lignes - 1 ? nombre - ligne * parLigne : parLigne;
      const colonne = rang - ligne * parLigne;
      regler(place, {
        x: (colonne - (dansLaLigne - 1) / 2) * (largeur + ecart),
        y: (ligne - (lignes - 1) / 2) * (largeur * 1.4 + entreLignes) + 12,
        echelle: largeur / g.carte,
      });
    });
  }

  /** La pile au milieu, la carte du dessus prête à être retournée ; celles qu'on a déjà vues rangées en bas. */
  function placerEnPile(g) {
    const petite = Math.min(0.3, (g.largeur - 32 - 4 * 8) / 5 / g.carte);
    const largeurPetite = g.carte * petite;
    const hauteurPetite = largeurPetite * 1.4;
    const grande = Math.min(1, (g.hauteur - hauteurPetite - 40) / (g.carte * 1.4));
    places.forEach((place, rang) => {
      if (rang < courante) {
        regler(place, { x: (rang - (places.length - 1) / 2) * (largeurPetite + 8), y: g.hauteur / 2 - hauteurPetite / 2 - 8, echelle: petite });
        return;
      }
      const dessous = rang - courante;
      regler(place, {
        x: dessous * 5,
        y: -(hauteurPetite / 2 + 12) - dessous * 4,
        angle: dessous === 0 ? 0 : dessous % 2 ? 2.5 : -2,
        echelle: grande * (1 - dessous * 0.015),
        z: 20 - dessous,
      });
    });
  }

  function placer() {
    if (places.length === 0) return geometrie();
    const g = geometrie();
    if (etat === 'fini' || mode === 'rangee') placerEnRangee(g);
    else placerEnPile(g);
    return g;
  }

  function dire(texte) {
    consigne.textContent = texte;
    scene.setAttribute('aria-label', texte);
  }

  function direLaConsigne() {
    if (etat === 'attente') dire(texteDAttente);
    else if (etat !== 'cartes') dire('');
    else if (mode === 'rangee') dire(CONSIGNES.rangee);
    else if (devoilees.size === 0) dire(CONSIGNES.premiere);
    else dire(devoilees.size >= tirage.length ? CONSIGNES.derniere : CONSIGNES.suivante);
  }

  /**
   * Ce que la scène dit sous le booster fermé : « Clique sur le booster pour l'ouvrir. », ou un autre texte quand
   * on ne peut pas l'ouvrir (plus de booster gratuit). Sans texte : la consigne habituelle.
   */
  function direEnAttente(texte = '') {
    texteDAttente = texte || CONSIGNES.attente;
    if (etat === 'attente') direLaConsigne();
  }

  /** Écrit sous la scène la carte qu'on vient de découvrir : sa rareté, son titre. */
  function annoncer(rang) {
    const { carte, nouvelle } = tirage[rang];
    annonce.dataset.rarete = RARETES[carte.rarete].id;
    rareteAnnoncee.textContent = `${RARETES[carte.rarete].sigle} · ${RARETES[carte.rarete].nom}${nouvelle ? ' · nouvelle carte' : ''}`;
    titreAnnonce.textContent = carte.title;
  }

  function effacerLAnnonce() {
    delete annonce.dataset.rarete;
    rareteAnnoncee.textContent = '';
    titreAnnonce.textContent = '';
  }

  /** Le centre d'une carte à l'écran : c'est de là que partent ses confettis. */
  function centreDe(place) {
    const cadre = place.getBoundingClientRect();
    return { x: cadre.left + cadre.width / 2, y: cadre.top + cadre.height / 2 };
  }

  /** Là où une place est posée dans la scène : { x, y, angle, echelle }, tels que regler() les lui a donnés. */
  function poseDe(place) {
    const lire = (nom, defaut) => {
      const valeur = parseFloat(place.style.getPropertyValue(nom));
      return Number.isFinite(valeur) ? valeur : defaut;
    };
    return { x: lire('--x', 0), y: lire('--y', 0), angle: lire('--angle', 0), echelle: lire('--echelle', 1) };
  }

  /** Là où poser un effet : sur une place (là où elle est posée), ou en un point { x, y, echelle } de la scène. */
  const pointDe = (ou) => (ou instanceof Element ? poseDe(ou) : ou);
  const enPixels = (point) => `${point.x.toFixed(1)}px ${point.y.toFixed(1)}px`;
  /** Un effet garde sa taille autour d'une carte ordinaire, et grandit avec une carte montrée en grand. */
  const ampleurDe = (point) => Math.max(1, point.echelle || 1);

  /** Un anneau de lumière qui part de la carte et s'élargit. */
  function onde(ou, rarete, delai = 0, glace = false) {
    if (reduit()) return;
    const point = pointDe(ou);
    const ampleur = ampleurDe(point);
    const anneau = creer('div', glace ? 'ouverture__onde ouverture__onde--glace' : 'ouverture__onde');
    anneau.dataset.rarete = rarete;
    anneau.style.translate = enPixels(point);
    scene.append(anneau);
    const animation = anneau.animate(
      [
        { scale: 0.7 * ampleur, opacity: 0.95 },
        { scale: 2.5 * ampleur, opacity: 0 },
      ],
      { duration: 750, delay: delai, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'both' },
    );
    const retirer = () => anneau.remove();
    animation.onfinish = retirer;
    animation.oncancel = retirer;
    setTimeout(retirer, 750 + delai + 1500); // si la page est en arrière-plan, l'animation ne finit jamais
  }

  /** La lueur derrière la carte s'allume un instant, de la couleur de sa rareté. */
  function lueur(ou, rarete, force = 0.8, duree = 900) {
    if (reduit()) return;
    // Une montée en couleur a pu laisser la lueur plus grande, ou en train de s'éteindre : on repart de rien.
    if (typeof aura.getAnimations === 'function') for (const animation of aura.getAnimations()) animation.cancel();
    aura.dataset.rarete = rarete;
    aura.style.translate = enPixels(pointDe(ou));
    aura.animate([{ opacity: 0 }, { opacity: force, offset: 0.25 }, { opacity: 0 }], { duration: duree, easing: 'ease-out' });
  }

  /**
   * La montée en couleur : avant qu'une belle carte se retourne, la lueur derrière elle passe d'une rareté à la
   * suivante, une note à chaque palier, et s'arrête à la sienne. C'est le suspense : on ne sait qu'au dernier
   * palier jusqu'où elle ira. « paliers » : les raretés traversées, par leur place dans RARETES.
   * La lueur reste allumée à la fin : c'est à celui qui l'appelle de l'éteindre (voir eteindreLaLueur).
   */
  async function monterEnCouleur(ou, paliers, numero, duree = PALIER) {
    if (reduit() || typeof aura.animate !== 'function') return;
    const point = pointDe(ou);
    // Les lueurs d'avant sont rangées : sinon, elles s'empileraient d'une carte à l'autre.
    if (typeof aura.getAnimations === 'function') for (const animation of aura.getAnimations()) animation.cancel();
    aura.style.translate = enPixels(point);
    for (let k = 0; k < paliers.length; k += 1) {
      const dernier = k === paliers.length - 1;
      aura.dataset.rarete = RARETES[paliers[k]].id;
      aura.animate(
        [
          { opacity: 0.2, scale: 0.72 },
          { opacity: dernier ? 0.95 : 0.7, scale: ampleurDe(point) },
        ],
        { duration: duree, easing: 'ease-out', fill: 'forwards' },
      );
      jouer(`palier${Math.min(k + 1, 4)}`);
      await attendre(duree);
      if (numero !== seance) return;
    }
  }

  /** Éteint la lueur qu'une montée en couleur a laissée allumée. */
  function eteindreLaLueur(duree = 600) {
    if (reduit() || typeof aura.animate !== 'function') return;
    const force = Number(getComputedStyle(aura).opacity) || 0;
    aura.animate([{ opacity: force }, { opacity: 0 }], { duration: duree, easing: 'ease-out', fill: 'forwards' });
  }

  /** Un éclair, le temps d'un battement : blanc, ou de la couleur d'une rareté si on la donne. */
  function eclair(rarete = '') {
    if (reduit()) return;
    if (rarete) flash.dataset.rarete = rarete;
    else delete flash.dataset.rarete;
    flash.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.12 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
  }

  /** Des rayons jaillissent derrière une carte qui s'ouvre en grand : ils tournent un peu, puis s'effacent. */
  function rayonner(rarete, duree) {
    if (reduit() || typeof halo.animate !== 'function') return;
    halo.dataset.rarete = rarete;
    halo.animate(
      [
        { opacity: 0, scale: 0.5, rotate: '0deg' },
        { opacity: 1, scale: 1, rotate: '8deg', offset: 0.14 },
        { opacity: 0.7, scale: 1.04, rotate: '26deg', offset: 0.8 },
        { opacity: 0, scale: 1.1, rotate: '32deg' },
      ],
      { duration: duree, easing: 'ease-out' },
    );
  }

  // ---------- L'envol ----------

  /**
   * Attend la fin d'une animation, ou « auPlus » millisecondes si elle traîne (une page restée en arrière-plan
   * n'avance pas ses animations). La suite ne part ainsi jamais avant que la carte soit arrivée, même si le
   * navigateur a pris du retard.
   */
  const finDe = (animation, auPlus) => Promise.race([Promise.resolve(animation.finished).catch(() => {}), attendre(auPlus)]);

  /** La pose d'une carte, écrite pour une animation : là où elle est, son inclinaison, sa taille. */
  const enTransform = ({ x, y, angle = 0, echelle = 1 }) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg) scale(${echelle.toFixed(3)})`;

  /**
   * Ce qu'on voit de l'écran, mesuré depuis le centre de la scène : ses bords (sur les côtés, ceux de la zone,
   * qui coupe ce qui en dépasse), et son milieu, un rien au-dessus du centre, avec la taille d'une carte montrée
   * en grand. C'est là qu'une UR vient s'ouvrir, et qu'une LR monte.
   */
  function ecranVu(g) {
    const cadre = scene.getBoundingClientRect();
    const bornes = zone.getBoundingClientRect();
    const cx = cadre.left + cadre.width / 2;
    const cy = cadre.top + cadre.height / 2;
    const largeurVue = document.documentElement.clientWidth || window.innerWidth;
    const bords = { gauche: Math.max(0, bornes.left) - cx, droite: Math.min(largeurVue, bornes.right) - cx, haut: -cy, bas: window.innerHeight - cy };
    const fenetre = { largeur: bords.droite - bords.gauche, hauteur: bords.bas - bords.haut };
    return { bords, milieu: { x: (bords.gauche + bords.droite) / 2, y: bords.haut + fenetre.hauteur * 0.48, echelle: echelleEnGrand(g.carte, fenetre) } };
  }

  /** Dit à la scène où est le milieu de l'écran : ses rayons, son halo et son éclair s'y posent (voir la feuille de style). */
  function viser(point) {
    scene.style.setProperty('--milieu-x', `${point.x.toFixed(1)}px`);
    scene.style.setProperty('--milieu-y', `${point.y.toFixed(1)}px`);
  }

  /** Sème des étincelles le long du chemin d'une carte qui vole : chacune s'allume à son passage, puis s'éteint. */
  function semer(chemin, rarete) {
    const duree = VOL + ARRIVEE_EN_GRAND;
    chemin.forEach((etape, rang) => {
      if (rang === 0 || etape.t * duree > VOL) return;
      // Une étincelle à chaque étape, et une seconde, plus petite et un peu à côté, une étape sur deux.
      for (let brin = 0; brin < (rang % 2 ? 1 : 2); brin += 1) {
        const etincelle = creer('i', 'ouverture__etincelle');
        const ecart = brin === 0 ? 8 : 26;
        const taille = brin === 0 ? 0.8 + Math.random() * 0.7 : 0.4 + Math.random() * 0.4;
        etincelle.dataset.rarete = rarete;
        etincelle.setAttribute('aria-hidden', 'true');
        etincelle.style.translate = enPixels({ x: etape.x + (Math.random() - 0.5) * 2 * ecart, y: etape.y + (Math.random() - 0.5) * 2 * ecart });
        scene.append(etincelle);
        const vie = 700 + Math.random() * 320;
        const delai = etape.t * duree;
        const animation = etincelle.animate(
          [
            { opacity: 0, scale: 0.3 * taille },
            { opacity: 1, scale: taille, offset: 0.18 },
            { opacity: 0, scale: 0.15 * taille },
          ],
          { duration: vie, delay: delai, easing: 'ease-out', fill: 'both' },
        );
        const retirer = () => etincelle.remove();
        animation.onfinish = retirer;
        animation.oncancel = retirer;
        setTimeout(retirer, vie + delai + 1500); // si la page est en arrière-plan, l'animation ne finit jamais
      }
    });
  }

  /**
   * Une carte montrée en grand regagne sa place. « tenue » : l'animation qui la tenait au milieu de l'écran,
   * « grand » : là où elle était. Tant qu'elle rentre, le voile et les rayons s'effacent (« ouverture--se-range »),
   * mais la scène reste devant le reste de la page : c'est à celui qui appelle de retirer ses classes ensuite.
   * Rend faux si la scène a été vidée entre-temps.
   */
  async function regagnerSaPlace(place, tenue, grand, numero) {
    const retour = place.animate([{ transform: enTransform({ ...grand, angle: 0 }) }, { transform: enTransform(poseDe(place)) }], { duration: RETOUR_A_SA_PLACE, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' });
    tenue.cancel();
    zone.classList.add('ouverture--se-range');
    zone.classList.remove('ouverture--en-grand');
    await finDe(retour, RETOUR_A_SA_PLACE + 800);
    if (numero !== seance) return false;
    retour.cancel(); // elle est rentrée : si la page était en arrière-plan, l'animation n'a pas fini toute seule
    place.classList.remove('ouverture__place--envol');
    return true;
  }

  /**
   * L'envol d'une UR. La lueur monte jusqu'au violet, la page s'assombrit, puis la carte quitte sa place, fait le
   * tour de l'écran en semant des étincelles, et vient se poser au milieu, en grand. Elle s'y retourne dans un
   * éclair, des rayons et une gerbe de confettis. On la regarde un instant, puis elle regagne sa place.
   * Si la personne a demandé moins d'animations : elle se retourne à sa place, sans rien de tout cela.
   */
  async function envol(rang, numero) {
    const { carte } = tirage[rang];
    const place = places[rang];
    const element = place.firstElementChild;
    const rarete = RARETES[carte.rarete].id;
    const anime = !reduit() && typeof place.animate === 'function';

    // 1. Le suspense : la lueur passe de l'argent à l'or, puis au violet.
    trembler(place, PALIER * 3, 3, true);
    await monterEnCouleur(place, [SR, SSR, UR], numero);
    if (numero !== seance) return;

    // 2. Le tour de l'écran, puis l'arrivée au milieu, en grand.
    let tenue = null;
    let grand = null;
    if (anime) {
      const g = geometrie();
      const vu = ecranVu(g);
      grand = vu.milieu;
      viser(grand);
      zone.dataset.voile = rarete;
      zone.classList.add('ouverture--envol', 'ouverture--en-grand');
      place.classList.add('ouverture__place--envol');
      // Posée sur un côté, elle part vers l'autre ; posée au milieu (la pile), une fois à droite, une fois à gauche.
      const pose = poseDe(place);
      const sens = Math.abs(pose.x - grand.x) > 40 ? 0 : rang % 2 ? -1 : 1;
      const chemin = cheminDeLEnvol(pose, vu.bords, grand, g.carte, sens);
      tenue = place.animate(
        chemin.map((etape) => ({ transform: enTransform(etape), offset: etape.t })),
        { duration: VOL + ARRIVEE_EN_GRAND, easing: 'linear', fill: 'forwards' },
      );
      semer(chemin, rarete);
      eteindreLaLueur(300);
      jouer('envol');
      await finDe(tenue, VOL + ARRIVEE_EN_GRAND + 1200);
      await attendre(SOUFFLE);
      if (numero !== seance) return;
    }

    // 3. Elle s'ouvre : l'éclair, les rayons, la carte qui se retourne, les anneaux, les confettis.
    const ou = grand || place;
    eclair(rarete);
    if (anime) rayonner(rarete, 240 + TENUE_EN_GRAND + RETOUR_A_SA_PLACE);
    jouer('retourne');
    retourner(element);
    eveiller(element);
    await pause(240);
    if (numero !== seance) return;
    jouer(rarete);
    annoncer(rang);
    for (const delai of [0, 160, 320]) onde(ou, rarete, delai);
    const centre = centreDe(place);
    fete.gerbe(centre.x, centre.y, anime ? 64 : 26, { couleurs: CONFETTIS.ur, tour: anime });
    await pause(anime ? TENUE_EN_GRAND : 500);
    if (numero !== seance) return;

    // 4. Elle regagne sa place, et la page se rallume.
    if (!anime) return;
    if (!(await regagnerSaPlace(place, tenue, grand, numero))) return;
    zone.classList.remove('ouverture--envol', 'ouverture--se-range');
    delete zone.dataset.voile;
  }

  /** Fait trembler un bloc : de plus en plus fort si « monte » est vrai. */
  function trembler(bloc, duree, force = 3, monte = false) {
    if (reduit() || typeof bloc.animate !== 'function') return;
    const pas = Math.max(6, Math.round(duree / 45));
    const etapes = [];
    for (let k = 0; k <= pas; k += 1) {
      const part = monte ? k / pas : 1;
      const ampleur = k === pas ? 0 : force * part;
      etapes.push({ translate: `${((k % 2 ? 1 : -1) * ampleur).toFixed(1)}px ${((k % 3) - 1) * ampleur * 0.5}px`, rotate: `${((k % 2 ? -1 : 1) * ampleur * 0.25).toFixed(2)}deg` });
    }
    bloc.animate(etapes, { duration: duree, easing: 'linear' });
  }

  // ---------- La cinématique ----------
  // Trois temps.
  // 1. Le film : il sort de la lumière, prend tout l'écran, et sa musique monte. Le reste de la page se fige.
  //    Un film large remplit une bande de cinéma ; un film carré ou tout en hauteur est montré en entier
  //    (voir cadrageDuFilm).
  // 2. Le retour : le film passe derrière la scène, grossit jusqu'à couvrir l'écran et pâlit, pendant que la
  //    scène réapparaît devant lui. Quand elle est revenue à moitié, la carte se retourne.
  // 3. L'ambiance : le film reste en fond, de plus en plus pâle, et sa musique continue, un peu moins fort,
  //    pendant que la personne retrouve ses cinq cartes. La musique s'éteint en fondu à la fin du film.
  // Le retour vient tout seul, à son moment. Un bouton reste à l'écran du début à la fin (la touche Échap fait
  // la même chose). Tant que le film a tout l'écran, il dit « Passer » : on saute au retour, et la musique
  // continue. Une fois le film en fond, il dit « Arrêter le film » : l'image et la musique s'éteignent.
  // Un clic sur le film ne le passe pas : on clique souvent par habitude, pour retourner la carte suivante.
  // Tout s'éteint aussi, en moins d'une seconde, dès qu'on passe à autre chose : un autre booster, un autre
  // écran, ou la page qui n'est plus affichée.

  /** Ce qu'on sait du film d'une carte : { film: son adresse, debut et retour s'ils ont été choisis }, ou null. */
  function cinematiqueDe(id) {
    const reglage = cinematiques[id];
    if (!reglage) return null;
    return typeof reglage === 'string' ? { film: reglage } : reglage;
  }

  /**
   * Va chercher le film d'une carte, d'avance : il sera prêt quand son tour viendra. Le film est chargé en
   * entier, puis gardé en mémoire : il passera d'une traite, sans attendre le réseau. Rend la promesse de son
   * adresse en mémoire, ou de null s'il n'arrive pas.
   */
  function chargerLeFilm(id) {
    const reglage = cinematiqueDe(id);
    if (!reglage) return Promise.resolve(null);
    if (!films.has(id)) {
      films.set(
        id,
        fetch(reglage.film)
          .then((reponse) => (reponse.ok ? reponse.blob() : Promise.reject(new Error('film absent'))))
          .then((contenu) => {
            const adresse = URL.createObjectURL(new Blob([contenu], { type: 'video/mp4' }));
            filmsPrets.set(id, adresse);
            return adresse;
          })
          .catch(() => {
            films.delete(id);
            return null;
          }),
      );
    }
    return films.get(id);
  }

  /**
   * Prépare le lecteur pendant que la personne clique : un navigateur ne laisse un film jouer avec son que s'il
   * a été lancé par un geste. On le lance donc une première fois, muet, le temps d'un instant. Si un autre film
   * joue encore, on n'y touche pas. Si le film n'est pas encore arrivé, on réessaiera au geste suivant.
   */
  function amorcerLeFilm(id) {
    try {
      const adresse = filmsPrets.get(id);
      if (!adresse || !cine.hidden || !film.paused) return;
      if (film.src !== adresse) film.src = adresse;
      film.muted = true;
      filmsAmorces.add(id);
      const essai = film.play();
      // Le lecteur est remis en pause aussitôt, sauf si le film a pris l'écran entre-temps.
      if (essai && typeof essai.then === 'function') essai.then(() => cine.hidden && film.pause()).catch(() => {});
    } catch {
      // Tant pis : le film passera sans son, ou la carte se retournera sans lui.
    }
  }

  /**
   * À chaque geste sur la scène, on prépare le lecteur pour les films du booster qui sont arrivés. La carte qui a
   * un film peut se retourner plus tard, loin de tout geste (« Tout retourner » les retourne l'une après
   * l'autre) : sans cela, un navigateur comme Safari passerait son film sans le son.
   */
  function amorcerLesFilms() {
    if (etat !== 'cartes') return;
    for (const { carte } of tirage) if (!filmsAmorces.has(carte.id) && cinematiqueDe(carte.id)) amorcerLeFilm(carte.id);
  }

  /** Remet le lecteur à neuf : plus d'horloge, plus d'image, plus de musique, plus de bouton. */
  function rangerLeFilm() {
    clearInterval(horlogeDuFilm);
    clearInterval(extinction);
    clearTimeout(gardeDuFilm);
    clearTimeout(finDuRetour);
    for (const fondu of fondus) fondu.cancel();
    fondus = [];
    retourDuFilm = null;
    finChoisie = 0;
    film.pause();
    cine.hidden = true;
    passer.hidden = true;
    cine.classList.remove('ouverture__cine--visible', 'ouverture__cine--fond', 'ouverture__cine--entier');
    zone.classList.remove('ouverture--retour', 'ouverture--ambiance');
    delete zone.dataset.ambiance;
  }

  /**
   * Projette le film d'une carte sur tout l'écran : il sort de la lumière et sa musique monte. La promesse est
   * tenue au moment de revenir à l'invocation (le moment prévu, ou dès qu'on passe le film). Elle rend true si
   * le film joue : il faut alors appeler revenirDuFilm(). Elle rend false s'il n'a pas pu jouer (pas de film,
   * film trop long à arriver, moins d'animations demandées) : la carte se retourne alors sans lui.
   */
  async function projeterLeFilm(id, numero) {
    const reglage = cinematiqueDe(id);
    if (!reglage || reduit()) return false;
    const adresse = await Promise.race([chargerLeFilm(id), attendre(ATTENTE_DU_FILM).then(() => null)]);
    if (!adresse || numero !== seance) return false;

    // Un film précédent, encore en fond ou en train de s'éteindre, laisse la place. La teinte de la scène, elle,
    // est celle de la carte qu'on retourne maintenant : on la garde.
    const teinte = zone.dataset.ambiance;
    rangerLeFilm();
    if (teinte) zone.dataset.ambiance = teinte;
    filmQuitte = false;
    if (film.src !== adresse) film.src = adresse;
    film.currentTime = debutDuFilm(film.duration, reglage.debut);
    film.volume = 0;
    film.muted = !sons.estActif();
    cine.hidden = false;
    let muetDOffice = false;
    try {
      await film.play();
    } catch {
      // Le navigateur refuse le son : on le passe muet. S'il refuse encore, on s'en passe.
      film.muted = true;
      muetDOffice = true;
      try {
        await film.play();
      } catch {
        rangerLeFilm();
        return false;
      }
    }
    if (numero !== seance) {
      rangerLeFilm();
      return false;
    }

    const duree = Number.isFinite(film.duration) && film.duration > 0 ? film.duration : 12;
    const depart = debutDuFilm(duree, reglage.debut);
    // Là où le film s'arrête : sa vraie fin, ou celle qu'on lui a choisie. Le retour, la musique et l'image qui
    // s'efface se règlent dessus (voir revenirDuFilm).
    const fin = finDuFilm(duree, reglage.fin, depart);
    finChoisie = fin < duree ? fin : 0;
    const retour = momentDuRetour(fin, reglage.retour, depart);
    const pleinEcran = Math.max(0, retour - depart); // le temps que le film garde l'écran, en secondes
    const debut = performance.now();
    // Le volume, du début à la fin : il monte pendant l'entrée, tient pendant le film, puis baisse peu à peu
    // pendant l'ambiance. La même horloge lance le retour quand son moment est venu.
    horlogeDuFilm = setInterval(() => {
      const entree = Math.min(1, (performance.now() - debut) / ENTREE_DU_FILM);
      const suite = retourDuFilm ? volumeDeLAmbiance(film.currentTime - retourDuFilm.depart, retourDuFilm.reste) : 1;
      film.volume = Math.min(1, Math.max(0, VOLUME_DU_FILM * entree * suite));
      if (!muetDOffice) film.muted = !sons.estActif();
      if (finDuPleinEcran && (film.ended || film.currentTime >= retour)) finDuPleinEcran();
    }, 50);

    // L'entrée : la scène s'éclaire, et le film sort de la lumière. Tant qu'il a l'écran, il avance très
    // lentement vers nous.
    eclair();
    const avance = `${Math.max(6, pleinEcran).toFixed(1)}s`;
    film.style.transitionDuration = avance;
    // Un film carré ou tout en hauteur est montré en entier : l'écran prend sa forme (voir cadrageDuFilm, et
    // « .ouverture__cine--entier » dans la feuille de style). C'est alors l'écran qui avance, pas le film dedans.
    const taille = { largeur: film.videoWidth, hauteur: film.videoHeight };
    const entier = cadrageDuFilm(taille, { largeur: cine.clientWidth, hauteur: cine.clientHeight }, reglage.cadrage) === 'entier';
    cine.classList.toggle('ouverture__cine--entier', entier);
    cine.style.setProperty('--plein-ecran', avance);
    if (entier) cine.style.setProperty('--forme', (taille.largeur / taille.hauteur).toFixed(4));
    void cine.offsetWidth; // le film est posé, invisible : à partir d'ici, il apparaît
    cine.classList.add('ouverture__cine--visible');
    passer.textContent = BOUTONS_DU_FILM.ecran;
    passer.hidden = false;

    // Le film garde l'écran jusqu'au moment du retour, ou jusqu'à ce qu'on le passe.
    await new Promise((suite) => {
      gardeDuFilm = setTimeout(() => finDuPleinEcran && finDuPleinEcran(), pleinEcran * 1000 + 3000); // si le film cale
      finDuPleinEcran = () => {
        clearTimeout(gardeDuFilm);
        finDuPleinEcran = null;
        suite();
      };
    });
    return numero === seance && !filmQuitte;
  }

  /**
   * Le retour, puis l'ambiance. Le film passe derrière la scène, grossit jusqu'à couvrir l'écran et pâlit
   * pendant qu'elle réapparaît devant lui ; puis il reste en fond, de plus en plus pâle, jusqu'à sa fin. Sa
   * musique continue pendant tout ce temps (voir volumeDeLAmbiance). Rien ne s'attend ici : la personne
   * continue à jouer.
   */
  function revenirDuFilm() {
    const depart = film.currentTime;
    // La fin du film : celle qu'on lui a choisie, sinon la sienne. À ce moment-là, la musique s'est tue et
    // l'image s'est effacée ; le lecteur est rangé juste après (le film ne joue pas plus loin).
    const duree = finChoisie > 0 ? finChoisie : Number.isFinite(film.duration) && film.duration > 0 ? film.duration : depart;
    const reste = Math.max(0, duree - depart);
    const fondu = Math.max(reste * 1000, RETOUR_DU_FILM); // un film fini se retire quand même en douceur
    retourDuFilm = { depart, reste };

    // L'écran du film est une bande, ou un cadre à la forme du film : on dit à la feuille de style de combien le
    // grossir pour couvrir la fenêtre.
    const zoom = zoomDuFond({ largeur: ecran.offsetWidth, hauteur: ecran.offsetHeight }, { largeur: cine.clientWidth, hauteur: cine.clientHeight });
    cine.style.setProperty('--zoom', zoom.toFixed(3));

    zone.classList.add('ouverture--retour', 'ouverture--ambiance');
    cine.classList.remove('ouverture__cine--visible');
    cine.classList.add('ouverture__cine--fond');
    passer.textContent = BOUTONS_DU_FILM.fond;
    if (typeof cine.animate === 'function') {
      // L'image pâlit franchement pendant le retour, puis s'efface lentement. Le voile de nuit la suit.
      const part = Math.min(0.9, RETOUR_DU_FILM / fondu);
      fondus = [
        cine.animate([{ opacity: 1, easing: 'ease-in-out' }, { opacity: FILM_EN_FOND, offset: part }, { opacity: 0 }], { duration: fondu, fill: 'forwards' }),
        nuit.animate([{ opacity: 1, easing: 'ease-in-out' }, { opacity: NUIT_EN_FOND, offset: part }, { opacity: 0 }], { duration: fondu, fill: 'forwards' }),
      ];
    }
    finDuRetour = setTimeout(() => zone.classList.remove('ouverture--retour'), RETOUR_DU_FILM + 200);
    gardeDuFilm = setTimeout(rangerLeFilm, fondu + 400);
  }

  /**
   * On arrête le film : son image et sa musique s'éteignent, vite mais sans couper. C'est ce qui arrive quand on
   * vide la scène (un autre booster, un autre écran), quand la page n'est plus affichée, ou quand la personne
   * appuie sur « Arrêter le film ».
   */
  function quitterLeFilm() {
    if (finDuPleinEcran) {
      filmQuitte = true; // le film avait l'écran : sa promesse est tenue, mais il n'y aura pas de retour
      finDuPleinEcran();
    }
    if (cine.hidden) return; // aucun film ne joue
    passer.hidden = true;
    clearInterval(horlogeDuFilm);
    clearInterval(extinction);
    clearTimeout(gardeDuFilm);
    clearTimeout(finDuRetour);
    const image = Number(getComputedStyle(cine).opacity) || 0;
    const voile = Number(getComputedStyle(nuit).opacity) || 0;
    for (const fondu of fondus) fondu.cancel();
    fondus = [];
    if (typeof cine.animate === 'function') {
      fondus = [
        cine.animate([{ opacity: image }, { opacity: 0 }], { duration: EXTINCTION_DU_FILM, fill: 'forwards' }),
        nuit.animate([{ opacity: voile }, { opacity: 0 }], { duration: EXTINCTION_DU_FILM, fill: 'forwards' }),
      ];
    }
    const volume = film.volume;
    const debut = performance.now();
    extinction = setInterval(() => {
      const part = Math.min(1, (performance.now() - debut) / EXTINCTION_DU_FILM);
      film.volume = volume * (1 - part);
      if (part >= 1) rangerLeFilm();
    }, 50);
  }

  /**
   * Le bouton du film, et la touche Échap. Tant que le film a tout l'écran, on le passe : il recule au fond de
   * la scène, et sa musique continue. Une fois en fond, on l'arrête : l'image et la musique s'éteignent.
   */
  function passerLeFilm() {
    if (finDuPleinEcran) finDuPleinEcran();
    else quitterLeFilm();
  }

  passer.addEventListener('click', (evenement) => {
    evenement.stopPropagation();
    passerLeFilm();
  });
  document.addEventListener('keydown', (evenement) => {
    if (evenement.key === 'Escape') passerLeFilm();
  });
  // La page n'est plus affichée (un autre onglet, la fenêtre réduite ou recouverte) : si ça dure, le film et sa
  // musique s'éteignent. Un instant ne suffit pas : un navigateur cache parfois une page le temps d'un réglage.
  let pageCachee = 0;
  document.addEventListener('visibilitychange', () => {
    clearTimeout(pageCachee);
    if (!document.hidden) return;
    pageCachee = setTimeout(() => {
      if (document.hidden) quitterLeFilm();
    }, ATTENTE_PAGE_CACHEE);
  });

  /**
   * Le grand moment : la page s'assombrit, la carte monte au milieu de l'écran en tremblant et en grossissant,
   * pendant que la lueur passe de couleur en couleur jusqu'à la sienne, puis elle s'y retourne dans un éclair.
   * C'est pour une LR, et pour toute carte qui a une cinématique, quelle que soit sa rareté : son film passe
   * alors entre les deux, et sa musique accompagne la suite. Elle regagne ensuite sa place parmi les cinq.
   */
  async function grandMoment(rang, numero) {
    const { carte } = tirage[rang];
    const place = places[rang];
    const element = place.firstElementChild;
    const rarete = RARETES[carte.rarete].id;
    const ambiance = AMBIANCE_DES_CARTES[carte.id] || '';
    const anime = !reduit() && typeof place.animate === 'function';
    if (ambiance) zone.dataset.ambiance = ambiance;
    if (cinematiqueDe(carte.id)) amorcerLeFilm(carte.id);
    zone.classList.add('ouverture--grand-moment');
    // La carte monte au milieu de l'écran, en grand : c'est là qu'elle se retournera.
    let tenue = null;
    let grand = null;
    if (anime) {
      grand = ecranVu(geometrie()).milieu;
      viser(grand);
      zone.classList.add('ouverture--en-grand');
      place.classList.add('ouverture__place--envol');
      tenue = place.animate([{ transform: enTransform(poseDe(place)) }, { transform: enTransform({ ...grand, angle: 0 }) }], { duration: MONTEE_D_UNE_LR, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' });
    }
    const ou = grand || place;
    jouer('montee');
    trembler(place, MONTEE_D_UNE_LR, 5, true);
    // Le suspense : la lueur monte de l'argent à l'or, au violet, puis à la couleur d'une LR (elle s'arrête à sa
    // rareté pour une carte moins rare qui a un film). Elle n'est pas attendue : la carte tremble pendant ce temps.
    const paliers = [SR, SSR, UR, LR].filter((palier) => palier <= carte.rarete);
    monterEnCouleur(ou, paliers.length > 0 ? paliers : [carte.rarete], numero, Math.floor((MONTEE_D_UNE_LR - 150) / Math.max(1, paliers.length)));
    if (tenue) await finDe(tenue, MONTEE_D_UNE_LR + 1200);
    else await pause(MONTEE_D_UNE_LR);
    if (numero !== seance) return;

    // La cinématique, si la carte en a une : le film prend l'écran, puis recule au fond de la scène. Quand la
    // scène est revenue à moitié devant lui, la carte se retourne.
    const filmJoue = await projeterLeFilm(carte.id, numero);
    if (numero !== seance) return;
    if (filmJoue) {
      revenirDuFilm();
      await pause(RETOUR_DU_FILM * PART_DU_RETOUR_AVANT_LA_CARTE);
      if (numero !== seance) return;
    }

    eclair();
    element.classList.add('carte-jeu--lente');
    retourner(element);
    eveiller(element);
    // Avec un film, pas de fanfare : sa musique continue. Juste quelques clochettes.
    if (filmJoue) jouer('ssr');
    else if (ambiance && AMBIANCES[ambiance]) sons.jouerNotes(AMBIANCES[ambiance]);
    else jouer('lr');
    const centre = centreDe(place);
    fete.gerbe(centre.x, centre.y, 70);
    setTimeout(() => fete.pluie(), 350);
    for (const delai of [0, 180, 360]) onde(ou, rarete, delai);
    if (ambiance === 'nordique' && !filmJoue) {
      // Trois coups de tonnerre : la scène tremble à chacun, un anneau glacé part de la carte.
      for (const coup of COUPS_NORDIQUES) {
        setTimeout(() => {
          if (numero !== seance) return;
          trembler(scene, 260, 7);
          onde(ou, rarete, 0, true);
        }, coup * 1000);
      }
    }
    annoncer(rang);
    // Avec un film : le temps que la scène finisse de revenir devant lui.
    await pause(filmJoue ? RETOUR_DU_FILM * (1 - PART_DU_RETOUR_AVANT_LA_CARTE) + 300 : ambiance ? 2900 : 2100);
    if (numero !== seance) return;
    eteindreLaLueur(600);
    // Elle regagne sa place parmi les cinq, pendant que la page se rallume.
    if (tenue && !(await regagnerSaPlace(place, tenue, grand, numero))) return;
    zone.classList.remove('ouverture--grand-moment', 'ouverture--se-range');
    // Tant que le film reste en fond, le voile de nuit garde sa teinte : rangerLeFilm la retirera.
    if (cine.hidden) delete zone.dataset.ambiance;
  }

  /** Retourne la carte de ce rang, avec l'effet de sa rareté. */
  async function decouvrir(rang) {
    if (devoilees.has(rang)) return;
    const numero = seance;
    const { carte } = tirage[rang];
    const place = places[rang];
    const element = place.firstElementChild;
    const rarete = RARETES[carte.rarete].id;
    occupe = true;
    enCours += 1;
    devoilees.add(rang);
    place.classList.remove('ouverture__place--cliquable');
    place.removeAttribute('tabindex');
    place.removeAttribute('role');
    place.setAttribute('aria-label', `${RARETES[carte.rarete].sigle}, ${RARETES[carte.rarete].nom} : ${carte.title}`);

    // Le grand moment : pour une LR, et pour une carte dont le film est arrivé, quelle que soit sa rareté.
    // (Une carte moins rare dont le film manque se retourne comme les autres.)
    if (carte.rarete === LR || filmsPrets.has(carte.id)) {
      await grandMoment(rang, numero);
    } else if (carte.rarete === UR) {
      await envol(rang, numero);
    } else {
      if (carte.rarete === SSR) {
        // Une SSR : la carte frémit, et la lueur monte de l'argent à l'or avant qu'elle se retourne.
        trembler(place, PALIER * 2, 2, true);
        await monterEnCouleur(place, [SR, SSR], numero);
        if (numero !== seance) return;
      }
      jouer('retourne');
      retourner(element);
      eveiller(element);
      await pause(240);
      if (numero !== seance) return;
      jouer(rarete);
      annoncer(rang);
      if (carte.rarete >= SR) onde(place, rarete);
      if (carte.rarete === SR) lueur(place, rarete, 0.45, 700);
      if (carte.rarete === SSR) {
        // La lueur dorée s'éteint doucement, et quelques confettis d'or jaillissent de la carte.
        eteindreLaLueur(800);
        onde(place, rarete, 140);
        const centre = centreDe(place);
        fete.gerbe(centre.x, centre.y, 14, { couleurs: CONFETTIS.ssr });
      }
    }
    if (numero !== seance) return;
    // Une autre carte est encore en train de se retourner (ça ne devrait pas arriver, mais une LR ne doit jamais
    // perdre son grand moment) : c'est elle qui rendra la main, et qui finira la scène.
    enCours -= 1;
    if (enCours > 0) return;
    occupe = false;
    direLaConsigne();
    if (devoilees.size >= tirage.length) {
      if (mode === 'rangee') finir();
      else finAutomatique = setTimeout(finir, carte.rarete === LR ? 2400 : 1800);
    }
  }

  /** Les cinq cartes sont retournées : on les montre côte à côte, avec leur étiquette. */
  function finir() {
    clearTimeout(finAutomatique);
    if (etat !== 'cartes') return;
    etat = 'fini';
    zone.classList.add('ouverture--fini');
    placer();
    effacerLAnnonce();
    direLaConsigne();
    surFin(tirage);
  }

  /** En pile : un clic range la carte qu'on vient de voir et retourne la suivante. */
  async function avancer() {
    if (etat !== 'cartes' || occupe || rafale) return;
    if (mode === 'rangee') {
      const rang = tirage.findIndex((carte, place) => !devoilees.has(place));
      if (rang >= 0) await decouvrir(rang);
      return;
    }
    if (devoilees.has(courante)) {
      courante += 1;
      if (courante >= tirage.length) {
        finir();
        return;
      }
      placer();
      occupe = true;
      const numero = seance;
      await pause(260);
      if (numero !== seance) return;
      occupe = false;
    }
    await decouvrir(courante);
  }

  /**
   * Retourne toutes les cartes qui restent, l'une après l'autre. Tant que ça dure, pauses comprises, un autre clic
   * (sur ce bouton ou sur une carte) ne fait rien : deux cartes ne se retournent jamais en même temps. Sans cela,
   * deux clics rapides déclaraient la scène finie pendant qu'une LR attendait encore son grand moment.
   */
  async function toutRetourner() {
    amorcerLesFilms();
    if (etat !== 'cartes' || occupe || rafale) return;
    const numero = seance;
    rafale = true;
    if (mode === 'pile') {
      // On les voit toutes d'un coup : la pile s'étale d'abord en rangée.
      mode = 'rangee';
      placer();
      await pause(450);
    }
    for (let rang = 0; rang < tirage.length; rang += 1) {
      if (numero !== seance || etat !== 'cartes') break;
      if (devoilees.has(rang)) continue;
      await decouvrir(rang);
      if (numero !== seance) break;
      await pause(140);
    }
    if (numero === seance) rafale = false;
  }

  /** Remet la scène à vide : plus de booster, plus de cartes. Si un film joue, il s'éteint, musique comprise. */
  function vider() {
    seance += 1;
    clearTimeout(finAutomatique);
    occupe = false;
    rafale = false;
    enCours = 0;
    etat = 'vide';
    tirage = [];
    devoilees = new Set();
    courante = 0;
    for (const place of places) place.remove();
    places = [];
    for (const reste of scene.querySelectorAll('.ouverture__onde, .ouverture__etincelle')) reste.remove();
    quitterLeFilm();
    // Le sachet parti, la lueur d'une belle carte, son halo et son éclair gardent leur dernière image : on les
    // remet à neuf.
    for (const bloc of [socle, aura, halo, flash]) {
      if (typeof bloc.getAnimations === 'function') for (const animation of bloc.getAnimations()) animation.cancel();
    }
    socle.replaceChildren();
    zone.classList.remove('ouverture--fini', 'ouverture--grand-moment', 'ouverture--envol', 'ouverture--en-grand', 'ouverture--se-range');
    delete zone.dataset.ambiance;
    delete zone.dataset.voile;
    viser({ x: 0, y: 0 });
    effacerLAnnonce();
    dire('');
  }

  /**
   * Pose un booster fermé au milieu de la scène : il attend qu'on clique. « sachet » : son nom, sa couleur, et son
   * image s'il en a une (voir sachetDUnBooster dans js/booster.js).
   */
  function montrerLeBooster(sachet) {
    vider(); // un film encore en fond s'arrête, musique comprise : on passe à autre chose
    etat = 'attente';
    geometrie();
    socle.style.opacity = '';
    socle.append(creerBooster(sachet));
    if (!reduit()) socle.animate([{ opacity: 0, scale: 0.8, translate: '0 30px' }, { opacity: 1, scale: 1, translate: '0 0' }], { duration: 450, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.3)' });
    direLaConsigne();
  }

  /**
   * Ouvre le booster affiché sur ces cartes : [{ carte, nouvelle, exemplaires }], de la moins rare à la plus rare.
   * « facon » est la manière de les retourner : 'pile' (une par une) ou 'rangee' (les cinq posées).
   */
  async function ouvrir(cartes, { facon = 'pile' } = {}) {
    if (etat !== 'attente') return;
    etat = 'ouverture';
    seance += 1;
    const numero = seance;
    mode = facon;
    tirage = cartes;
    // Le film d'une carte qui a sa cinématique part se charger tout de suite : il sera là quand on la retournera.
    for (const { carte } of cartes) chargerLeFilm(carte.id);
    dire('');
    const g = geometrie();
    const sachet = socle.firstElementChild;
    const meilleure = RARETES[Math.max(...cartes.map(({ carte }) => carte.rarete))].id;

    // 1. Le booster se met de face et tremble.
    sachet.classList.add('booster--face');
    jouer('charge');
    trembler(socle, 550, 4, true);
    await pause(550);
    if (numero !== seance) return;

    // 2. La languette s'arrache, la lumière sort.
    jouer('dechirure');
    const languette = sachet.querySelector('.booster__languette');
    if (reduit()) languette.hidden = true;
    else languette.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(22%, -260%) rotate(26deg)', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' });
    eclat.dataset.rarete = meilleure;
    // Plus la plus belle carte est rare, plus la lumière est grande et dure longtemps : on sait dès l'ouverture
    // qu'il y a du beau dans le sachet, pas encore où.
    const force = { ssr: 1.2, ur: 1.45, lr: 1.7 }[meilleure] || 1;
    if (!reduit()) eclat.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: force, offset: 0.3 }, { opacity: 0, scale: 1.2 * force }], { duration: 1100 * (0.6 + 0.4 * force), easing: 'ease-out' });
    if (force > 1.3) trembler(scene, 280, 4);
    await pause(260);
    if (numero !== seance) return;

    // 3. Les cartes sortent du sachet, face cachée, l'une après l'autre.
    const hauteurDuBooster = g.booster * 1.545;
    const echelleDansLeSachet = (g.booster * 0.84) / g.carte;
    places = cartes.map(({ carte, nouvelle, exemplaires }, rang) => {
      const place = creer('div', 'ouverture__place');
      place.append(creerCarteJeu(carte, { jaquettes, place: `${g.carte}px`, cachee: true }));
      const etiquette = creer('span', `ouverture__etiquette${nouvelle ? ' ouverture__etiquette--nouvelle' : ''}`, nouvelle ? 'Nouvelle' : `×${exemplaires}`);
      place.append(etiquette);
      place.dataset.rang = rang;
      place.style.transition = 'none';
      regler(place, { x: 0, y: hauteurDuBooster * 0.06, echelle: echelleDansLeSachet, z: 2 });
      return place;
    });
    scene.append(...places);
    void scene.offsetWidth; // les cartes sont posées dans le sachet : à partir d'ici, elles bougent en douceur
    jouer('sortie');
    places.forEach((place, rang) => {
      place.style.transition = '';
      place.style.transitionDelay = `${rang * 80}ms`;
      regler(place, { x: (rang - 2) * 5, y: -hauteurDuBooster * 0.52 - rang * 5, angle: (rang - 2) * 2.5, echelle: echelleDansLeSachet, z: 2 });
    });
    await pause(80 * cartes.length + 420);
    if (numero !== seance) return;

    // 4. Le sachet vide s'en va, les cartes prennent leur place.
    if (reduit()) socle.style.opacity = '0';
    else socle.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 60%', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
    etat = 'cartes';
    for (const place of places) {
      place.style.transitionDelay = '';
      if (mode === 'rangee') {
        place.classList.add('ouverture__place--cliquable');
        place.tabIndex = 0;
        place.setAttribute('role', 'button');
        place.setAttribute('aria-label', `Carte ${Number(place.dataset.rang) + 1}, face cachée`);
      }
    }
    placer();
    await pause(420);
    if (numero !== seance) return;
    socle.replaceChildren();
    direLaConsigne();
  }

  /** Un clic (ou la touche Entrée) sur la scène : ouvrir le booster, retourner une carte, passer à la suivante. */
  function agir(cible) {
    amorcerLesFilms();
    if (occupe || rafale) return;
    if (etat === 'attente') {
      surDemande();
      return;
    }
    if (etat !== 'cartes') return;
    if (mode === 'rangee') {
      const place = cible instanceof Element ? cible.closest('.ouverture__place') : null;
      if (place) decouvrir(Number(place.dataset.rang));
      return;
    }
    avancer();
  }

  scene.addEventListener('click', (evenement) => agir(evenement.target));
  scene.addEventListener('keydown', (evenement) => {
    if (evenement.key !== 'Enter' && evenement.key !== ' ') return;
    evenement.preventDefault();
    agir(evenement.target);
  });
  window.addEventListener('resize', () => {
    if (etat !== 'vide') placer();
  });

  return {
    montrerLeBooster,
    ouvrir,
    avancer,
    toutRetourner,
    vider,
    direEnAttente,
    /** Où en est la scène : 'vide', 'attente', 'ouverture', 'cartes' ou 'fini'. */
    etat: () => etat,
  };
}
