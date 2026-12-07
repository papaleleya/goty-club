// GOTY Club : l'aventure, le jeu de cartes de Goaty Games. Cette page est à part du reste du site (« Aventure »,
// dans le menu, y mène) : des écrans pensés comme ceux d'un jeu, sans défilement. Ce fichier dessine les écrans et
// joue les effets. Les règles du combat sont dans moteur.js, la campagne dans campagne.js, et ce que le compte
// garde de la personne (ses cartes, ses victoires, son deck) passe par partie.js : aucun des trois ne touche à la page.
import { creerLaSerie } from '../js/cartes.js';
import { creerCarteJeu, faireBrillerLesCartes } from '../js/carte-jeu.js';
import { CLE_DU_COMPTE, creerCompte } from '../js/compte.js';
import { comptesOuverts, messageDErreur } from '../js/comptes.js';
import { adresseJaquette, choixDeJaquettes } from '../js/logique.js';
import { creerNuage } from '../js/nuage.js';
import { CLE, CLE_DU_GOAT, stockageDuNavigateur } from '../js/stockage.js';
import * as C from './campagne.js';
import * as M from './moteur.js';
import { creerPartie, creerPartieDEssai } from './partie.js';

const demande = new URLSearchParams(location.search);
// Le mode d'essai : « ?essai=1 », là où le site est fabriqué seulement (localhost, 127.0.0.1). Il joue avec une
// collection d'exemple, sans compte, et n'enregistre rien ; une petite barre y mène d'un écran à l'autre.
const CHEZ_SOI = ['localhost', '127.0.0.1'].includes(location.hostname);
const ESSAI = CHEZ_SOI && demande.get('essai') === '1';

async function lire(nom) {
  const reponse = await fetch(`../data/${nom}.json`);
  if (!reponse.ok) throw new Error(`data/${nom}.json`);
  return reponse.json();
}
let donnees = null;
try {
  donnees = await Promise.all(['nommes', 'reserve', 'notoriete', 'raretes', 'jaquettes', 'categories', 'licences'].map(lire));
} catch (erreur) {
  document.getElementById('porte-texte').textContent = 'Le jeu n\'a pas pu être chargé. Recharge la page.';
  throw erreur;
}
const [nommes, reserve, notoriete, raretes, jaquettes, categories, licences] = donnees;
const catalogue = {};
for (const annee of Object.keys(nommes)) catalogue[annee] = nommes[annee].concat(Array.isArray(reserve[annee]) ? reserve[annee] : []);
const serie = creerLaSerie(nommes, catalogue, notoriete, raretes);
const cartes = new Map(serie.cartes.map((carte) => [carte.id, carte]));
// Les cartes telles qu'elles se battent, et la campagne : un chapitre par année, cinq combats par chapitre.
const fiches = C.fichesDuSite(serie, categories, licences);
const campagne = C.campagneDe(serie, fiches);

// La collection du mode d'essai (au moins une carte de chacune des dix-sept classes, et des jeux qui se suivent
// dans une même licence), et le deck avec lequel l'essai s'ouvre : neuf jeux et onze cartes d'action.
const TITRES_DE_L_ESSAI = ['Super Mario 64', 'Mario Kart 64', 'Super Mario Galaxy', 'Gran Turismo', 'Gran Turismo 2', 'Crash Bandicoot 2: Cortex Strikes Back', 'Tony Hawk\'s Pro Skater 2', 'Rayman 2: The Great Escape', 'Jet Set Radio', 'Wipeout 2097', 'Guitar Hero III: Legends of Rock', 'Final Fantasy VII', 'Final Fantasy X', 'Final Fantasy VIII', 'Kingdom Hearts II', 'Chrono Trigger', 'Portal', 'Portal 2', 'SimCity 3000', 'Half-Life', 'Half-Life 2', 'Team Fortress 2', 'Left 4 Dead', 'Tekken 3', 'Silent Hill 2', 'StarCraft', 'Age of Empires II', 'The Stanley Parable', 'Overcooked!', 'Uncharted 2: Among Thieves', 'Metal Gear Solid', 'Grand Theft Auto: San Andreas', 'Red Dead Redemption 2', 'Naruto Shippuden: Ultimate Ninja Storm 2', 'One Piece: Pirate Warriors 3', 'Fruit Ninja', 'Cut the Rope', 'Genshin Impact', 'Clash Royale'];
const parTitre = new Map(serie.cartes.map((carte) => [carte.title, carte.id]));
const COLLECTION_DE_L_ESSAI = TITRES_DE_L_ESSAI.map((titre) => parTitre.get(titre)).filter(Boolean);
const DECK_DE_L_ESSAI = {
  jeux: COLLECTION_DE_L_ESSAI.slice(0, 9),
  actions: { soin: 2, catalogue: 1, patch: 1, transfert: 1, memoire: 1, guide: 2, alarme: 1, triche: 1, projecteur: 1 },
  energies: [M.VITESSE],
};

// Pour vérifier les écrans sans rien demander au vrai service des comptes : « ?faux=1 », à l'adresse 127.0.0.1
// seulement, branche le faux service des tests à sa place (voir essais/faux-aventure.js, qui ne part pas en ligne).
const faux = location.hostname === '127.0.0.1' && demande.get('faux') === '1'
  ? await (await import('../essais/faux-aventure.js')).brancherLeFauxService({ serie, categories, campagne, demande })
  : null;

// La partie de la personne : ce que son compte garde d'elle (ses cartes, ses victoires, son deck). Dans l'essai,
// rien n'est demandé à personne, et rien n'est gardé.
const compte = ESSAI ? null : creerCompte({ nuage: creerNuage(), stockage: stockageDuNavigateur(), cles: { liste: CLE, goat: CLE_DU_GOAT }, ouvert: comptesOuverts(location.hostname) });
if (faux && compte) await faux.preparer(compte);
const partie = ESSAI
  ? creerPartieDEssai({ campagne, fiches, collection: COLLECTION_DE_L_ESSAI, deck: DECK_DE_L_ESSAI, graine: Number(demande.get('graine')) || 0 })
  : creerPartie({ compte, campagne, fiches });
// Ce que la partie dit de la personne : son statut, ses victoires, ses cartes, ses gemmes (voir etat(), dans partie.js).
let joueur = partie.etat();

// Le deck qu'on compose : ses jeux (leurs fiches), ses cartes d'action (leur nombre) et ses énergies.
const deck = { jeux: [], actions: {}, energies: [] };
const ACTIONS = Object.keys(M.ACTIONS).map(M.ficheDUneAction);
const actionsDe = (comptes) => ACTIONS.flatMap((fiche) => Array.from({ length: comptes[fiche.id] || 0 }, () => fiche));
const tailleDuDeck = () => deck.jeux.length + Object.values(deck.actions).reduce((somme, n) => somme + n, 0);
/** Le deck tel qu'on le garde et qu'on l'envoie : des identifiants et des nombres (voir deckPropre, dans campagne.js). */
const deckEnIds = () => C.deckPropre({ jeux: deck.jeux.map((fiche) => fiche.id), actions: deck.actions, energies: deck.energies });
function poserLeDeck(propre) {
  deck.jeux = propre.jeux.map((id) => fiches.get(id)).filter(Boolean);
  deck.actions = { ...propre.actions };
  deck.energies = propre.energies.slice();
}

const $ = (id) => document.getElementById(id);
const el = (balise, classe, html) => { const e = document.createElement(balise); if (classe) e.className = classe; if (html !== undefined) e.innerHTML = html; return e; };
// « ?vite=1 » : sans les pauses, pour faire défiler un combat entier pendant les essais de la page.
const vite = demande.get('vite') === '1';
const pause = (duree) => (vite ? Promise.resolve() : new Promise((suite) => setTimeout(suite, duree)));
const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// ---------- Les sons du combat ----------
// Retirés pour l'instant (7 décembre 2026 : on les améliorera plus tard). Le jeu appelle son(nom) à chaque moment
// qui pourrait sonner ; tant que rien n'est branché, rien ne joue. Ce qui les fabriquait est rangé à part, dans
// essais/sons-du-combat.js, qui ne part pas en ligne : en mode d'essai, « ?sons=1 » le branche (voir la barre de
// l'essai, à la fin de ce fichier).
let jouerUnSon = null;
function son(nom, reglages = null) {
  if (jouerUnSon) jouerUnSon(nom, reglages);
}

// ---------- Les images du mode Aventure ----------
// Dessinées par ChatGPT, préparées par design/images-aventure.py, rangées dans le dossier « aventure », à côté de la page. Chacune remplace un
// dessin provisoire de la page : tant qu'elle n'est pas arrivée, ou si elle manque, le dessin reste.
const adresseDe = (nom) => `images/${nom}.webp`;
const gardees = []; // les images demandées d'avance : on les garde, pour qu'elles s'affichent ensuite sans attendre
/** Demande une image d'avance. La promesse dit si elle est arrivée. */
const demander = (nom) => new Promise((suite) => {
  const image = new Image();
  image.addEventListener('load', () => suite(true));
  image.addEventListener('error', () => suite(false));
  image.src = adresseDe(nom);
  gardees.push(image);
});
/** Pose une image dans une boîte, par-dessus son dessin de secours ; « marque » : la classe qui dit qu'elle est là. */
function poserUneImage(boite, nom, marque, classe = '') {
  const image = new Image();
  image.alt = '';
  image.draggable = false;
  if (classe) image.className = classe;
  const prete = () => boite.classList.add(marque);
  image.addEventListener('load', prete);
  image.addEventListener('error', () => image.remove());
  image.src = adresseDe(nom);
  boite.append(image);
  if (image.complete && image.naturalWidth > 0) prete();
  return boite;
}

