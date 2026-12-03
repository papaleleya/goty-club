// GOTY Club : une carte à collectionner, telle qu'elle se dessine dans la page.
// Une carte a deux côtés. Sa face : la jaquette du jeu dans un cadre de métal (bronze, argent, or, platine ou
// diamant, selon la rareté) qui porte l'écusson de sa rareté, sa valeur en gemmes, et son titre dans la plaque
// du bas. Son dos : le même pour toutes. Elle se retourne, se penche vers la souris, et son cadre brille.
// Les règles du jeu (les raretés, les gemmes, le tirage) sont dans js/cartes.js ; ici, on ne fait que dessiner.
// Les cadres sont des images, écrites par « npm run cadres » (outils/cadres.js) dans images/cadres/.

import { RARETES, valeurDe } from './cartes.js';
import { poserJaquette } from './dom.js';

const ETOILE = '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"></path>';

/** Le dessin d'une gemme : la monnaie des cartes. Le même partout où une valeur est écrite. */
export const GEMME =
  '<svg class="gemme" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3h11L22 9 12 21 2 9z" fill="currentColor"></path><path d="M2 9h20M9 3 7 9l5 12 5-12-2-6" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="1.1" stroke-linejoin="round"></path></svg>';

/** La carte vide, copiée pour chaque jeu. Aucun texte ici ne vient d'une personne : ce sont les formes de la carte. */
const SQUELETTE = `
<div class="carte-jeu">
  <div class="carte-jeu__corps">
    <div class="carte-jeu__face">
      <span class="jaquette carte-jeu__image">
        <span class="jaquette__vide" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ETOILE}</svg></span>
        <img class="jaquette__image" alt="" width="264" height="352" decoding="async" referrerpolicy="no-referrer" hidden>
      </span>
      <span class="carte-jeu__voile" aria-hidden="true"></span>
      <span class="carte-jeu__holo" aria-hidden="true"></span>
      <span class="carte-jeu__cadre" aria-hidden="true"></span>
      <span class="carte-jeu__platine" aria-hidden="true"></span>
      <span class="carte-jeu__prisme" aria-hidden="true"></span>
      <span class="carte-jeu__lustre" aria-hidden="true"></span>
      <span class="carte-jeu__eclats" aria-hidden="true"></span>
      <span class="visuellement-cache carte-jeu__rarete"></span>
      <span class="carte-jeu__valeur">${GEMME}<span class="carte-jeu__gemmes"></span></span>
      <span class="carte-jeu__plaque">
        <span class="carte-jeu__titre"></span>
        <span class="carte-jeu__details"></span>
      </span>
      <span class="carte-jeu__reflet" aria-hidden="true"></span>
    </div>
    <div class="carte-jeu__dos" aria-hidden="true">
      <span class="carte-jeu__dos-anneau"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ETOILE}</svg></span>
      <span class="carte-jeu__dos-nom">GOTY Club</span>
    </div>
  </div>
</div>`;

let gabarit = null;

/** Un nombre écrit à la française, avec une espace insécable entre les milliers : « 2 541 ». */
export const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** À partir de combien de lettres un titre s'écrit plus petit dans la plaque, puis sur trois lignes. */
const TITRE_LONG = 26;
const TITRE_TRES_LONG = 44;

/**
 * Fabrique la carte d'un jeu. « carte » vient de la série (voir js/cartes.js).
 * - jaquettes : le contenu de data/jaquettes.json ;
 * - place     : la largeur de la carte à l'écran, dite au navigateur pour qu'il charge la bonne taille de jaquette ;
 * - cachee    : vrai pour une carte posée face cachée, qu'on retournera avec retourner() ;
 * - eteinte   : vrai pour une carte qu'on n'a pas encore : elle est pâle, ne brille pas et ne se penche pas.
 */
export function creerCarteJeu(carte, { jaquettes = null, place = '240px', cachee = false, eteinte = false } = {}) {
  if (!gabarit) {
    gabarit = document.createElement('template');
    gabarit.innerHTML = SQUELETTE.trim();
  }
  const element = gabarit.content.firstElementChild.cloneNode(true);
  const rarete = RARETES[carte.rarete];
  element.dataset.rarete = rarete.id;
  element.dataset.id = carte.id;
  if (cachee) element.classList.add('carte-jeu--cachee');
  if (eteinte) element.classList.add('carte-jeu--eteinte');

  // Le sigle de la rareté est dessiné dans le cadre, qui est une image : on l'écrit aussi pour les lecteurs d'écran.
  element.querySelector('.carte-jeu__rarete').textContent = `${rarete.sigle}, ${rarete.nom}.`;

  const titre = element.querySelector('.carte-jeu__titre');
  titre.textContent = carte.title;
  if (carte.title.length > TITRE_TRES_LONG) titre.dataset.longueur = 'tres-long';
  else if (carte.title.length > TITRE_LONG) titre.dataset.longueur = 'long';
  element.querySelector('.carte-jeu__details').textContent = carte.studio ? `${carte.annee} · ${carte.studio}` : String(carte.annee);
  element.querySelector('.carte-jeu__gemmes').textContent = enMilliers(valeurDe(carte));
  poserJaquette(element.querySelector('.carte-jeu__image'), jaquettes, carte.id, place);
  return element;
}

