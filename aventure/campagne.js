// GOTY Club : la campagne de l'aventure. Un chapitre par année du site ; dans chaque chapitre, cinq combats, le
// dernier contre un boss : le jeu de l'année. Ce fichier dit ce qu'est un combat de la campagne (le deck d'en face,
// sa force, ce qu'il rapporte), ce qu'un deck a le droit de contenir, ce qui est ouvert, et relit ce que le service
// des comptes répond. Il ne touche ni à la page ni au réseau : scene.js dessine, partie.js parle au compte.
// Rien n'est tiré au sort ici : la même liste de jeux donne toujours la même campagne.

import { empreinte } from '../js/comptes.js';
import * as M from './moteur.js';

export const REGLES_DE_LA_CAMPAGNE = {
  combats: 5, // par chapitre ; le dernier est le boss
  jeux: [8, 8, 9, 9, 9], // les jeux du deck adverse, selon la place du combat dans le chapitre
  // Où piocher les jeux du deck adverse, parmi les nommés de l'année rangés du moins rare au plus rare : le
  // milieu de la tranche (de 0 à 1) pour chacun des cinq combats, dans le premier chapitre puis dans le dernier.
  // Entre les deux, les tranches glissent d'un chapitre à l'autre : la campagne commence contre des cartes
  // modestes et finit contre les plus rares. La cinquième tranche est celle des jeux qui entourent le boss : ils
  // sont moins rares que ceux du combat d'avant, c'est le boss qui fait le danger.
  tranchesDuDebut: [0.06, 0.16, 0.28, 0.42, 0.3],
  tranchesDeLaFin: [0.5, 0.64, 0.78, 0.92, 0.8],
  largeur: 20, // le nombre de jeux d'une tranche, parmi lesquels le deck adverse choisit les siens
  memeType: 5, // il prend le type prévu pour ce combat si la tranche en a au moins autant ; sinon le plus fréquent
  lieutenants: 1, // les autres LR de l'année, aux côtés du boss, au plus
  // Les cartes d'action du deck adverse, dans l'ordre où il les prend pour finir ses vingt cartes.
  actions: ['soin', 'guide', 'catalogue', 'soin', 'guide', 'patch', 'catalogue', 'raccourci', 'alarme', 'triche', 'bug', 'transfert', 'memoire', 'projecteur'],
  // La force des cartes d'en face monte avec les chapitres : les points de vie qu'elles ont en moins, ou en plus,
  // selon le rang du chapitre (du premier au dernier), par paliers.
  renforts: [[0, -20], [4, -10], [10, 0], [24, 10]],
  // Les points de vie qu'un boss a en plus des autres cartes, selon le rang du chapitre : rien au début, puis de
  // plus en plus, jusqu'à ceux du moteur (REGLES.boss).
  boss: [[0, 0], [8, 10], [16, 20], [26, 30]],
  // Dans les deux premiers chapitres, l'adversaire joue simplement (niveau 1), boss compris ; dans les quatre
  // suivants, seulement aux deux premiers combats. Ensuite, il prévoit son tour (niveau 2).
  simple: { tout: 2, chapitres: 6, combats: 2 },
  // Ce qu'un combat rapporte, en gemmes, selon sa place dans le chapitre : sa première victoire, puis chacune de
  // ses deux autres étoiles ; et toutes les étoiles d'un chapitre. Chaque chose n'est donnée qu'une fois.
  gemmes: { victoire: [20, 30, 40, 60, 150], etoile: [10, 10, 10, 10, 25], chapitre: 70 },
  concedes: 1, // la deuxième étoile : gagner en concédant ce nombre de points au plus
  tours: 8, // la troisième : gagner en ce nombre de tours au plus (ses propres tours)
  duree: 20, // en secondes : le service ne compte pas une victoire annoncée plus vite que ça
  jeuxConseilles: 10, // les jeux du deck que le site propose
};

