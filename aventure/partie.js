// Goaty Games : la partie de la personne dans l'aventure (hors maquette).
//
// L'aventure est un jeu de cartes contre l'ordinateur (voir moteur.js et campagne.js). C'est le navigateur qui joue
// un combat ; le service des comptes, lui, garde où en est la personne : ses victoires, ses étoiles, son deck, et
// ses cartes (son classeur). Avant un combat, on lui demande de le lancer : il vérifie le deck, et rend la graine
// du hasard et un jeton. À la fin, on lui dit comment le combat a fini : il compte la victoire, une seule fois, et
// donne ce qu'elle rapporte (le point 19 de outils/comptes.sql).
//
// Ce fichier tient tout cela pour la page (scene.js). Il ne touche pas à la page et n'enregistre rien dans le
// navigateur. Deux façons de le créer : creerPartie, avec le compte de la personne ; creerPartieDEssai, sans
// service, pour essayer le jeu là où le site est fabriqué (tout y est ouvert, rien n'y est gardé).

import { classeurLu } from '../js/cartes.js';
import {
  campagneLue,
  combatOuvert,
  defautDUnDeck,
  departLu,
  deckPropre,
  deckRemisAJour,
  finLue,
  gainDUneVictoire,
  gestesEnTexte,
  marqueDeLaCampagne,
  reglesPourLeService,
} from './campagne.js';

/** Si la partie a été lue il y a moins longtemps que ça, on ne la redemande pas quand la page revient à l'écran. */
const FRAICHEUR = 20000;

/** La plus grande graine que le moteur accepte (voir creerLeDuel dans moteur.js). */
const GRAINE_MAX = 2147483646;

/** Ce qu'on envoie au service à la fin d'un combat : rien de plus que ce qu'il attend. */
function resultatPourLeService(bilan) {
  if (!bilan || bilan.gagne !== true) return { gagne: false };
  return { gagne: true, objectifs: bilan.objectifs, gestes: typeof bilan.gestes === 'string' ? bilan.gestes : gestesEnTexte(bilan.gestes) };
}

/**
 * Prépare la partie de la personne, tenue par le service des comptes.
 * - compte   : son compte (voir creerCompte dans js/compte.js) ;
 * - campagne : la campagne du site (voir campagneDe dans campagne.js) ; fiches : les cartes telles qu'elles se battent ;
 * - horloge  : l'heure, remplaçable pour les essais.
 *
 * etat() rend { statut, essai, pseudo, victoires, deck, possedees, gemmes, erreur, decale, occupe } :
 * - statut    : 'sans-compte' (personne n'est connecté), 'attente' (on attend la première réponse du service),
 *               'pret', ou 'panne' (le service n'a pas répondu) ;
 * - victoires : pour chaque combat gagné, le masque de ses objectifs atteints ({ "1995-1": 7 }) ;
 * - deck      : son deck ({ jeux, actions, energies }), ou null si elle n'en a pas encore ;
 * - possedees : les cartes qu'elle a (un Set d'identifiants) ; gemmes : ses gemmes ;
 * - erreur    : le nom de la dernière panne (voir messageDErreur dans js/comptes.js), ou une chaîne vide ;
 * - decale    : vrai si le service n'a pas la même campagne que cette page (elle est restée ouverte pendant une
 *               mise à jour du site : il faut la recharger) ;
 * - occupe    : vrai pendant qu'une demande est en route.
 */
