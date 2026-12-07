// GOTY Club : le classeur de la personne, tel que le service des comptes le garde (hors maquette).
//
// Depuis le 4 décembre 2026, ce n'est plus le navigateur qui tire les cartes d'un booster ni qui garde la
// collection : c'est le service des comptes (le point 11 de outils/comptes.sql). Le navigateur demande, le
// service tire, compte les boosters et les gemmes, et garde la collection. Personne ne peut donc se donner une
// carte en changeant ce que son navigateur a enregistré. Il faut un compte pour collectionner.
//
// Ce fichier tient le classeur pour les écrans (js/ecran-cartes.js, js/ecran-collection.js) : il le demande au
// compte, le garde en mémoire tant que la page reste ouverte, et passe les demandes (ouvrir un booster, vendre un
// double). Il ne touche pas à la page, et n'enregistre rien dans le navigateur.
//
// Une exception : l'essai des LR (voir MOT_DES_LR dans js/menu.js). Là, chaque booster est gratuit et contient une
// LR, ce que le service ne donne à personne. Les cartes y sont donc tirées dans le navigateur, comme avant, et ne
// sont gardées nulle part : elles disparaissent quand la page se ferme.

import { classeurLu, classeurVide, exemplairesDe, ouvrirUnBooster, prefereesLues, pretPourUneLR, reglesPourLeService, vendre, vendreLesDoublons } from './cartes.js';
import { empreinte, messageDErreur } from './comptes.js';

/** Si le classeur a été lu il y a moins longtemps que ça, on ne le redemande pas en changeant d'écran. */
const FRAICHEUR = 20000;

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const entier = (valeur) => {
  const nombre = Math.floor(Number(valeur));
  return Number.isFinite(nombre) && nombre > 0 ? nombre : 0;
};

/**
 * La marque d'un jeu de règles (voir reglesPourLeService dans js/cartes.js) : deux jeux de règles différents
 * n'ont, en pratique, jamais la même. Le service garde celle des règles qu'on lui a données, et le site la
 * compare à la sienne : si elles diffèrent, la page est plus vieille (ou plus neuve) que le service.
 */
export function empreinteDesRegles(regles) {
  return empreinte(JSON.stringify(regles));
}

/**
 * Ce qu'on dit quand le service des comptes n'a pas fait ce qu'on lui demandait pour les cartes : il ne répond
 * pas, la connexion a expiré, le compte n'existe plus, la page est trop vieille. « code » : le nom de la panne
 * (voir messageDErreur dans js/comptes.js).
 */
export function messageDesCartes(code) {
  if (code === 'refus') return 'Le service a refusé cette demande. Recharge la page, puis réessaie.';
  if (code === 'ferme') return "Ce booster n'est pas encore disponible.";
  return messageDErreur(code);
}

/** Un mot tiré au sort, pour reconnaître une demande si elle doit être redite (voir « ouvrir », plus bas). */
function motAuHasard() {
  const octets = new Uint8Array(12);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') globalThis.crypto.getRandomValues(octets);
  else for (let rang = 0; rang < octets.length; rang += 1) octets[rang] = Math.floor(Math.random() * 256);
  return Array.from(octets, (octet) => octet.toString(16).padStart(2, '0')).join('');
}

/**
 * Prépare le classeur de la personne.
 * - compte     : son compte (voir creerCompte dans js/compte.js) ;
 * - serie      : les cartes du site (voir creerLaSerie dans js/cartes.js) ;
 * - boosters   : les boosters du site (voir boostersDe) ;
 * - essaiDesLR : vrai sur un appareil entré par le lien de l'essai des LR : les cartes sont tirées ici, pour voir ;
 * - horloge, hasard, mot : l'heure, le hasard de l'essai des LR, et le mot d'une demande, remplaçables pour les essais.
 *
 * etat() rend { essai, statut, classeur, erreur, decale, occupe } :
 * - statut   : 'sans-compte' (personne n'est connecté : pas de collection), 'attente' (on attend la première
 *              réponse du service), 'pret', ou 'panne' (le service n'a pas répondu) ;
 * - classeur : ce que la personne possède (voir js/cartes.js). Vide tant que le statut n'est pas 'pret' ;
 * - erreur   : le nom de la dernière panne (voir messageDErreur dans js/comptes.js), ou une chaîne vide ;
 * - decale   : vrai si le service n'a pas les mêmes cartes que cette page (elle est restée ouverte pendant une
 *              mise à jour du site : il faut la recharger) ;
 * - occupe   : vrai pendant qu'une demande est en route.
 * preferees() rend les cartes que la personne montre sur son profil, dans l'ordre (la première au centre de
 * l'éventail), ou null tant qu'on ne les a pas lues : lireLesPreferees() les demande (voir le point 12 de
 * outils/comptes.sql).
 */
