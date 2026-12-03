// GOTY Club : le sachet d'un booster, tel qu'il se dessine dans la page.
// Un sachet en volume, avec sa languette en haut : c'est elle qui s'arrache quand on l'ouvre
// (voir js/ouverture.js). Ses formes et ses couleurs sont dans css/cartes.css.
// Un booster peut avoir son image (voir IMAGES_DES_BOOSTERS) : elle remplace alors le sachet dessiné par le site.
// Si elle n'arrive pas, le sachet dessiné revient : rien ne casse.

import { CARTES_PAR_BOOSTER } from './cartes.js';

const ETOILE = '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"></path>';

/** Le sachet vide, copié pour chaque booster. Aucun texte ici ne vient d'une personne. */
const SQUELETTE = `
<div class="booster">
  <div class="booster__corps">
    <div class="booster__arriere"></div>
    <div class="booster__tranche booster__tranche--gauche"></div>
    <div class="booster__tranche booster__tranche--droite"></div>
    <div class="booster__avant">
      <div class="booster__sachet">
        <span class="booster__marque">GOTY Club</span>
        <span class="booster__embleme"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ETOILE}</svg></span>
        <span class="booster__nom"></span>
        <span class="booster__compte"></span>
      </div>
      <div class="booster__languette"></div>
    </div>
  </div>
</div>`;

/**
 * La lumière de chaque booster : celui de tous les jeux, le Premium, puis un par catégorie (voir js/categories.js).
 * Le sachet dessiné par le site est rouge (css/cartes.css) ; cette couleur est celle de la lueur qui en sort.
 */
export const COULEURS_DES_BOOSTERS = {
  tous: '#FFE9DC',
  premium: '#C9A4FF',
  rpg: '#9A6BFF',
  fps: '#FF6A55',
  'action-aventure': '#3FB4FF',
  plateforme: '#49D88C',
  combat: '#FF5C8E',
  course: '#FFBE4A',
  sport: '#4FD3C2',
  strategie: '#7C8BFF',
  simulation: '#6AD2FF',
  horreur: '#E0445F',
  reflexion: '#C58BFF',
  'monde-ouvert': '#62CC6E',
  inde: '#FF8FCB',
  musique: '#F77BE6',
  mobile: '#58CFFF',
  gacha: '#FFD35C',
  anime: '#FF7F9F',
};

/**
 * L'image de chaque sachet, quand il en a une : son adresse, et « languette », la part du haut de l'image qui
 * s'arrache quand on l'ouvre (0.07 : les sept centièmes du haut, la bande soudée). Ces images sont dessinées hors
 * du site, puis préparées par design/images.py, qui dit le nombre à écrire ici. Un booster qui n'est pas dans cette
 * liste, ou dont l'image n'arrive pas, garde le sachet dessiné par le site. Toutes sont dans le dossier « images »,
 * qui part en ligne avec le site (voir FICHIERS_DU_SITE dans outils/publier.js).
 */
export const IMAGES_DES_BOOSTERS = {
  tous: { image: 'images/boosters/tous.webp', languette: 0.07 },
  premium: { image: 'images/boosters/premium.webp', languette: 0.05 },
};

/** Ce qu'il faut pour dessiner le sachet d'un booster : son nom, sa couleur, et son image s'il en a une. */
export function sachetDUnBooster(booster) {
  const sachet = { nom: booster.nom, couleur: COULEURS_DES_BOOSTERS[booster.id] || COULEURS_DES_BOOSTERS.tous };
  const dessin = IMAGES_DES_BOOSTERS[booster.id];
  return dessin ? { ...sachet, image: dessin.image, languette: dessin.languette } : sachet;
}

// Les images demandées (adresse → promesse : vrai si elle est arrivée), et celles qui ne sont pas arrivées.
const demandees = new Map();
const absentes = new Set();

/**
 * Demande l'image d'un sachet, une seule fois : une promesse, qui dit vrai si elle est arrivée. Appelée aussi au
 * démarrage de l'écran des boosters, pour que le sachet soit là avant qu'on le regarde.
 */
export function chargerLImage(adresse) {
  if (!demandees.has(adresse)) {
    demandees.set(
      adresse,
      new Promise((dire) => {
        const sonde = new Image();
        sonde.onload = () => dire(true);
        sonde.onerror = () => {
          absentes.add(adresse);
          dire(false);
        };
        sonde.src = adresse;
      }),
    );
  }
  return demandees.get(adresse);
}

/**
 * Pose une image en fond d'un ou de plusieurs éléments, et la classe qui va avec sur « porteur ». Si l'image
 * n'arrive pas, tout est retiré : ce que la feuille de style dessine sans image revient.
 */
function poserLImage(porteur, classe, image, elements, masques = []) {
  if (!image || absentes.has(image)) return false;
  const fond = `url("${image}")`;
  porteur.classList.add(classe);
  for (const element of elements) element.style.backgroundImage = fond;
  for (const element of masques) {
    element.style.webkitMaskImage = fond;
    element.style.maskImage = fond;
  }
  chargerLImage(image).then((arrivee) => {
    if (arrivee) return;
    porteur.classList.remove(classe);
    for (const element of elements) element.style.backgroundImage = '';
    for (const element of masques) {
      element.style.webkitMaskImage = '';
      element.style.maskImage = '';
    }
  });
  return true;
}

let gabarit = null;

/**
 * Fabrique le sachet d'un booster : son nom (« Tous les jeux », « Premium »…), sa couleur, et son image s'il en a
 * une (voir sachetDUnBooster). Avec une image, la même sert aux deux morceaux du sachet : la languette en montre
 * le haut, le sachet le reste (voir « Un sachet en image » dans css/cartes.css). Le reflet qui traverse le sachet
 * est découpé à sa forme : l'image lui sert aussi de masque.
 */
export function creerBooster({ nom, couleur = COULEURS_DES_BOOSTERS.tous, image = '', languette = 0.08 }) {
  if (!gabarit) {
    gabarit = document.createElement('template');
    gabarit.innerHTML = SQUELETTE.trim();
  }
  const element = gabarit.content.firstElementChild.cloneNode(true);
  element.style.setProperty('--accent', couleur);
  element.querySelector('.booster__nom').textContent = nom;
  element.querySelector('.booster__compte').textContent = `${CARTES_PAR_BOOSTER} cartes`;
  if (image) {
    const sachet = element.querySelector('.booster__sachet');
    element.style.setProperty('--languette', String(languette));
    poserLImage(element, 'booster--image', image, [sachet, element.querySelector('.booster__languette')], [sachet]);
  }
  return element;
}

/**
 * Le petit sachet d'une case, là où l'on choisit son booster : un rectangle de la couleur du booster, ou son
 * image, en petit, s'il en a une.
 */
export function creerPetitSachet({ couleur = COULEURS_DES_BOOSTERS.tous, image = '' }) {
  const element = document.createElement('span');
  element.className = 'presentoir__sachet';
  element.setAttribute('aria-hidden', 'true');
  element.style.setProperty('--accent', couleur);
  poserLImage(element, 'presentoir__sachet--image', image, [element]);
  return element;
}