/** Les trois objectifs d'un combat : une étoile chacun. « masque » : ce qu'il vaut dans le nombre gardé par le service. */
export const OBJECTIFS = [
  { masque: 1, texte: 'Gagner le combat', tenu: (bilan) => Boolean(bilan.gagne) },
  { masque: 2, texte: `Concéder ${REGLES_DE_LA_CAMPAGNE.concedes > 1 ? `${REGLES_DE_LA_CAMPAGNE.concedes} points` : 'un point'} au plus`, tenu: (bilan) => Boolean(bilan.gagne) && bilan.concedes <= REGLES_DE_LA_CAMPAGNE.concedes },
  { masque: 4, texte: `Gagner en ${REGLES_DE_LA_CAMPAGNE.tours} tours au plus`, tenu: (bilan) => Boolean(bilan.gagne) && bilan.tours <= REGLES_DE_LA_CAMPAGNE.tours },
];
const TOUT = 7;
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/** Les objectifs tenus dans un combat, en un nombre (1 : gagné ; 2 : peu de points concédés ; 4 : en peu de tours). */
export function objectifsAtteints(bilan) {
  return OBJECTIFS.reduce((somme, un) => somme + (un.tenu(bilan) ? un.masque : 0), 0);
}

/** Le nombre d'étoiles d'un masque d'objectifs (de 0 à 3). */
export const etoilesDe = (masque) => OBJECTIFS.filter((un) => (masque & un.masque) !== 0).length;

/** Les cartes d'action qu'un deck peut contenir : toutes, pour tout le monde (deux exemplaires au plus de chacune). */
export const ACTIONS_DU_JEU = Object.keys(M.ACTIONS);

/** L'époque d'une année : elle dit le terrain du combat (« a » : 1995-1999 ; « b » : 2000-2006 ; « c » : 2007-2014 ; « d » : ensuite). */
export function epoqueDe(annee) {
  if (annee <= 1999) return 'a';
  if (annee <= 2006) return 'b';
  if (annee <= 2014) return 'c';
  return 'd';
}

// ---------- Les cartes du site, telles qu'elles se battent ----------

/**
 * La fiche de combat de chaque carte du site : Map id → fiche (voir ficheDe dans moteur.js).
 * « serie » : la série du site (voir creerLaSerie dans js/cartes.js) ; « categories » : data/categories.json ;
 * « licences » : data/licences.json ({ licences: [noms], jeux: { id: place } }).
 */
export function fichesDuSite(serie, categories, licences) {
  const noms = licences && Array.isArray(licences.licences) ? licences.licences : [];
  const places = licences && licences.jeux ? licences.jeux : {};
  const fiches = new Map();
  for (const carte of serie.cartes) {
    const place = places[carte.id];
    fiches.set(carte.id, M.ficheDe(carte, { categories: (categories && categories[carte.id]) || [], licence: Number.isInteger(place) && noms[place] ? noms[place] : '' }));
  }
  return fiches;
}

const fichesDesActions = (comptes) => ACTIONS_DU_JEU.flatMap((id) => Array.from({ length: Math.max(0, Math.floor(Number(comptes && comptes[id]) || 0)) }, () => M.ficheDUneAction(id)));

// ---------- La campagne : ses chapitres et ses combats ----------

const palier = (paliers, rang) => paliers.reduce((valeur, [depuis, celle]) => (rang >= depuis ? celle : valeur), paliers[0][1]);

/**
 * Les jeux d'un deck adverse : parmi des candidats rangés par préférence, un type d'abord, un second s'il en manque.
 * « typeVoulu » : le type à prendre d'abord, s'il a au moins « assez » candidats ; sinon, le plus fréquent.
 */
function choisirLesJeux(candidats, nombre, typeVoulu = -1, assez = 1) {
  const comptes = [0, 0, 0];
  for (const fiche of candidats) comptes[fiche.type] += 1;
  const voulu = typeVoulu >= 0 && comptes[typeVoulu] >= assez ? typeVoulu : -1;
  const types = [0, 1, 2].sort((a, b) => (b === voulu) - (a === voulu) || comptes[b] - comptes[a] || a - b);
  const pris = [];
  const energies = [];
  for (const type of types) {
    if (pris.length >= nombre) break;
    const duType = candidats.filter((fiche) => fiche.type === type).slice(0, nombre - pris.length);
    if (duType.length === 0) continue;
    pris.push(...duType);
    energies.push(type);
  }
  return { jeux: pris, energies: energies.sort((a, b) => a - b) };
}

/**
 * La campagne du site : { chapitres: [{ annee, rang, epoque, boss, combats }], combats: Map id → combat }.
 * Un combat : { id (« 1998-3 »), annee, chapitre (son rang, depuis 0), rang (de 1 à 5), boss (l'id du boss, ou ''),
 * jeux (les ids des jeux du deck adverse), actions ({ id: nombre }), energies, niveau (1 ou 2), renfort (les points
 * de vie que ses cartes ont en plus, ou en moins), bossAllege (ceux que son boss a en moins d'un boss ordinaire),
 * gemmes ({ victoire, etoile }) }.
 * « serie » : la série du site ; « fiches » : voir fichesDuSite.
 */