export function creerClasseur({ compte, serie, boosters, essaiDesLR = false, horloge = () => Date.now(), hasard = Math.random, mot = motAuHasard }) {
  const bacASable = essaiDesLR === true;
  let marque = '';
  try {
    marque = empreinteDesRegles(reglesPourLeService(serie, boosters));
  } catch {
    marque = ''; // un booster que le service ne connaît pas : on ne compare pas
  }
  let classeur = classeurVide(horloge());
  let statut = bacASable ? 'pret' : 'sans-compte';
  let erreur = '';
  let decale = false;
  let occupe = false;
  let qui = ''; // le pseudo du compte dont on tient le classeur, en minuscules ; vide si personne n'est connecté
  let regarde = false; // vrai tant qu'un écran des cartes est affiché
  let lecture = null; // la lecture du classeur en cours, s'il y en a une
  let derniereLecture = 0;
  let preferees = null; // les cartes qu'elle montre sur son profil (voir « preferees », plus haut)
  let lectureDesPreferees = null; // leur lecture en cours, s'il y en a une
  let choix = false; // vrai pendant qu'un choix de cartes à montrer est en route
  let enSuspens = null; // une ouverture dont la réponse n'est jamais arrivée : { booster, avecDesGemmes, mot }
  const ecouteurs = new Set();

  function etat() {
    // Dans l'essai des LR, le stock est toujours plein et le prochain booster contient toujours une LR.
    return { essai: bacASable, statut, classeur: bacASable ? pretPourUneLR(classeur, horloge()) : classeur, erreur, decale, occupe };
  }

  function prevenir() {
    const instantane = etat();
    for (const ecouteur of ecouteurs) ecouteur(instantane);
  }

  /** Le pseudo de la personne connectée, en minuscules, ou une chaîne vide. */
  function connecte() {
    const etatDuCompte = compte.etat();
    return etatDuCompte.ouvert && etatDuCompte.connecte ? String(etatDuCompte.pseudo).toLowerCase() : '';
  }

  /** Quelqu'un s'est connecté, ou déconnecté : le classeur d'avant n'est plus le bon. */
  function suivreLeCompte() {
    if (bacASable) return;
    const pseudo = connecte();
    if (pseudo === qui) return;
    qui = pseudo;
    classeur = classeurVide(horloge());
    statut = pseudo === '' ? 'sans-compte' : 'attente';
    erreur = '';
    decale = false;
    lecture = null;
    derniereLecture = 0;
    enSuspens = null;
    preferees = null;
    lectureDesPreferees = null;
    prevenir();
    if (pseudo !== '' && regarde) actualiser();
  }

  /** Garde le classeur que le service vient de rendre. Rend false si ce n'en est pas un. */
  function recevoir(donnees) {
    const lu = classeurLu(donnees, horloge());
    if (!lu) return false;
    classeur = lu;
    derniereLecture = horloge();
    decale = marque !== '' && typeof donnees.regles === 'string' && donnees.regles !== marque;
    return true;
  }

  /** Demande le classeur au service. Une seule lecture à la fois. Rend une promesse : true si le classeur est arrivé. */
  function actualiser() {
    if (bacASable) return Promise.resolve(true);
    suivreLeCompte();
    if (qui === '') return Promise.resolve(false);
    if (lecture) return lecture;
    const pour = qui;
    const cette = (async () => {
      const reponse = await compte.lireMonClasseur();
      if (lecture === cette) lecture = null;
      if (pour !== qui) return false; // quelqu'un d'autre s'est connecté entre-temps
      if (!reponse.ok || !recevoir(reponse.classeur)) {
        erreur = reponse.ok ? 'panne' : reponse.erreur;
        // Si on avait déjà son classeur, on le garde à l'écran : seule la panne se dit.
        if (statut !== 'pret') statut = 'panne';
        prevenir();
        return false;
      }
      statut = 'pret';
      erreur = '';
      prevenir();
      return true;
    })();
    lecture = cette;
    return cette;
  }

  /**
   * Demande au service les cartes que la personne montre sur son profil. Une seule lecture à la fois. Rend une
   * promesse : true si elles sont arrivées. Si le service ne les rend pas, elles restent inconnues (null).
   */
  function lireLesPreferees() {
    if (bacASable) return Promise.resolve(false);
    suivreLeCompte();
    if (qui === '') return Promise.resolve(false);
    if (lectureDesPreferees) return lectureDesPreferees;
    const pour = qui;
    const cette = (async () => {
      const reponse = await compte.lireMesCartesPreferees();
      if (lectureDesPreferees === cette) lectureDesPreferees = null;
      if (pour !== qui) return false;
      const lues = reponse.ok ? prefereesLues(reponse.preferees, serie) : null;
      if (!lues) return false;
      preferees = lues;
      prevenir();
      return true;
    })();
    lectureDesPreferees = cette;
    return cette;
  }

  /**
   * Choisit les cartes que la personne montre sur son profil (cinq au plus, parmi les siennes ; la première au
   * centre de l'éventail) : { ok: true } ou { ok: false, erreur }. 'occupe' : un choix est déjà en route.
   */
  async function choisirLesPreferees(cartes) {
    if (bacASable) return { ok: false, erreur: 'sans-compte' };
    if (choix) return { ok: false, erreur: 'occupe' };
    suivreLeCompte();
    if (qui === '') return { ok: false, erreur: 'sans-compte' };
    const pour = qui;
    choix = true;
    const reponse = await compte.choisirMesCartesPreferees(cartes);
    choix = false;
    if (pour !== qui) return { ok: false, erreur: 'session' };
    const lues = reponse.ok ? prefereesLues(reponse.preferees, serie) : null;
    if (!lues) return { ok: false, erreur: reponse.ok ? 'panne' : reponse.erreur };
    preferees = lues;
    prevenir();
    return { ok: true };
  }

  /**
   * Un écran des cartes s'affiche (true) ou se referme (false). Tant qu'il y en a un, le classeur est demandé au
   * service, puis redemandé quand la personne se connecte ou revient sur la page.
   */
  function regarder(oui) {
    regarde = oui === true;
    if (!regarde || bacASable) return;
    suivreLeCompte();
    if (qui !== '' && (statut !== 'pret' || horloge() - derniereLecture >= FRAICHEUR)) actualiser();
  }

  /** La page revient à l'écran : un autre appareil a peut-être ouvert des boosters. */
  function revenir() {
    if (regarde && !bacASable && qui !== '' && horloge() - derniereLecture >= FRAICHEUR) actualiser();
  }

  /** Ce qu'on répond quand on ne peut rien demander au service. */
  function empechement() {
    if (occupe) return { ok: false, erreur: 'occupe' };
    suivreLeCompte();
    if (qui === '') return { ok: false, erreur: 'sans-compte' };
    if (statut !== 'pret') return { ok: false, erreur: erreur || 'panne' };
    return null;
  }

  /**
   * Ouvre un booster : { ok: true, cartes, moyen }, où « cartes » sont les cinq cartes tirées, de la moins rare à
   * la plus rare ([{ carte, nouvelle, exemplaires }], ce que la scène d'ouverture attend) et « moyen » ce qu'il a
   * coûté ('stock' ou 'gemmes'). Ou { ok: false, erreur } : 'rien' s'il n'y a ni booster gratuit ni de quoi en
   * acheter un (« avecDesGemmes » : la personne a demandé à payer en gemmes), 'sans-compte', ou le nom d'une panne.
   * Les cartes sont à elle dès que le service a répondu, avant même d'être retournées.
   * Si la réponse se perd en route, on ne sait pas si le booster a été ouvert : la demande suivante porte le même
   * mot, et le service rend alors le même booster au lieu d'en ouvrir un second.
   */
  async function ouvrir(booster, avecDesGemmes = false) {
    // Un booster fermé pour l'instant (voir BOOSTERS_FERMES dans js/cartes.js) : le site ne le demande pas.
    if (booster.ferme) return { ok: false, erreur: 'ferme' };
    if (bacASable) {
      if (occupe) return { ok: false, erreur: 'occupe' };
      // Dans l'essai des LR, chaque booster en contient une : on lui donne un seuil d'un booster, quoi qu'en disent ses règles.
      const resultat = ouvrirUnBooster(pretPourUneLR(classeur, horloge()), booster.pioche, horloge(), hasard, { ...booster, garantie: 1 });
      if (!resultat) return { ok: false, erreur: 'rien' };
      classeur = resultat.classeur;
      prevenir();
      return { ok: true, cartes: resultat.cartes, moyen: resultat.moyen };
    }
    const obstacle = empechement();
    if (obstacle) return obstacle;
    const payant = avecDesGemmes === true;
    if (!enSuspens || enSuspens.booster !== booster.id || enSuspens.avecDesGemmes !== payant) enSuspens = { booster: booster.id, avecDesGemmes: payant, mot: mot() };
    const demande = enSuspens;
    const pour = qui;
    occupe = true;
    prevenir();
    const reponse = await compte.ouvrirUnBooster(demande.booster, demande.avecDesGemmes, demande.mot);
    occupe = false;
    if (pour !== qui) return { ok: false, erreur: 'session' };
    if (!reponse.ok) {
      // Sans réponse du service, on garde le mot de la demande pour la redire. Un refus, lui, est une réponse.
      if (reponse.erreur !== 'panne' && reponse.erreur !== 'trop-d-essais' && enSuspens === demande) enSuspens = null;
      erreur = reponse.erreur;
      prevenir();
      return { ok: false, erreur: reponse.erreur };
    }
    if (enSuspens === demande) enSuspens = null;
    const resultat = reponse.resultat;
    if (!recevoir(resultat.classeur)) {
      erreur = 'panne';
      prevenir();
      return { ok: false, erreur: 'panne' };
    }
    erreur = '';
    if (resultat.ouvert !== true || !Array.isArray(resultat.cartes)) {
      prevenir();
      return { ok: false, erreur: 'rien' };
    }
    const cartes = [];
    for (const une of resultat.cartes) {
      const carte = estUnObjet(une) ? serie.parId.get(une.id) : null;
      // Une carte que cette page ne connaît pas : le site a changé depuis qu'elle est ouverte.
      if (!carte) decale = true;
      else cartes.push({ carte, nouvelle: une.nouvelle === true, exemplaires: Math.max(1, entier(une.exemplaires)) });
    }
    prevenir();
    if (cartes.length === 0) return { ok: false, erreur: 'ancien' };
    return { ok: true, cartes, moyen: resultat.moyen === 'gemmes' ? 'gemmes' : 'stock' };
  }

  /** Une vente demandée au service : rend { ok: true, vendus, gemmes } ou { ok: false, erreur }. */
  async function demanderUneVente(demander) {
    const obstacle = empechement();
    if (obstacle) return obstacle;
    const pour = qui;
    occupe = true;
    prevenir();
    const reponse = await demander();
    occupe = false;
    if (pour !== qui) return { ok: false, erreur: 'session' };
    if (!reponse.ok || !recevoir(reponse.resultat.classeur)) {
      erreur = reponse.ok ? 'panne' : reponse.erreur;
      prevenir();
      return { ok: false, erreur };
    }
    erreur = '';
    prevenir();
    return { ok: true, vendus: entier(reponse.resultat.vendus), gemmes: entier(reponse.resultat.gemmes) };
  }

  /**
   * Revend des doubles d'une carte contre leur valeur en gemmes : { ok: true, vendus, gemmes }, le nombre
   * d'exemplaires vendus et ce qu'ils ont rapporté. On garde toujours un exemplaire.
   */
  async function vendreDesDoubles(id, nombre = 1) {
    if (bacASable) {
      const apres = vendre(serie, classeur, id, nombre);
      const vendus = exemplairesDe(classeur, id) - exemplairesDe(apres, id);
      const gemmes = apres.gemmes - classeur.gemmes;
      classeur = apres;
      if (vendus > 0) prevenir();
      return { ok: true, vendus, gemmes };
    }
    return demanderUneVente(() => compte.vendreDesDoubles(id, nombre));
  }

  /** Revend d'un coup tous les doubles : { ok: true, vendus, gemmes }. */
  async function vendreLesDoubles() {
    if (bacASable) {
      const vente = vendreLesDoublons(serie, classeur);
      classeur = vente.classeur;
      if (vente.vendues > 0) prevenir();
      return { ok: true, vendus: vente.vendues, gemmes: vente.gemmes };
    }
    return demanderUneVente(() => compte.vendreMesDoubles());
  }

  if (!bacASable) {
    compte.ecouter(suivreLeCompte);
    suivreLeCompte();
  }

  return {
    etat,
    /** Appelle « ecouteur » à chaque changement du classeur ou de son statut. Rend de quoi arrêter. */
    ecouter(ecouteur) {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
    regarder,
    revenir,
    actualiser,
    ouvrir,
    vendreDesDoubles,
    vendreLesDoubles,
    /** Les cartes que la personne montre sur son profil, ou null tant qu'on ne les a pas lues. */
    preferees() {
      return bacASable || preferees === null ? null : preferees.slice();
    },
    lireLesPreferees,
    choisirLesPreferees,
  };
}
