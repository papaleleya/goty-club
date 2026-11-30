// GOTY Club : le sachet d'un booster, tel qu'il se dessine dans la page.
// Un sachet en volume, avec sa languette en haut : c'est elle qui s'arrache quand on l'ouvre
// (voir js/ouverture.js). Ses formes et ses couleurs sont dans css/cartes.css.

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
 * La lumière de chaque booster : celui de tous les jeux, puis un par catégorie (voir js/categories.js).
 * Le sachet lui-même est rouge (css/cartes.css) ; cette couleur est celle de la lueur qui en sort.
 */
export const COULEURS_DES_BOOSTERS = {
  tous: '#FFE9DC',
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

let gabarit = null;

/** Fabrique le sachet d'un booster : son nom (« Tous les jeux », « RPG »…) et sa couleur. */
export function creerBooster({ nom, couleur = COULEURS_DES_BOOSTERS.tous }) {
  if (!gabarit) {
    gabarit = document.createElement('template');
    gabarit.innerHTML = SQUELETTE.trim();
  }
  const element = gabarit.content.firstElementChild.cloneNode(true);
  element.style.setProperty('--accent', couleur);
  element.querySelector('.booster__nom').textContent = nom;
  element.querySelector('.booster__compte').textContent = `${CARTES_PAR_BOOSTER} cartes`;
  return element;
}