export function campagneDe(serie, fiches, regles = REGLES_DE_LA_CAMPAGNE) {
  const parAnnee = new Map();
  for (const carte of serie.cartes) {
    if (!carte.nomme) continue;
    if (!parAnnee.has(carte.annee)) parAnnee.set(carte.annee, []);
    parAnnee.get(carte.annee).push(carte);
  }
  const annees = Array.from(parAnnee.keys()).sort((a, b) => a - b);
  const combats = new Map();
  const chapitres = annees.map((annee, chapitre) => {
    const cartes = parAnnee.get(annee).slice().sort((a, b) => a.numero - b.numero);
    const boss = cartes[0];
    const autres = cartes.slice(1);
    // Du moins rare au plus rare ; à rareté égale, le moins connu d'abord (le dernier de la liste des nommés).
    const rangee = autres.filter((carte) => carte.rarete < 5).sort((a, b) => a.rarete - b.rarete || b.numero - a.numero).map((carte) => fiches.get(carte.id));
    const lieutenants = autres.filter((carte) => carte.rarete >= 5).slice(0, regles.lieutenants).map((carte) => fiches.get(carte.id));
    const renfort = palier(regles.renforts, chapitre);
    const avancee = annees.length > 1 ? chapitre / (annees.length - 1) : 0;
    const liste = [];
    for (let rang = 1; rang <= regles.combats; rang += 1) {
      const nombre = regles.jeux[rang - 1];
      const dernier = rang === regles.combats;
      // La tranche de ce combat : autour de son milieu, les jeux les plus proches du milieu d'abord.
      const part = regles.tranchesDuDebut[rang - 1] + (regles.tranchesDeLaFin[rang - 1] - regles.tranchesDuDebut[rang - 1]) * avancee;
      const milieu = Math.round(part * (rangee.length - 1));
      const debut = Math.max(0, Math.min(rangee.length - regles.largeur, milieu - Math.floor(regles.largeur / 2)));
      const tranche = rangee.slice(debut, debut + regles.largeur).map((fiche, place) => ({ fiche, ecart: Math.abs(debut + place - milieu) }));
      tranche.sort((a, b) => a.ecart - b.ecart || b.fiche.rarete - a.fiche.rarete);
      const candidats = tranche.map((une) => une.fiche);
      let choix;
      if (dernier) {
        // Le boss, ses lieutenants (les autres LR de l'année), puis des jeux de sa tranche, de son type d'abord.
        const tete = [fiches.get(boss.id)].concat(lieutenants);
        const suite = choisirLesJeux(candidats, nombre - tete.length, tete[0].type);
        choix = { jeux: tete.concat(suite.jeux), energies: Array.from(new Set(tete.map((fiche) => fiche.type).concat(suite.energies))).sort((a, b) => a - b) };
      } else {
        // Le type d'en face change d'un combat à l'autre : il faut plus d'un deck pour finir un chapitre.
        choix = choisirLesJeux(candidats, nombre, (chapitre + rang) % 3, regles.memeType);
      }
      const actions = {};
      for (const id of regles.actions.slice(0, M.REGLES.deck - choix.jeux.length)) actions[id] = (actions[id] || 0) + 1;
      const combat = {
        id: `${annee}-${rang}`,
        annee,
        chapitre,
        rang,
        boss: dernier ? boss.id : '',
        // Les points de vie que le boss a en moins de ce que le moteur donne à un boss (voir « boss », dans les règles).
        bossAllege: dernier ? Math.max(0, M.REGLES.boss - palier(regles.boss, chapitre)) : 0,
        jeux: choix.jeux.map((fiche) => fiche.id),
        actions,
        energies: choix.energies,
        niveau: chapitre < regles.simple.tout || (chapitre < regles.simple.chapitres && rang <= regles.simple.combats) ? 1 : 2,
        renfort,
        gemmes: { victoire: regles.gemmes.victoire[rang - 1], etoile: regles.gemmes.etoile[rang - 1] },
      };
      liste.push(combat);
      combats.set(combat.id, combat);
    }
    return { annee, rang: chapitre, epoque: epoqueDe(annee), boss: boss.id, combats: liste };
  });
  return { chapitres, combats };
}

