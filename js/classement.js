// GOTY Club : le classement des collections (hors maquette). La logique pure : elle ne touche ni à la page, ni au
// réseau.
//
// Depuis le 5 décembre 2026, Goaty Games a un classement : les joueurs dont le profil se voit et qui ont au moins
// une carte, classés par la valeur de leur collection (chaque carte une fois, à sa valeur en gemmes), par leur
// nombre de cartes, ou par leurs LR. Le service des comptes rend les chiffres de chacun (le point 16 de
// outils/comptes.sql) ; ce fichier les relit sans leur faire confiance, les classe, et dit ce que l'écran écrit
// (js/ecran-classement.js).

import { RARETES } from './cartes.js';
import { erreurDuPseudo, pseudoNet } from './comptes.js';
import { deQui } from './joueur.js';
import { cleDImage } from './presentation.js';

/** Ce qu'on peut classer : la valeur de la collection, le nombre de cartes, les LR. */
export const CRITERES = ['valeur', 'cartes', 'lr'];

/** Les joueurs montrés d'abord sous le podium ; un bouton montre les suivants, autant à chaque fois. */
export const JOUEURS_MONTRES = 50;

/** Le plus de joueurs que le service rend (voir classement_des_collections dans outils/comptes.sql). */
export const JOUEURS_MAX = 1000;

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const entier = (valeur) => (Number.isInteger(valeur) && valeur >= 0 ? valeur : null);
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const ordreC = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Relit la liste du service : chaque joueur une fois, son pseudo bien formé, la clé de sa photo, son nombre de
 * cartes (au moins une), la valeur de sa collection, et combien il a de cartes de chaque rareté (de R à LR). Une
 * ligne illisible est oubliée ; une réponse illisible donne une liste vide.
 */
export function classementLu(donnees) {
  const vus = new Set();
  const joueurs = [];
  for (const ligne of Array.isArray(donnees) ? donnees : []) {
    if (!estUnObjet(ligne)) continue;
    const pseudo = pseudoNet(ligne.pseudo);
    if (erreurDuPseudo(pseudo) !== '' || vus.has(pseudo.toLowerCase())) continue;
    const cartes = entier(ligne.cartes);
    const valeur = entier(ligne.valeur);
    const raretes = Array.isArray(ligne.raretes) && ligne.raretes.length === RARETES.length && ligne.raretes.every((n) => entier(n) !== null) ? ligne.raretes.slice() : null;
    if (!cartes || valeur === null || raretes === null) continue;
    vus.add(pseudo.toLowerCase());
    joueurs.push({ pseudo, photo: cleDImage(ligne.photo), cartes, valeur, raretes, lr: raretes[5], ur: raretes[4], ssr: raretes[3] });
    if (joueurs.length >= JOUEURS_MAX) break;
  }
  return joueurs;
}

/**
 * Les joueurs classés selon « critere », chacun avec son rang (1 pour le premier). À égalité : la valeur de la
 * collection, puis le nombre de cartes, puis le pseudo.
 */
export function classer(joueurs, critere = 'valeur') {
  const cle = critere === 'cartes' ? (joueur) => joueur.cartes : critere === 'lr' ? (joueur) => joueur.lr : (joueur) => joueur.valeur;
  return joueurs
    .slice()
    .sort((a, b) => cle(b) - cle(a) || b.valeur - a.valeur || b.cartes - a.cartes || ordreC(a.pseudo.toLowerCase(), b.pseudo.toLowerCase()))
    .map((joueur, place) => ({ ...joueur, rang: place + 1 }));
}

/** Seulement la personne et ses amis (« amis » : leurs pseudos), dans l'ordre où ils étaient. */
export function entreAmis(joueurs, moi, amis) {
  const gardes = new Set([moi, ...(Array.isArray(amis) ? amis : [])].filter((pseudo) => typeof pseudo === 'string' && pseudo !== '').map((pseudo) => pseudo.toLowerCase()));
  return joueurs.filter((joueur) => gardes.has(joueur.pseudo.toLowerCase()));
}

/** « 1er », « 2e », « 14e ». */
export const rangEnClair = (rang) => (rang === 1 ? '1er' : `${rang}e`);

/** Ce que l'écran dit, sous ses choix, de ce qu'on classe. */
export function aideDuClassement(critere) {
  if (critere === 'cartes') return 'Les joueurs qui ont le plus de cartes différentes.';
  if (critere === 'lr') return 'Les joueurs qui ont le plus de LR. À égalité, la collection qui vaut le plus passe devant.';
  return `Les joueurs dont la collection vaut le plus. Chaque carte compte une fois, à sa valeur en gemmes : ${RARETES[0].gemmes} pour une ${RARETES[0].sigle}, ${RARETES[5].gemmes} pour une ${RARETES[5].sigle}.`;
}