/** Retourne une carte posée face cachée : sa face apparaît. */
export function retourner(element) {
  element.classList.remove('carte-jeu--cachee');
}

/**
 * Réveille une carte : à partir de SSR, elle se met à briller sans arrêt (son lustre passe, ses éclats
 * scintillent, et sur une UR ou une LR les couleurs tournent dans le métal). À réserver aux cartes en scène :
 * une carte qui bouge donne du travail au navigateur à chaque image, une carte au repos ne lui en donne aucun.
 */
export function eveiller(element) {
  element.classList.add('carte-jeu--vivante');
}

/** Le temps d'un clin d'œil : un peu plus que la plus longue des animations « carte-jeu--brille » (css/cartes.css). */
const DUREE_D_UN_CLIN_D_OEIL = 1900;

/** En dessous de cette largeur, une carte n'a plus ni lustre ni éclats : seules les UR et les LR y brillent encore. */
const LARGEUR_D_UNE_PETITE_CARTE = 150;

const CARTES_QUI_PEUVENT_BRILLER =
  '.carte-jeu:is([data-rarete="ssr"], [data-rarete="ur"], [data-rarete="lr"]):not(.carte-jeu--cachee, .carte-jeu--eteinte, .carte-jeu--vivante, .carte-jeu--brille, .est-visee)';

/**
 * Donne de temps en temps un clin d'œil à l'une des cartes rares qu'on voit dans cette zone : son lustre passe,
 * ses éclats scintillent, puis elle retourne au repos. Une seule carte à la fois, jamais deux fois de suite la
 * même : la page vit, et le navigateur n'a presque rien à faire.
 * Rend la fonction qui arrête tout. Ne fait rien si la personne a demandé moins d'animations.
 */
export function faireBrillerLesCartes(zone, { rythme = 2600 } = {}) {
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let derniere = null;

  const horloge = setInterval(() => {
    if (document.hidden) return;
    const visibles = [...zone.querySelectorAll(CARTES_QUI_PEUVENT_BRILLER)].filter((carte) => {
      if (carte === derniere) return false;
      const cadre = carte.getBoundingClientRect();
      // La carte doit être à l'écran presque en entier, et une petite SSR n'a rien qui brille.
      if (cadre.top < -cadre.height * 0.3 || cadre.bottom > window.innerHeight + cadre.height * 0.3) return false;
      if (cadre.right < 0 || cadre.left > window.innerWidth) return false;
      return cadre.width >= LARGEUR_D_UNE_PETITE_CARTE || carte.dataset.rarete !== 'ssr';
    });
    if (visibles.length === 0) {
      derniere = null;
      return;
    }
    const carte = visibles[Math.floor(Math.random() * visibles.length)];
    derniere = carte;
    carte.classList.add('carte-jeu--brille');
    setTimeout(() => carte.classList.remove('carte-jeu--brille'), DUREE_D_UN_CLIN_D_OEIL);
  }, rythme);

  return () => clearInterval(horloge);
}

/**
 * Fait pencher vers la souris (ou le doigt) la carte qu'on vise dans cette zone, et déplace ses reflets avec elle.
 * Une seule écoute pour toute la zone, quel que soit le nombre de cartes. Ne fait rien si la personne a demandé
 * moins d'animations.
 */
export function pencherLesCartes(zone) {
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let visee = null;

  function lacher() {
    if (!visee) return;
    visee.classList.remove('est-visee');
    for (const reglage of ['--rx', '--ry', '--mx', '--my']) visee.style.removeProperty(reglage);
    visee = null;
  }

  zone.addEventListener('pointermove', (evenement) => {
    const carte = evenement.target instanceof Element ? evenement.target.closest('.carte-jeu') : null;
    if (carte !== visee) lacher();
    if (!carte || carte.classList.contains('carte-jeu--cachee') || carte.classList.contains('carte-jeu--eteinte')) return;
    visee = carte;
    const cadre = carte.getBoundingClientRect();
    const x = Math.min(Math.max((evenement.clientX - cadre.left) / cadre.width, 0), 1);
    const y = Math.min(Math.max((evenement.clientY - cadre.top) / cadre.height, 0), 1);
    carte.classList.add('est-visee');
    carte.style.setProperty('--rx', ((x - 0.5) * 22).toFixed(2));
    carte.style.setProperty('--ry', ((0.5 - y) * 16).toFixed(2));
    carte.style.setProperty('--mx', (x * 100).toFixed(1));
    carte.style.setProperty('--my', (y * 100).toFixed(1));
  });
  zone.addEventListener('pointerleave', lacher);
  zone.addEventListener('pointercancel', lacher);
}