/** Le deck adverse d'un combat, prêt pour le moteur : { cartes, energies }. Ses jeux portent le renfort du chapitre. */
export function deckAdverse(combat, fiches) {
  const retrait = (fiche) => combat.renfort - (fiche.id === combat.boss ? combat.bossAllege || 0 : 0);
  const jeux = combat.jeux.map((id) => fiches.get(id)).filter(Boolean).map((fiche) => (retrait(fiche) ? { ...fiche, pvMax: Math.max(40, fiche.pvMax + retrait(fiche)) } : fiche));
  return { cartes: jeux.concat(fichesDesActions(combat.actions)), energies: combat.energies.slice() };
}

/** Les jeux les plus en vue du deck adverse, pour le montrer avant le combat : le boss d'abord, puis les plus rares. */
export function vedettesDUnCombat(combat, fiches, nombre = 3) {
  return combat.jeux.map((id) => fiches.get(id)).filter(Boolean)
    .sort((a, b) => (b.id === combat.boss) - (a.id === combat.boss) || b.rarete - a.rarete)
    .slice(0, nombre);
}

/** Le combat qui suit un combat dans la campagne, ou null après le dernier. */
export function combatSuivant(campagne, id) {
  const combat = campagne.combats.get(id);
  if (!combat) return null;
  const chapitre = campagne.chapitres[combat.chapitre];
  if (combat.rang < chapitre.combats.length) return chapitre.combats[combat.rang];
  const apres = campagne.chapitres[combat.chapitre + 1];
  return apres ? apres.combats[0] : null;
}

/** Vrai si ce combat est ouvert : le premier l'est toujours ; un autre s'ouvre quand celui d'avant est gagné. */
export function combatOuvert(campagne, victoires, id) {
  const combat = campagne.combats.get(id);
  if (!combat) return false;
  if (combat.rang > 1) return ((victoires && victoires[`${combat.annee}-${combat.rang - 1}`]) & 1) === 1;
  if (combat.chapitre === 0) return true;
  const avant = campagne.chapitres[combat.chapitre - 1];
  return ((victoires && victoires[avant.combats[avant.combats.length - 1].id]) & 1) === 1;
}

/** Le prochain combat à gagner : le premier combat ouvert qui ne l'est pas encore, ou null si tout est gagné. */
export function prochainCombat(campagne, victoires) {
  for (const chapitre of campagne.chapitres) {
    for (const combat of chapitre.combats) if (((victoires && victoires[combat.id]) & 1) !== 1) return combat;
  }
  return null;
}

/** Le bilan d'une campagne : { etoiles, sur, chapitres (finis), gagnes }. */
export function bilanDe(campagne, victoires) {
  let etoiles = 0;
  let gagnes = 0;
  let chapitres = 0;
  for (const chapitre of campagne.chapitres) {
    let finis = 0;
    for (const combat of chapitre.combats) {
      const masque = (victoires && victoires[combat.id]) || 0;
      etoiles += etoilesDe(masque);
      if (masque & 1) { gagnes += 1; finis += 1; }
    }
    if (finis === chapitre.combats.length) chapitres += 1;
  }
  return { etoiles, sur: campagne.combats.size * OBJECTIFS.length, chapitres, gagnes };
}

/** Les étoiles d'un chapitre : { etoiles, sur }. */
export function etoilesDUnChapitre(chapitre, victoires) {
  return { etoiles: chapitre.combats.reduce((somme, combat) => somme + etoilesDe((victoires && victoires[combat.id]) || 0), 0), sur: chapitre.combats.length * OBJECTIFS.length };
}

/**
 * Ce qu'une victoire rapporte : { victoires (après elle), gemmes, chapitre (vrai si elle complète les étoiles du
 * chapitre) }. Chaque chose n'est donnée qu'une fois : la première victoire, chaque étoile, le chapitre complet.
 * C'est le calcul du service des comptes (voir terminer_un_duel dans outils/comptes.sql) ; le site s'en sert pour
 * le mode d'essai, et les tests pour comparer.
 */
export function gainDUneVictoire(campagne, victoires, id, masque, regles = REGLES_DE_LA_CAMPAGNE) {
  const combat = campagne.combats.get(id);
  const avant = (victoires && victoires[id]) || 0;
  const apres = avant | (masque & TOUT);
  const neufs = apres & ~avant;
  let gemmes = 0;
  if (combat && neufs) {
    if (neufs & 1) gemmes += combat.gemmes.victoire;
    gemmes += combat.gemmes.etoile * etoilesDe(neufs & ~1);
  }
  const suite = { ...(victoires || {}), ...(combat ? { [id]: apres } : {}) };
  let complet = false;
  if (combat && neufs) {
    const chapitre = campagne.chapitres[combat.chapitre];
    const tout = (liste) => chapitre.combats.every((un) => (liste[un.id] || 0) === TOUT);
    complet = tout(suite) && !tout(victoires || {});
    if (complet) gemmes += regles.gemmes.chapitre;
  }
  return { victoires: suite, gemmes, chapitre: complet };
}