const svg = (chemin, trait = false) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${trait ? 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"' : 'fill="currentColor"'}>${chemin}</svg>`;
const ICONES = {
  force: svg('<path d="M14.5 2 21 3l1 6.5-9.2 9.2-2.1-2.1L8 19.3l1.2 1.2-1.5 1.5-2.4-2.4L3.5 21.4 2.6 20.5l1.8-1.8L2 16.3l1.5-1.5 1.2 1.2 2.7-2.7-2.1-2.1z"/>'),
  vitesse: svg('<path d="M13.5 1.5 4 13.5h6L8.5 22.5 20 9.5h-6.5z"/>'),
  esprit: svg('<path d="M12 2l2.6 6.6L21.5 9l-5.3 4.4L18 20.5 12 16.6 6 20.5l1.8-7.1L2.5 9l6.9-.4z"/>'),
  etoile: svg('<path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"/>'),
  gemme: svg('<path d="M6.5 3h11L22 9 12 21 2 9z"/>'),
  couronne: svg('<path d="M3 18h18l1.5-10-5.5 4-5-7-5 7-5.5-4z"/>'),
  retour: svg('<path d="M15 4l-8 8 8 8"/>', true),
  croix: svg('<path d="M6 6l12 12M18 6L6 18"/>', true),
  cadenas: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/>', true),
  echange: svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>', true),
  passer: svg('<path d="M5 5l9 7-9 7zM16 5h3v14h-3z"/>'),
  bouclier: svg('<path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z"/>'),
  gel: svg('<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/>', true),
  virus: svg('<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M19.1 4.9l-2.8 2.8M7.7 16.3l-2.8 2.8"/>', true),
  peur: svg('<path d="M12 2a7 7 0 00-7 7v12l3-2 2 2 2-2 2 2 2-2 3 2V9a7 7 0 00-7-7zm-2.5 6.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm5 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3z"/>'),
  licence: svg('<path d="M4 4h7a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-3a3 3 0 00-3 3v13a2 2 0 012-2h4z"/>'),
  studio: svg('<path d="M3 21V9l6-4v4l6-4v4l6-4v16z"/>'),
  annee: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.5v4M16 2.5v4"/>', true),
  classe: svg('<path d="M12 2l3 5 6 1-4.3 4.2 1 6L12 15.5 6.3 18.2l1-6L3 8l6-1z"/>'),
};
Object.assign(ICONES, {
  force: svg('<circle cx="6.7" cy="7.2" r="2.5"/><circle cx="10.5" cy="6.1" r="2.5"/><circle cx="14.3" cy="6.1" r="2.5"/><circle cx="17.9" cy="7.2" r="2.4"/><path fill-rule="evenodd" d="M6.8 6.4h10.8a2.7 2.7 0 012.7 2.7v4.6a2.7 2.7 0 01-2.7 2.7H6.8a2.7 2.7 0 01-2.7-2.7V9.1a2.7 2.7 0 012.7-2.7zM4.1 10.9h9.2a.7.7 0 010 1.5H4.1z"/><path d="M7.4 15.2h10.2v5a1.8 1.8 0 01-1.8 1.8H9.2a1.8 1.8 0 01-1.8-1.8z"/>'),
  vitesse: svg('<path d="M13.8 1.2 3.6 13.6h6.2L7.9 22.8 20.4 9.4h-6.7z"/>'),
  esprit: svg('<path d="M12 .8l2.9 8.3 8.3 2.9-8.3 2.9-2.9 8.3-2.9-8.3L.8 12l8.3-2.9z"/>'),
  types: svg('<circle cx="12" cy="6.5" r="4"/><circle cx="6" cy="17" r="4"/><circle cx="18" cy="17" r="4"/>'),
  soin: svg('<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'),
  catalogue: svg('<rect x="3" y="4" width="12" height="16" rx="2"/><path d="M17 6.5h2.5a1.5 1.5 0 011.5 1.5v10a1.5 1.5 0 01-1.5 1.5H17z"/>'),
  raccourci: svg('<path d="M3 5l8 7-8 7zM13 5l8 7-8 7z"/>'),
  patch: svg('<path d="M3.6 14.4l10.8-10.8a4.2 4.2 0 016 6L9.6 20.4a4.2 4.2 0 01-6-6z"/><circle cx="12" cy="12" r="1.5" fill="#0f2433"/>'),
  bug: svg('<ellipse cx="12" cy="14.5" rx="5" ry="6.5"/><circle cx="12" cy="6" r="3"/><path d="M4 9.5l3.5 2M20 9.5l-3.5 2M3 15.5h4M21 15.5h-4M5 21.5l3-3M19 21.5l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  guide: svg('<path d="M2 5.5c3.2-1.6 6.8-1.6 9.4 0v14.6c-2.6-1.6-6.2-1.6-9.4 0zM22 5.5c-3.2-1.6-6.8-1.6-9.4 0v14.6c2.6-1.6 6.2-1.6 9.4 0z"/>'),
  alarme: svg('<path d="M12 2a6 6 0 00-6 6v4.5L4 16v1.5h16V16l-2-3.5V8a6 6 0 00-6-6zM9.5 19.5a2.5 2.5 0 005 0z"/>'),
  triche: svg('<path d="M8 6l-6 6 6 6M16 6l6 6-6 6M13.6 4l-3.2 16"/>', true),
  pioche: svg('<rect x="5" y="3" width="14" height="18" rx="2.5"/>'),
  transfert: svg('<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/><circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none"/>', true),
  memoire: svg('<path d="M6 2h9l4 4v14a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2z"/><rect x="7.5" y="4.5" width="6.5" height="5" rx="1" fill="#0f2433"/><rect x="7" y="13" width="10" height="6" rx="1" fill="#0f2433" opacity="0.55"/>'),
  projecteur: svg('<path d="M2.5 9.5 11 6.5v11l-8.5-3z"/><path d="M13 6.2l8.5-3.7v19l-8.5-3.7z" opacity="0.55"/>'),
  fin: svg('<path d="M5 5l9 7-9 7zM16 5h3v14h-3z"/>'),
  suite: svg('<rect x="3" y="7.5" width="11" height="14" rx="2" opacity="0.45"/><rect x="10" y="2.5" width="11" height="14" rx="2"/>'),
  journal: svg('<path d="M5 6.5h14M5 12h14M5 17.5h9"/>', true),
  son: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none"/><path d="M15.5 8.8a4.6 4.6 0 010 6.4M18.2 6.3a8.1 8.1 0 010 11.4"/>', true),
  muet: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>', true),
});
const RARETES = ['R', 'RR', 'SR', 'SSR', 'UR', 'LR'];
const NOMS_DES_ETATS = { virus: 'Virus', gel: 'Gelée', peur: 'Peur', bouclier: 'Bouclier', gueri: 'Guérie', esquive: 'Esquive', bloque: 'Bloquée' };
const majuscules = (texte) => texte.replace(/(^|[\s-])\S/g, (lettre) => lettre.toUpperCase());

/** Un jeton rond : son dessin de secours, et son image par-dessus dès qu'elle est arrivée. */
const jeton = (classes, secours, image) => poserUneImage(el('span', `dx-embleme ${classes}`, secours), image, 'dx-embleme--image');
/** L'emblème d'un type : c'est celui des énergies. */
const embleme = (type) => jeton(`dx-embleme--${M.TYPES[type].id}`, ICONES[M.TYPES[type].id], `type-${M.TYPES[type].id}`);
/** Le jeton d'une carte de jeu : l'emblème de sa classe, à la couleur de son type. */
const emblemeDeClasse = (fiche) => jeton(`dx-embleme--${M.TYPES[fiche.type].id} dx-embleme--classe`, ICONES[M.TYPES[fiche.type].id], `classe-${fiche.classe}`);
/** Le même emblème en tout petit, pour une puce ou une pastille. */
function petitEmbleme(classe) {
  const image = new Image();
  image.alt = '';
  image.className = 'dx-mini';
  image.addEventListener('error', () => image.remove());
  image.src = adresseDe(`classe-${classe}`);
  return image;
}
// D'avance : les jetons (pour qu'ils ne clignotent pas en arrivant), le dos des cartes, les deux écrans de fin.
for (const type of M.TYPES) demander(`type-${type.id}`);
for (const classe of Object.keys(M.CLASSES)) demander(`classe-${classe}`);
demander('dos').then((la) => { if (la) $('ecran').classList.add('dx-avec-dos'); });
Promise.all([demander('victoire'), demander('defaite')]).then((la) => { if (la.every(Boolean)) $('ecran').classList.add('dx-avec-fin'); });
const points = (zone, pleins, total) => { zone.replaceChildren(...Array.from({ length: total }, (_, rang) => el('i', rang < pleins ? 'plein' : ''))); };
/** Les pastilles d'un coût : celles du type de la carte d'abord, puis celles de n'importe quel type. */
const pastilles = (cout, type, energies = null) => {
  const propres = energies ? Math.min(cout[0], energies[type]) : cout[0];
  const libres = energies ? Math.min(cout[1], energies[0] + energies[1] + energies[2] - propres) : cout[1];
  const liste = [];
  for (let n = 0; n < cout[0]; n += 1) liste.push(el('i', `e-${M.TYPES[type].id}${n < propres ? '' : ' manque'}`));
  for (let n = 0; n < cout[1]; n += 1) liste.push(el('i', n < libres ? '' : 'manque'));
  if (liste.length === 0) liste.push(el('span', 'dx-gratuit', 'Gratuit'));
  return liste;
};

/** Une carte d'action : son illustration quand elle en a une, sinon un pictogramme ; et son nom. */
function carteDAction(fiche) {
  const boite = el('div', `dx-action dx-action--${fiche.sorte}`);
  boite.dataset.carte = fiche.id;
  boite.append(el('span', 'dx-action__sorte', fiche.sorte === 'objet' ? 'Objet' : 'Soutien'));
  boite.insertAdjacentHTML('beforeend', ICONES[fiche.id] || '');
  const nom = el('span', 'dx-action__nom');
  nom.textContent = fiche.titre;
  boite.append(nom);
  // Son illustration, par-dessus : si elle manque, le pictogramme reste.
  poserUneImage(boite, `action-${fiche.id}`, 'dx-action--image', 'dx-action__image');
  return boite;
}
const imageDe = (fiche, place = '96px') => (fiche.sorte === 'jeu' ? creerCarteJeu(cartes.get(fiche.id), { jaquettes, place }) : carteDAction(fiche));
const dos = () => el('div', 'dx-dos');

/**
 * Les images des cartes d'un combat sont demandées d'avance : la jaquette de chaque jeu, à la taille du plateau, et
 * l'illustration de chaque carte d'action. Une carte qui arrive à l'écran a ainsi déjà son image.
 */
const jaquettesDAvance = [];
function demanderLesImages(fiches) {
  jaquettesDAvance.length = 0;
  const vues = new Set();
  for (const fiche of fiches) {
    if (vues.has(fiche.id)) continue;
    vues.add(fiche.id);
    if (fiche.sorte !== 'jeu') { demander(`action-${fiche.id}`); continue; }
    const adresse = adresseJaquette(jaquettes, fiche.id);
    if (!adresse) continue;
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    image.sizes = '96px';
    image.srcset = choixDeJaquettes(jaquettes, fiche.id);
    image.src = adresse;
    jaquettesDAvance.push(image);
  }
}

/**
 * Un appui court fait le geste ; un appui long ouvre la fiche. Avec « glisser » ({ debut, bouge, fin }), on peut
 * aussi tirer l'élément : « debut » rend faux si ce n'est pas le moment, « fin » dit si on a lâché pour de bon.
 */
function appuis(bouton, court, long, glisser = null) {
  let minuterie = 0;
  let lu = false;
  let depart = null;
  let tire = false;
  bouton.addEventListener('pointerdown', (evenement) => {
    lu = false;
    tire = false;
    depart = glisser && evenement.button === 0 ? { x: evenement.clientX, y: evenement.clientY, doigt: evenement.pointerId } : null;
    minuterie = setTimeout(() => { lu = true; depart = null; long(); }, 480);
  });
  bouton.addEventListener('pointermove', (evenement) => {
    if (!depart || evenement.pointerId !== depart.doigt) return;
    if (!tire) {
      if (Math.hypot(evenement.clientX - depart.x, evenement.clientY - depart.y) < 12) return;
      clearTimeout(minuterie);
      if (!glisser.debut(evenement)) { depart = null; return; }
      tire = true;
      lu = true;
      try { bouton.setPointerCapture(depart.doigt); } catch { /* le doigt est déjà parti */ }
    }
    glisser.bouge(evenement);
  });
  const lacher = (evenement, pourDeBon) => {
    clearTimeout(minuterie);
    if (tire) glisser.fin(evenement, pourDeBon);
    tire = false;
    depart = null;
  };
  bouton.addEventListener('pointerup', (evenement) => lacher(evenement, true));
  bouton.addEventListener('pointercancel', (evenement) => lacher(evenement, false));
  bouton.addEventListener('pointerleave', () => { if (!tire) clearTimeout(minuterie); });
  bouton.addEventListener('click', () => { if (!lu) court(); });
  bouton.addEventListener('contextmenu', (evenement) => evenement.preventDefault());
}

// ---------- Les écrans ----------
// « porte » : ce qu'on dit à qui ne peut pas encore jouer ; « monde » : les chapitres ; « parcours » : les cinq
// combats d'un chapitre ; « deck » ; « duel » : le combat, et sa fin.

const jeu = $('jeu');
let chapitreVu = 0; // le rang du chapitre qu'on regarde
let combatChoisi = null; // le combat qu'on prépare
let enCombat = false; // vrai tant qu'un combat lancé n'est pas fini
let messageDuParcours = ''; // ce que le service a répondu au dernier combat demandé depuis le parcours, s'il l'a refusé
const enChiffres = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const aGagne = (combat) => ((joueur.victoires[combat.id] || 0) & 1) === 1;
const estOuvert = (combat) => partie.ouvert(combat.id);
const nomDUnCombat = (combat) => (combat.boss ? `Boss ${combat.annee}` : `${combat.annee} · Combat ${combat.rang}`);

/** Le combat qu'un chapitre propose : le premier qu'on n'a pas gagné, s'il est ouvert ; son boss quand tout est gagné ; null si le chapitre est fermé. */
function combatDUnChapitre(chapitre) {
  const suivant = chapitre.combats.find((combat) => !aGagne(combat));
  if (!suivant) return chapitre.combats[chapitre.combats.length - 1];
  return estOuvert(suivant) ? suivant : null;
}

/** Ce qui empêche de jouer, ou '' : pas de compte, le service qui tarde ou qui ne répond pas, une page restée ouverte pendant une mise à jour du site, aucune carte. */
function barrage() {
  if (joueur.statut === 'sans-compte') return 'sans-compte';
  if (joueur.statut === 'attente') return 'attente';
  if (joueur.statut === 'panne') return 'panne';
  if (joueur.decale) return 'decale';
  if (joueur.possedees.size === 0) return 'sans-carte';
  return '';
}

/** Change d'écran. Tant que quelque chose empêche de jouer, c'est la porte qui s'affiche, quel que soit l'écran demandé. */
function aller(scene) {
  let vers = scene;
  if (vers !== 'duel') {
    const raison = barrage();
    if (raison !== '') { dessinerLaPorte(raison); vers = 'porte'; } else if (vers === 'porte') vers = 'monde';
  }
  jeu.dataset.scene = vers;
  for (const bouton of document.querySelectorAll('.dx-essai button[data-vers]')) bouton.setAttribute('aria-pressed', String(bouton.dataset.vers === vers));
  if (vers === 'monde') dessinerLeMonde();
  if (vers === 'parcours') dessinerLeParcours();
  if (vers === 'deck') dessinerLeDeck();
}

// ---------- La porte : ce qu'on dit à qui ne peut pas encore jouer ----------

function dessinerLaPorte(raison) {
  $('porte-retour').innerHTML = ICONES.retour;
  const textes = {
    'sans-compte': 'Il faut un compte pour partir à l\'aventure : tes cartes, tes victoires et tes étoiles y sont gardées.',
    attente: 'Un instant…',
    panne: messageDErreur(joueur.erreur),
    decale: 'Le site a changé depuis que cette page est ouverte. Recharge la page.',
    'sans-carte': 'Il te faut au moins une carte pour composer ton deck. Ouvre un booster : il y en a cinq dedans.',
  };
  $('porte-texte').textContent = textes[raison] || '';
  const lien = $('porte-lien');
  lien.hidden = !['sans-compte', 'sans-carte'].includes(raison);
  if (raison === 'sans-compte') { lien.textContent = 'Créer un compte ou me connecter'; lien.href = '../#profil-prive'; }
  if (raison === 'sans-carte') { lien.textContent = 'Ouvrir des boosters'; lien.href = '../#cartes'; }
  const bouton = $('porte-bouton');
  bouton.hidden = !['panne', 'decale'].includes(raison);
  bouton.textContent = raison === 'decale' ? 'Recharger la page' : 'Réessayer';
  bouton.dataset.raison = raison;
}
$('porte-bouton').addEventListener('click', () => {
  if ($('porte-bouton').dataset.raison === 'decale') { location.reload(); return; }
  $('porte-texte').textContent = 'Un instant…';
  partie.actualiser();
});

/** Le deck de départ : celui que le compte garde, s'il a encore des jeux ; sinon celui que le site conseille. */
function choisirUnDeck() {
  if (deck.jeux.length > 0) return;
  const garde = joueur.deck && joueur.deck.jeux.length > 0 ? joueur.deck : C.deckConseille(joueur.possedees, fiches, combatChoisi);
  if (garde) poserLeDeck(garde);
}

/** On entre dans l'aventure : le chapitre où l'on en est, et un deck pour commencer. */
function entrer() {
  const dernier = campagne.chapitres[campagne.chapitres.length - 1];
  // Dans l'essai, « ?combat=1998-5 » ouvre un combat précis, et « ?scene=deck » un écran.
  const voulu = ESSAI ? campagne.combats.get(demande.get('combat') || '') : null;
  combatChoisi = voulu || C.prochainCombat(campagne, joueur.victoires) || dernier.combats[dernier.combats.length - 1];
  chapitreVu = combatChoisi.chapitre;
  choisirUnDeck();
  const scene = ESSAI ? demande.get('scene') : '';
  if (scene === 'duel') { aller('parcours'); lancer(); return; }
  aller(['parcours', 'deck'].includes(scene) || (voulu && !scene) ? (scene || 'parcours') : 'monde');
}

/** La partie a changé (une connexion, une réponse du service, une victoire comptée) : on remet l'écran d'aplomb. */
function suivreLaPartie(nouvel) {
  joueur = nouvel;
  // Une carte qu'on n'a plus (vendue ou échangée ailleurs) sort du deck qu'on compose.
  if (joueur.statut === 'pret') deck.jeux = deck.jeux.filter((fiche) => joueur.possedees.has(fiche.id));
  const scene = jeu.dataset.scene;
  if (scene === 'duel') return; // pendant un combat, et devant sa fin, on ne change pas d'écran
  if (scene === 'porte' && barrage() === '') { entrer(); return; }
  aller(scene); // redessine l'écran où l'on est, avec ce qui a changé
}

// ---------- 1. Les chapitres : un par année, rangés par époque ----------

function dessinerLeMonde() {
  $('monde-retour').innerHTML = ICONES.retour;
  const bilan = C.bilanDe(campagne, joueur.victoires);
  $('monde-etoiles').innerHTML = `${ICONES.etoile} ${bilan.etoiles}<small>/${bilan.sur}</small>`;
  $('monde-gemmes').innerHTML = `${ICONES.gemme} ${enChiffres(joueur.gemmes)}`;
  const prochain = C.prochainCombat(campagne, joueur.victoires);
  const sous = $('monde-sous');
  sous.innerHTML = ICONES.couronne;
  sous.append(prochain ? ` À suivre : ${prochain.annee}, ${prochain.boss ? 'le boss' : `combat ${prochain.rang}`}` : ' Tout est gagné. Il te reste des étoiles à aller chercher.');
  $('monde-continuer').textContent = bilan.gagnes === 0 ? 'Commencer' : 'Continuer';
  const zone = $('chapitres');
  zone.replaceChildren();
  let ici = null;
  for (const epoque of ['a', 'b', 'c', 'd']) {
    const groupe = campagne.chapitres.filter((chapitre) => chapitre.epoque === epoque);
    if (groupe.length === 0) continue;
    const titre = el('h2', 'dx-epoque');
    titre.textContent = `${groupe[0].annee} – ${groupe[groupe.length - 1].annee}`;
    titre.style.setProperty('--image', `url("${adresseDe(`terrain-${epoque}`)}")`);
    const grille = el('div', 'dx-chapitres__grille');
    for (const chapitre of groupe) {
      const { etoiles, sur } = C.etoilesDUnChapitre(chapitre, joueur.victoires);
      const ouvertIci = estOuvert(chapitre.combats[0]);
      const enCours = Boolean(prochain) && prochain.chapitre === chapitre.rang;
      const bouton = el('button', `dx-chapitre${ouvertIci ? '' : ' dx-chapitre--ferme'}${etoiles === sur ? ' dx-chapitre--plein' : ''}${enCours ? ' dx-chapitre--ici' : ''}`);
      bouton.type = 'button';
      const image = el('span', 'dx-chapitre__carte');
      image.append(creerCarteJeu(cartes.get(chapitre.boss), { jaquettes, place: '72px' }));
      if (!ouvertIci) image.append(el('span', 'dx-chapitre__cadenas', ICONES.cadenas));
      const annee = el('span', 'dx-chapitre__annee');
      annee.textContent = String(chapitre.annee);
      bouton.append(image, annee, el('span', 'dx-chapitre__etoiles', `${ICONES.etoile}<b>${etoiles}</b>/${sur}`));
      if (ouvertIci) {
        bouton.setAttribute('aria-label', `Chapitre ${chapitre.rang + 1}, ${chapitre.annee} : ${pluriel(etoiles, 'étoile')} sur ${sur}. Boss : ${fiches.get(chapitre.boss).titre}.`);
        bouton.addEventListener('click', () => { chapitreVu = chapitre.rang; combatChoisi = combatDUnChapitre(chapitre); aller('parcours'); });
      } else {
        bouton.setAttribute('aria-label', `Chapitre ${chapitre.rang + 1}, ${chapitre.annee} : fermé. Gagne d'abord le boss de ${campagne.chapitres[chapitre.rang - 1].annee}.`);
        bouton.setAttribute('aria-disabled', 'true');
      }
      if (enCours) ici = bouton;
      grille.append(bouton);
    }
    zone.append(titre, grille);
  }
  // Le chapitre où l'on en est vient au milieu de la liste.
  if (ici) zone.scrollTop = Math.max(0, ici.offsetTop - zone.clientHeight / 2 + ici.offsetHeight / 2);
}
$('monde-continuer').addEventListener('click', () => {
  const prochain = C.prochainCombat(campagne, joueur.victoires);
  if (prochain) { combatChoisi = prochain; chapitreVu = prochain.chapitre; }
  aller('parcours');
});

// ---------- 2. Le parcours d'un chapitre ----------

// Cinq étapes : quatre combats, puis le boss tout en haut. Elles sont posées sur les ronds lumineux du chemin de la
// carte (en pour cent de l'image) ; si la carte manque, un chemin dessiné les relie.
const ETAPES = [{ x: 55, y: 81.3 }, { x: 70, y: 69 }, { x: 24, y: 51.1 }, { x: 72.2, y: 32.3 }, { x: 73, y: 13.5 }];

function dessinerLeParcours() {
  const chapitre = campagne.chapitres[chapitreVu];
  if (!combatChoisi || combatChoisi.chapitre !== chapitre.rang || !estOuvert(combatChoisi)) combatChoisi = combatDUnChapitre(chapitre);
  const boss = fiches.get(chapitre.boss);
  const { etoiles, sur } = C.etoilesDUnChapitre(chapitre, joueur.victoires);
  $('parcours-avant').innerHTML = ICONES.retour;
  $('parcours-etoiles').innerHTML = `${ICONES.etoile} ${etoiles}<small>/${sur}</small>`;
  $('parcours-gemmes').innerHTML = `${ICONES.gemme} ${enChiffres(joueur.gemmes)}`;
  $('parcours-sur').textContent = `Chapitre ${chapitre.rang + 1}`;
  $('parcours-titre').textContent = String(chapitre.annee);
  $('parcours-boss').innerHTML = ICONES.couronne;
  $('parcours-boss').append(` Boss : ${boss.titre}`);
  const monde = el('div', 'dx-monde');
  const trace = (liste) => liste.map((p, rang) => (rang === 0 ? `M ${p.x} ${p.y}` : `C ${liste[rang - 1].x} ${(liste[rang - 1].y + p.y) / 2 - 6}, ${p.x} ${(liste[rang - 1].y + p.y) / 2 + 6}, ${p.x} ${p.y}`)).join(' ');
  const faits = chapitre.combats.filter(aGagne).length;
  monde.innerHTML = `<svg class="dx-trace" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="dx-trace__fond" vector-effect="non-scaling-stroke" d="${trace(ETAPES)}"/><path class="dx-trace__fait" vector-effect="non-scaling-stroke" d="${trace(ETAPES.slice(0, Math.min(ETAPES.length, faits + 1)))}"/></svg>`;
  poserUneImage(monde, 'parcours', 'dx-monde--image', 'dx-monde__carte');
  chapitre.combats.forEach((combat, rang) => {
    const etape = ETAPES[Math.min(rang, ETAPES.length - 1)];
    const fait = aGagne(combat);
    const ouvertIci = estOuvert(combat);
    const choisi = Boolean(combatChoisi) && combatChoisi.id === combat.id;
    const noeud = el('button', `dx-noeud${combat.boss ? ' dx-noeud--boss' : ''}${fait ? ' dx-noeud--fait' : ouvertIci ? ' dx-noeud--ici' : ' dx-noeud--ferme'}${choisi ? ' dx-noeud--choisi' : ''}`);
    noeud.type = 'button';
    noeud.style.left = `${etape.x}%`;
    noeud.style.top = `${etape.y}%`;
    const gagnees = C.etoilesDe(joueur.victoires[combat.id] || 0);
    const lesEtoiles = () => el('span', 'dx-noeud__etoiles', [0, 1, 2].map((n) => ICONES.etoile.replace('<svg', `<svg class="${n < gagnees ? '' : 'vide'}"`)).join(''));
    if (combat.boss) {
      const carte = el('span', 'dx-noeud__carte');
      carte.append(creerCarteJeu(cartes.get(combat.boss), { jaquettes, place: '96px' }));
      noeud.append(carte, el('span', 'dx-noeud__boss', `${ouvertIci ? ICONES.couronne : ICONES.cadenas} Boss`));
      if (fait) noeud.append(lesEtoiles());
    } else {
      noeud.append(el('span', 'dx-noeud__rond', ouvertIci ? String(rang + 1) : ICONES.cadenas));
      if (ouvertIci) noeud.append(lesEtoiles());
    }
    const nom = combat.boss ? `Le boss : ${boss.titre}` : `Combat ${rang + 1}`;
    if (ouvertIci) {
      noeud.setAttribute('aria-label', `${nom} : ${pluriel(gagnees, 'étoile')} sur 3.`);
      noeud.addEventListener('click', () => { combatChoisi = combat; aller('deck'); });
    } else {
      noeud.setAttribute('aria-label', `${nom} : fermé. Gagne d'abord le combat d'avant.`);
      noeud.setAttribute('aria-disabled', 'true');
    }
    monde.append(noeud);
  });
  $('chemin').replaceChildren(monde);
  $('parcours-aide').textContent = messageDuParcours;
  messageDuParcours = '';
  $('vers-deck').disabled = !combatChoisi;
  $('vers-duel').disabled = !combatChoisi;
  $('vers-duel').textContent = combatChoisi && combatChoisi.boss ? 'Affronter le boss' : 'Combattre';
}
$('parcours-avant').addEventListener('click', () => aller('monde'));
$('vers-deck').addEventListener('click', () => aller('deck'));
$('vers-duel').addEventListener('click', () => lancer());

// ---------- 3. Le deck ----------

let onglet = 'jeux';
let lienVu = '';
let filtre = -1; // le type des jeux montrés dans « Tes jeux » : -1 pour tous
let montrees = 30; // le nombre de jeux montrés dans « Tes jeux » : la suite vient à la demande
let messageDuDeck = ''; // ce que le service a répondu au dernier combat demandé, s'il l'a refusé
const AIDE_DU_DECK = 'Touche une carte pour l\'ajouter ou la retirer. Appui long : sa fiche.';

function caseDe(fiche, court, { nombre = '' } = {}) {
  const boite = el('div', 'dx-case');
  const bouton = el('button', 'dx-case__carte');
  bouton.type = 'button';
  bouton.setAttribute('aria-label', fiche.sorte === 'jeu' ? `${fiche.titre}, ${RARETES[fiche.rarete]}, ${M.CLASSES[fiche.classe].nom}, type ${M.TYPES[fiche.type].nom}` : `${fiche.titre}, ${fiche.sorte}${nombre ? `, ${nombre}` : ''}`);
  bouton.append(imageDe(fiche, '60px'));
  boite.append(bouton);
  if (fiche.sorte === 'jeu') boite.append(emblemeDeClasse(fiche));
  if (nombre) boite.append(el('span', 'dx-case__nombre', nombre));
  appuis(bouton, court, () => ouvrirLaFiche(fiche));
  return boite;
}

function dessinerLeDeck() {
  if (!combatChoisi) combatChoisi = combatDUnChapitre(campagne.chapitres[chapitreVu]) || campagne.chapitres[0].combats[0];
  const combat = combatChoisi;
  // Le deck qu'on compose est retenu au fil des changements : le compte le gardera au prochain combat lancé.
  partie.retenirLeDeck(deckEnIds());
  $('deck-retour').innerHTML = ICONES.retour;
  $('deck-sous').innerHTML = ICONES.couronne;
  $('deck-sous').append(combat.boss ? ` Le boss de ${combat.annee}` : ` ${combat.annee} · Combat ${combat.rang}`);
  // En face : les énergies du deck adverse et ses cartes les plus en vue, telles qu'elles seront au combat.
  const enFace = $('enface');
  enFace.replaceChildren(el('span', 'dx-enface__mot', 'En face'));
  for (const type of combat.energies) enFace.append(embleme(type));
  const adverses = new Map(C.deckAdverse(combat, fiches).cartes.filter((une) => une.sorte === 'jeu').map((une) => [une.id, une.id === combat.boss ? { ...une, pvMax: une.pvMax + M.REGLES.boss } : une]));
  for (const vedette of C.vedettesDUnCombat(combat, fiches, 3)) {
    const fiche = adverses.get(vedette.id) || vedette;
    const boite = caseDe(fiche, () => ouvrirLaFiche(fiche));
    boite.querySelector('.dx-embleme').remove();
    enFace.append(boite);
  }
  const taille = tailleDuDeck();
  const defaut = C.defautDUnDeck(deckEnIds(), joueur.possedees, fiches);
  const compteur = $('deck-compte');
  compteur.textContent = String(taille);
  compteur.append(el('small', '', `/ ${M.REGLES.deck} cartes`));
  compteur.classList.toggle('manque', taille !== M.REGLES.deck);
  // Les énergies du deck : une à trois, au choix.
  const energies = $('deck-energies');
  energies.replaceChildren();
  M.TYPES.forEach((type, rang) => {
    const bouton = el('button', 'dx-energie');
    bouton.type = 'button';
    bouton.setAttribute('aria-pressed', String(deck.energies.includes(rang)));
    bouton.setAttribute('aria-label', `Énergie ${type.nom}`);
    bouton.append(embleme(rang));
    bouton.addEventListener('click', () => {
      if (deck.energies.includes(rang)) { if (deck.energies.length > 1) deck.energies = deck.energies.filter((une) => une !== rang); } else deck.energies.push(rang);
      dessinerLeDeck();
    });
    energies.append(bouton);
  });
  // Les vingt cartes : les jeux (par type, les plus rares d'abord), puis les cartes d'action.
  deck.jeux.sort((a, b) => a.type - b.type || b.rarete - a.rarete || a.titre.localeCompare(b.titre));
  const { liens, pistes } = M.liensDuDeck(deck.jeux);
  // Les suites possibles dans le deck : un jeu, et un jeu plus ancien de sa licence sur lequel il peut se poser.
  const paires = M.suitesDUnDeck(deck.jeux);
  const enSuite = new Set(paires.flat());
  const lienDesSuites = paires.length > 0 ? [{ sorte: 'suite', nom: 'Suites', cartes: Array.from(enSuite).sort((a, b) => a - b), palier: 1, effet: 'un jeu se pose sur un jeu plus ancien de sa licence', suite: '', paires }] : [];
  const vu = liens.concat(pistes, lienDesSuites).find((lien) => `${lien.sorte}:${lien.nom}` === lienVu) || null;
  const pastilleDeSuite = () => el('span', 'dx-case__suite', ICONES.suite);
  const zone = $('deck');
  zone.replaceChildren();
  deck.jeux.forEach((fiche, rang) => {
    const boite = caseDe(fiche, () => { deck.jeux.splice(rang, 1); lienVu = ''; dessinerLeDeck(); });
    if (vu && vu.cartes.includes(rang)) boite.classList.add('dx-case--liee');
    if (enSuite.has(rang)) boite.append(pastilleDeSuite());
    zone.append(boite);
  });
  for (const fiche of actionsDe(deck.actions)) zone.append(caseDe(fiche, () => { deck.actions[fiche.id] -= 1; dessinerLeDeck(); }));
  for (let n = taille; n < M.REGLES.deck; n += 1) zone.append(el('div', 'dx-vide'));
  // Les liens : une pastille par lien ; un appui montre ses cartes et dit ce qu'il donne.
  const zoneDesLiens = $('liens');
  zoneDesLiens.replaceChildren();
  const puce = (lien, piste) => {
    const cle = `${lien.sorte}:${lien.nom}`;
    const bouton = el('button', `dx-lien dx-lien--${lien.sorte}${piste ? ' dx-lien--piste' : ''}${lien.palier >= 2 ? ' dx-lien--fort' : ''}${cle === lienVu ? ' dx-lien--vu' : ''}`);
    bouton.type = 'button';
    const icone = el('span', 'dx-lien__icone', ICONES[lien.sorte]);
    // Un lien de classe porte l'emblème de la classe.
    const classeDuLien = lien.sorte === 'classe' ? Object.keys(M.CLASSES).find((cle) => M.CLASSES[cle].nom === lien.nom) : '';
    if (classeDuLien) { icone.classList.add('dx-lien__icone--classe'); icone.append(petitEmbleme(classeDuLien)); }
    bouton.append(icone);
    const nom = el('span', 'dx-lien__nom');
    nom.textContent = lien.nom;
    if (lien.sorte !== 'types') nom.append(el('b', '', piste ? `${lien.cartes.length}/3` : `×${lien.sorte === 'suite' ? lien.paires.length : lien.cartes.length}`));
    bouton.append(nom);
    bouton.setAttribute('aria-label', `${lien.nom} : ${piste ? 'encore une carte' : lien.effet}`);
    bouton.addEventListener('click', () => { lienVu = cle === lienVu ? '' : cle; dessinerLeDeck(); });
    return bouton;
  };
  for (const lien of lienDesSuites.concat(liens)) zoneDesLiens.append(puce(lien, false));
  for (const piste of pistes) zoneDesLiens.append(puce(piste, true));
  // La ligne d'aide : le lien qu'on regarde, ce qui manque, ou le mode d'emploi.
  const sansEnergie = M.TYPES.map((type, rang) => rang).filter((rang) => !deck.energies.includes(rang) && deck.jeux.some((fiche) => fiche.type === rang));
  let aide = AIDE_DU_DECK;
  if (vu && vu.sorte === 'suite') {
    // Une phrase par carte récente : « Super Mario Galaxy sur Super Mario 64 ou Mario Kart 64 ».
    const parCarte = new Map();
    for (const [ancienne, recente] of vu.paires) parCarte.set(recente, (parCarte.get(recente) || []).concat(deck.jeux[ancienne].titre));
    const mots = Array.from(parCarte.entries()).slice(0, 2).map(([recente, anciennes]) => `${deck.jeux[recente].titre} sur ${anciennes.slice(0, 2).join(' ou ')}`);
    aide = `Suites, en combat : pose ${mots.join(' ; ')}${parCarte.size > 2 ? '…' : '.'} Elle garde ses énergies, +${M.REGLES.suite} PV, +1 énergie.`;
  } else if (vu) aide = `${vu.sorte === 'licence' ? majuscules(vu.nom) : vu.nom} : ${vu.palier === 0 ? `encore une carte pour ${vu.effet}` : vu.effet}.${vu.suite ? ` ${vu.suite}.` : ''}`;
  else if (taille < M.REGLES.deck) aide = `Il manque ${pluriel(M.REGLES.deck - taille, 'carte')} : ajoute des jeux ou des cartes d'action.`;
  else if (defaut !== '') aide = C.messageDUnDeck(defaut, M.REGLES.deck - taille);
  else if (sansEnergie.length > 0) aide = `Attention : tes cartes ${M.TYPES[sansEnergie[0]].nom} n'auront pas d'énergie de leur type.`;
  // Ce que le service a répondu au dernier combat demandé passe avant le reste, une fois.
  if (messageDuDeck !== '') { aide = messageDuDeck; messageDuDeck = ''; }
  $('deck-aide').textContent = aide;
  // Ce qu'on peut ajouter.
  $('onglet-jeux').setAttribute('aria-pressed', String(onglet === 'jeux'));
  $('onglet-actions').setAttribute('aria-pressed', String(onglet === 'actions'));
  const autres = $('reserve');
  const haut = autres.scrollTop;
  autres.replaceChildren();
  const plein = taille >= M.REGLES.deck;
  const filtres = $('deck-filtres');
  filtres.hidden = onglet !== 'jeux';
  if (onglet === 'jeux') {
    // Ses jeux qui ne sont pas dans le deck : les plus rares d'abord. Un filtre par type, et la suite à la demande.
    const dansLeDeck = new Set(deck.jeux.map((fiche) => fiche.id));
    const miennes = Array.from(joueur.possedees).filter((id) => !dansLeDeck.has(id)).map((id) => fiches.get(id)).filter(Boolean);
    filtres.replaceChildren();
    for (const type of [-1, 0, 1, 2]) {
      const combien = type < 0 ? miennes.length : miennes.filter((fiche) => fiche.type === type).length;
      const bouton = el('button', 'dx-filtre');
      bouton.type = 'button';
      bouton.setAttribute('aria-pressed', String(filtre === type));
      bouton.setAttribute('aria-label', type < 0 ? `Tous tes jeux : ${combien}` : `Tes jeux de type ${M.TYPES[type].nom} : ${combien}`);
      if (type >= 0) bouton.append(embleme(type));
      bouton.append(type < 0 ? `Tous · ${combien}` : String(combien));
      bouton.addEventListener('click', () => { filtre = type; montrees = 30; dessinerLeDeck(); });
      filtres.append(bouton);
    }
    const liste = miennes.filter((fiche) => filtre < 0 || fiche.type === filtre).sort((a, b) => b.rarete - a.rarete || a.type - b.type || a.titre.localeCompare(b.titre));
    for (const fiche of liste.slice(0, montrees)) {
      const boite = caseDe(fiche, () => { if (tailleDuDeck() < M.REGLES.deck) { deck.jeux.push(fiche); lienVu = ''; dessinerLeDeck(); } });
      boite.classList.toggle('dx-case--pleine', plein);
      // Une carte qui ferait une suite avec un jeu du deck (dans un sens ou dans l'autre) le dit.
      if (fiche.licence && deck.jeux.some((une) => une.licence === fiche.licence && une.annee !== fiche.annee)) boite.append(pastilleDeSuite());
      autres.append(boite);
    }
    if (liste.length > montrees) {
      const plus = el('button', 'dx-plus');
      plus.type = 'button';
      plus.textContent = `+${liste.length - montrees}`;
      const suite = Math.min(30, liste.length - montrees);
      plus.setAttribute('aria-label', `Voir ${suite} jeu${suite > 1 ? 'x' : ''} de plus`);
      plus.addEventListener('click', () => { montrees += 30; dessinerLeDeck(); });
      autres.append(plus);
    }
  } else {
    for (const fiche of ACTIONS) {
      const nombre = deck.actions[fiche.id] || 0;
      const boite = caseDe(fiche, () => { if (tailleDuDeck() < M.REGLES.deck && (deck.actions[fiche.id] || 0) < M.REGLES.exemplaires) { deck.actions[fiche.id] = (deck.actions[fiche.id] || 0) + 1; dessinerLeDeck(); } }, { nombre: `${nombre}/${M.REGLES.exemplaires}` });
      boite.classList.toggle('dx-case--pleine', plein || nombre >= M.REGLES.exemplaires);
      autres.append(boite);
    }
  }
  autres.scrollTop = haut;
  $('deck-go').disabled = defaut !== '';
  $('deck-go').textContent = defaut === '' ? (combat.boss ? 'Affronter le boss' : 'Au combat') : defaut === 'taille' && taille < M.REGLES.deck ? `Il manque ${pluriel(M.REGLES.deck - taille, 'carte')}` : 'Deck à compléter';
}
$('deck-retour').addEventListener('click', () => aller('parcours'));
$('deck-go').addEventListener('click', () => lancer());
// « Deck conseillé » : les jeux les plus rares qu'on a, d'un type surtout, choisi contre le deck d'en face.
$('deck-conseil').addEventListener('click', () => {
  const conseil = C.deckConseille(joueur.possedees, fiches, combatChoisi);
  if (!conseil) return;
  poserLeDeck(conseil);
  lienVu = '';
  dessinerLeDeck();
});
$('onglet-jeux').addEventListener('click', () => { onglet = 'jeux'; dessinerLeDeck(); });
$('onglet-actions').addEventListener('click', () => { onglet = 'actions'; dessinerLeDeck(); });

// ---------- La fiche d'une carte : c'est ici qu'on lit ----------

/** « c » : la carte telle qu'elle est en jeu (ses points de vie, ses énergies), quand elle y est ; « cote » : son camp. */
function ouvrirLaFiche(fiche, c = null, cote = -1) {
  if (!fiche) return;
  const zone = $('fiche');
  zone.replaceChildren();
  const fermer = el('button', 'dx-rond dx-fiche__fermer', ICONES.croix);
  fermer.type = 'button';
  fermer.setAttribute('aria-label', 'Fermer');
  fermer.addEventListener('click', fermerLaFiche);
  const tete = el('div', 'dx-fiche__tete');
  const image = el('div');
  image.append(imageDe(fiche, '96px'));
  const droite = el('div');
  const titre = el('h2', 'dx-fiche__titre');
  titre.id = 'fiche-titre';
  titre.textContent = fiche.titre;
  const puces = el('div', 'dx-fiche__puces');
  droite.append(titre, puces);
  tete.append(image, droite);
  const ligne = (gauche, nom, texte, degats) => {
    const boite = el('div', 'dx-ligne');
    const titreDeLigne = el('p', 'dx-ligne__nom');
    titreDeLigne.textContent = nom;
    const milieu = el('div');
    milieu.append(titreDeLigne);
    if (texte) { const detail = el('p', 'dx-ligne__texte'); detail.textContent = texte; milieu.append(detail); }
    const droiteDeLigne = el('span', 'dx-ligne__degats');
    droiteDeLigne.textContent = degats || '';
    const marge = el('span', 'dx-ligne__gauche');
    if (typeof gauche === 'string') marge.innerHTML = gauche; else marge.append(...gauche);
    boite.append(marge, milieu, droiteDeLigne);
    return boite;
  };
  zone.append(fermer, tete);
  if (fiche.sorte !== 'jeu') {
    const sorte = el('span', 'dx-puce');
    sorte.textContent = fiche.sorte === 'objet' ? 'Objet' : 'Soutien';
    puces.append(sorte);
    zone.append(ligne(ICONES.etoile, fiche.sorte === 'objet' ? 'Autant que tu veux par tour' : 'Un seul soutien par tour', fiche.texte, ''));
  } else {
    const type = el('span', `dx-puce dx-puce--${M.TYPES[fiche.type].id}`, ICONES[M.TYPES[fiche.type].id]);
    type.append(M.TYPES[fiche.type].nom);
    const classe = el('span', 'dx-puce dx-puce--classe');
    classe.append(petitEmbleme(fiche.classe), M.CLASSES[fiche.classe].nom);
    const valeur = el('span', 'dx-puce');
    valeur.textContent = `Vaut ${pluriel(c && cote !== -1 ? M.pointsDe(etat.camps[cote].fiches, c) : fiche.points, 'point')}`;
    puces.append(type, classe, valeur);
    const vie = el('div', 'dx-fiche__pv');
    vie.textContent = c ? `${Math.max(0, c.pv)} / ${c.pvMax}` : String(fiche.pvMax);
    vie.append(el('small', '', ' PV'));
    droite.append(vie);
    const faible = M.TYPES[(fiche.type + 1) % 3].nom;
    zone.append(
      ligne(ICONES.etoile, `Talent · ${fiche.talent.nom}`, fiche.talent.texte, ''),
      ligne(pastilles(fiche.coup.cout, fiche.type), fiche.coup.nom, '', String(fiche.coup.degats)),
      ligne(pastilles(fiche.special.cout, fiche.type), fiche.special.nom, fiche.special.texte, String(fiche.special.degats)),
      ligne(ICONES.echange, 'Retraite', fiche.retraite === 0 ? 'Elle rejoint le banc sans rien payer.' : `Elle laisse ${pluriel(fiche.retraite, 'énergie')} pour rejoindre le banc.`, ''),
      ligne(ICONES[M.TYPES[(fiche.type + 1) % 3].id], 'Faiblesse', `Le type ${faible} lui fait ${M.REGLES.faiblesse} de plus.`, ''),
    );
    // Les suites : ce qu'elle recouvre déjà, et la règle, pour un jeu qui a une licence.
    if (c && cote !== -1 && c.sous.length > 0) {
      const dessous = etat.camps[cote].fiches[c.sous[c.sous.length - 1]];
      zone.append(ligne(ICONES.suite, `Suite de ${dessous.titre}`, `Elle a gardé ses énergies et ses blessures, et gagné ${M.REGLES.suite * Math.min(2, c.sous.length)} points de vie et une énergie.`, ''));
    } else if (fiche.licence) {
      zone.append(ligne(ICONES.suite, 'Suite', `Elle peut aussi se poser sur un jeu plus ancien de sa licence (${majuscules(fiche.licence)}) : elle garde ses énergies et ses blessures, perd ses états, et gagne ${M.REGLES.suite} points de vie et une énergie.`, ''));
    }
  }
  $('voile').classList.add('ouvert');
  fermer.focus();
}
function fermerLaFiche() { $('voile').classList.remove('ouvert'); }
$('voile').addEventListener('click', (evenement) => { if (evenement.target === $('voile')) fermerLaFiche(); });
document.addEventListener('keydown', (evenement) => { if (evenement.key === 'Escape') fermerLaFiche(); });

// ---------- 3. Le combat ----------

let etat = null;
let depart = null; // de quoi rejouer le même combat : les deux decks, la graine, le boss
let journal = []; // les gestes de la personne, dans l'ordre
let occupe = false;
let choix = null; // { sorte: 'main', ref } : une carte de la main qu'on vient de toucher ; { sorte: 'retraite' }
let derniere = null; // la dernière attaque, pour savoir si ses dégâts étaient un coup fort
let dernierePhoto = null;
const pions = new Map(); // « camp:ref » → l'élément de la carte en jeu
const mains = new Map(); // ref → l'élément de la carte dans la main
const places = [[], []]; // places[camp][place] → la case du plateau (0 : la carte active ; 1 à 3 : le banc)
const histoire = []; // le fil du combat : ce qui s'est passé, phrase par phrase ({ tour, camp, texte })
let bossVu = false; // l'entrée du boss ne se joue qu'une fois par combat
// De quoi vérifier le jeu à la main (jouer un combat entier, lire son journal), là où le site est fabriqué
// seulement : en ligne, la page ne le laisse pas traîner.
if (CHEZ_SOI) window.__duel = { etat: () => etat, agir: (geste) => agir(geste), moteur: M, occupe: () => occupe, journal: () => journal, histoire: () => histoire, deck, verdict: null, sons: [], partie, campagne, joueur: () => joueur, combat: () => combatJoue, lancer: () => lancer(), aller: (scene) => aller(scene) };

for (const cote of [0, 1]) {
  const zones = [$(`front-${cote}`)].concat(Array.from({ length: M.REGLES.banc }, () => $(`banc-${cote}`)));
  zones.forEach((zone, place) => {
    const boite = el('div', 'dx-place');
    boite.addEventListener('click', (evenement) => { if (evenement.target === boite) toucherUnePlace(cote, place); });
    zone.append(boite);
    places[cote][place] = boite;
  });
}

const ficheEn = (cote, ref) => etat.camps[cote].fiches[ref];
const enJeu = (cote, ref) => { const camp = etat.camps[cote]; return (camp.front && camp.front.ref === ref ? camp.front : camp.banc.find((c) => c && c.ref === ref)) || null; };
const rejouer = (element, classe) => {
  element.classList.remove(classe);
  void element.offsetWidth;
  element.classList.add(classe);
  // La fin de l'animation d'un enfant remonte jusqu'ici : on n'écoute que celle de l'élément lui-même.
  const fin = (evenement) => {
    if (evenement.target !== element) return;
    element.classList.remove(classe);
    element.removeEventListener('animationend', fin);
  };
  element.addEventListener('animationend', fin);
};
/** Ajoute une phrase au fil du combat ; une phrase qui complète la précédente la remplace. */
function auFil(texte) {
  if (!texte) return;
  const tour = dernierePhoto ? dernierePhoto.tour : 0;
  const camp = dernierePhoto && dernierePhoto.phase !== 'mise' ? dernierePhoto.camp : -1;
  const avant = histoire[histoire.length - 1];
  if (avant && avant.tour === tour && texte.startsWith(avant.texte)) { avant.texte = texte; return; }
  histoire.push({ tour, camp, texte });
}
const raconter = (texte) => { $('recit').textContent = texte; auFil(texte); };
async function annoncer(texte, hauteur = '46%') {
  const zone = $('annonce');
  zone.style.top = hauteur;
  zone.firstElementChild.textContent = texte;
  if (calme) { await pause(200); return; }
  zone.classList.remove('joue');
  void zone.offsetWidth;
  zone.classList.add('joue');
  await pause(720);
}
function voler(pion, texte, classe = '', duree = 820) {
  if (!pion || !texte) return null;
  const vol = el('span', `dx-vol ${classe}`);
  vol.textContent = texte;
  pion.append(vol);
  setTimeout(() => vol.remove(), duree);
  return vol;
}

// ---------- Les effets : ce qu'on voit quand une carte frappe, encaisse ou tombe ----------

const fx = $('fx');
const scene = $('scene-duel');

// ---------- Le terrain : une image sous le plateau ----------
// « ligne » : la hauteur, dans l'image, de la ligne de lumière qui sépare les deux camps (mesurée sur chaque image).
// Un terrain par époque : le combat de 1998 se joue sur celui des années 1995 à 1999. Le terrain rouge et or
// (« Goaty ») reste là pour comparer : le bouton « Terrain » de l'essai les fait défiler.
const TERRAINS = [
  { cle: 'a', nom: '1995-1999', image: 'terrain-a', ligne: 0.431 },
  { cle: 'b', nom: '2000-2006', image: 'terrain-b', ligne: 0.432 },
  { cle: 'c', nom: '2007-2014', image: 'terrain-c', ligne: 0.421 },
  { cle: 'd', nom: '2015-2026', image: 'terrain-d', ligne: 0.444 },
  { cle: 'goaty', nom: 'Goaty', image: 'terrain', ligne: 0.436 },
];
// Le terrain d'un combat est celui de son époque (voir lancer) ; dans l'essai, « ?terrain=b » en impose un.
let terrain = (ESSAI && TERRAINS.find((un) => un.cle === demande.get('terrain'))) || TERRAINS[0];
function poserLeTerrain() {
  const choisi = terrain;
  demander(choisi.image).then((la) => {
    if (choisi !== terrain) return;
    const cadre = scene.getBoundingClientRect();
    if (!la || cadre.height === 0) { if (!la) scene.classList.remove('dx-duel--image'); return; }
    // La ligne de lumière passe au milieu du plateau, sous le score ; l'image couvre tout, du haut jusqu'à la main.
    const u = cadre.height / 812;
    const milieu = scene.querySelector('.dx-milieu').getBoundingClientRect();
    const ligne = ((milieu.top + milieu.bottom) / 2 - cadre.top) / u;
    const bas = ($('main-0').getBoundingClientRect().top - cadre.top) / u;
    const hauteur = Math.max(ligne / choisi.ligne, (bas - ligne) / (1 - choisi.ligne));
    const zone = $('terrain');
    zone.style.setProperty('--h', hauteur.toFixed(1));
    zone.style.setProperty('--haut', (ligne - choisi.ligne * hauteur).toFixed(1));
    zone.style.backgroundImage = `url("${adresseDe(choisi.image)}")`;
    scene.classList.add('dx-duel--image');
  });
}
const TEINTES = ['#ff8a2b', '#36b9f2', '#a877f5'];
// Avec « moins d'animations », ou pendant un essai accéléré (?vite=1), pas d'effets : seulement les chiffres.
const effets = !calme && !vite;
let typeDuCoup = M.FORCE; // le type de la carte qui vient d'attaquer : il colore l'impact
let departDuCoup = null; // d'où part le coup : le centre de la carte qui attaque, avant son élan
const unite = () => $('ecran').clientHeight / 812;
$('piece-face').innerHTML = ICONES.etoile;
$('piece-dos').innerHTML = ICONES.couronne;

/** Le centre d'un élément, dans le repère de la couche des effets. */
function centreDe(element) {
  const a = element.getBoundingClientRect();
  const b = fx.getBoundingClientRect();
  return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, l: a.width, h: a.height };
}

/** Pose un effet à un endroit ; il joue une fois, puis il est retiré. */
function effet(classe, x, y, reglages = {}, duree = 800) {
  if (!effets) return;
  const e = el('i', `dx-e dx-e--${classe}`);
  e.style.left = `${x}px`;
  e.style.top = `${y}px`;
  for (const [nom, valeur] of Object.entries(reglages)) e.style.setProperty(`--${nom}`, valeur);
  fx.append(e);
  setTimeout(() => e.remove(), duree);
}

/** Des éclats qui partent d'un point, dans tous les sens. */
function gerbe(classe, c, nombre, portee, teinte, taille) {
  const u = unite();
  for (let n = 0; n < nombre; n += 1) {
    const angle = (Math.PI * 2 * (n + Math.random() * 0.8)) / nombre;
    const loin = portee * (0.5 + Math.random() * 0.7);
    effet(classe, c.x, c.y, {
      dx: `${Math.cos(angle) * loin}px`,
      dy: `${Math.sin(angle) * loin}px`,
      teinte,
      taille: `${taille * u * (0.6 + Math.random() * 0.8)}px`,
      tourne: `${Math.round((Math.random() - 0.5) * 540)}deg`,
    }, 760);
  }
}

/** Le coup qui touche : un éclair, une onde, des étincelles à la couleur du type ; des entailles pour la Force. */
function impact(c, type, gros) {
  const teinte = TEINTES[type];
  effet('eclat', c.x, c.y, { teinte, taille: `${c.l * (gros ? 2.4 : 1.8)}px` }, 400);
  effet('onde', c.x, c.y, { teinte, taille: `${c.l * (gros ? 2.8 : 2)}px` }, 560);
  if (type === M.FORCE) for (let n = 0; n < (gros ? 3 : 2); n += 1) effet('entaille', c.x, c.y, { teinte, taille: `${c.l * 1.6}px`, angle: `${-38 + n * 52}deg`, retard: `${n * 70}ms` }, 620);
  if (type === M.ESPRIT) effet('onde', c.x, c.y, { teinte: '#fff7f3', taille: `${c.l * 1.3}px` }, 560);
  gerbe('etincelle', c, gros ? 12 : 7, c.l * (gros ? 1.15 : 0.85), teinte, 7);
}

/** Un trait de lumière d'un point à un autre : l'éclair de la Vitesse, le tir de couverture. */
function trait(a, c, teinte) {
  effet('foudre', a.x, a.y, { long: `${Math.hypot(c.x - a.x, c.y - a.y)}px`, angle: `${Math.atan2(c.y - a.y, c.x - a.x)}rad`, teinte }, 340);
}

/** L'élan de la carte qui attaque : chaque type a le sien. Rend la main au moment où le coup touche. */
async function elan(attaquant, cible, type, camp) {
  const haut = camp === 0;
  const a = centreDe(attaquant);
  const c = cible ? centreDe(cible) : { x: a.x, y: a.y + (haut ? -1 : 1) * a.h };
  if (type === M.VITESSE) {
    rejouer(attaquant, haut ? 'dx-pion--eclair-haut' : 'dx-pion--eclair-bas');
    trait(a, c, TEINTES[M.VITESSE]);
    await pause(110);
  } else if (type === M.ESPRIT) {
    rejouer(attaquant, 'dx-pion--incante');
    await pause(130);
    effet('orbe', a.x, a.y, { dx: `${c.x - a.x}px`, dy: `${c.y - a.y}px` }, 400);
    await pause(330);
  } else {
    rejouer(attaquant, haut ? 'dx-pion--charge-haut' : 'dx-pion--charge-bas');
    await pause(225);
  }
}

/** Le coup spécial : l'écran s'assombrit, et son nom le traverse sur une bande à la couleur du type. */
async function coupeDuSpecial(nom, type, camp, attaquant) {
  const voile = $('coupe');
  voile.dataset.type = typeof type === 'string' ? type : M.TYPES[type].id;
  voile.dataset.camp = String(camp);
  voile.querySelector('span').textContent = nom;
  // La jaquette de la carte qui attaque, en portrait dans la bande.
  const image = attaquant ? attaquant.querySelector('.carte-jeu__image img') : null;
  const adresse = image ? image.currentSrc || image.src || '' : '';
  const portrait = voile.querySelector('.dx-coupe__portrait');
  portrait.style.backgroundImage = adresse ? `url("${adresse}")` : 'none';
  voile.dataset.portrait = adresse ? '1' : '';
  rejouer(voile, 'joue');
  await pause(540);
}

/** La pièce : elle saute, tourne, et retombe sur l'étoile (face) ou sur la couronne (pile). */
async function lancerLaPiece(face) {
  const boite = $('piece');
  boite.style.setProperty('--tours', face ? '1800deg' : '1980deg');
  rejouer(boite, 'joue');
  son('piece');
  await pause(1180);
}

/** Une énergie file vers la carte qui la reçoit : depuis le rond de l'énergie du tour, ou depuis une autre carte. */
async function volDeLEnergie(e) {
  if (sansVol) { sansVol = false; return; }
  if (!effets || !dernierePhoto) return;
  const pion = pionEn(dernierePhoto, e.camp, e.place);
  if (!pion) return;
  const but = centreDe(pion);
  let depuis = { x: but.x, y: -24 };
  const source = Number.isInteger(e.depuis) && e.depuis >= 0 ? pionEn(dernierePhoto, e.camp, e.depuis) : null;
  if (source) depuis = centreDe(source);
  else if (e.revanche) depuis = centreDe($(`score-${e.camp}`));
  else if (e.camp === 0) { depuis = centreDe($('orbe')); $('orbe').replaceChildren(); }
  effet('energie', depuis.x, depuis.y, { dx: `${but.x - depuis.x}px`, dy: `${but.y - depuis.y}px`, teinte: TEINTES[e.type] }, 380);
  await pause(310);
}

/** Une suite : la carte part de la main et vient se poser sur celle qu'elle recouvre. */
async function volDeLaSuite(e) {
  if (!effets || !dernierePhoto) return;
  const dessous = pionEn(dernierePhoto, e.camp, e.place);
  if (!dessous) return;
  const but = centreDe(dessous);
  const enMain = e.camp === 0 ? mains.get(e.ref) : null;
  const de = departDeLaCarte(e.camp, e.ref);
  origineDuLacher = null;
  const vol = el('div', 'dx-e dx-e--suite');
  vol.append(imageDe(ficheEn(e.camp, e.ref), '96px'));
  vol.style.left = `${de.x}px`;
  vol.style.top = `${de.y}px`;
  vol.style.width = `${but.l}px`;
  vol.style.setProperty('--dx', `${but.x - de.x}px`);
  vol.style.setProperty('--dy', `${but.y - de.y}px`);
  vol.style.setProperty('--depart', String(enMain ? Math.max(0.3, de.l / but.l) : 0.4));
  fx.append(vol);
  if (enMain) enMain.style.visibility = 'hidden';
  setTimeout(() => vol.remove(), 470);
  await pause(410);
}

/** Le boss devient la carte active : une bande dorée traverse l'écran, une seule fois par combat. */
async function entreeDuBoss(p, camp) {
  const devant = p.camps[camp].front;
  if (bossVu || p.phase === 'mise' || !devant || !ficheEn(camp, devant.ref).boss) return;
  bossVu = true;
  raconter(`Le boss entre : ${ficheEn(camp, devant.ref).titre}.`);
  const pion = pionEn(p, camp, 0);
  son('boss');
  if (!effets || !pion) { await annoncer('Le boss !', camp === 1 ? '31%' : '60%'); return; }
  await coupeDuSpecial('Le boss !', 'boss', camp, pion);
  const c = centreDe(pion);
  effet('onde', c.x, c.y, { teinte: '#ffcf6b', taille: `${c.l * 2.6}px` }, 560);
  gerbe('etincelle', c, 14, c.l * 1.2, '#ffcf6b', 9);
  rejouer(scene, 'dx-secoue--fort');
  await pause(380);
}

/** L'écran d'entrée : les deux camps face à face, un instant, avant la mise en place. Un appui le passe. */
let passage = 0;
async function entree() {
  passage += 1;
  const cePassage = passage;
  if (!effets || demande.get('entree') === '0') return;
  const zone = $('versus');
  const carte = (fiche, place) => { const boite = el('div', 'dx-versus__carte'); boite.append(imageDe(fiche, place)); return boite; };
  const energiesDe = (types) => { const boite = el('span', 'dx-versus__energies'); for (const type of types) boite.append(embleme(type)); return boite; };
  // En face : la carte la plus en vue du deck adverse (son boss, s'il en a un), en grand.
  const vedette = C.vedettesDUnCombat(combatJoue, fiches, 1)[0];
  const lui = $('versus-1');
  lui.style.setProperty('--teinte', TEINTES[depart.adverse.energies[0]]);
  const nomDuBoss = el('p', 'dx-versus__nom');
  nomDuBoss.textContent = vedette.titre;
  const surLui = el('p', 'dx-versus__sur', combatJoue.boss ? ICONES.couronne : '');
  surLui.append(nomDUnCombat(combatJoue), energiesDe(depart.adverse.energies));
  const grande = carte(vedette, '120px');
  grande.classList.add('dx-versus__carte--boss');
  lui.replaceChildren(surLui, grande, nomDuBoss);
  // De ton côté : tes trois jeux les plus rares.
  const moi = $('versus-0');
  moi.style.setProperty('--teinte', TEINTES[depart.deck.energies[0]]);
  const rangee = el('div', 'dx-versus__main');
  for (const fiche of depart.deck.cartes.filter((une) => une.sorte === 'jeu').sort((a, b) => b.rarete - a.rarete).slice(0, 3)) rangee.append(carte(fiche, '96px'));
  const surMoi = el('p', 'dx-versus__sur');
  surMoi.append('Ton deck', energiesDe(depart.deck.energies));
  moi.replaceChildren(rangee, surMoi);
  occupe = true;
  reglerLesActions();
  zone.classList.remove('part');
  zone.classList.add('joue');
  son('versus');
  await Promise.race([pause(1900), new Promise((suite) => zone.addEventListener('click', suite, { once: true }))]);
  if (cePassage !== passage) return;
  zone.classList.add('part');
  await pause(260);
  if (cePassage !== passage) return;
  zone.classList.remove('joue', 'part');
  occupe = false;
  reglerLesActions();
}

/** Le talent du Tireur : un trait part de sa place, sur le banc, vers la carte active d'en face. */
function tirDeCouverture(p, e, c) {
  const camp = 1 - e.camp;
  const tireur = p.camps[camp].banc.find((une) => une && ficheEn(camp, une.ref).talent.id === 'couverture');
  const pion = tireur ? pions.get(`${camp}:${tireur.ref}`) : null;
  if (pion) trait(centreDe(pion), c, TEINTES[M.FORCE]);
  effet('eclat', c.x, c.y, { teinte: TEINTES[M.FORCE], taille: `${c.l * 1.4}px` }, 400);
}

/** Un rayon épais d'un point à un autre, qui dépasse sa cible : le Tir perçant, la Technique ultime. */
function rayon(a, c, teinte, facteur = 1.5) {
  effet('rayon', a.x, a.y, { long: `${Math.hypot(c.x - a.x, c.y - a.y) * facteur}px`, angle: `${Math.atan2(c.y - a.y, c.x - a.x)}rad`, teinte }, 460);
}

/** Avant l'élan d'un coup spécial : ce qui l'annonce, selon son effet. */
async function avantLeSpecial(effetDuCoup, attaquant, type) {
  const a = centreDe(attaquant);
  const teinte = TEINTES[type];
  if (effetDuCoup === 'ultime') {
    // La Technique ultime : l'énergie converge vers la carte avant de partir.
    for (let n = 0; n < 3; n += 1) effet('aspire', a.x, a.y, { teinte, taille: `${a.l * 2.6}px`, retard: `${n * 110}ms` }, 760);
    rejouer(attaquant, 'dx-pion--incante');
    await pause(400);
  } else if (effetDuCoup === 'bloque') {
    // Le Turbo : des traits de vitesse traversent l'écran.
    for (let n = 0; n < 6; n += 1) {
      const y = a.y + (n - 2.5) * a.h * 0.2;
      trait({ x: -30, y }, { x: fx.clientWidth + 30, y }, teinte);
    }
    await pause(170);
  } else if (effetDuCoup === 'esquive') {
    rejouer(attaquant, 'dx-pion--rebond');
    await pause(300);
  } else if (effetDuCoup === 'relance') {
    // Le Final : une gerbe de toutes les couleurs.
    for (const couleur of ['#ff7ab8', '#ffd23f', '#7ad7ff', '#b6f36a']) gerbe('etincelle', a, 4, a.l * 0.95, couleur, 8);
    await pause(200);
  } else if (effetDuCoup === 'tir' || effetDuCoup === 'banc') {
    effet('onde', a.x, a.y, { teinte, taille: `${a.l * 1.9}px` }, 560);
    effet('onde', a.x, a.y, { teinte: '#fff7f3', taille: `${a.l * 1.2}px` }, 560);
    await pause(180);
  }
}

/** Au moment où un coup spécial touche : ce que son effet ajoute à l'impact. */
function auToucher(effetDuCoup, c, depuis, type) {
  const teinte = TEINTES[type];
  if (effetDuCoup === 'gel') {
    gerbe('glace', c, 10, c.l, '#bfeaff', 13);
    effet('eclat', c.x, c.y, { teinte: '#8fdcff', taille: `${c.l * 2.2}px` }, 400);
  }
  if (effetDuCoup === 'virus') {
    gerbe('etincelle', c, 12, c.l * 0.9, '#9be15d', 9);
    effet('onde', c.x, c.y, { teinte: '#9be15d', taille: `${c.l * 2.2}px` }, 560);
  }
  if (effetDuCoup === 'percant' && depuis) rayon(depuis, c, '#fff7f3', 1.7);
  if (effetDuCoup === 'ultime') {
    effet('blanc', 0, 0, {}, 440);
    if (depuis) rayon(depuis, c, teinte, 1.5);
    gerbe('debris', c, 10, c.l * 1.3, '#ffcf6b', 12);
  }
  if (effetDuCoup === 'acharnement') for (let n = 0; n < 3; n += 1) effet('entaille', c.x, c.y, { teinte, taille: `${c.l * 1.5}px`, angle: `${40 - n * 50}deg`, retard: `${170 + n * 70}ms` }, 800);
  if (effetDuCoup === 'remontee') gerbe('etincelle', c, 10, c.l * 1.1, '#ffd23f', 9);
}

// ---------- Des cartes vivantes : une carte qui arrive se présente, son nom passe, les dégâts se construisent ----------

const NOMS_DES_RARETES = ['Rare', 'Double rare', 'Super rare', 'Super super rare', 'Ultra rare', 'Légende rare'];
/** Le temps qu'une carte reste en grand avant de s'abattre, d'après sa rareté (en millièmes de seconde). */
const TENUE = [240, 240, 280, 430, 580, 780];
let abregeLArrivee = null; // un appui pendant qu'une carte se présente l'envoie tout de suite à sa place
let origineDuLacher = null; // là où le doigt a lâché la carte qu'on vient de jouer en la tirant

/** D'où part une carte jouée : là où le doigt l'a lâchée, sinon sa place dans la main (qu'elle quitte). */
function departDeLaCarte(camp, ref) {
  const enMain = camp === 0 ? mains.get(ref) : null;
  if (enMain) enMain.style.visibility = 'hidden';
  if (camp === 0 && origineDuLacher) {
    const cadre = fx.getBoundingClientRect();
    return { x: origineDuLacher.x - cadre.left, y: origineDuLacher.y - cadre.top, l: 76 * unite() };
  }
  return centreDe(enMain || $(camp === 0 ? 'main-0' : 'main-1'));
}

/** La plaque d'une carte qui se présente : qui la joue, son nom, et ce qu'elle est. */
function plaqueDe(fiche, qui) {
  const plaque = el('div', 'dx-arrivee__plaque');
  const tete = el('span', 'dx-arrivee__qui');
  tete.textContent = qui;
  const nom = el('strong', `dx-arrivee__nom${fiche.titre.length > 22 ? ' dx-arrivee__nom--long' : ''}`);
  nom.textContent = fiche.titre;
  const sous = el('span', 'dx-arrivee__sous');
  if (fiche.sorte === 'jeu') sous.append(petitEmbleme(fiche.classe), `${M.CLASSES[fiche.classe].nom} · ${M.TYPES[fiche.type].nom} · ${fiche.pvMax} PV`);
  else sous.textContent = fiche.texte;
  plaque.append(tete, nom, sous);
  if (fiche.sorte === 'jeu' && fiche.rarete >= 3) plaque.append(el('em', 'dx-arrivee__rarete', NOMS_DES_RARETES[fiche.rarete]));
  return plaque;
}

/**
 * Une carte se présente : elle vient de « de » jusqu'au milieu de l'écran, en grand, sa plaque dessous ; puis elle
 * part s'abattre sur « but » (un point de la couche des effets, et la largeur qu'elle y aura). Sans but, elle se
 * dissout sur place (une carte d'action). Plus elle est rare, plus elle s'attarde ; un appui l'envoie tout de suite.
 */
async function presenter(fiche, camp, de, but, qui, tenue = -1) {
  const zone = $('arrivee');
  const u = unite();
  const unJeu = fiche.sorte === 'jeu';
  const rarete = unJeu ? fiche.rarete : 0;
  const large = (unJeu ? 150 : 128) * u;
  const milieu = { x: fx.clientWidth / 2, y: fx.clientHeight * (camp === 0 ? 0.43 : 0.35), l: large };
  const regler = (nom, valeur) => zone.style.setProperty(nom, valeur);
  zone.replaceChildren();
  zone.dataset.camp = String(camp);
  zone.dataset.rarete = unJeu ? RARETES[rarete].toLowerCase() : fiche.sorte;
  regler('--teinte', unJeu ? TEINTES[fiche.type] : fiche.sorte === 'objet' ? '#6ec3ff' : '#ffcf6b');
  regler('--y', `${milieu.y}px`);
  regler('--sx', `${de.x - milieu.x}px`);
  regler('--sy', `${de.y - milieu.y}px`);
  regler('--s0', String(Math.max(0.25, Math.min(1, (de.l || 66 * u) / large))));
  if (but) {
    regler('--tx', `${but.x - milieu.x}px`);
    regler('--ty', `${but.y - milieu.y}px`);
    regler('--s1', String(Math.max(0.12, but.l / large)));
  }
  const corps = el('div', 'dx-arrivee__corps');
  const carte = el('div', 'dx-arrivee__carte');
  // La même image que sur le plateau : elle est déjà là (voir « demanderLesImages »).
  carte.append(imageDe(fiche, '96px'));
  corps.append(el('i', 'dx-arrivee__rayons'), carte);
  zone.append(el('i', 'dx-arrivee__voile'), corps, plaqueDe(fiche, qui));
  zone.classList.remove('part', 'fond');
  zone.hidden = false;
  void zone.offsetWidth;
  zone.classList.add('entre');
  // Une carte courante se présente en silence ; une carte rare a son souffle.
  if (rarete >= 3) son('souffle');
  await pause(210);
  if (rarete >= 3) {
    // Une carte rare s'annonce : une onde, des étincelles à sa couleur ; un éclair blanc pour une LR.
    const couleur = rarete === 5 ? '#fff1c9' : rarete === 4 ? '#c48cff' : '#ffd23f';
    effet('onde', milieu.x, milieu.y, { teinte: couleur, taille: `${large * 2.4}px` }, 560);
    gerbe('etincelle', milieu, 8 + rarete * 3, large * 1.15, couleur, 9);
    if (rarete >= 4) rejouer(scene, 'dx-secoue');
    if (rarete === 5) {
      effet('blanc', 0, 0, {}, 440);
      for (const autre of ['#ff7ab8', '#7ad7ff', '#b6f36a']) gerbe('etincelle', milieu, 6, large * 1.35, autre, 9);
    }
  }
  const appui = new Promise((suite) => { abregeLArrivee = suite; });
  await Promise.race([pause(tenue >= 0 ? tenue : TENUE[rarete] + (camp === 1 ? 220 : 0)), appui]);
  abregeLArrivee = null;
  zone.classList.remove('entre');
  zone.classList.add(but ? 'part' : 'fond');
  await pause(but ? 165 : 215);
  zone.hidden = true;
  zone.classList.remove('part', 'fond');
  zone.replaceChildren();
}

/** Une carte de jeu quitte la main : elle se présente, puis part vers sa place. */
async function arriveeDUneCarte(e) {
  if (!effets) { origineDuLacher = null; return; }
  const de = departDeLaCarte(e.camp, e.ref);
  origineDuLacher = null;
  await presenter(ficheEn(e.camp, e.ref), e.camp, de, centreDe(places[e.camp][e.place]), e.camp === 0 ? 'Tu poses' : 'L\'adversaire pose');
}

/** Une carte s'abat sur sa place : elle s'écrase et rebondit, la poussière s'écarte, le plateau tremble. */
function atterrir(pion, fiche, leger = false, muet = false) {
  const rarete = fiche.rarete;
  if (!muet) son(leger ? 'entree' : rarete >= 5 ? 'pose-lr' : rarete === 4 ? 'pose-ur' : rarete === 3 ? 'pose-ssr' : 'pose');
  if (!pion || !effets) return;
  pion.classList.remove('dx-pion--entre', 'dx-pion--glisse');
  rejouer(pion, 'dx-pion--atterrit');
  const c = centreDe(pion);
  effet('poussiere', c.x, c.y + c.h * 0.46, { taille: `${c.l * 1.9}px` }, 520);
  effet('eclat', c.x, c.y, { teinte: TEINTES[fiche.type], taille: `${c.l * (rarete >= 4 && !leger ? 2.2 : 1.5)}px` }, 400);
  gerbe('grain', { x: c.x, y: c.y + c.h * 0.42 }, leger ? 5 : 8 + rarete * 2, c.l * 0.95, '#e9d2b0', 8);
  if (rarete >= 3 && !leger) gerbe('etincelle', c, 6 + rarete * 2, c.l * 1.1, rarete === 5 ? '#fff1c9' : rarete === 4 ? '#c48cff' : '#ffd23f', 8);
  rejouer(scene, rarete >= 4 && !leger ? 'dx-secoue--fort' : 'dx-secoue');
}

/** Le nom d'une carte qui entre en scène : une bande passe sur elle, un instant. */
function nommer(pion, fiche, mot = '', petit = false) {
  if (!effets || !pion) return;
  const c = centreDe(pion);
  const u = unite();
  // Sur le banc, la bande est plus petite : elle ne couvre pas les cartes voisines.
  const bande = el('div', petit ? 'dx-e dx-e--nom dx-e--nom-petit' : 'dx-e dx-e--nom');
  const demi = (petit ? 105 : 150) * u;
  bande.style.left = `${Math.max(demi, Math.min(fx.clientWidth - demi, c.x))}px`;
  bande.style.top = `${c.y + c.h * 0.2}px`;
  bande.style.setProperty('--teinte', TEINTES[fiche.type]);
  if (mot) { const tete = el('small'); tete.textContent = mot; bande.append(tete); }
  const nom = el('b');
  nom.textContent = fiche.titre;
  const sous = el('span');
  sous.textContent = `${M.CLASSES[fiche.classe].nom} · ${M.TYPES[fiche.type].nom}`;
  bande.append(nom, sous);
  fx.append(bande);
  setTimeout(() => bande.remove(), 1200);
}

// Une suite de notes qui monte (les parts des dégâts, plusieurs cartes piochées) ne part pas deux fois de suite de
// la même note : elle commence sur l'une des trois premières de la gamme.
let dernierDepart = 0;
function premiereNote() {
  dernierDepart = (dernierDepart + 1 + Math.floor(Math.random() * 2)) % 3;
  return dernierDepart;
}

/** Les dégâts d'un coup se construisent sous les yeux : l'attaque, puis chaque part qui s'y ajoute, une à une. */
async function monterLesDegats(attaquant, e) {
  const parts = e.detail || [];
  if (!effets || parts.length < 2) return;
  const depart = premiereNote();
  const c = centreDe(attaquant);
  const boite = el('div', 'dx-e dx-compteur');
  boite.dataset.camp = String(e.camp);
  boite.style.left = `${c.x}px`;
  boite.style.top = `${c.y + (e.camp === 0 ? -1 : 1) * (c.h * 0.5 + 34 * unite())}px`;
  const nombre = el('b');
  const liste = el('span', 'dx-compteur__parts');
  boite.append(nombre, liste);
  fx.append(boite);
  let total = 0;
  for (let n = 0; n < parts.length; n += 1) {
    const une = parts[n];
    total += une.valeur;
    nombre.textContent = String(Math.max(0, total));
    boite.dataset.palier = String(Math.min(4, n));
    rejouer(nombre, 'tape');
    // Chaque part a sa petite note, de plus en plus haute ; une part qui retire (la peur) sonne plus bas.
    son('tic', une.valeur < 0 ? { rang: depart, vitesse: 0.75 } : { rang: depart + n });
    if (n > 0) {
      const puce = el('i', une.valeur < 0 ? 'moins' : '');
      puce.textContent = `${une.valeur > 0 ? '+' : '−'}${Math.abs(une.valeur)} ${une.nom}`;
      liste.append(puce);
      if (liste.children.length > 3) liste.firstElementChild.remove();
    }
    await pause(n === 0 ? 150 : 135);
  }
  await pause(140);
  boite.classList.add('part');
  setTimeout(() => boite.remove(), 220);
}

/** Les points de vie défilent jusqu'à leur nouvelle valeur. */
function compter(element, vers) {
  if (element.dataset.vers === String(vers)) return;
  const depuis = element.dataset.vers === undefined ? vers : Number(element.textContent) || 0;
  element.dataset.vers = String(vers);
  if (!effets || depuis === vers) { element.textContent = String(vers); return; }
  const PAS = 6;
  const avancer = (n) => {
    if (element.dataset.vers !== String(vers)) return;
    element.textContent = String(Math.round(depuis + ((vers - depuis) * n) / PAS));
    if (n < PAS) setTimeout(() => avancer(n + 1), 45);
  };
  avancer(1);
}

/** Le score d'un camp : un losange qui vient de s'allumer saute un instant. */
function marquer(cote, pleins) {
  const zone = $(`score-${cote}`);
  const total = M.REGLES.pointsPourGagner;
  const vus = Math.min(pleins, total);
  const avant = zone.dataset.pleins === undefined ? -1 : Number(zone.dataset.pleins);
  if (avant === vus) return;
  zone.dataset.pleins = String(vus);
  points(zone, vus, total);
  // Plus qu'un point à marquer : le score le dit.
  zone.parentElement.classList.toggle('dx-score--balle', vus === total - 1);
  zone.nextElementSibling.textContent = vus === total - 1 ? 'Balle de match' : cote === 0 ? 'Toi' : 'Adversaire';
  if (avant !== -1 && effets) Array.from(zone.children).forEach((losange, rang) => { if (rang >= avant && rang < vus) losange.classList.add('neuf'); });
}

function creerLePion(cote, ref) {
  const fiche = ficheEn(cote, ref);
  const pion = el('div', 'dx-pion');
  const bouton = el('button', 'dx-pion__carte');
  bouton.type = 'button';
  bouton.append(imageDe(fiche, '120px'));
  const info = el('button', 'dx-pion__info', 'i');
  info.type = 'button';
  info.setAttribute('aria-label', `Lire la fiche de ${fiche.titre}`);
  const valeur = el('span', 'dx-pion__valeur dx-points');
  points(valeur, fiche.points, fiche.points);
  const cache = el('span', 'dx-pion__dos');
  cache.append(dos());
  pion.append(bouton, emblemeDeClasse(fiche), valeur, el('span', 'dx-pion__energie'), el('span', 'dx-pion__etats'), el('span', 'dx-pion__pv', '<b></b><small>PV</small>'), info, cache, el('span', 'dx-pion__suite', 'Suite'));
  if (fiche.boss) pion.append(el('span', 'dx-pion__boss', 'Boss'));
  const lire = () => { if (!(cote === 1 && etat.phase === 'mise')) ouvrirLaFiche(fiche, enJeu(cote, ref), cote); };
  appuis(bouton, () => toucherUnPion(cote, ref), lire);
  info.addEventListener('click', lire);
  return pion;
}

function reglerLePion(pion, c, fiche, cache, cote) {
  pion.classList.toggle('dx-pion--cache', cache);
  compter(pion.querySelector('.dx-pion__pv b'), Math.max(0, c.pv));
  pion.classList.toggle('dx-pion--bas', c.pv * 2 <= c.pvMax && c.pv * 4 > c.pvMax);
  pion.classList.toggle('dx-pion--critique', c.pv * 4 <= c.pvMax);
  // Une suite : on devine la carte qu'elle recouvre ; et la pile vaut les points de sa carte la plus rare.
  pion.classList.toggle('dx-pion--suite', c.sous.length > 0 && !cache);
  const valeur = pion.querySelector('.dx-pion__valeur');
  const vaut = M.pointsDe(etat.camps[cote].fiches, c);
  if (valeur.dataset.vaut !== String(vaut)) { points(valeur, vaut, vaut); valeur.dataset.vaut = String(vaut); }
  pion.classList.toggle('dx-pion--gel', c.gel === 1);
  pion.classList.toggle('dx-pion--virus', Boolean(c.virus));
  pion.classList.toggle('dx-pion--peur', Boolean(c.peur));
  pion.classList.toggle('dx-pion--bouclier', c.bouclier > 0);
  pion.classList.toggle('dx-pion--bloque', Boolean(c.bloque));
  const energie = pion.querySelector('.dx-pion__energie');
  const voulues = [];
  c.energies.forEach((nombre, type) => { for (let n = 0; n < nombre; n += 1) voulues.push(M.TYPES[type].id); });
  if (energie.dataset.cle !== voulues.join(',')) {
    const avant = energie.children.length;
    energie.replaceChildren(...voulues.slice(0, 7).map((id, rang) => el('i', `e-${id}${rang >= avant && !calme ? ' neuve' : ''}`)));
    energie.dataset.cle = voulues.join(',');
  }
  const etats = [];
  if (c.bouclier > 0) etats.push(el('span', 'dx-etat dx-etat--bouclier', `${ICONES.bouclier}${c.bouclier}`));
  if (c.virus) etats.push(el('span', 'dx-etat dx-etat--virus', ICONES.virus));
  if (c.gel === 1) etats.push(el('span', 'dx-etat dx-etat--gel', ICONES.gel));
  if (c.peur) etats.push(el('span', 'dx-etat dx-etat--peur', ICONES.peur));
  if (c.bloque) etats.push(el('span', 'dx-etat dx-etat--bloque', ICONES.cadenas));
  if (c.esquive && !cache) etats.push(el('span', 'dx-etat dx-etat--esquive', ICONES.raccourci));
  if (c.sous.length > 0 && !cache) etats.push(el('span', 'dx-etat dx-etat--suite', `${ICONES.suite}${c.sous.length > 1 ? c.sous.length : ''}`));
  pion.querySelector('.dx-pion__etats').replaceChildren(...etats);
  const nombre = c.energies[0] + c.energies[1] + c.energies[2];
  const mots = cache ? ['Une carte cachée'] : [fiche.titre, `${Math.max(0, c.pv)} points de vie sur ${c.pvMax}`, pluriel(nombre, 'énergie')];
  if (!cache && c.sous.length > 0) mots.push(`suite de ${ficheEn(cote, c.sous[c.sous.length - 1]).titre}`);
  if (!cache && c.virus) mots.push('virus');
  if (!cache && c.gel === 1) mots.push('gelée');
  if (!cache && c.peur) mots.push('a peur');
  if (!cache && c.bloque) mots.push('bloquée');
  pion.querySelector('.dx-pion__carte').setAttribute('aria-label', mots.join(', '));
}

/** La main : un éventail qui se serre quand elle grossit. */
function dessinerLaMain(refs) {
  const zone = $('main-0');
  const u = $('ecran').clientHeight / 812;
  const large = 66 * u;
  // L'éventail : les cartes du bord penchent. On garde la place de leur coin, pour qu'aucune ne sorte de l'écran.
  const angle = Math.min(4.5, 18 / refs.length);
  const bord = 8 * u + 1.3 * large * (4 / 3) * Math.sin((((refs.length - 1) / 2) * angle * Math.PI) / 180);
  const pas = refs.length > 1 ? Math.min(72 * u, (zone.clientWidth - 2 * bord - large) / (refs.length - 1)) : 0;
  const debut = (zone.clientWidth - (large + pas * (refs.length - 1))) / 2;
  const gardees = new Set(refs);
  for (const [ref, carte] of Array.from(mains)) if (!gardees.has(ref)) { carte.remove(); mains.delete(ref); }
  const neuves = [];
  refs.forEach((ref, rang) => {
    let carte = mains.get(ref);
    if (!carte) {
      const fiche = ficheEn(0, ref);
      carte = el('button', 'dx-carte-main');
      carte.type = 'button';
      carte.append(imageDe(fiche, '66px'));
      if (fiche.sorte === 'jeu') carte.append(emblemeDeClasse(fiche), el('span', 'dx-carte-main__suite', 'Suite'));
      carte.setAttribute('aria-label', fiche.sorte === 'jeu' ? `${fiche.titre}, ${M.CLASSES[fiche.classe].nom}, ${fiche.pvMax} points de vie` : `${fiche.titre} : ${fiche.texte}`);
      appuis(carte, () => toucherLaMain(ref), () => ouvrirLaFiche(fiche), tirerDeLaMain(ref));
      mains.set(ref, carte);
      zone.append(carte);
      neuves.push(carte);
    }
    carte.style.left = `${debut + pas * rang}px`;
    carte.style.zIndex = String(rang + 1);
    // L'éventail : les cartes du bord penchent et descendent un peu.
    const ecart = rang - (refs.length - 1) / 2;
    carte.style.setProperty('--tourne', `${(ecart * angle).toFixed(2)}deg`);
    carte.style.setProperty('--creux', `${(ecart * ecart * 1.6 * u * Math.min(1, 25 / (refs.length * refs.length))).toFixed(1)}px`);
  });
  // Une carte qui arrive part du deck ; plusieurs à la fois arrivent l'une après l'autre.
  if (!calme && neuves.length > 0) {
    const pile = $('pile-0').getBoundingClientRect();
    neuves.forEach((carte, rang) => {
      const ici = carte.getBoundingClientRect();
      carte.style.setProperty('--dx', `${pile.left + pile.width / 2 - ici.left - ici.width / 2}px`);
      carte.style.setProperty('--dy', `${pile.top + pile.height / 2 - ici.top - ici.height / 2}px`);
      carte.style.animationDelay = `${rang * 70}ms`;
      rejouer(carte, 'dx-carte-main--neuve');
    });
  }
}

function montrer(p) {
  dernierePhoto = p;
  const vus = new Set();
  const deplaces = [];
  for (const cote of [0, 1]) {
    const camp = p.camps[cote];
    for (let place = 0; place <= M.REGLES.banc; place += 1) {
      const c = place === 0 ? camp.front : camp.banc[place - 1];
      if (!c) continue;
      const cle = `${cote}:${c.ref}`;
      vus.add(cle);
      let pion = pions.get(cle);
      if (!pion) { pion = creerLePion(cote, c.ref); pions.set(cle, pion); }
      if (pion.parentElement !== places[cote][place]) {
        deplaces.push({ pion, avant: pion.isConnected ? pion.getBoundingClientRect() : null });
        places[cote][place].append(pion);
        pion.classList.remove('dx-pion--ko');
      }
      reglerLePion(pion, c, ficheEn(cote, c.ref), cote === 1 && p.phase === 'mise', cote);
    }
    marquer(cote, camp.points);
    const pile = $(`pile-${cote}`);
    pile.classList.toggle('dx-pile--vide', camp.deck === 0);
    pile.replaceChildren(dos(), el('span', 'dx-pile__nombre', String(camp.deck)));
    pile.setAttribute('aria-label', `${cote === 0 ? 'Ton deck' : 'Le deck adverse'} : ${pluriel(camp.deck, 'carte')}`);
  }
  for (const [cle, pion] of Array.from(pions)) if (!vus.has(cle)) { pion.remove(); pions.delete(cle); }
  // Une carte qui arrive apparaît ; une carte qui change de place glisse de l'ancienne à la nouvelle.
  if (!calme) for (const { pion, avant } of deplaces) {
    const apres = avant && avant.width > 0 ? pion.getBoundingClientRect() : null;
    if (apres && apres.width > 0) {
      pion.style.setProperty('--gx', `${avant.left + avant.width / 2 - apres.left - apres.width / 2}px`);
      pion.style.setProperty('--gy', `${avant.top + avant.height / 2 - apres.top - apres.height / 2}px`);
      pion.style.setProperty('--gs', String(avant.width / apres.width));
      rejouer(pion, 'dx-pion--glisse');
    } else rejouer(pion, 'dx-pion--entre');
  }
  const leur = p.camps[1].main.length;
  const eventail = $('main-1');
  eventail.replaceChildren(...Array.from({ length: Math.min(5, leur) }, dos), el('span', 'dx-pile__nombre', String(leur)));
  eventail.setAttribute('aria-label', `La main adverse : ${pluriel(leur, 'carte')}`);
  dessinerLaMain(p.camps[0].main);
  $('duel-tour').textContent = p.phase === 'mise' ? 'Mise en place' : `Tour ${Math.max(1, p.tour)}`;
  scene.dataset.camp = p.phase === 'tour' ? String(p.camp) : '';
  const orbe = $('orbe');
  orbe.replaceChildren();
  if (p.camps[0].energie !== -1) orbe.append(embleme(p.camps[0].energie));
  const suivante = $('suivante');
  suivante.replaceChildren();
  if (p.camps[0].prochaine !== -1) suivante.append('Ensuite', embleme(p.camps[0].prochaine));
}
window.addEventListener('resize', () => { if (dernierePhoto && jeu.dataset.scene === 'duel') montrer(dernierePhoto); });

const pionEn = (p, cote, place) => { const camp = p.camps[cote]; const c = place === 0 ? camp.front : camp.banc[place - 1]; return c ? pions.get(`${cote}:${c.ref}`) || null : null; };
const titreEn = (p, cote, place) => { const camp = p.camps[cote]; const c = place === 0 ? camp.front : camp.banc[place - 1]; return c ? ficheEn(cote, c.ref).titre : ''; };

/** Une carte d'action : elle se présente (qui la joue, son nom, ce qu'elle fait), puis part vers sa cible ou se dissout. */
/** Les cartes d'action dont l'effet a déjà son propre son (un soin, un mélange, une énergie) : elles n'en ajoutent pas. */
const SONNENT_DEJA = ['soin', 'bug', 'transfert'];
async function montrerLaCarteJouee(e) {
  const fiche = ficheEn(e.camp, e.ref);
  const qui = e.camp === 0 ? 'Tu joues' : 'L\'adversaire joue';
  raconter(`${qui} ${fiche.titre}.`);
  if (!effets) { origineDuLacher = null; if (!SONNENT_DEJA.includes(fiche.id)) son('action'); await pause(calme ? 220 : 0); return; }
  const de = departDeLaCarte(e.camp, e.ref);
  origineDuLacher = null;
  // Une carte qui vise part vers sa cible ; les autres se dissolvent sur place.
  const cible = e.cible >= 0 && dernierePhoto ? pionEn(dernierePhoto, fiche.cible === 'sienne' ? 1 - e.camp : e.camp, e.cible) : null;
  const but = cible ? centreDe(cible) : null;
  if (but) but.l *= 0.4;
  await presenter(fiche, e.camp, de, but, qui, e.camp === 0 ? 420 : 900);
  if (!SONNENT_DEJA.includes(fiche.id)) son('action');
}

/** Ce que les pièces du Chanceux ont donné, en quelques mots. */
const motDesPieces = (e) => (e.pieces === 0 ? '' : e.faces === 0 ? ' · pile' : e.pieces === 1 ? ' · face !' : ` · ${e.faces} face${e.faces > 1 ? 's' : ''} !`);

async function jouerUn(e) {
  const p = e.photo;
  // L'énergie file vers sa carte avant de s'y poser ; une suite part de la main avant de recouvrir sa carte.
  if (e.sorte === 'energie') await volDeLEnergie(e);
  if (e.sorte === 'suite') await volDeLaSuite(e);
  // Une carte de jeu ou d'action quitte la main : elle se présente d'abord.
  if (e.sorte === 'pose') await arriveeDUneCarte(e);
  if (e.sorte === 'action') await montrerLaCarteJouee(e);
  montrer(p);
  switch (e.sorte) {
    case 'pile': {
      // Les cartes d'en face se retournent : sa carte active se présente.
      const devant = p.camps[1].front;
      const leur = devant ? pionEn(p, 1, 0) : null;
      if (leur) {
        const fiche = ficheEn(1, devant.ref);
        atterrir(leur, fiche, true);
        nommer(leur, fiche, 'En face');
        await pause(calme ? 0 : 760);
      }
      if (effets) await lancerLaPiece(e.premier === 0); else await annoncer('Pile ou face…');
      await annoncer(e.premier === 0 ? 'Tu commences' : 'L\'adversaire commence');
      await entreeDuBoss(p, 1);
      return;
    }
    case 'tour':
      raconter('');
      // « À toi » a ses deux notes qui montent ; le tour d'en face s'annonce sans bruit (son énergie aura sa note).
      if (e.camp === 0) son('a-toi');
      await annoncer(e.camp === 0 ? 'À toi' : 'Tour adverse');
      return;
    case 'pioche':
      if (e.source === 'defausse') raconter(e.camp === 0 ? `Tu reprends ${ficheEn(0, e.refs[0]).titre}.` : 'L\'adversaire reprend une carte de sa défausse.');
      else raconter(e.camp === 0 ? (e.refs.length > 1 ? `Tu pioches ${e.refs.length} cartes.` : 'Tu pioches une carte.') : 'L\'adversaire pioche.');
      // Chaque carte qu'on pioche a sa petite note ; plusieurs d'affilée montent la gamme. Celles d'en face se taisent.
      if (e.camp === 0) {
        const depart = e.refs.length > 1 ? premiereNote() : -1;
        e.refs.forEach((_, rang) => setTimeout(() => son('pioche', depart === -1 ? null : { rang: depart + rang }), rang * 70));
      }
      await pause(calme ? 60 : 340 + (e.camp === 0 ? (e.refs.length - 1) * 70 : 0));
      return;
    case 'pose': {
      // Elle s'abat sur sa place : la poussière, la secousse, et son bruit (plus lourd pour une carte rare).
      const fiche = ficheEn(e.camp, e.ref);
      raconter(`${e.camp === 0 ? 'Tu poses' : 'L\'adversaire pose'} ${fiche.titre}.`);
      atterrir(pionEn(p, e.camp, e.place), fiche);
      await pause(calme ? 60 : 320);
      return;
    }
    case 'energie': {
      const pion = pionEn(p, e.camp, e.place);
      // Son énergie à soi a sa note (ronde pour la Force, glissée pour la Vitesse, scintillante pour l'Esprit) ;
      // celle d'en face, une note plus basse et plus discrète.
      son(e.camp === 0 ? `energie-${e.type}` : 'energie-eux');
      if (pion && effets) { const c = centreDe(pion); effet('onde', c.x, c.y, { teinte: TEINTES[e.type], taille: `${c.l * 1.5}px` }, 560); }
      if (e.revanche) {
        // La revanche : la carte qui remplace un K.-O. arrive avec une énergie.
        raconter(e.camp === 0 ? 'Revanche : ta carte arrive avec une énergie.' : 'Revanche : sa carte arrive avec une énergie.');
        voler(pion, 'Revanche', 'dx-vol--mot');
        await pause(calme ? 80 : 380);
        return;
      }
      auFil(`${e.camp === 0 ? 'Tu attaches' : 'L\'adversaire attache'} une énergie ${M.TYPES[e.type].nom} à ${titreEn(p, e.camp, e.place)}.`);
      await pause(calme ? 60 : 200);
      return;
    }
    case 'suite': {
      const titre = ficheEn(e.camp, e.ref).titre;
      const ancienne = ficheEn(e.camp, e.dessous).titre;
      raconter(e.camp === 0 ? `Suite ! ${titre} se pose sur ${ancienne}.` : `Suite adverse : ${titre} se pose sur ${ancienne}.`);
      const pion = pionEn(p, e.camp, e.place);
      if (pion && effets) {
        const c = centreDe(pion);
        effet('eclat', c.x, c.y, { teinte: '#ffd23f', taille: `${c.l * 2.2}px` }, 400);
        effet('onde', c.x, c.y, { teinte: '#ffd23f', taille: `${c.l * 2.4}px` }, 560);
        gerbe('etincelle', c, 12, c.l * 1.1, '#ffd23f', 8);
      }
      voler(pion, 'Suite !', 'dx-vol--mot dx-vol--suite');
      son('suite');
      if (pion && effets) { rejouer(pion, 'dx-pion--atterrit'); nommer(pion, ficheEn(e.camp, e.ref), 'Suite', e.place !== 0); }
      await pause(calme ? 120 : 640);
      if (e.place === 0) await entreeDuBoss(p, e.camp);
      return;
    }
    case 'action':
      return;
    case 'attaque': {
      derniere = e;
      const devant = p.camps[e.camp].front;
      typeDuCoup = devant ? ficheEn(e.camp, devant.ref).type : M.FORCE;
      const phrase = `${titreEn(p, e.camp, 0)} · ${e.nom}`;
      raconter(phrase);
      const attaquant = pionEn(p, e.camp, 0);
      if (!attaquant || !effets) {
        raconter(phrase + motDesPieces(e));
        departDuCoup = null;
        await pause(calme ? 60 : 190);
        return;
      }
      departDuCoup = centreDe(attaquant);
      for (let piece = 0; piece < e.pieces; piece += 1) await lancerLaPiece(piece < e.faces);
      if (e.pieces > 0) raconter(phrase + motDesPieces(e));
      await monterLesDegats(attaquant, e);
      if (e.n === 1) {
        // Le coup spécial s'annonce : trois notes qui montent vite, sur une nappe ; plus bas pour celui d'en face.
        son('special', e.camp === 0 ? null : { volume: 0.75 });
        await coupeDuSpecial(e.nom, typeDuCoup, e.camp, attaquant);
        await avantLeSpecial(e.effet, attaquant, typeDuCoup);
      }
      await elan(attaquant, pionEn(p, 1 - e.camp, 0), typeDuCoup, e.camp);
      return;
    }
    case 'degats': {
      const pion = pionEn(p, e.camp, e.place);
      const attaque = e.cause === 'attaque';
      const gros = attaque && Boolean(derniere) && (derniere.fort || derniere.n === 1 || e.degats >= 60);
      if (pion && effets) {
        const c = centreDe(pion);
        if (attaque) {
          impact(c, typeDuCoup, gros);
          if (derniere && derniere.n === 1) auToucher(derniere.effet, c, departDuCoup, typeDuCoup);
        } else if (e.cause === 'virus') gerbe('etincelle', c, 8, c.l * 0.7, '#9be15d', 6);
        else if (e.cause === 'couverture') tirDeCouverture(p, e, c);
        else {
          // Une carte du banc touchée par un coup spécial : pour le Sort, un trait part de la carte active.
          const active = derniere && derniere.effet === 'tir' ? pionEn(p, e.camp, 0) : null;
          if (active) trait(centreDe(active), c, TEINTES[typeDuCoup]);
          effet('eclat', c.x, c.y, { teinte: TEINTES[typeDuCoup], taille: `${c.l * 1.7}px` }, 400);
        }
        if (e.degats > 0) {
          rejouer(pion, gros ? 'dx-pion--touche-fort' : 'dx-pion--touche');
          rejouer(pion.querySelector('.dx-pion__pv'), 'tape');
        }
        if (attaque && e.degats > 0) rejouer(scene, gros ? 'dx-secoue--fort' : 'dx-secoue');
        if (attaque && gros && e.degats > 0) {
          // L'arrêt sur image : la carte qui frappe reste un instant au bout de son élan.
          const frappeur = pionEn(p, 1 - e.camp, 0);
          if (frappeur) { frappeur.style.animationPlayState = 'paused'; setTimeout(() => { frappeur.style.animationPlayState = ''; }, 85); }
        }
      } else if (pion && !calme && e.degats > 0) rejouer(pion, 'dx-pion--touche');
      // Le son du coup : celui du type de la carte qui frappe, un peu plus appuyé pour un gros coup.
      if (attaque) { if (e.degats > 0) son(`coup-${typeDuCoup}`, gros ? { volume: 1.2 } : null); else son('pare'); }
      else if (e.cause === 'couverture') son('coup-0', { volume: 0.6, vitesse: 1.5 });
      else if (e.cause === 'virus') son('etat');
      const fort = attaque && Boolean(derniere) && derniere.fort;
      if (e.degats > 0) voler(pion, `−${e.degats}`, `dx-vol--degats${e.degats >= 100 ? ' dx-vol--g3' : e.degats >= 60 ? ' dx-vol--g2' : ''}${fort ? ' dx-vol--fort' : ''}`, 880);
      else voler(pion, 'Paré', 'dx-vol--mot');
      if (fort && e.degats > 0) voler(pion, 'Coup fort !', 'dx-vol--mot dx-vol--haut');
      // Ce que la carte a retenu du coup : ses fortifications, son esquive, son bouclier.
      (e.pare || []).forEach((une, rang) => {
        const puce = voler(pion, `${une.nom} −${-une.valeur}`, 'dx-vol--mot dx-vol--pare', 1000 + rang * 140);
        if (puce) puce.style.animationDelay = `${120 + rang * 140}ms`;
      });
      if (e.cause === 'virus') raconter(`Virus : ${titreEn(p, e.camp, e.place)} perd ${e.degats}.`);
      else if (e.cause === 'couverture') raconter(`Tir de couverture : ${titreEn(p, e.camp, e.place)} perd ${e.degats}.`);
      else auFil(e.degats > 0 ? `${titreEn(p, e.camp, e.place)} perd ${e.degats}${fort ? ' (coup fort)' : ''}.` : `${titreEn(p, e.camp, e.place)} pare le coup.`);
      await pause(calme ? 120 : attaque ? 480 : e.cause === 'banc' ? 170 : 380);
      return;
    }
    case 'soin': {
      const pion = pionEn(p, e.camp, e.place);
      if (pion && effets) {
        const c = centreDe(pion);
        effet('onde', c.x, c.y, { teinte: '#9be15d', taille: `${c.l * 1.6}px` }, 560);
        for (let n = 0; n < 6; n += 1) effet('soin', c.x, c.y + c.h * 0.22, { dx: `${(n - 2.5) * c.l * 0.17}px`, retard: `${n * 50}ms` }, 1200);
      }
      voler(pion, `+${e.soin}`, 'dx-vol--soin');
      son('soin');
      auFil(`${titreEn(p, e.camp, e.place)} récupère ${e.soin}.`);
      await pause(calme ? 100 : e.place === 0 ? 380 : 200);
      return;
    }
    case 'etat': {
      const pion = pionEn(p, e.camp, e.place);
      if (pion && effets) {
        const c = centreDe(pion);
        const teinte = { gel: '#8fdcff', virus: '#9be15d', peur: '#d7b6ff', bouclier: '#ffe08a', gueri: '#fff7f3', esquive: '#a0e1ff', bloque: '#c8cdd6' }[e.etat] || '#fff7f3';
        effet('onde', c.x, c.y, { teinte, taille: `${c.l * 1.7}px` }, 560);
        if (e.etat === 'gel') effet('eclat', c.x, c.y, { teinte, taille: `${c.l * 1.8}px` }, 400);
        if (e.etat === 'virus') gerbe('etincelle', c, 8, c.l * 0.7, teinte, 6);
        if (e.etat === 'peur' || e.etat === 'bloque') rejouer(pion, 'dx-pion--touche');
      }
      voler(pion, NOMS_DES_ETATS[e.etat] || '', 'dx-vol--mot');
      son('etat');
      auFil(`${titreEn(p, e.camp, e.place)} : ${(NOMS_DES_ETATS[e.etat] || e.etat).toLowerCase()}.`);
      await pause(calme ? 100 : 360);
      return;
    }
    case 'defausse': {
      const titre = ficheEn(e.camp, e.ref).titre;
      raconter(e.camp === 0 ? `Tu défausses ${titre}.` : `L'adversaire défausse ${titre}.`);
      son('defausse');
      if (effets) {
        const zone = centreDe($(e.camp === 0 ? 'main-0' : 'main-1'));
        effet('carte', zone.x, zone.y, { dx: '0px', dy: `${(e.camp === 0 ? -1 : 1) * 80 * unite()}px`, tourne: '220deg' }, 760);
      }
      await pause(calme ? 100 : 480);
      return;
    }
    case 'ko': {
      const pion = pionEn(p, e.camp, e.place);
      const marqueur = 1 - e.camp;
      const hauteur = e.camp === 1 ? '31%' : '60%';
      raconter(`${titreEn(p, e.camp, e.place)} est K.-O. : ${pluriel(e.points, 'point')}.`);
      // Le coup de grâce : le K.-O. qui donne le dernier point.
      const dernier = p.camps[marqueur].points + e.points >= M.REGLES.pointsPourGagner;
      son(dernier ? 'grace' : 'ko');
      if (!pion || !effets) {
        if (pion) pion.classList.add('dx-pion--ko');
        await annoncer('K.-O. !', hauteur);
        return;
      }
      // La carte se brise ; ses points filent vers le score de celui qui les marque.
      const c = centreDe(pion);
      pion.classList.add('dx-pion--brise');
      effet('eclat', c.x, c.y, { teinte: '#fff7f3', taille: `${c.l * 2.6}px` }, 420);
      gerbe('debris', c, dernier ? 20 : 12, c.l * (dernier ? 1.7 : 1.3), '#ffcf6b', 13);
      if (dernier) {
        // Un éclair, et le plateau se rapproche un instant de la carte qui tombe.
        effet('blanc', 0, 0, {}, 440);
        scene.style.transformOrigin = `${c.x}px ${c.y}px`;
        rejouer(scene, 'dx-zoom');
      } else rejouer(scene, 'dx-secoue--fort');
      const annonce = annoncer(dernier ? 'Coup de grâce !' : 'K.-O. !', hauteur);
      await pause(dernier ? 420 : 240);
      const but = centreDe($(`score-${marqueur}`));
      for (let n = 0; n < e.points; n += 1) {
        effet('point', c.x, c.y, { dx: `${but.x - c.x}px`, dy: `${but.y - c.y}px`, retard: `${n * 130}ms` }, 760 + n * 130);
        setTimeout(() => son('point'), 520 + n * 130);
      }
      await pause(560 + (e.points - 1) * 130);
      marquer(marqueur, p.camps[marqueur].points + e.points);
      await annonce;
      await pause(160);
      return;
    }
    case 'retraite':
    case 'entree':
    case 'change':
      auFil(e.sorte === 'entree' ? `${titreEn(p, e.camp, 0)} entre.` : `${e.sorte === 'retraite' ? 'Retraite : ' : ''}${titreEn(p, e.camp, 0)} prend la place active.`);
      await pause(calme ? 60 : 280);
      {
        // Elle se pose sur la place active, et son nom passe (le boss, lui, a sa propre entrée).
        const devant = p.camps[e.camp].front;
        const pion = devant ? pionEn(p, e.camp, 0) : null;
        if (pion) {
          const fiche = ficheEn(e.camp, devant.ref);
          // Une carte qui entre après un K.-O. a son petit tambour ; une retraite, deux notes qui descendent.
          atterrir(pion, fiche, true, e.sorte !== 'entree');
          if (e.sorte !== 'entree') son('echange');
          if (!fiche.boss || bossVu) nommer(pion, fiche, e.sorte === 'retraite' ? 'Retraite' : e.sorte === 'entree' ? 'Entre en jeu' : 'Prend la place');
          await pause(calme ? 0 : 300);
        }
      }
      await entreeDuBoss(p, e.camp);
      return;
    case 'melange':
      son('melange');
      raconter(e.camp === 0 ? 'Bug ! Ta main retourne dans ton deck.' : 'Bug ! Sa main retourne dans son deck.');
      await pause(calme ? 100 : 420);
      return;
    case 'fin':
      await pause(300);
      montrerLaFin();
      return;
    default:
  }
}

async function derouler() {
  occupe = true;
  reglerLesActions();
  while (etat.evenements.length > 0) await jouerUn(etat.evenements.shift());
  occupe = false;
  reglerLesActions();
}

/** Joue un geste de la personne, puis laisse l'adversaire jouer tant que c'est à lui. */
async function agir(geste) {
  if (occupe || !etat || etat.phase === 'fini' || M.aQui(etat) !== 0 || !M.jouer(etat, geste)) { origineDuLacher = null; return false; }
  journal.push(geste);
  choix = null;
  await derouler();
  origineDuLacher = null;
  while (etat.phase !== 'fini' && M.aQui(etat) === 1) {
    await pause(calme ? 100 : 320);
    M.jouer(etat, M.gesteDeLOrdi(etat));
    await derouler();
  }
  return true;
}

function toucherLaMain(ref) {
  if (occupe || !etat) return;
  const camp = etat.camps[0];
  const rang = camp.main.indexOf(ref);
  if (rang === -1) return;
  const fiche = camp.fiches[ref];
  if (etat.phase === 'fini' || M.aQui(etat) !== 0 || etat.attente) { ouvrirLaFiche(fiche); return; }
  if (etat.phase === 'mise') {
    // La mise en place : le premier jeu touché devient la carte active, les suivants vont sur le banc.
    if (fiche.sorte !== 'jeu') { ouvrirLaFiche(fiche); return; }
    const place = camp.front ? camp.banc.indexOf(null) + 1 : 0;
    if (camp.front && place === 0) return;
    agir({ a: 'poser', main: rang, place });
    return;
  }
  if (choix && choix.sorte === 'main' && choix.ref === ref) {
    // Un second appui joue la carte, quand elle n'a pas besoin de cible.
    if (fiche.sorte === 'jeu') {
      const libre = camp.banc.indexOf(null);
      if (libre !== -1) { agir({ a: 'poser', main: rang, place: libre + 1 }); return; }
      // Le banc est plein : si elle n'a qu'une carte à recouvrir, elle s'y pose en suite.
      const suites = M.suitesDe(etat, 0).filter((une) => une.main === rang);
      if (suites.length === 1) { agir({ a: 'suite', main: rang, place: suites[0].place }); return; }
    } else if (!fiche.cible && M.refusDUneAction(etat, 0, rang) === '') { agir({ a: 'action', main: rang }); return; }
    choix = null;
    reglerLesActions();
    return;
  }
  choix = { sorte: 'main', ref };
  son('prise');
  reglerLesActions();
}

const combattantEn = (cote, place) => { const camp = etat.camps[cote]; return (place === 0 ? camp.front : camp.banc[place - 1]) || null; };

function toucherUnPion(cote, ref) {
  if (occupe || !etat) return;
  const camp = etat.camps[cote];
  const c = enJeu(cote, ref);
  if (!c) return;
  const place = camp.front === c ? 0 : camp.banc.indexOf(c) + 1;
  if (etat.phase === 'tour' && M.aQui(etat) === 0) {
    const mien = etat.camps[0];
    if (etat.attente) {
      if (cote === 0) { if (place >= 1) agir({ a: etat.attente.sorte, place }); return; }
    } else if (choix && choix.sorte === 'main') {
      // Une carte d'action qui vise : une de mes cartes, ou une carte du banc d'en face. Sinon, la carte de la
      // main est reposée, et rien d'autre ne se passe.
      const rang = mien.main.indexOf(choix.ref);
      const fiche = mien.fiches[choix.ref];
      // Un jeu de la main, touché sur une de ses cartes dont il est la suite : il se pose dessus.
      if (fiche && fiche.sorte === 'jeu' && cote === 0 && M.refusDUneSuite(etat, 0, rang, place) === '') { agir({ a: 'suite', main: rang, place }); return; }
      if (fiche && fiche.cible && (fiche.cible === 'mienne') === (cote === 0) && M.refusDUneAction(etat, 0, rang, place) === '') { agir({ a: 'action', main: rang, cible: place }); return; }
      choix = null;
      reglerLesActions();
      return;
    } else if (cote === 0) {
      if (choix && choix.sorte === 'retraite') {
        if (place >= 1) { agir({ a: 'retraite', place }); return; }
        choix = null;
        reglerLesActions();
        return;
      }
      if (mien.energie !== -1) { agir({ a: 'energie', place }); return; }
    }
  }
  if (cote === 1 && etat.phase === 'mise') return;
  ouvrirLaFiche(ficheEn(cote, ref), c, cote);
}

function toucherUnePlace(cote, place) {
  if (occupe || !etat || cote !== 0 || place === 0 || etat.phase !== 'tour' || M.aQui(etat) !== 0 || etat.attente) return;
  if (!choix || choix.sorte !== 'main') return;
  const camp = etat.camps[0];
  const rang = camp.main.indexOf(choix.ref);
  if (rang !== -1 && camp.fiches[choix.ref].sorte === 'jeu') agir({ a: 'poser', main: rang, place });
}

const RAISONS = {
  'un-soutien-par-tour': 'Tu as déjà joué un soutien ce tour.',
  'pas-de-blesse': 'Aucune de tes cartes n\'est blessée.',
  'plus-de-jeu': 'Il n\'y a plus de carte de jeu dans ton deck.',
  inutile: 'Elle ne servirait à rien maintenant.',
  'deck-vide': 'Ton deck est vide.',
  'banc-vide': 'Le banc adverse est vide.',
  'pas-d-energie': 'Aucune carte de ton banc n\'a d\'énergie à donner.',
  'defausse-vide': 'Ta défausse n\'a pas encore de carte d\'action.',
  'pas-de-blessee': 'Aucune carte du banc adverse n\'est blessée.',
};

const refusDe = (fiche, rang) => (fiche.cible ? ([0, 1, 2, 3].some((place) => M.refusDUneAction(etat, 0, rang, place) === '') ? '' : M.refusDUneAction(etat, 0, rang, -1)) : M.refusDUneAction(etat, 0, rang));

/** La carte de la main qu'on vient de toucher, en grand : ce qu'elle fait, et le bouton pour la jouer. */
function montrerLApercu(fiche, rang, suites = []) {
  const zone = $('apercu');
  const camp = etat.camps[0];
  const refus = fiche && fiche.sorte !== 'jeu' ? refusDe(fiche, rang) : '';
  const cle = fiche ? `${choix.ref}|${camp.banc.includes(null)}|${refus}|${suites.map((une) => une.place).join(',')}` : '';
  if (zone.dataset.cle === cle) return;
  zone.dataset.cle = cle;
  zone.replaceChildren();
  zone.hidden = !fiche;
  if (!fiche) return;
  // Pour viser le banc d'en face, l'aperçu descend : il ne doit pas le couvrir.
  zone.dataset.bas = fiche.cible === 'sienne' ? '1' : '';
  const image = el('div', 'dx-apercu__carte');
  image.append(imageDe(fiche, '92px'));
  const droite = el('div', 'dx-apercu__droite');
  const titre = el('p', 'dx-apercu__titre');
  titre.textContent = fiche.titre;
  const sous = el('div', 'dx-apercu__sous');
  const texte = el('p', 'dx-apercu__texte');
  const boutons = el('div', 'dx-apercu__boutons');
  const jouer = (mot) => {
    const bouton = el('button', 'dx-conseil__jouer');
    bouton.type = 'button';
    bouton.textContent = mot;
    bouton.addEventListener('click', () => toucherLaMain(choix.ref));
    boutons.append(bouton);
  };
  let mot = '';
  droite.append(titre, sous, texte);
  if (fiche.sorte === 'jeu') {
    const type = el('span', `dx-puce dx-puce--${M.TYPES[fiche.type].id}`, ICONES[M.TYPES[fiche.type].id]);
    type.append(M.TYPES[fiche.type].nom);
    const classe = el('span', 'dx-puce dx-puce--classe');
    classe.append(petitEmbleme(fiche.classe), M.CLASSES[fiche.classe].nom);
    const vie = el('span', 'dx-puce dx-puce--pv');
    vie.textContent = `${fiche.pvMax} PV`;
    sous.append(type, classe, vie);
    const nom = el('b');
    nom.textContent = `${fiche.talent.nom}. `;
    texte.append(nom, fiche.talent.texte);
    const attaques = el('div', 'dx-apercu__attaques');
    for (const une of [fiche.coup, fiche.special]) {
      const ligne = el('span', 'dx-apercu__att');
      const cout = el('span');
      cout.append(...pastilles(une.cout, fiche.type));
      const degats = el('strong');
      degats.textContent = String(une.degats);
      ligne.append(cout, degats);
      ligne.setAttribute('aria-label', `${une.nom} : ${une.degats} dégâts`);
      attaques.append(ligne);
    }
    droite.append(attaques);
    if (camp.banc.includes(null)) jouer('Poser');
    if (suites.length > 0) {
      // Elle est la suite d'une carte en jeu : un bouton quand il n'y en a qu'une, sinon on touche la carte.
      const ref = choix.ref;
      const noms = suites.map((une) => ficheEn(0, combattantEn(0, une.place).ref).titre);
      if (suites.length === 1) {
        const bouton = el('button', 'dx-conseil__jouer dx-conseil__jouer--suite');
        bouton.type = 'button';
        bouton.textContent = 'Suite';
        bouton.addEventListener('click', () => agir({ a: 'suite', main: etat.camps[0].main.indexOf(ref), place: suites[0].place }));
        boutons.append(bouton);
        boutons.classList.add('dx-apercu__boutons--serres');
      }
      mot = `Suite de ${noms.join(' ou de ')} : elle garde ses énergies, +${M.REGLES.suite} PV et +1 énergie.`;
    } else if (!camp.banc.includes(null)) mot = 'Ton banc est plein.';
  } else {
    const sorte = el('span', 'dx-puce');
    sorte.textContent = fiche.sorte === 'objet' ? 'Objet' : 'Soutien · un par tour';
    sous.append(sorte);
    texte.textContent = fiche.texte;
    if (refus) mot = RAISONS[refus] || 'Pas maintenant.';
    else if (fiche.cible) mot = fiche.viser;
    else jouer('Jouer');
  }
  const lire = el('button', 'dx-apercu__fiche');
  lire.type = 'button';
  lire.textContent = 'Fiche';
  lire.addEventListener('click', () => ouvrirLaFiche(fiche));
  boutons.append(lire);
  droite.append(boutons);
  if (mot) {
    const raison = el('p', `dx-apercu__raison${refus || (fiche.sorte === 'jeu' && suites.length === 0) ? '' : ' dx-apercu__raison--geste'}`);
    raison.textContent = mot;
    droite.append(raison);
  }
  const fermer = el('button', 'dx-apercu__fermer', ICONES.croix);
  fermer.type = 'button';
  fermer.setAttribute('aria-label', 'Reposer la carte dans ta main');
  fermer.addEventListener('click', () => { choix = null; reglerLesActions(); });
  zone.append(image, droite, fermer);
}

// ---------- Glisser une carte de la main, ou l'énergie du tour, jusqu'au plateau ----------

let fantome = null; // ce qui suit le doigt pendant qu'on tire
let enTirant = false;
let sansVol = false; // l'énergie qu'on vient de déposer à la main n'a pas à voler vers sa carte

/** Ce qu'il y a sous le doigt : une case d'un camp (et sa carte), ou seulement le plateau. */
function sousLeDoigt(evenement) {
  const element = document.elementFromPoint(evenement.clientX, evenement.clientY);
  if (!element) return null;
  const boite = element.closest('.dx-place');
  for (const cote of [0, 1]) {
    const place = boite ? places[cote].indexOf(boite) : -1;
    if (place !== -1) return { cote, place, plateau: true };
  }
  return { cote: -1, place: -1, plateau: Boolean(element.closest('#scene-duel')) && !element.closest('#main-0') };
}

let dernierDoigt = null; // où était le doigt à l'instant d'avant, pour pencher la carte qu'on emmène
let redresse = 0;
function suivreLeDoigt(evenement) {
  if (!fantome) return;
  const cadre = fx.getBoundingClientRect();
  fantome.style.left = `${evenement.clientX - cadre.left}px`;
  fantome.style.top = `${evenement.clientY - cadre.top}px`;
  if (!fantome.classList.contains('dx-carte-main')) return;
  // La carte penche du côté où on l'emmène, et se redresse quand le doigt s'arrête.
  const maintenant = performance.now();
  if (dernierDoigt) {
    const vitesse = (evenement.clientX - dernierDoigt.x) / Math.max(8, maintenant - dernierDoigt.t);
    fantome.style.rotate = `${Math.max(-20, Math.min(20, vitesse * 26)).toFixed(1)}deg`;
  }
  dernierDoigt = { x: evenement.clientX, t: maintenant };
  clearTimeout(redresse);
  const tenu = fantome;
  redresse = setTimeout(() => { tenu.style.rotate = '0deg'; }, 110);
}

/** Le geste que fait une carte de la main lâchée à cet endroit, ou rien. */
function gesteDuLacher(ref, evenement) {
  const camp = etat.camps[0];
  const rang = camp.main.indexOf(ref);
  const ou = sousLeDoigt(evenement);
  if (rang === -1 || !ou || !ou.plateau) return null;
  const fiche = camp.fiches[ref];
  if (fiche.sorte === 'jeu') {
    // Pendant la mise en place, la première carte posée devient la carte active.
    if (etat.phase === 'mise' && !camp.front) return { a: 'poser', main: rang, place: 0 };
    // Lâchée sur une de ses cartes dont elle est la suite : elle se pose dessus.
    if (ou.cote === 0 && ou.place >= 0 && M.refusDUneSuite(etat, 0, rang, ou.place) === '') return { a: 'suite', main: rang, place: ou.place };
    const visee = ou.cote === 0 && ou.place >= 1 && !camp.banc[ou.place - 1] ? ou.place : camp.banc.indexOf(null) + 1;
    return visee >= 1 ? { a: 'poser', main: rang, place: visee } : null;
  }
  if (etat.phase !== 'tour') return null;
  if (fiche.cible) {
    const bonCamp = fiche.cible === 'mienne' ? 0 : 1;
    return ou.cote === bonCamp && M.refusDUneAction(etat, 0, rang, ou.place) === '' ? { a: 'action', main: rang, cible: ou.place } : null;
  }
  return M.refusDUneAction(etat, 0, rang) === '' ? { a: 'action', main: rang } : null;
}

/** Tirer une carte de sa main : elle suit le doigt, penche du côté où on l'emmène, et se joue là où on la lâche. */
function tirerDeLaMain(ref) {
  return {
    debut(evenement) {
      if (occupe || !etat || etat.phase === 'fini' || M.aQui(etat) !== 0 || etat.attente) return false;
      const camp = etat.camps[0];
      const carte = mains.get(ref);
      if (!carte || !camp.main.includes(ref)) return false;
      if (etat.phase === 'mise' && camp.fiches[ref].sorte !== 'jeu') return false;
      enTirant = true;
      choix = { sorte: 'main', ref };
      reglerLesActions();
      fantome = carte.cloneNode(true);
      fantome.className = 'dx-carte-main dx-fantome';
      fantome.removeAttribute('style');
      fx.append(fantome);
      carte.classList.add('dx-carte-main--tiree');
      dernierDoigt = null;
      son('prise');
      suivreLeDoigt(evenement);
      return true;
    },
    bouge(evenement) {
      suivreLeDoigt(evenement);
      // Au-dessus d'un endroit où elle peut se poser, elle grossit et s'allume.
      if (fantome && etat) fantome.classList.toggle('dx-fantome--pret', Boolean(gesteDuLacher(ref, evenement)));
    },
    fin(evenement, lache) {
      const geste = lache && etat ? gesteDuLacher(ref, evenement) : null;
      const carte = mains.get(ref);
      const revenant = fantome;
      fantome = null;
      enTirant = false;
      dernierDoigt = null;
      clearTimeout(redresse);
      choix = null;
      if (geste) {
        // Elle part de là où le doigt l'a lâchée.
        if (revenant) revenant.remove();
        if (carte) carte.classList.remove('dx-carte-main--tiree');
        origineDuLacher = { x: evenement.clientX, y: evenement.clientY };
        agir(geste);
        return;
      }
      // Lâchée nulle part : elle revient dans la main, d'un trait.
      if (revenant && carte && effets) {
        const ou = centreDe(carte);
        revenant.classList.remove('dx-fantome--pret');
        revenant.classList.add('dx-fantome--retour');
        revenant.style.left = `${ou.x}px`;
        revenant.style.top = `${ou.y + ou.h * 0.12}px`;
        revenant.style.rotate = '0deg';
        setTimeout(() => { revenant.remove(); carte.classList.remove('dx-carte-main--tiree'); }, 210);
      } else {
        if (revenant) revenant.remove();
        if (carte) carte.classList.remove('dx-carte-main--tiree');
      }
      reglerLesActions();
    },
  };
}

/** Tirer l'énergie du tour vers une de ses cartes. */
function tirerLEnergie() {
  return {
    debut(evenement) {
      if (occupe || !etat || etat.phase !== 'tour' || M.aQui(etat) !== 0 || etat.attente || etat.camps[0].energie === -1) return false;
      fantome = el('span', 'dx-fantome dx-fantome--energie');
      fantome.append(embleme(etat.camps[0].energie));
      fx.append(fantome);
      scene.classList.add('dx-duel--energie');
      suivreLeDoigt(evenement);
      return true;
    },
    bouge: suivreLeDoigt,
    fin(evenement, lache) {
      const ou = lache ? sousLeDoigt(evenement) : null;
      if (fantome) fantome.remove();
      fantome = null;
      scene.classList.remove('dx-duel--energie');
      if (ou && ou.cote === 0 && etat && combattantEn(0, ou.place)) { sansVol = true; agir({ a: 'energie', place: ou.place }); }
    },
  };
}

function reglerLesActions() {
  if (!etat) return;
  const camp = etat.camps[0];
  const fini = etat.phase === 'fini';
  const mise = etat.phase === 'mise';
  const moi = !occupe && !fini && M.aQui(etat) === 0;
  const action = moi && etat.phase === 'tour' && !etat.attente;
  if (!action || (choix && choix.sorte === 'main' && !camp.main.includes(choix.ref))) choix = null;
  const fiche = choix && choix.sorte === 'main' ? camp.fiches[choix.ref] : null;
  const rang = fiche ? camp.main.indexOf(choix.ref) : -1;
  // Les suites possibles maintenant ; et celles de la carte de la main qu'on tient.
  const suites = action ? M.suitesDe(etat, 0) : [];
  const suitesDeLaCarte = fiche && fiche.sorte === 'jeu' ? suites.filter((une) => une.main === rang) : [];
  montrerLApercu(enTirant ? null : fiche, rang, suitesDeLaCarte);

  // L'énergie du tour.
  const orbe = $('orbe');
  orbe.classList.toggle('prete', action && camp.energie !== -1);
  orbe.disabled = !(action && camp.energie !== -1);
  orbe.setAttribute('aria-label', camp.energie !== -1 ? `Attacher l'énergie ${M.TYPES[camp.energie].nom} à ta carte active` : 'Pas d\'énergie à attacher');

  // Les deux attaques de la carte active ; pendant la mise en place, « Commencer » à leur place.
  const attaques = !mise && camp.front ? M.attaquesDe(etat, 0) : [];
  for (const n of [0, 1]) {
    const bouton = $(`att-${n}`);
    const une = attaques[n];
    bouton.hidden = mise;
    bouton.replaceChildren();
    bouton.disabled = !(action && une && une.possible);
    if (!une) continue;
    const type = camp.fiches[camp.front.ref].type;
    const nom = el('span', 'dx-att__nom');
    nom.textContent = une.nom;
    const degats = el('strong', 'dx-att__degats');
    degats.textContent = `${une.degats}${une.hasard ? '+' : ''}`;
    if (une.fort) degats.append(el('em', '', '▲'));
    const cout = el('span', 'dx-att__cout');
    cout.append(...pastilles(une.cout, type, camp.front.energies));
    bouton.append(nom, degats, cout);
    const enFace = etat.camps[1].front;
    const fatal = Boolean(enFace) && une.paye && une.degats >= enFace.pv;
    bouton.classList.toggle('dx-att--fatal', fatal);
    if (fatal) bouton.append(el('span', 'dx-att__ko', 'K.-O.'));
    bouton.setAttribute('aria-label', `${une.nom} : ${une.degats} dégâts${une.fort ? ', coup fort' : ''}${fatal ? ', met K.-O.' : ''}. Coût : ${pluriel(une.cout[0] + une.cout[1], 'énergie')}.`);
  }
  $('mise-go').hidden = !mise;
  $('mise-go').disabled = !(moi && camp.front);
  $('mise-reprendre').hidden = !mise;
  $('mise-reprendre').disabled = !(moi && camp.front);

  const retraite = $('retraite');
  retraite.disabled = !(action && M.retraitePossible(etat, 0));
  retraite.classList.toggle('arme', Boolean(choix && choix.sorte === 'retraite'));
  retraite.replaceChildren();
  retraite.insertAdjacentHTML('beforeend', ICONES.echange);
  retraite.append(el('span', '', 'Retraite'));
  if (camp.front && !mise) {
    const prix = el('span', 'dx-petit__cout');
    prix.append(...Array.from({ length: M.coutDeLaRetraite(etat, 0) }, () => el('i')));
    retraite.append(prix);
    retraite.setAttribute('aria-label', `Retraite : ${pluriel(M.coutDeLaRetraite(etat, 0), 'énergie')}`);
  }
  $('fin-du-tour').disabled = !action;

  // Ce qu'on peut toucher : une place libre du banc, une carte à soigner, la carte qui entre.
  places[0].forEach((boite, place) => {
    const libre = place >= 1 && !camp.banc[place - 1];
    boite.classList.toggle('dx-place--libre', libre && action && Boolean(fiche) && fiche.sorte === 'jeu');
  });
  for (const [cle, pion] of pions) {
    const [cote, ref] = cle.split(':').map(Number);
    let visable = false;
    let pourSuite = false;
    if (moi && !mise) {
      const c = enJeu(cote, ref);
      const sonCamp = etat.camps[cote];
      const place = c ? (sonCamp.front === c ? 0 : sonCamp.banc.indexOf(c) + 1) : -1;
      if (cote === 0 && (etat.attente || (choix && choix.sorte === 'retraite'))) visable = place >= 1;
      else if (fiche && fiche.sorte === 'jeu') { pourSuite = cote === 0 && suitesDeLaCarte.some((une) => une.place === place); visable = pourSuite; } else if (fiche && fiche.cible && (fiche.cible === 'mienne') === (cote === 0)) visable = place >= 0 && M.refusDUneAction(etat, 0, rang, place) === '';
    }
    pion.classList.toggle('dx-pion--visable', visable);
    pion.classList.toggle('dx-pion--pour-suite', pourSuite);
  }
  for (const [ref, carte] of mains) {
    const f = camp.fiches[ref];
    const r = camp.main.indexOf(ref);
    let jouable = true;
    const enSuite = f.sorte === 'jeu' && suites.some((une) => une.main === r);
    if (action) jouable = f.sorte === 'jeu' ? camp.banc.includes(null) || enSuite : f.cible ? [0, 1, 2, 3].some((place) => M.refusDUneAction(etat, 0, r, place) === '') : M.refusDUneAction(etat, 0, r) === '';
    else if (mise && moi) jouable = f.sorte === 'jeu' && (!camp.front || camp.banc.includes(null));
    carte.classList.toggle('dx-carte-main--suite', enSuite);
    carte.classList.toggle('dx-carte-main--terne', (action || (mise && moi)) && !jouable);
    carte.classList.toggle('dx-carte-main--jouable', (action || (mise && moi)) && jouable);
    carte.classList.toggle('dx-carte-main--choisie', Boolean(fiche) && choix.ref === ref);
  }

  // La ligne d'aide.
  const conseil = $('conseil');
  conseil.replaceChildren();
  const phrase = el('span');
  conseil.append(phrase);
  const dire = (texte) => phrase.append(texte);
  const gras = (texte) => { const b = el('b'); b.textContent = texte; phrase.append(b); };
  if (fini) return;
  if (!moi) { if (dernierePhoto && dernierePhoto.phase === 'tour' && dernierePhoto.camp === 1 && M.aQui(etat) === 1) dire('L\'adversaire joue…'); return; }
  if (mise) {
    if (!camp.front) { dire('Mise en place : touche le jeu de ta main qui sera ta '); gras('carte active'); dire('.'); } else { dire('Pose d\'autres jeux sur ton banc si tu veux, puis touche '); gras('Commencer'); dire('.'); }
    return;
  }
  if (etat.attente) { dire(etat.attente.sorte === 'entrer' ? `Ta carte est K.-O. : touche la carte de ton banc qui la remplace.${M.REGLES.revanche === 'energie' ? ' Elle arrive avec une énergie.' : ''}` : 'Alarme ! Touche la carte de ton banc qui prend la place de ta carte active.'); return; }
  if (enTirant) { dire(fiche && fiche.cible ? fiche.viser.replace('Touche', 'Lâche-la sur') : suitesDeLaCarte.length > 0 ? 'Lâche-la sur ton banc, ou sur une carte qui brille pour la poser en suite.' : 'Lâche la carte sur le plateau pour la jouer.'); return; }
  if (fiche && fiche.sorte === 'jeu') {
    if (suitesDeLaCarte.length > 0) {
      dire(camp.banc.includes(null) ? 'Pose-la sur ton banc, ou en ' : 'Ton banc est plein : pose-la en ');
      gras('suite');
      dire(suitesDeLaCarte.length === 1 ? ` sur ${ficheEn(0, combattantEn(0, suitesDeLaCarte[0].place).ref).titre}.` : ' sur une carte qui brille.');
      return;
    }
    dire(camp.banc.includes(null) ? 'Touche une place libre de ton banc, ou « Poser ».' : 'Ton banc est plein : cette carte attend dans ta main.');
    return;
  }
  if (fiche) {
    const refus = refusDe(fiche, rang);
    dire(refus ? RAISONS[refus] || 'Pas maintenant.' : fiche.cible ? fiche.viser : 'Touche « Jouer », ou une autre carte.');
    return;
  }
  if (choix && choix.sorte === 'retraite') { dire('Touche la carte de ton banc qui prend sa place.'); return; }
  if (camp.energie !== -1) { dire('Attache ton énergie : touche une de tes cartes, ou fais-la glisser dessus.'); return; }
  if (camp.front && camp.front.gel === 1) { dire('Ta carte active est gelée : elle ne peut pas attaquer ce tour.'); return; }
  if (etat.tour === 1 && M.REGLES.premierTour === 'sans-attaque') { dire('Au tout premier tour, on n\'attaque pas : prépare-toi, puis finis ton tour.'); return; }
  dire(camp.front && camp.front.bloque ? 'Ta carte active est bloquée : pas de retraite ce tour.' : 'Joue des cartes, attaque, ou finis ton tour.');
}

// ---------- La fin d'un combat : ses étoiles, et ce que le service des comptes en compte ----------

let jetonDuCombat = ''; // le jeton que le service a rendu au lancement du combat
let combatJoue = null; // le combat lancé
let bilanRendu = null; // ce qu'on dit au service de la fin du combat (pour le lui redire après une panne)
let lancement = false; // vrai pendant qu'on attend que le service lance un combat

function montrerLaFin() {
  const gagne = etat.gagnant === 0;
  enCombat = false;
  auFil(gagne ? 'Victoire.' : 'Défaite.');
  const bilan = { gagne, concedes: etat.camps[1].points, tours: etat.camps[0].tours };
  const masque = C.objectifsAtteints(bilan);
  const etoiles = C.etoilesDe(masque);
  const zoneDesEtoiles = $('fin-etoiles');
  zoneDesEtoiles.hidden = !gagne;
  zoneDesEtoiles.replaceChildren(...[0, 1, 2].map((n) => {
    const etoile = el('span', `dx-fin__etoile${n < etoiles ? ' gagnee' : ''}`, ICONES.etoile);
    etoile.style.animationDelay = `${350 + n * 260}ms`;
    return etoile;
  }));
  const liste = $('fin-objectifs');
  liste.hidden = !gagne;
  liste.replaceChildren(...C.OBJECTIFS.map((un, rang) => {
    const ligne = el('li', (masque & un.masque) !== 0 ? 'tenu' : '', ICONES.etoile);
    const texte = el('span');
    texte.textContent = rang === 2 ? `${un.texte} (${pluriel(bilan.tours, 'tour')})` : un.texte;
    ligne.append(texte);
    return ligne;
  }));
  $('fin-gemmes').hidden = true;
  $('fin-compte').hidden = true;
  $('fin-reessayer').hidden = true;
  // Gagné : « Rejouer » (pour d'autres étoiles) et « Continuer ». Perdu : « Changer de deck » et « Rejouer ».
  $('fin-conseil').hidden = gagne;
  $('fin-continuer').hidden = !gagne;
  $('fin-deck').hidden = gagne;
  $('fin-rejouer').className = `dx-btn ${gagne ? 'dx-btn--verre' : 'dx-btn--or'}`;
  $('fin-titre').textContent = gagne ? 'Victoire !' : 'Défaite';
  $('fin-titre').classList.toggle('perdu', !gagne);
  const total = M.REGLES.pointsPourGagner;
  points($('fin-0'), Math.min(total, etat.camps[0].points), total);
  points($('fin-1'), Math.min(total, etat.camps[1].points), total);
  $('fin-points').textContent = `${etat.camps[0].points} – ${etat.camps[1].points}`;
  const mots = {
    points: gagne ? 'Tu as marqué tes trois points.' : 'L\'adversaire a marqué ses trois points.',
    'plus-de-carte': gagne ? 'L\'adversaire n\'a plus de carte en jeu.' : 'Tu n\'as plus de carte en jeu.',
    tours: `Les ${M.REGLES.tours} tours sont passés : les points décident.`,
  };
  $('fin-mot').textContent = mots[etat.raison] || '';
  $('fin').dataset.issue = gagne ? 'gagne' : 'perdu';
  $('fin').classList.add('ouvert');
  son(gagne ? 'victoire' : 'defaite');
  if (gagne && effets) {
    // La gerbe part du trophée de l'image, quand elle est là.
    const centre = { x: fx.clientWidth / 2, y: fx.clientHeight * ($('ecran').classList.contains('dx-avec-fin') ? 0.2 : 0.36) };
    gerbe('debris', centre, 18, fx.clientWidth * 0.5, '#ffcf6b', 15);
    gerbe('etincelle', centre, 16, fx.clientWidth * 0.42, '#ffcf6b', 9);
  }
  // Là où le site est fabriqué, on vérifie que le même combat, rejoué d'après les seuls gestes de la personne, donne
  // le même résultat : c'est ce qui permet de rejouer après coup une victoire gardée par le service.
  if (CHEZ_SOI) {
    const verdict = M.rejouerLeDuel(depart, journal);
    window.__duel.verdict = verdict;
    if (!verdict.fini || verdict.gagne !== gagne) console.error('Le combat rejoué ne donne pas le même résultat.', verdict);
  }
  bilanRendu = { gagne, objectifs: masque, gestes: journal.slice() };
  rendreLeCombat();
}

/** Dit au service comment le combat a fini, et écrit ce qu'il en a fait : les gemmes gagnées, ou ce qui cloche. */
async function rendreLeCombat() {
  const jeton = jetonDuCombat;
  const combat = combatJoue;
  const bilan = bilanRendu;
  if (!bilan || !combat) return;
  const zone = $('fin-gemmes');
  const mot = $('fin-compte');
  $('fin-reessayer').hidden = true;
  mot.hidden = true;
  zone.hidden = !bilan.gagne;
  zone.innerHTML = bilan.gagne ? `${ICONES.gemme}<small>Ta victoire part chez le service des comptes…</small>` : '';
  const reponse = await partie.terminer(jeton, bilan);
  // Une défaite est seulement notée ; et si un autre combat a commencé entre-temps, cette réponse n'est plus la sienne.
  if (!bilan.gagne || jeton !== jetonDuCombat || !$('fin').classList.contains('ouvert')) return;
  if (!reponse.ok) {
    zone.hidden = true;
    mot.textContent = `${messageDErreur(reponse.erreur)} Ta victoire n'est pas encore comptée.`;
    mot.hidden = false;
    $('fin-reessayer').hidden = false;
    return;
  }
  const { fin } = reponse;
  if (!fin.compte) {
    zone.hidden = true;
    mot.textContent = C.messageDUnRefus(fin.refus);
    mot.hidden = false;
    return;
  }
  const precision = ESSAI ? 'Mode d\'essai : rien n\'est enregistré.' : fin.chapitre ? `Toutes les étoiles de ${combat.annee} : le bonus du chapitre est compris.` : '';
  zone.innerHTML = fin.gemmes > 0
    ? `${ICONES.gemme}<b>+${enChiffres(fin.gemmes)}</b> gemmes${precision ? `<small>${precision}</small>` : ''}`
    : `${ICONES.gemme}<small>Tu avais déjà gagné tout ce que ce combat rapporte.</small>`;
  if (fin.gemmes > 0) son('gemmes');
}

/**
 * Lance le combat choisi : le service des comptes vérifie le deck, puis rend la graine du mélange et un jeton. S'il
 * refuse ou ne répond pas, on le dit là où l'on est, et rien ne commence.
 */
async function lancer() {
  if (lancement || !combatChoisi) return;
  const combat = combatChoisi;
  const propre = deckEnIds();
  if (C.defautDUnDeck(propre, joueur.possedees, fiches) !== '') { aller('deck'); return; }
  lancement = true;
  jeu.classList.add('dx-attend');
  const reponse = await partie.commencer(combat.id, propre);
  lancement = false;
  jeu.classList.remove('dx-attend');
  if (!reponse.ok && reponse.erreur === 'occupe') return; // une demande au service est encore en route : rien de plus
  if (!reponse.ok) {
    const message = reponse.refus ? C.messageDUnRefus(reponse.refus) : messageDErreur(reponse.erreur);
    if (jeu.dataset.scene === 'duel') { $('fin-compte').textContent = message; $('fin-compte').hidden = false; $('fin-gemmes').hidden = true; return; }
    if (jeu.dataset.scene === 'parcours') { messageDuParcours = message; aller('parcours'); return; }
    messageDuDeck = message;
    aller('deck');
    return;
  }
  jetonDuCombat = reponse.jeton;
  combatJoue = combat;
  bilanRendu = null;
  depart = C.departDUnDuel(combat, propre, fiches, reponse.graine);
  // Le terrain est celui de l'époque du combat (dans l'essai, « ?terrain=b » en impose un).
  if (!(ESSAI && demande.get('terrain'))) terrain = TERRAINS.find((un) => un.cle === C.epoqueDe(combat.annee)) || terrain;
  aller('duel');
  installer();
}

/** Pose le combat lancé sur le plateau, à son début. « Reprendre », pendant la mise en place, le repose tel quel. */
function installer(reglages = {}) {
  for (const pion of pions.values()) pion.remove();
  pions.clear();
  for (const carte of mains.values()) carte.remove();
  mains.clear();
  choix = null;
  derniere = null;
  journal = [];
  histoire.length = 0;
  bossVu = false;
  dernierePhoto = null;
  $('versus').classList.remove('joue', 'part');
  $('fin').classList.remove('ouvert');
  fx.replaceChildren();
  fantome = null;
  enTirant = false;
  sansVol = false;
  origineDuLacher = null;
  abregeLArrivee = null;
  $('arrivee').hidden = true;
  $('arrivee').replaceChildren();
  raconter('');
  etat = M.creerLeDuel(depart);
  enCombat = true;
  $('duel-nom').innerHTML = combatJoue.boss ? ICONES.couronne : '';
  $('duel-nom').append(`${combatJoue.boss ? ' ' : ''}${nomDUnCombat(combatJoue)}`);
  demanderLesImages(etat.camps[0].fiches.concat(etat.camps[1].fiches));
  montrer(M.photoDe(etat));
  reglerLesActions();
  poserLeTerrain();
  if (reglages.entree !== false) entree();
}

/** On quitte le combat avant sa fin : c'est un abandon, que le service note sans rien compter. */
function quitterLeCombat() {
  if (enCombat) {
    enCombat = false;
    partie.terminer(jetonDuCombat, { gagne: false });
  }
  passage += 1; // l'écran d'entrée, s'il jouait encore, s'arrête là
  $('versus').classList.remove('joue', 'part');
  aller('parcours');
}

/** Le fil du combat : tout ce qui s'est passé, tour par tour, les tours les plus récents d'abord. */
function ouvrirLeFil() {
  const zone = $('fiche');
  zone.replaceChildren();
  const fermer = el('button', 'dx-rond dx-fiche__fermer', ICONES.croix);
  fermer.type = 'button';
  fermer.setAttribute('aria-label', 'Fermer');
  fermer.addEventListener('click', fermerLaFiche);
  const titre = el('h2', 'dx-fiche__titre');
  titre.id = 'fiche-titre';
  titre.textContent = 'Le fil du combat';
  zone.append(fermer, titre);
  const tours = [];
  for (const ligne of histoire) {
    const dernier = tours[tours.length - 1];
    if (dernier && dernier.tour === ligne.tour) dernier.lignes.push(ligne.texte); else tours.push({ tour: ligne.tour, camp: ligne.camp, lignes: [ligne.texte] });
  }
  if (tours.length === 0) {
    const vide = el('p', 'dx-fil__ligne');
    vide.textContent = 'Rien encore : le combat commence.';
    zone.append(vide);
  }
  for (const tour of tours.reverse()) {
    const bloc = el('div', 'dx-fil');
    const tete = el('p', `dx-fil__tour${tour.camp === 0 ? ' dx-fil__tour--moi' : ''}`);
    tete.textContent = tour.tour === 0 ? 'Mise en place' : `Tour ${tour.tour} · ${tour.camp === 0 ? 'toi' : 'l\'adversaire'}`;
    bloc.append(tete);
    for (const texte of tour.lignes) { const ligne = el('p', 'dx-fil__ligne'); ligne.textContent = texte; bloc.append(ligne); }
    zone.append(bloc);
  }
  $('voile').classList.add('ouvert');
  fermer.focus();
}


$('duel-quitter').innerHTML = ICONES.retour;
$('fin-du-tour').innerHTML = `${ICONES.fin}<span>Fin du tour</span>`;
appuis($('orbe'), () => agir({ a: 'energie', place: 0 }), () => {}, tirerLEnergie());
$('att-0').addEventListener('click', () => agir({ a: 'attaque', n: 0 }));
$('att-1').addEventListener('click', () => agir({ a: 'attaque', n: 1 }));
$('fin-du-tour').addEventListener('click', () => agir({ a: 'fin' }));
$('retraite').addEventListener('click', () => { choix = choix && choix.sorte === 'retraite' ? null : { sorte: 'retraite' }; reglerLesActions(); });
$('mise-go').addEventListener('click', () => agir({ a: 'commencer' }));
$('mise-reprendre').addEventListener('click', () => { if (!occupe) installer({ entree: false }); });
$('duel-journal').innerHTML = ICONES.journal;
$('duel-journal').addEventListener('click', ouvrirLeFil);
$('recit').addEventListener('click', ouvrirLeFil);
// Un appui pendant qu'une carte se présente l'envoie tout de suite à sa place.
$('arrivee').addEventListener('click', () => { if (abregeLArrivee) abregeLArrivee(); });
// De temps en temps, une carte rare du plateau ou de la main brille un instant (une seule à la fois).
faireBrillerLesCartes(scene, { rythme: 3400 });
$('duel-quitter').addEventListener('click', quitterLeCombat);
$('fin-rejouer').addEventListener('click', () => { if (combatJoue) combatChoisi = combatJoue; lancer(); });
$('fin-deck').addEventListener('click', () => aller('deck'));
// « Continuer » : le combat suivant, s'il vient de s'ouvrir, attend sur le parcours de son chapitre.
$('fin-continuer').addEventListener('click', () => {
  const suivant = combatJoue ? C.combatSuivant(campagne, combatJoue.id) : null;
  if (suivant && estOuvert(suivant)) { combatChoisi = suivant; chapitreVu = suivant.chapitre; }
  aller('parcours');
});
$('fin-reessayer').addEventListener('click', () => rendreLeCombat());

// ---------- La barre de l'essai (mode d'essai seulement : voir ESSAI) ----------

if (ESSAI) {
  const barre = el('nav', 'dx-essai');
  barre.setAttribute('aria-label', 'Les écrans de l\'essai');
  for (const [vers, nom] of [['monde', 'Chapitres'], ['parcours', 'Parcours'], ['deck', 'Deck'], ['duel', 'Combat']]) {
    const bouton = el('button');
    bouton.type = 'button';
    bouton.dataset.vers = vers;
    bouton.textContent = nom;
    bouton.addEventListener('click', () => { if (vers === 'duel') lancer(); else aller(vers); });
    barre.append(bouton);
  }
  // Le terrain : les quatre époques, puis le premier terrain rouge et or, pour comparer.
  const boutonDuTerrain = el('button');
  boutonDuTerrain.type = 'button';
  const nommerLeTerrain = () => { boutonDuTerrain.textContent = `Terrain : ${terrain.nom}`; };
  boutonDuTerrain.addEventListener('click', () => {
    terrain = TERRAINS[(TERRAINS.indexOf(terrain) + 1) % TERRAINS.length];
    nommerLeTerrain();
    poserLeTerrain();
  });
  nommerLeTerrain();
  barre.append(boutonDuTerrain);
  document.body.append(barre);
  // Quand la colonne du jeu laisse une marge à gauche, la barre s'y range en colonne, sans couvrir le jeu.
  const rangerLaBarre = () => barre.classList.toggle('dx-essai--colonne', $('ecran').getBoundingClientRect().left >= 138);
  window.addEventListener('resize', rangerLaBarre);
  rangerLaBarre();
  // Les sons du combat, retirés du jeu : « ?sons=1 » les rebranche ici, pour y retravailler (voir essais/sons-du-combat.js).
  if (demande.get('sons') === '1') {
    import('../essais/sons-du-combat.js').then((module) => {
      const branche = module.brancherLesSons({ vite, trace: window.__duel.sons, el, ICONES, barre, panneau: $('fiche'), ouvrir: () => $('voile').classList.add('ouvert'), fermer: fermerLaFiche });
      jouerUnSon = branche.jouer;
      rangerLaBarre();
    });
  }
}

// ---------- Le départ ----------

if (demande.get('capture') === '1') document.body.classList.add('capture');
partie.ecouter(suivreLaPartie);
// Une connexion ou une déconnexion dans un autre onglet du site : le compte se relit, et la partie suit.
if (compte) window.addEventListener('storage', (evenement) => { if (evenement.key === CLE_DU_COMPTE || evenement.key === null) compte.relire(); });
// La page revient à l'écran : un autre appareil a peut-être joué, ou ouvert des boosters.
document.addEventListener('visibilitychange', () => { if (!document.hidden) partie.revenir(); });
if (barrage() === '') entrer(); else aller('porte');
partie.actualiser();
