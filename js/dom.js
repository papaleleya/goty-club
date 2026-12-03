// GOTY Club : petits outils pour écrire dans la page.

import { adresseJaquette, choixDeJaquettes, libelleElus, pourcentage } from './logique.js';

/** Copie un gabarit (une balise <template> de index.html) et renvoie son élément. */
export function copierGabarit(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

/** Fabrique un élément avec sa classe et, si on veut, son texte. Le texte n'est jamais lu comme du HTML. */
export function creer(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = String(texte);
  return element;
}

/** Écrit un texte dans un élément, seulement s'il a changé. Le texte n'est jamais lu comme du HTML. */
export function ecrire(element, texte) {
  const valeur = String(texte);
  if (element.textContent !== valeur) element.textContent = valeur;
}

/** Pose un attribut, ou le retire si la valeur est null. */
export function attribut(element, nom, valeur) {
  if (valeur === null || valeur === undefined) {
    element.removeAttribute(nom);
  } else if (element.getAttribute(nom) !== String(valeur)) {
    element.setAttribute(nom, String(valeur));
  }
}

/**
 * Règle une barre de progression : sa largeur, et ce que les lecteurs d'écran en disent
 * (« 3 GOTY élus sur 32 », sauf si on donne un autre texte).
 */
export function reglerJauge(jauge, fait, total, texte = `${libelleElus(fait)} sur ${total}`) {
  attribut(jauge, 'aria-valuemax', total);
  attribut(jauge, 'aria-valuenow', fait);
  attribut(jauge, 'aria-valuetext', texte);
  jauge.firstElementChild.style.width = `${pourcentage(fait, total)}%`;
}

/**
 * Affiche la jaquette d'un jeu dans un bloc « jaquette » (voir les gabarits de index.html).
 * « place » dit au navigateur la largeur de l'image à l'écran, pour qu'il choisisse la bonne taille.
 * Pas de jaquette, ou image qui ne charge pas : l'étoile du site reste visible à la place.
 */
export function poserJaquette(bloc, jaquettes, id, place) {
  const image = bloc.querySelector('.jaquette__image');
  const adresse = adresseJaquette(jaquettes, id);
  if (!adresse) {
    image.hidden = true;
    return;
  }
  image.addEventListener('error', () => {
    image.hidden = true;
  });
  // L'image reste transparente tant qu'elle n'est pas arrivée, puis apparaît en fondu (voir css/styles.css).
  image.addEventListener('load', () => {
    image.classList.add('est-chargee');
  });
  image.sizes = place;
  image.srcset = choixDeJaquettes(jaquettes, id);
  image.src = adresse;
  image.hidden = false;
  if (image.complete && image.naturalWidth > 0) image.classList.add('est-chargee');
}

/**
 * Montre dans une balise « img » une image venue du service des comptes (une photo de profil, une bannière),
 * d'après son adresse. Sans adresse, ou si l'image n'arrive pas, la balise reste cachée : ce qui est derrière
 * elle se voit. L'image reste transparente tant qu'elle n'est pas arrivée, puis apparaît en fondu.
 */
export function poserImage(image, adresse) {
  const voulue = adresse || '';
  if (image.dataset.adresse === voulue) return; // la même image : rien à refaire
  image.dataset.adresse = voulue;
  image.classList.remove('est-chargee');
  if (voulue === '') {
    image.hidden = true;
    image.removeAttribute('src');
    return;
  }
  image.onload = () => image.classList.add('est-chargee');
  image.onerror = () => {
    image.hidden = true;
  };
  image.hidden = false;
  image.src = voulue;
  if (image.complete && image.naturalWidth > 0) image.classList.add('est-chargee');
}

/**
 * Pose la photo d'un joueur dans son rond (« bloc » : un élément « .avatar », voir le gabarit du même nom).
 * « lettre » : la première lettre de son pseudo, qu'on voit sans photo, ou tant qu'elle n'est pas arrivée.
 */
export function poserAvatar(bloc, lettre, adresse) {
  ecrire(bloc.querySelector('.avatar__lettre'), lettre);
  poserImage(bloc.querySelector('.avatar__image'), adresse);
}

/**
 * Charge une jaquette d'avance, sans l'afficher : elle sera déjà là quand son tour viendra.
 * « place » doit être la même largeur que celle donnée à poserJaquette, pour que le navigateur prenne la même image.
 */
export function prechargerJaquette(jaquettes, id, place) {
  const adresse = adresseJaquette(jaquettes, id);
  if (!adresse) return;
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.sizes = place;
  image.srcset = choixDeJaquettes(jaquettes, id);
  image.src = adresse;
}

/** Vrai si la personne a demandé moins d'animations dans les réglages de son appareil. */
export function animationsReduites() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Joue une petite animation sur un élément (les étapes et les réglages sont ceux de element.animate()).
 * Ne fait rien si la personne a demandé moins d'animations, ou si le navigateur ne sait pas faire.
 */
export function animer(element, etapes, reglages) {
  if (!element || typeof element.animate !== 'function' || animationsReduites()) return null;
  return element.animate(etapes, reglages);
}

let annonceEnAttente = null;

/** Fait lire un message par les lecteurs d'écran, sans rien afficher. */
export function annoncer(message) {
  const zone = document.getElementById('annonces');
  zone.textContent = '';
  clearTimeout(annonceEnAttente);
  annonceEnAttente = setTimeout(() => {
    zone.textContent = message;
  }, 50);
}