/** Tout ce que la campagne peut rapporter, en gemmes. */
export function gemmesDeLaCampagne(campagne, regles = REGLES_DE_LA_CAMPAGNE) {
  let somme = 0;
  for (const chapitre of campagne.chapitres) {
    for (const combat of chapitre.combats) somme += combat.gemmes.victoire + combat.gemmes.etoile * (OBJECTIFS.length - 1);
    somme += regles.gemmes.chapitre;
  }
  return somme;
}

// ---------- Le deck de la personne ----------

/**
 * Ce qui cloche dans un deck, ou '' si tout va bien. Un deck : { jeux: [ids], actions: { id: nombre }, energies:
 * [types] }. Vingt cartes ; des jeux qu'on possède, une seule fois chacun, un au moins ; deux exemplaires au plus
 * d'une carte d'action ; d'une à trois énergies. « possedees » : les ids des cartes qu'on a (un Set, ou null pour
 * ne pas le vérifier). C'est aussi ce que le service vérifie avant de lancer un combat.
 */
export function defautDUnDeck(deck, possedees, fiches) {
  if (!deck || !Array.isArray(deck.jeux) || !deck.actions || typeof deck.actions !== 'object' || Array.isArray(deck.actions) || !Array.isArray(deck.energies)) return 'forme';
  if (deck.jeux.length === 0) return 'sans-jeu';
  if (new Set(deck.jeux).size !== deck.jeux.length) return 'doublon';
  for (const id of deck.jeux) {
    if (typeof id !== 'string' || !fiches.has(id)) return 'carte';
    if (possedees && !possedees.has(id)) return 'carte';
  }
  let actions = 0;
  for (const [id, nombre] of Object.entries(deck.actions)) {
    if (!ACTIONS_DU_JEU.includes(id)) return 'action';
    if (!Number.isInteger(nombre) || nombre < 0 || nombre > M.REGLES.exemplaires) return 'exemplaires';
    actions += nombre;
  }
  if (deck.jeux.length + actions !== M.REGLES.deck) return 'taille';
  if (deck.energies.length < 1 || deck.energies.length > 3 || new Set(deck.energies).size !== deck.energies.length || deck.energies.some((type) => ![0, 1, 2].includes(type))) return 'energies';
  return '';
}

/** Le deck de la personne, prêt pour le moteur : { cartes, energies }. */
export function deckPourLeMoteur(deck, fiches) {
  return { cartes: deck.jeux.map((id) => fiches.get(id)).filter(Boolean).concat(fichesDesActions(deck.actions)), energies: deck.energies.slice().sort((a, b) => a - b) };
}

/**
 * De quoi lancer un combat de la campagne dans le moteur (voir creerLeDuel) : le deck de la personne, celui d'en
 * face, la graine du hasard, le boss, et le niveau de l'adversaire. Le même départ et les mêmes gestes donnent
 * toujours le même combat.
 */
export function departDUnDuel(combat, deck, fiches, graine) {
  return { deck: deckPourLeMoteur(deck, fiches), adverse: deckAdverse(combat, fiches), graine, boss: combat.boss, niveaux: [2, combat.niveau] };
}

/** Un deck tel qu'on le garde et qu'on l'envoie : des ids, des nombres, rien d'autre. */
export function deckPropre(deck) {
  const actions = {};
  for (const id of ACTIONS_DU_JEU) {
    const nombre = Math.max(0, Math.min(M.REGLES.exemplaires, Math.floor(Number(deck && deck.actions && deck.actions[id]) || 0)));
    if (nombre > 0) actions[id] = nombre;
  }
  return {
    jeux: Array.isArray(deck && deck.jeux) ? Array.from(new Set(deck.jeux.filter((id) => typeof id === 'string'))) : [],
    actions,
    energies: Array.isArray(deck && deck.energies) ? Array.from(new Set(deck.energies.filter((type) => [0, 1, 2].includes(type)))).sort((a, b) => a - b) : [],
  };
}