export function creerPartie({ compte, campagne, fiches, horloge = () => Date.now() }) {
  const marque = marqueDeLaCampagne(reglesPourLeService(campagne));
  let statut = 'sans-compte';
  let victoires = {};
  let deck = null;
  let possedees = new Set();
  let gemmes = 0;
  let erreur = '';
  let decale = false;
  let occupe = false;
  let qui = ''; // le pseudo du compte dont on tient la partie, en minuscules ; vide si personne n'est connecté
  let pseudo = '';
  let lecture = null; // la lecture en cours, s'il y en a une
  let derniereLecture = 0;
  const ecouteurs = new Set();

  function etat() {
    return { statut, essai: false, pseudo, victoires: { ...victoires }, deck: deck ? deckPropre(deck) : null, possedees: new Set(possedees), gemmes, erreur, decale, occupe };
  }

  function prevenir() {
    const instantane = etat();
    for (const ecouteur of ecouteurs) ecouteur(instantane);
  }

  /** Quelqu'un s'est connecté, ou déconnecté : la partie d'avant n'est plus la bonne. Rend vrai si ça a changé. */
  function suivreLeCompte() {
    const etatDuCompte = compte.etat();
    const connecte = etatDuCompte.ouvert && etatDuCompte.connecte ? String(etatDuCompte.pseudo).toLowerCase() : '';
    if (connecte === qui) return false;
    qui = connecte;
    pseudo = connecte === '' ? '' : String(etatDuCompte.pseudo);
    victoires = {};
    deck = null;
    possedees = new Set();
    gemmes = 0;
    statut = connecte === '' ? 'sans-compte' : 'attente';
    erreur = '';
    decale = false;
    occupe = false;
    lecture = null;
    derniereLecture = 0;
    prevenir();
    return true;
  }

  /** Garde le classeur que le service vient de rendre : ses cartes (celles que le jeu connaît) et ses gemmes. */
  function recevoirLeClasseur(brut) {
    const lu = classeurLu(brut, horloge());
    if (!lu) return false;
    possedees = new Set(Object.keys(lu.possedees).filter((id) => lu.possedees[id] >= 1 && fiches.has(id)));
    gemmes = Math.max(0, Math.floor(Number(lu.gemmes)) || 0);
    return true;
  }

  /** Demande la partie au service : la campagne, puis le classeur. Une seule lecture à la fois. Rend une promesse : true si tout est arrivé. */
  function actualiser() {
    suivreLeCompte();
    if (qui === '') return Promise.resolve(false);
    if (lecture) return lecture;
    const pour = qui;
    const rater = (code) => {
      erreur = code;
      // Si on avait déjà sa partie, on la garde à l'écran : seule la panne se dit.
      if (statut !== 'pret') statut = 'panne';
      prevenir();
      return false;
    };
    const cette = (async () => {
      const reponse = await compte.lireMaCampagne();
      if (pour !== qui) return false; // quelqu'un d'autre s'est connecté entre-temps
      if (!reponse.ok) return rater(reponse.erreur);
      const lue = campagneLue(reponse.campagne);
      const sonClasseur = await compte.lireMonClasseur();
      if (pour !== qui) return false;
      if (!sonClasseur.ok) return rater(sonClasseur.erreur);
      if (!recevoirLeClasseur(sonClasseur.classeur)) return rater('panne');
      victoires = lue.victoires;
      // Son deck, remis d'aplomb avec les cartes qu'elle a aujourd'hui. Celui qu'elle compose dans cette page passe
      // avant celui du service, qui date de son dernier combat lancé.
      if (!deck && lue.deck) deck = deckRemisAJour(lue.deck, possedees, fiches);
      decale = lue.marque !== '' && lue.marque !== marque;
      derniereLecture = horloge();
      statut = 'pret';
      erreur = '';
      prevenir();
      return true;
    })();
    lecture = cette;
    cette.then(() => { if (lecture === cette) lecture = null; }, () => { if (lecture === cette) lecture = null; });
    return cette;
  }

  /** La page revient à l'écran : un autre appareil a peut-être joué, ou ouvert des boosters. */
  function revenir() {
    if (suivreLeCompte()) return actualiser();
    if (qui !== '' && !occupe && horloge() - derniereLecture >= FRAICHEUR) return actualiser();
    return Promise.resolve(false);
  }

  /**
   * Lance un combat avec ce deck. Rend { ok: true, graine, jeton } ; ou { ok: false, refus } si le service refuse
   * (voir messageDUnRefus dans campagne.js) ; ou { ok: false, erreur } s'il n'a pas répondu (voir messageDErreur
   * dans js/comptes.js).
   */
  async function commencer(combat, leDeck) {
    if (occupe) return { ok: false, erreur: 'occupe' };
    suivreLeCompte();
    if (qui === '') return { ok: false, erreur: 'session' };
    const propre = deckPropre(leDeck);
    const pour = qui;
    occupe = true;
    prevenir();
    const reponse = await compte.commencerUnDuel(combat, propre);
    if (pour !== qui) return { ok: false, erreur: 'session' };
    occupe = false;
    if (!reponse.ok) {
      erreur = reponse.erreur;
      prevenir();
      return { ok: false, erreur: reponse.erreur };
    }
    erreur = '';
    const depart = departLu(reponse.reponse);
    if (depart.pret) deck = propre;
    prevenir();
    return depart.pret ? { ok: true, graine: depart.graine, jeton: depart.jeton } : { ok: false, refus: depart.refus };
  }

  /**
   * Dit au service comment le combat lancé a fini. « bilan » : { gagne, objectifs, gestes } (les gestes de la
   * personne, tels que le moteur les a joués). Rend { ok: true, fin }, où « fin » dit ce que le service en a fait
   * (voir finLue dans campagne.js : la victoire comptée, avec ses gemmes, ou son refus) ; ou { ok: false, erreur }
   * s'il n'a pas répondu : la même fin peut alors être renvoyée, elle ne sera jamais comptée deux fois.
   */
  async function terminer(jeton, bilan) {
    if (occupe) return { ok: false, erreur: 'occupe' };
    suivreLeCompte();
    if (qui === '') return { ok: false, erreur: 'session' };
    const pour = qui;
    occupe = true;
    prevenir();
    const reponse = await compte.terminerUnDuel(jeton, resultatPourLeService(bilan));
    if (pour !== qui) return { ok: false, erreur: 'session' };
    occupe = false;
    if (!reponse.ok) {
      erreur = reponse.erreur;
      prevenir();
      return { ok: false, erreur: reponse.erreur };
    }
    erreur = '';
    const fin = finLue(reponse.reponse);
    if (fin.compte) {
      victoires = fin.victoires;
      gemmes = fin.total;
    }
    prevenir();
    return { ok: true, fin };
  }

  compte.ecouter(() => {
    if (suivreLeCompte() && qui !== '') actualiser();
  });
  suivreLeCompte();

  return {
    etat,
    /** Appelle « ecouteur » à chaque changement de la partie ou de son statut. Rend de quoi arrêter. */
    ecouter(ecouteur) {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
    actualiser,
    revenir,
    commencer,
    terminer,
    /** Vrai si ce combat est ouvert pour la personne (voir combatOuvert dans campagne.js). */
    ouvert(combat) {
      return statut === 'pret' && combatOuvert(campagne, victoires, combat);
    },
    /** Retient le deck qu'elle compose, tant que la page reste ouverte : le service le gardera au prochain combat lancé. */
    retenirLeDeck(leDeck) {
      deck = deckPropre(leDeck);
    },
  };
}

/**
 * La même chose sans service, pour essayer le jeu : une collection donnée (« collection » : des identifiants de
 * cartes), tous les combats ouverts, les victoires et les gemmes gardées en mémoire seulement. « hasard » : d'où
 * vient la graine d'un combat ; « graine » : une graine imposée (pour rejouer le même combat).
 */
export function creerPartieDEssai({ campagne, fiches, collection = [], deck = null, hasard = Math.random, graine = 0 }) {
  const possedees = new Set(Array.from(collection).filter((id) => fiches.has(id)));
  let victoires = {};
  let leDeck = deck ? deckRemisAJour(deck, possedees, fiches) : null;
  let gemmes = 0;
  let numero = 0;
  let enCours = null; // { jeton, combat }
  const ecouteurs = new Set();

  function etat() {
    return { statut: 'pret', essai: true, pseudo: '', victoires: { ...victoires }, deck: leDeck ? deckPropre(leDeck) : null, possedees: new Set(possedees), gemmes, erreur: '', decale: false, occupe: false };
  }

  function prevenir() {
    const instantane = etat();
    for (const ecouteur of ecouteurs) ecouteur(instantane);
  }

  return {
    etat,
    ecouter(ecouteur) {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
    actualiser: () => Promise.resolve(true),
    revenir: () => Promise.resolve(false),
    async commencer(combat, deckChoisi) {
      if (!campagne.combats.has(combat)) return { ok: false, refus: 'inconnu' };
      const propre = deckPropre(deckChoisi);
      const defaut = defautDUnDeck(propre, possedees, fiches);
      if (defaut !== '') return { ok: false, refus: defaut === 'carte' ? 'cartes' : 'deck' };
      leDeck = propre;
      numero += 1;
      enCours = { jeton: `essai-${numero}`, combat };
      prevenir();
      return { ok: true, graine: graine >= 1 ? Math.min(GRAINE_MAX, Math.floor(graine)) : 1 + Math.floor(hasard() * GRAINE_MAX), jeton: enCours.jeton };
    },
    async terminer(jeton, bilan) {
      if (!enCours || enCours.jeton !== jeton) return { ok: true, fin: { compte: false, refus: 'jeton' } };
      const { combat } = enCours;
      enCours = null;
      if (!bilan || bilan.gagne !== true) return { ok: true, fin: { compte: false, refus: 'note' } };
      const objectifs = [1, 3, 5, 7].includes(bilan.objectifs) ? bilan.objectifs : 1;
      const gain = gainDUneVictoire(campagne, victoires, combat, objectifs);
      victoires = gain.victoires;
      gemmes += gain.gemmes;
      prevenir();
      return { ok: true, fin: { compte: true, objectifs, gemmes: gain.gemmes, chapitre: gain.chapitre, total: gemmes, victoires: { ...victoires } } };
    },
    /** Dans l'essai, tout est ouvert. */
    ouvert(combat) {
      return campagne.combats.has(combat);
    },
    retenirLeDeck(deckChoisi) {
      leDeck = deckPropre(deckChoisi);
    },
  };
}