/**
 * Ce que l'écran dit de la place de la personne : « Tu es 9e sur 14 joueurs. », « Parmi tes amis, tu es 3e sur
 * 5. ». Sans compte, ou sans carte, ce qu'il faut pour y entrer. « classes » : les joueurs affichés, classés.
 */
export function phraseDeMaPlace({ connecte, moi, classes, entreAmis: amis = false }) {
  if (!connecte) return 'Crée un compte pour entrer dans le classement.';
  const place = classes.find((joueur) => joueur.pseudo.toLowerCase() === String(moi).toLowerCase());
  if (!place) return 'Tu entreras dans le classement avec ta première carte.';
  if (amis) return `Parmi tes amis, tu es ${rangEnClair(place.rang)} sur ${classes.length}.`;
  return `Tu es ${rangEnClair(place.rang)} sur ${classes.length} ${classes.length > 1 ? 'joueurs' : 'joueur'}.`;
}

const tantDeCartes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'cartes' : 'carte'}`;
const tantDeGemmes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'gemmes' : 'gemme'}`;

/**
 * Le chiffre qu'on classe, pour un joueur : { texte, gemme } (« gemme » : une gemme se dessine devant le nombre,
 * qui est alors une valeur).
 */
export function mesureDUnJoueur(joueur, critere) {
  if (critere === 'cartes') return { texte: tantDeCartes(joueur.cartes), gemme: false };
  if (critere === 'lr') return { texte: `${joueur.lr} ${RARETES[5].sigle}`, gemme: false };
  return { texte: enMilliers(joueur.valeur), gemme: true };
}

/** La ligne sous un joueur : ce qu'on ne classe pas. */
export function detailDUnJoueur(joueur, critere) {
  const cartes = tantDeCartes(joueur.cartes);
  const lr = `${joueur.lr} ${RARETES[5].sigle}`;
  const gemmes = tantDeGemmes(joueur.valeur);
  if (critere === 'cartes') return `${gemmes} · ${lr}`;
  if (critere === 'lr') return `${cartes} · ${gemmes}`;
  return `${cartes} · ${lr}`;
}

/** Le bouton qui montre les joueurs suivants. */
export function phraseDeLaSuite(restants) {
  const montres = Math.min(restants, JOUEURS_MONTRES);
  if (montres === 1) return restants === 1 ? "Voir l'autre joueur" : 'Voir le joueur suivant';
  return restants === montres ? `Voir les ${enMilliers(montres)} autres joueurs` : `Voir les ${enMilliers(montres)} joueurs suivants`;
}

// ---------- La collection d'un joueur ----------

/**
 * Relit ce que collection_d_un_joueur rend : { pseudo, cartes } (ses cartes, une fois chacune, sans doublon), ou
 * null si on ne peut pas la voir. « connues » : les cartes du site (voir creerLaSerie dans js/cartes.js), pour
 * oublier une carte qu'il ne connaît pas.
 */
export function collectionLue(donnees, connues = null) {
  if (!estUnObjet(donnees)) return null;
  const pseudo = pseudoNet(donnees.pseudo);
  if (erreurDuPseudo(pseudo) !== '' || !Array.isArray(donnees.cartes)) return null;
  const cartes = [];
  const vues = new Set();
  for (const id of donnees.cartes) {
    if (typeof id !== 'string' || vues.has(id) || (connues && !connues.has(id))) continue;
    vues.add(id);
    cartes.push(id);
  }
  return { pseudo, cartes };
}

/** Un classeur à montrer, d'après les cartes d'un joueur : une de chaque (voir classeurVide dans js/cartes.js). */
export function classeurDUnJoueur(cartes) {
  return { possedees: Object.fromEntries(cartes.map((id) => [id, 1])), gemmes: 0, stock: { nombre: 0, repere: 0 }, ouverts: 0, sansLR: 0, recentes: [] };
}

/** « La collection de Mika », « La collection d'Ines ». */
export function titreDeLaCollection(pseudo) {
  return `La collection ${deQui(pseudo)}`;
}

/** L'adresse de la collection d'un joueur : « #collection-Mika ». */
export function adresseDeLaCollection(pseudo) {
  return `#collection-${pseudoNet(pseudo)}`;
}

/**
 * Le pseudo qu'on lit dans l'adresse de la collection d'un joueur (« texte » : ce qui suit le dièse). Une chaîne
 * vide si ce n'est pas cette adresse-là, ou si le pseudo n'a pas la forme d'un pseudo ; null pour « #collection »
 * tout court (sa propre collection).
 */
export function joueurDeLaCollection(texte) {
  if (texte === 'collection') return null;
  if (typeof texte !== 'string' || !texte.startsWith('collection-')) return '';
  const pseudo = texte.slice('collection-'.length);
  return erreurDuPseudo(pseudo) === '' && pseudo === pseudoNet(pseudo) ? pseudo : '';
}