/**
 * Le deck que le site propose avec les cartes qu'on a : ses jeux les plus rares, d'un type surtout (pour que les
 * énergies suivent), puis des cartes d'action pour finir les vingt. « possedees » : les ids de ses cartes.
 * « combat » : le combat qu'on prépare, s'il y en a un : le type qui bat celui d'en face compte davantage, celui
 * qu'il bat compte moins. Rend un deck ({ jeux, actions, energies }), ou null si on n'a aucune carte de jeu.
 */
export function deckConseille(possedees, fiches, combat = null, regles = REGLES_DE_LA_CAMPAGNE) {
  const miennes = Array.from(possedees || []).map((id) => fiches.get(id)).filter(Boolean)
    .sort((a, b) => b.rarete - a.rarete || a.annee - b.annee || (a.id < b.id ? -1 : 1));
  if (miennes.length === 0) return null;
  const nombre = Math.min(regles.jeuxConseilles, miennes.length);
  // Le type d'en face : celui de son boss, sinon celui du plus grand nombre de ses jeux.
  let enFace = -1;
  if (combat) {
    const adverses = combat.jeux.map((id) => fiches.get(id)).filter(Boolean);
    const comptes = [0, 0, 0];
    for (const fiche of adverses) comptes[fiche.type] += fiche.id === combat.boss ? 3 : 1;
    enFace = [0, 1, 2].sort((a, b) => comptes[b] - comptes[a] || a - b)[0];
  }
  const avantage = (type) => (enFace < 0 ? 4 : M.bat(type, enFace) ? 5 : M.bat(enFace, type) ? 3 : 4);
  // Le type qui a les meilleures cartes : ses « nombre » meilleures cartes, comptées par leur rareté, et pesées
  // par ce qu'il vaut contre le type d'en face.
  const poids = [0, 1, 2].map((type) => avantage(type) * miennes.filter((fiche) => fiche.type === type).slice(0, nombre).reduce((somme, fiche) => somme + 1 + fiche.rarete, 0));
  const principal = [0, 1, 2].sort((a, b) => poids[b] - poids[a] || a - b)[0];
  const duType = miennes.filter((fiche) => fiche.type === principal).slice(0, nombre);
  let jeux = duType;
  const energies = [principal];
  if (jeux.length < nombre) {
    // Pas assez de cartes de ce type : on complète avec le meilleur des deux autres.
    const second = [0, 1, 2].filter((type) => type !== principal).sort((a, b) => poids[b] - poids[a] || a - b)[0];
    const duSecond = miennes.filter((fiche) => fiche.type === second).slice(0, nombre - jeux.length);
    if (duSecond.length > 0) { jeux = jeux.concat(duSecond); energies.push(second); }
    if (jeux.length < nombre) {
      const reste = miennes.filter((fiche) => !jeux.includes(fiche)).slice(0, nombre - jeux.length);
      if (reste.length > 0) { jeux = jeux.concat(reste); energies.push(reste[0].type); }
    }
  }
  const actions = {};
  let places = M.REGLES.deck - jeux.length;
  for (const id of regles.actions.concat(ACTIONS_DU_JEU, ACTIONS_DU_JEU)) {
    if (places === 0) break;
    if ((actions[id] || 0) >= M.REGLES.exemplaires) continue;
    actions[id] = (actions[id] || 0) + 1;
    places -= 1;
  }
  return { jeux: jeux.map((fiche) => fiche.id), actions, energies: Array.from(new Set(energies)).sort((a, b) => a - b) };
}

/** Un deck gardé, remis d'aplomb avec les cartes qu'on a aujourd'hui : les jeux qu'on n'a plus en sortent. */
export function deckRemisAJour(deck, possedees, fiches) {
  const propre = deckPropre(deck);
  propre.jeux = propre.jeux.filter((id) => fiches.has(id) && (!possedees || possedees.has(id)));
  if (propre.energies.length === 0 && propre.jeux.length > 0) propre.energies = [fiches.get(propre.jeux[0]).type];
  return propre;
}

// ---------- Le journal d'un combat : les gestes de la personne, en peu de signes ----------

// Un geste tient en un, deux ou trois signes : sa lettre, puis ses nombres (la place d'une carte de la main, en
// base 36 ; une place du plateau ; un tiret quand une carte d'action n'a pas de cible). Le service des comptes
// garde ce texte avec chaque victoire comptée : avec la graine et les deux decks, il suffit à rejouer le combat.
const LETTRES = { poser: 'p', suite: 's', action: 'a', energie: 'e', retraite: 'r', entrer: 'n', changer: 'h', attaque: 't', commencer: 'c', fin: 'f' };
const GESTES = Object.fromEntries(Object.entries(LETTRES).map(([geste, lettre]) => [lettre, geste]));
const chiffre = (nombre) => (Number.isInteger(nombre) && nombre >= 0 && nombre < 36 ? nombre.toString(36) : '0');

/** Le plus long journal que le service accepte, en signes (le même nombre est écrit dans outils/comptes.sql). */
export const GESTES_MAX = 4000;

/** Les gestes d'un combat (voir jouer dans moteur.js), en texte : « p00cp11e0t0… ». */
export function gestesEnTexte(gestes) {
  return (Array.isArray(gestes) ? gestes : []).map((geste) => {
    const lettre = LETTRES[geste && geste.a];
    if (!lettre) return '';
    if (geste.a === 'poser' || geste.a === 'suite') return lettre + chiffre(geste.main) + chiffre(geste.place);
    if (geste.a === 'action') return lettre + chiffre(geste.main) + (Number.isInteger(geste.cible) ? chiffre(geste.cible) : '-');
    if (geste.a === 'attaque') return lettre + (geste.n === 1 ? '1' : '0');
    if (geste.a === 'commencer' || geste.a === 'fin') return lettre;
    return lettre + chiffre(geste.place);
  }).join('');
}

/** Le chemin inverse : les gestes d'un texte, ou null s'il n'en est pas un. */
export function gestesLus(texte) {
  if (typeof texte !== 'string' || !/^[a-z0-9-]*$/.test(texte)) return null;
  const gestes = [];
  let ou = 0;
  const nombre = () => { const lu = parseInt(texte[ou] || '', 36); ou += 1; return Number.isNaN(lu) ? -1 : lu; };
  while (ou < texte.length) {
    const a = GESTES[texte[ou]];
    ou += 1;
    if (!a) return null;
    if (a === 'poser' || a === 'suite') { const main = nombre(); const place = nombre(); if (main < 0 || place < 0) return null; gestes.push({ a, main, place }); }
    else if (a === 'action') {
      const main = nombre();
      if (main < 0 || ou >= texte.length) return null;
      if (texte[ou] === '-') { ou += 1; gestes.push({ a, main }); } else { const cible = nombre(); if (cible < 0) return null; gestes.push({ a, main, cible }); }
    } else if (a === 'attaque') { const n = nombre(); if (n !== 0 && n !== 1) return null; gestes.push({ a, n }); }
    else if (a === 'commencer' || a === 'fin') gestes.push({ a });
    else { const place = nombre(); if (place < 0) return null; gestes.push({ a, place }); }
  }
  return gestes;
}

/**
 * Rejoue un combat gardé par le service ({ combat, graine, deck, gestes }, « gestes » en texte) avec les cartes du
 * site, pour vérifier après coup qu'une victoire en était bien une. Rend { lisible, fini, gagne, objectifs, tours,
 * points, concedes }. « lisible » est faux si le combat, le deck ou les gestes ne se relisent pas.
 */
export function duelRejoue(campagne, fiches, garde) {
  const combat = garde && campagne.combats.get(garde.combat);
  const gestes = garde ? gestesLus(garde.gestes) : null;
  const deck = garde && estUnObjet(garde.deck) ? deckPropre(garde.deck) : null;
  if (!combat || !gestes || !deck || defautDUnDeck(deck, null, fiches) !== '') return { lisible: false, fini: false, gagne: false, objectifs: 0, tours: 0, points: 0, concedes: 0 };
  const verdict = M.rejouerLeDuel(departDUnDuel(combat, deck, fiches, Math.floor(Number(garde.graine)) || 1), gestes);
  const gagne = verdict.fini && verdict.gagne && verdict.refus === -1;
  return { lisible: true, fini: verdict.fini, gagne, objectifs: gagne ? objectifsAtteints({ gagne: true, concedes: verdict.concedes, tours: verdict.tours }) : 0, tours: verdict.tours, points: verdict.points, concedes: verdict.concedes };
}

// ---------- Ce que le service des comptes sait de la campagne, et ce qu'il répond ----------

/**
 * Ce qu'on donne au service des comptes (voir gestion.regler_la_campagne dans outils/comptes.sql) : de quoi vérifier
 * un deck, l'ordre des combats, et ce qu'une victoire rapporte. Il ne connaît pas les decks d'en face : c'est le
 * navigateur qui joue le combat.
 */
export function reglesPourLeService(campagne, regles = REGLES_DE_LA_CAMPAGNE) {
  return {
    annees: campagne.chapitres.map((chapitre) => chapitre.annee),
    combats: regles.combats,
    victoire: regles.gemmes.victoire.slice(),
    etoile: regles.gemmes.etoile.slice(),
    chapitre: regles.gemmes.chapitre,
    actions: ACTIONS_DU_JEU.slice(),
    exemplaires: M.REGLES.exemplaires,
    deck: M.REGLES.deck,
    duree: regles.duree,
  };
}

/** La marque de ces règles : le service la garde, le site la compare à la sienne (voir empreinte dans js/comptes.js). */
export const marqueDeLaCampagne = (regles) => empreinte(JSON.stringify(regles));

/** Les victoires telles que le service les rend, relues : { id: masque (de 1 à 7) }. Ce qui est illisible est oublié. */
export function victoiresLues(brut) {
  const victoires = {};
  if (!estUnObjet(brut)) return victoires;
  for (const [id, valeur] of Object.entries(brut)) {
    const masque = Math.floor(Number(valeur));
    if (/^\d{4}-\d$/.test(id) && masque >= 1 && masque <= TOUT) victoires[id] = masque;
  }
  return victoires;
}

/** Ce que rend ma_campagne(), relu : { marque, victoires, deck (ou null) }. */
export function campagneLue(brut) {
  const source = estUnObjet(brut) ? brut : {};
  return {
    marque: typeof source.regles === 'string' ? source.regles : '',
    victoires: victoiresLues(source.victoires),
    deck: estUnObjet(source.deck) ? deckPropre(source.deck) : null,
  };
}

/** Ce que rend commencer_un_duel(), relu : { pret: true, graine, jeton } ou { pret: false, refus }. */
export function departLu(brut) {
  const source = estUnObjet(brut) ? brut : {};
  const graine = Math.floor(Number(source.graine));
  if (source.etat === 'pret' && graine >= 1 && graine <= 2147483646 && typeof source.jeton === 'string' && source.jeton !== '') return { pret: true, graine, jeton: source.jeton };
  return { pret: false, refus: typeof source.refus === 'string' && source.refus !== '' ? source.refus : 'inconnu' };
}

/**
 * Ce que rend terminer_un_duel(), relu : { compte: true, objectifs, gemmes, chapitre, total, victoires } pour une
 * victoire comptée ; { compte: false, refus } sinon (« note » : une défaite ou un abandon, simplement noté).
 */
export function finLue(brut) {
  const source = estUnObjet(brut) ? brut : {};
  if (source.etat === 'gagne') {
    return {
      compte: true,
      objectifs: Math.max(1, Math.min(TOUT, Math.floor(Number(source.objectifs)) || 1)),
      gemmes: Math.max(0, Math.floor(Number(source.gemmes)) || 0),
      chapitre: source.chapitre === true,
      total: Math.max(0, Math.floor(Number(source.total)) || 0),
      victoires: victoiresLues(source.victoires),
    };
  }
  if (source.etat === 'note') return { compte: false, refus: 'note' };
  return { compte: false, refus: typeof source.refus === 'string' && source.refus !== '' ? source.refus : 'inconnu' };
}

/** Ce qu'on dit quand le service refuse de lancer ou de compter un combat. */
export function messageDUnRefus(code) {
  const messages = {
    inconnu: "Ce combat n'existe plus. Recharge la page.",
    ferme: "Ce combat n'est pas encore ouvert : gagne d'abord celui d'avant.",
    deck: "Ton deck n'est pas valable : il lui faut vingt cartes, dont un jeu au moins.",
    cartes: "Une carte de ton deck n'est plus dans ta collection. Change ton deck, puis relance le combat.",
    jeton: "Ce combat n'est plus celui que le service attendait. Relance-le.",
    vite: 'Ce combat a fini trop vite pour être compté. Rejoue-le.',
    resultat: "Le service n'a pas pu compter ce combat. Rejoue-le.",
  };
  return messages[code] || messages.resultat;
}

/** Ce qu'on dit d'un deck qui ne va pas (voir defautDUnDeck). */
export function messageDUnDeck(code, manque = 0) {
  if (code === 'taille') return manque > 0 ? `Il manque ${manque} carte${manque > 1 ? 's' : ''}.` : 'Ton deck a trop de cartes.';
  if (code === 'sans-jeu') return 'Il faut au moins un jeu dans ton deck.';
  if (code === 'energies') return "Choisis d'une à trois énergies.";
  if (code === 'carte') return "Une carte de ton deck n'est plus dans ta collection.";
  return code === '' ? '' : "Ton deck n'est pas valable.";
}
