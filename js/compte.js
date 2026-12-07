// GOTY Club : le compte de la personne (hors maquette).
// Il tient la connexion, et garde d'accord les deux sauvegardes de l'appareil (la liste, les tournois) et celles
// du compte. Il passe aussi au service les demandes qui ne valent que pour la personne connectée : ses avis, sa
// présentation, ses cartes, ses amis. Il ne touche pas à la page : son écran est dans js/ecran-compte.js. Les règles
// sont dans js/comptes.js (voir quoiFaire), les demandes au service dans js/nuage.js.
//
// Comment les sauvegardes voyagent. Le site continue d'enregistrer dans le navigateur, comme toujours : le
// compte n'y change rien, et le site marche sans réseau. À chaque changement, la sauvegarde qui a changé part
// vers le compte, deux secondes plus tard. À chaque ouverture du site, et quand la page revient à l'écran, on
// regarde si le compte a du nouveau (un autre appareil) : si oui, on le reçoit. À la première connexion sur un
// appareil qui a déjà des choses, si le compte en a d'autres, c'est la personne qui dit lesquelles garder.

import {
  SAUVEGARDES,
  aRenouveler,
  compteVide,
  contactNet,
  depuisSauvegardeDuCompte,
  empreinte,
  motDePasseProvisoire,
  pourSauvegardeDuCompte,
  quoiFaire,
  resumeDesSauvegardes,
  sauvegardeVide,
} from './comptes.js';
import { mesAmisLus, reponseDAmiLue } from './amis.js';
import { mesEchangesLus, reponseDEchangeLue } from './echanges.js';
import { memePresentation, presentationLue } from './presentation.js';

/** Le nom sous lequel la connexion est rangée dans le navigateur. */
export const CLE_DU_COMPTE = 'goty-club.compte';

/** Ce qu'on ajoute au nom d'une sauvegarde pour garder la copie de ce que l'appareil avait avant de recevoir celle du compte. */
export const SUFFIXE_DE_LA_COPIE = '.avant-compte';

/** Après un changement, on attend ce temps avant d'envoyer : plusieurs choix de suite partent en une fois. */
const ATTENTE_AVANT_L_ENVOI = 2000;
/** Après une panne, on réessaie au bout de ce temps. */
const ATTENTE_APRES_UNE_PANNE = 30000;
/** Quand la page revient à l'écran, on ne retourne pas voir le compte s'il a été vu il y a moins longtemps que ça. */
const PAUSE_ENTRE_DEUX_VISITES = 20000;

/**
 * Prépare le compte.
 * - nuage        : de quoi parler au service (voir creerNuage dans js/nuage.js) ;
 * - stockage     : le stockage du navigateur, ou null s'il est interdit ;
 * - cles         : le nom de chaque sauvegarde dans le navigateur, { liste, goat } ;
 * - ouvert       : faux tant que les comptes ne sont pas ouverts ici : rien n'est alors demandé à personne ;
 * - versions     : le numéro de version que ce site sait lire pour chaque sauvegarde, { liste, goat }.
 *                  Une sauvegarde du compte écrite par un site plus récent (une page restée ouverte pendant
 *                  une mise à jour) n'est ni reçue ni remplacée : on demande de recharger la page ;
 * - horloge, plusTard, annuler : l'heure et les minuteries, remplaçables pour les essais ;
 * - surReception : appelée quand des sauvegardes du compte viennent d'être écrites dans le navigateur, avec
 *                  leurs noms : c'est au site de les relire et de se réafficher.
 */
export function creerCompte({
  nuage,
  stockage,
  cles,
  ouvert = true,
  versions = {},
  horloge = () => Date.now(),
  plusTard = (fonction, delai) => setTimeout(fonction, delai),
  annuler = (minuteur) => clearTimeout(minuteur),
  surReception = () => {},
}) {
  const actif = Boolean(ouvert && stockage && nuage);
  let compte = actif ? lire() : compteVide();
  let synchro = 'repos'; // 'repos' : rien en cours ; 'en-cours' ; 'panne' : le dernier essai a raté
  let panne = ''; // le nom de la dernière panne (voir messageDErreur dans js/comptes.js), ou une chaîne vide
  let conflit = null; // { noms, appareil, compte } : des sauvegardes qui attendent que la personne choisisse
  let choix = {}; // ce qu'elle a choisi pour chacune : 'compte' ou 'appareil'
  let travail = null; // la visite au compte en cours, s'il y en a une
  let aRefaire = false; // vrai si une autre visite a été demandée pendant celle-là
  let minuteur = null;
  let derniereVisite = 0;
  // Ce que le compte a dit de la présentation de la personne (sa photo, son statut… : voir js/presentation.js),
  // et de quel compte il s'agit. Gardé en mémoire seulement : après un rechargement de la page, on le redemande.
  let presentation = null;
  let presentationDe = '';
  // Ses amis, et les demandes qui attendent (voir mesAmisLus dans js/amis.js), pour quel compte, et quand on les a
  // demandés. En mémoire seulement, eux aussi.
  let amis = null;
  let amisDe = '';
  let amisLusLe = 0;
  // Ses propositions d'échange (voir mesEchangesLus dans js/echanges.js), pour quel compte, et quand on les a lues.
  let echanges = null;
  let echangesDe = '';
  let echangesLusLe = 0;
  const ecouteurs = new Set();

  // ---------- Ce que le navigateur retient ----------

  function lire() {
    try {
      const texte = stockage.getItem(CLE_DU_COMPTE);
      return texte === null ? compteVide() : depuisSauvegardeDuCompte(JSON.parse(texte));
    } catch {
      return compteVide();
    }
  }

  /**
   * Change ce que le navigateur retient du compte. On relit toujours avant d'écrire : un autre onglet a pu
   * renouveler la connexion entre-temps, et il ne faut pas lui remettre l'ancienne.
   */
  function changer(modification) {
    compte = lire();
    modification(compte);
    try {
      stockage.setItem(CLE_DU_COMPTE, JSON.stringify(pourSauvegardeDuCompte(compte)));
      return true;
    } catch {
      return false;
    }
  }

  function etat() {
    return {
      ouvert: actif,
      connecte: Boolean(compte.connexion),
      pseudo: compte.connexion ? compte.connexion.pseudo : '',
      // Vrai tant que la personne garde le mot de passe provisoire avec lequel elle s'est connectée.
      provisoire: Boolean(compte.connexion && compte.provisoire),
      // Ce qu'elle a mis sur son profil (sa photo, son statut… : voir js/presentation.js), ou null tant qu'on
      // ne l'a pas demandé au compte.
      presentation: presentationConnue(),
      // Ses amis, et les demandes d'amis qui attendent (voir mesAmisLus dans js/amis.js), ou null tant qu'on ne
      // les a pas demandés au compte.
      amis: amisConnus(),
      // Ses propositions d'échange, reçues et envoyées (voir mesEchangesLus dans js/echanges.js), ou null tant qu'on
      // ne les a pas demandées au compte.
      echanges: echangesConnus(),
      synchro,
      panne,
      conflit,
    };
  }

  function prevenir() {
    const instantane = etat();
    for (const ecouteur of ecouteurs) ecouteur(instantane);
  }

  function marquer(nouvelEtat, nouvellePanne = '') {
    if (synchro === nouvelEtat && panne === nouvellePanne) return;
    synchro = nouvelEtat;
    panne = nouvellePanne;
    prevenir();
  }

  function programmer(delai) {
    annuler(minuteur);
    minuteur = plusTard(() => {
      minuteur = null;
      return synchroniser();
    }, delai);
  }

  /** La connexion n'est plus bonne (expirée pour de bon, ou compte supprimé ailleurs) : l'appareil se déconnecte. */
  function perdreLaConnexion(raison) {
    annuler(minuteur);
    minuteur = null;
    changer((c) => {
      c.connexion = null;
      c.provisoire = false;
      if (raison === 'disparu') c.memoire = null;
    });
    conflit = null;
    choix = {};
    synchro = 'repos';
    panne = raison;
    prevenir();
  }

  // ---------- La connexion ----------

  /** Demande un nouveau jeton. Rend false si la connexion est perdue ou si le service ne répond pas. */
  async function renouveler() {
    const avant = compte.connexion;
    if (!avant) return false;
    const reponse = await nuage.renouveler(avant.relance);
    if (reponse.ok) {
      // Le pseudo ne change jamais : on garde celui qu'on connaît si la réponse n'en donne pas.
      const connexion = { ...reponse.connexion, pseudo: reponse.connexion.pseudo || avant.pseudo };
      return changer((c) => {
        if (c.connexion && c.connexion.id === connexion.id) c.connexion = connexion;
      });
    }
    if (reponse.erreur === 'session') {
      // Un autre onglet a peut-être déjà renouvelé la connexion : dans ce cas, la sienne est la bonne.
      compte = lire();
      if (compte.connexion && compte.connexion.id === avant.id && compte.connexion.relance !== avant.relance) return true;
      perdreLaConnexion('session');
      return false;
    }
    marquer('panne', reponse.erreur);
    return false;
  }

  /** S'assure que le jeton est encore bon pour un moment. */
  async function connexionPrete() {
    if (!compte.connexion) return false;
    return aRenouveler(compte.connexion, horloge()) ? renouveler() : true;
  }

  /**
   * Une connexion vient de s'ouvrir (inscription ou connexion) : le navigateur la retient. « provisoire » : elle
   * s'est ouverte avec un mot de passe provisoire.
   */
  function ouvrir(connexion, provisoire = false) {
    annuler(minuteur);
    minuteur = null;
    conflit = null;
    choix = {};
    const gardee = changer((c) => {
      // Un autre compte que la dernière fois : ce qu'on avait noté de l'ancien ne vaut plus rien.
      if (!c.memoire || c.memoire.id !== connexion.id) {
        c.memoire = null;
        c.modifie = {};
      }
      c.connexion = connexion;
      c.provisoire = provisoire;
    });
    synchro = 'repos';
    panne = '';
    if (!gardee) {
      compte.connexion = null;
      return { ok: false, erreur: 'appareil' };
    }
    prevenir();
    return { ok: true };
  }

  /**
   * Crée un compte. « contact » : l'adresse e-mail que la personne donne, ou une chaîne vide. Les sauvegardes
   * de l'appareil partent aussitôt dans le compte. Rend { ok: true, contactGarde } ou { ok: false, erreur }.
   */
  async function inscrire(pseudo, motDePasse, contact = '') {
    if (!actif) return { ok: false, erreur: 'panne' };
    const reponse = await nuage.inscrire(pseudo, motDePasse);
    if (!reponse.ok) return reponse;
    const ouverture = ouvrir(reponse.connexion);
    if (!ouverture.ok) return ouverture;
    let contactGarde = true;
    if (contactNet(contact) !== '') contactGarde = (await nuage.enregistrerLeContact(reponse.connexion, contactNet(contact))).ok;
    await synchroniser();
    return { ok: true, contactGarde };
  }

  /** Connecte quelqu'un qui a déjà son compte, puis met l'appareil et le compte d'accord (voir etat().conflit). */
  async function connecter(pseudo, motDePasse) {
    if (!actif) return { ok: false, erreur: 'panne' };
    const reponse = await nuage.connecter(pseudo, motDePasse);
    if (!reponse.ok) return reponse;
    // Un mot de passe provisoire a été lu par la personne qui l'a donné : on rappellera d'en changer.
    const ouverture = ouvrir(reponse.connexion, motDePasseProvisoire(motDePasse));
    if (!ouverture.ok) return ouverture;
    await synchroniser();
    return { ok: true };
  }

  /**
   * Déconnecte cet appareil. Ce qui n'était pas encore parti part d'abord, si le service répond. Les
   * sauvegardes restent dans le navigateur : la personne garde sa liste et ses tournois ici. Ses cartes, elles,
   * sont dans son compte : elle les retrouve en se reconnectant.
   */
  async function deconnecter() {
    if (!compte.connexion) return;
    annuler(minuteur);
    minuteur = null;
    await synchroniser();
    const connexion = compte.connexion;
    if (connexion) await nuage.deconnecter(connexion);
    changer((c) => {
      c.connexion = null;
      c.provisoire = false;
    });
    conflit = null;
    choix = {};
    synchro = 'repos';
    panne = '';
    prevenir();
  }

  /** Supprime le compte et tout ce qu'il garde en ligne. Ce qui est dans le navigateur y reste. */
  async function supprimer() {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    annuler(minuteur);
    minuteur = null;
    if (travail) await travail;
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    const reponse = await nuage.supprimerLeCompte(compte.connexion);
    if (!reponse.ok) {
      if (reponse.erreur === 'session') perdreLaConnexion('session');
      return reponse;
    }
    changer((c) => {
      c.connexion = null;
      c.provisoire = false;
      c.memoire = null;
      c.modifie = {};
    });
    conflit = null;
    choix = {};
    synchro = 'repos';
    panne = '';
    prevenir();
    return { ok: true };
  }

  // ---------- Les sauvegardes ----------

  /** Ce que l'appareil a pour une sauvegarde : { texte, donnees, vide }. */
  function lireLocal(nom) {
    let texte = null;
    try {
      texte = stockage.getItem(cles[nom]);
    } catch {
      texte = null;
    }
    let donnees = null;
    if (texte !== null) {
      try {
        donnees = JSON.parse(texte);
      } catch {
        donnees = null;
      }
    }
    return { texte, donnees, vide: sauvegardeVide(nom, donnees) };
  }

  /**
   * Écrit dans le navigateur une sauvegarde reçue du compte. Si elle remplace quelque chose que le compte n'a
   * jamais reçu (« aGarder »), on en garde d'abord une copie : rien de ce que la personne a fait ne se perd.
   */
  function ecrireLocal(nom, texte, local, aGarder) {
    try {
      if (aGarder && local.texte !== null && !local.vide) stockage.setItem(cles[nom] + SUFFIXE_DE_LA_COPIE, local.texte);
      stockage.setItem(cles[nom], texte);
      return true;
    } catch {
      return false;
    }
  }

  /** Une visite au compte a raté. */
  function rater(erreur, recues = []) {
    if (recues.length > 0) surReception(recues);
    if (erreur === 'session' || erreur === 'disparu') {
      perdreLaConnexion(erreur);
      return false;
    }
    marquer('panne', erreur);
    if (erreur === 'panne' || erreur === 'trop-d-essais') programmer(ATTENTE_APRES_UNE_PANNE);
    return false;
  }

  /** Une demande au service, refaite une fois avec un jeton neuf si le premier était périmé. */
  async function demander(demande) {
    let reponse = await demande(compte.connexion);
    if (!reponse.ok && reponse.erreur === 'session' && (await renouveler())) reponse = await demande(compte.connexion);
    return reponse;
  }

  /** Une visite au compte : on regarde ce qui a changé de chaque côté, on reçoit, on envoie. */
  async function unTour() {
    compte = lire();
    if (!compte.connexion) {
      marquer('repos');
      return false;
    }
    marquer('en-cours');
    if (!(await connexionPrete())) {
      // Le jeton n'a pas pu être renouvelé faute de réseau : la personne reste connectée, on réessaiera.
      if (compte.connexion) programmer(ATTENTE_APRES_UNE_PANNE);
      return false;
    }
    const id = compte.connexion.id;

    const datees = await demander((connexion) => nuage.lireLesDates(connexion));
    if (!datees.ok) return rater(datees.erreur);
    const dateDe = (ligne, nom) => (typeof ligne[`maj_${nom}`] === 'string' ? ligne[`maj_${nom}`] : null);

    const memoire = compte.memoire && compte.memoire.id === id ? { ...compte.memoire } : { id };
    const locaux = Object.fromEntries(SAUVEGARDES.map((nom) => [nom, lireLocal(nom)]));
    // Les sauvegardes du compte qu'il faut lire en entier : celles qu'on n'a jamais comparées, celles qui ont
    // changé depuis la dernière fois, et celles que l'appareil n'a pas (pour les reprendre). Une sauvegarde
    // sans date, le compte ne l'a jamais reçue : il n'y a rien à lire.
    const aLire = SAUVEGARDES.filter((nom) => {
      const date = dateDe(datees.ligne, nom);
      if (date === null) return false;
      return !memoire[nom] || date !== (memoire[nom].vu || null) || locaux[nom].vide;
    });
    let lues = {};
    if (aLire.length > 0) {
      const reponse = await demander((connexion) => nuage.lireLesSauvegardes(connexion, aLire));
      if (!reponse.ok) return rater(reponse.erreur);
      lues = reponse.ligne;
    }
    if (!compte.connexion || compte.connexion.id !== id) return false; // la personne s'est déconnectée entre-temps

    const aEnvoyer = [];
    const recues = [];
    const enConflit = [];
    let depasse = false; // vrai si le compte a une sauvegarde que ce site ne sait pas encore lire
    for (const nom of SAUVEGARDES) {
      const local = locaux[nom];
      const lue = aLire.includes(nom);
      const donnees = lue && lues[nom] !== undefined ? lues[nom] : null;
      const maj = dateDe(lue ? lues : datees.ligne, nom);
      // Écrite par un site plus récent que celui de cette page : on n'y touche pas, dans aucun sens.
      if (donnees !== null && typeof donnees === 'object' && Number.isFinite(versions[nom]) && Number(donnees.version) > versions[nom]) {
        depasse = true;
        continue;
      }
      const distant = { maj, donnees, vide: sauvegardeVide(nom, donnees) };
      const souvenir = memoire[nom] || null;
      let action = quoiFaire({ local, distant, souvenir, modifie: compte.modifie[nom] || 0 });
      if (action === 'conflit') {
        if (choix[nom] === 'compte') action = 'recevoir';
        else if (choix[nom] === 'appareil') action = 'envoyer';
        else {
          enConflit.push(nom);
          continue;
        }
      }
      if (action === 'rien') {
        memoire[nom] = { vu: maj, empreinte: empreinte(local.texte) };
      } else if (action === 'recevoir') {
        const texte = JSON.stringify(donnees);
        const jamaisEnvoyee = !souvenir || empreinte(local.texte) !== souvenir.empreinte;
        if (!ecrireLocal(nom, texte, local, jamaisEnvoyee)) return rater('appareil', recues);
        memoire[nom] = { vu: maj, empreinte: empreinte(texte) };
        recues.push(nom);
      } else if (local.donnees !== null) {
        aEnvoyer.push(nom); // 'envoyer' ; une sauvegarde illisible sur l'appareil ne part jamais
      }
    }

    if (aEnvoyer.length > 0) {
      const morceaux = Object.fromEntries(aEnvoyer.map((nom) => [nom, locaux[nom].donnees]));
      const envoi = await demander((connexion) => nuage.envoyerLesSauvegardes(connexion, morceaux));
      if (!envoi.ok) {
        changer((c) => {
          if (c.connexion && c.connexion.id === id) c.memoire = memoire;
        });
        return rater(envoi.erreur, recues);
      }
      for (const nom of aEnvoyer) memoire[nom] = { vu: dateDe(envoi.ligne, nom), empreinte: empreinte(locaux[nom].texte) };
    }

    changer((c) => {
      if (c.connexion && c.connexion.id === id) c.memoire = memoire;
    });
    for (const nom of Object.keys(choix)) {
      if (!enConflit.includes(nom)) delete choix[nom];
    }
    conflit =
      enConflit.length > 0
        ? {
            noms: enConflit,
            appareil: resumeDesSauvegardes(Object.fromEntries(SAUVEGARDES.map((nom) => [nom, locaux[nom].donnees]))),
            compte: resumeDesSauvegardes(Object.fromEntries(SAUVEGARDES.map((nom) => [nom, lues[nom]]))),
          }
        : null;
    derniereVisite = horloge();
    synchro = depasse ? 'panne' : 'repos';
    panne = depasse ? 'ancien' : '';
    if (recues.length > 0) surReception(recues);
    prevenir();
    return !depasse;
  }

  /** Met l'appareil et le compte d'accord. Une seule visite à la fois : une demande faite pendant une visite en lance une autre juste après. */
  function synchroniser() {
    if (!actif || !compte.connexion) return Promise.resolve(false);
    if (travail) {
      aRefaire = true;
      return travail;
    }
    travail = (async () => {
      let reussie = false;
      try {
        reussie = await unTour();
      } catch {
        reussie = rater('panne');
      }
      travail = null;
      if (aRefaire) {
        aRefaire = false;
        return synchroniser();
      }
      return reussie;
    })();
    return travail;
  }

  /** Une sauvegarde vient de changer sur l'appareil (« nom » : 'liste' ou 'goat') : elle partira dans un instant. */
  function aChange(nom) {
    if (!actif || !compte.connexion || !SAUVEGARDES.includes(nom)) return;
    changer((c) => {
      c.modifie[nom] = horloge();
    });
    programmer(ATTENTE_AVANT_L_ENVOI);
  }

  /** La page revient à l'écran : on retourne voir le compte, sauf si on vient de le faire. */
  function visiter() {
    if (!actif || !compte.connexion || travail) return;
    if (horloge() - derniereVisite >= PAUSE_ENTRE_DEUX_VISITES) synchroniser();
  }

  /**
   * La personne a choisi, pour les sauvegardes en conflit : 'compte' (garder celles du compte : celles de
   * l'appareil sont mises de côté) ou 'appareil' (garder celles de l'appareil : elles remplacent celles du compte).
   */
  function resoudre(lequel) {
    if (!conflit || (lequel !== 'compte' && lequel !== 'appareil')) return Promise.resolve(false);
    for (const nom of conflit.noms) choix[nom] = lequel;
    return synchroniser();
  }

  /** Ce que le navigateur retient a changé dans un autre onglet (connexion, déconnexion) : on le relit. */
  function relire() {
    if (!actif) return;
    if (travail) {
      aRefaire = true;
      return;
    }
    const avant = compte.connexion ? compte.connexion.id : '';
    const rappel = compte.provisoire;
    compte = lire();
    const apres = compte.connexion ? compte.connexion.id : '';
    if (avant === apres) {
      // Le même compte : le rappel du mot de passe provisoire a pu changer (il a été remplacé dans l'autre onglet).
      if (rappel !== compte.provisoire) prevenir();
      return;
    }
    conflit = null;
    choix = {};
    synchro = 'repos';
    panne = '';
    prevenir();
    if (apres !== '') synchroniser();
  }

  // ---------- L'adresse e-mail facultative ----------

  /** L'adresse que la personne a donnée : { ok: true, contact } (une chaîne vide si elle n'en a pas donné). */
  async function lireLeContact() {
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    return demander((connexion) => nuage.lireLeContact(connexion));
  }

  /** Enregistre l'adresse de la personne, ou l'efface si elle est vide. */
  async function changerLeContact(adresse) {
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    const nette = contactNet(adresse);
    return demander((connexion) => (nette === '' ? nuage.retirerLeContact(connexion) : nuage.enregistrerLeContact(connexion, nette)));
  }

  // ---------- La présentation du profil ----------

  /** La présentation de la personne connectée, si on la connaît ; sinon null. */
  function presentationConnue() {
    return compte.connexion && presentationDe === compte.connexion.id ? presentation : null;
  }

  /** Retient ce que le compte dit de la présentation de la personne, et prévient si ça change quelque chose. */
  function retenirLaPresentation(id, ligne) {
    if (!compte.connexion || compte.connexion.id !== id) return;
    const lue = presentationLue(ligne);
    const connue = presentationConnue();
    presentation = lue;
    presentationDe = id;
    if (!connue || !memePresentation(connue, lue)) prevenir();
  }

  /**
   * Demande au compte la présentation que la personne a donnée à son profil : { ok: true, presentation } (voir
   * presentationLue dans js/presentation.js). Elle a pu la changer depuis un autre appareil : c'est le compte
   * qui fait foi (etat().presentation).
   */
  async function lireMaPresentation() {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    const id = compte.connexion.id;
    const reponse = await demander((connexion) => nuage.lireMaPresentation(connexion));
    if (!reponse.ok) return reponse;
    retenirLaPresentation(id, reponse.presentation);
    return { ok: true, presentation: presentationLue(reponse.presentation) };
  }

  /**
   * Règle la présentation du profil de la personne : { statut, bio, teinte, favoris }, et si on le dit
   * « photo » et « banniere » (une chaîne vide pour retirer l'image, sinon le fichier JPEG en base64).
   */
  async function reglerMaPresentation(valeurs) {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    const id = compte.connexion.id;
    const reponse = await demander((connexion) => nuage.reglerMaPresentation(connexion, valeurs));
    if (!reponse.ok) return reponse;
    retenirLaPresentation(id, reponse.presentation);
    return { ok: true, presentation: presentationLue(reponse.presentation) };
  }

  // ---------- Les avis ----------

  /**
   * Ce que tout le monde peut lire des avis d'un jeu : { ok: true, avis } (voir lireLesAvisDUnJeu dans
   * js/nuage.js). Pas besoin d'être connecté. Connecté, on demande avec la connexion, pour recevoir aussi son
   * propre avis ; si la connexion ne va plus, on demande sans elle : les avis des autres se lisent quand même.
   */
  async function lireLesAvisDUnJeu(jeu) {
    if (!(ouvert && nuage)) return { ok: false, erreur: 'panne' };
    if (compte.connexion && (await connexionPrete())) {
      const reponse = await demander((connexion) => nuage.lireLesAvisDUnJeu(jeu, connexion));
      if (reponse.ok || reponse.erreur !== 'session') return reponse;
    }
    return nuage.lireLesAvisDUnJeu(jeu, null);
  }

  /** Une demande qui ne vaut que pour la personne connectée : ses avis à lire, à publier, à effacer ; ses cartes. */
  async function avecMaConnexion(demande) {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    return demander(demande);
  }

  /** Les avis de la personne connectée, les plus récents d'abord : { ok: true, avis }. */
  function lireMesAvis() {
    return avecMaConnexion((connexion) => nuage.lireMesAvis(connexion));
  }

  /** Publie l'avis de la personne connectée sur un jeu, ou remplace celui qu'elle avait donné. */
  function publierUnAvis(jeu, note, texte) {
    return avecMaConnexion((connexion) => nuage.publierUnAvis(connexion, jeu, note, texte));
  }

  /** Efface l'avis de la personne connectée sur un jeu. */
  function effacerUnAvis(jeu) {
    return avecMaConnexion((connexion) => nuage.effacerUnAvis(connexion, jeu));
  }

  // ---------- Les cartes ----------
  //
  // Le classeur de la personne (ses cartes, ses gemmes, son stock de boosters) n'est pas une sauvegarde du
  // navigateur : c'est le service qui le tient, et qui tire les cartes (voir js/classeur.js).

  /** Le classeur de la personne connectée : { ok: true, classeur }. */
  function lireMonClasseur() {
    return avecMaConnexion((connexion) => nuage.lireMonClasseur(connexion));
  }

  /** Ouvre un booster pour la personne connectée : { ok: true, resultat } (voir ouvrirUnBooster dans js/nuage.js). */
  function ouvrirUnBooster(booster, avecDesGemmes, mot) {
    return avecMaConnexion((connexion) => nuage.ouvrirUnBooster(connexion, booster, avecDesGemmes, mot));
  }

  /** Revend des doubles d'une carte de la personne connectée : { ok: true, resultat }. */
  function vendreDesDoubles(carte, combien) {
    return avecMaConnexion((connexion) => nuage.vendreDesDoubles(connexion, carte, combien));
  }

  /** Revend tous les doubles de la personne connectée : { ok: true, resultat }. */
  function vendreMesDoubles() {
    return avecMaConnexion((connexion) => nuage.vendreMesDoubles(connexion));
  }

  /** Les cartes que la personne connectée montre sur son profil : { ok: true, preferees }. */
  function lireMesCartesPreferees() {
    return avecMaConnexion((connexion) => nuage.lireMesCartesPreferees(connexion));
  }

  /** Choisit les cartes que la personne connectée montre sur son profil : { ok: true, preferees }. */
  function choisirMesCartesPreferees(cartes) {
    return avecMaConnexion((connexion) => nuage.choisirMesCartesPreferees(connexion, cartes));
  }

  // ---------- Les combats de l'aventure ----------

  /** Où en est la personne connectée dans l'aventure : { ok: true, aventure } (voir js/aventure.js). */
  function lireMonAventure() {
    return avecMaConnexion((connexion) => nuage.lireMonAventure(connexion));
  }

  /** Envoie une victoire au service, qui rejoue le combat avant de la compter : { ok: true, reponse }. */
  function terminerUnCombat(combat, equipe, actions) {
    return avecMaConnexion((connexion) => nuage.terminerUnCombat(connexion, combat, equipe, actions));
  }

  // ---------- La campagne de l'aventure, le jeu de cartes ----------

  /** Où en est la personne connectée dans la campagne : { ok: true, campagne } (voir aventure/partie.js). */
  function lireMaCampagne() {
    return avecMaConnexion((connexion) => nuage.lireMaCampagne(connexion));
  }

  /** Lance un combat de la campagne avec ce deck : { ok: true, reponse } (la graine et un jeton, ou un refus). */
  function commencerUnDuel(combat, deck) {
    return avecMaConnexion((connexion) => nuage.commencerUnDuel(connexion, combat, deck));
  }

  /** Dit au service comment le combat lancé a fini : { ok: true, reponse }. */
  function terminerUnDuel(jeton, resultat) {
    return avecMaConnexion((connexion) => nuage.terminerUnDuel(connexion, jeton, resultat));
  }

  // ---------- Les amis ----------
  //
  // Ses amis et les demandes qui attendent sont gardés en mémoire tant que la page reste ouverte (etat().amis) :
  // le profil d'un joueur y lit ce qu'il y a entre eux, et le menu, les demandes qu'on lui a envoyées. On les
  // redemande au compte quand un profil s'affiche, quand la page revient à l'écran, et après chaque geste.

  /** Ses amis, si on les connaît pour la personne connectée ; sinon null. */
  function amisConnus() {
    return compte.connexion && amisDe === compte.connexion.id ? amis : null;
  }

  /** Retient ce que le compte dit de ses amis, et prévient si ça change quelque chose. */
  function retenirLesAmis(id, donnees) {
    if (!compte.connexion || compte.connexion.id !== id) return;
    const lus = mesAmisLus(donnees);
    const connus = amisConnus();
    amis = lus;
    amisDe = id;
    amisLusLe = horloge();
    if (!connus || JSON.stringify(connus) !== JSON.stringify(lus)) prevenir();
  }

  /** Demande au compte les amis de la personne connectée : { ok: true, amis } (voir mesAmisLus dans js/amis.js). */
  async function lireMesAmis() {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    const id = compte.connexion.id;
    const reponse = await avecMaConnexion((connexion) => nuage.lireMesAmis(connexion));
    if (!reponse.ok) return reponse;
    retenirLesAmis(id, reponse.amis);
    return { ok: true, amis: amisConnus() };
  }

  /** Ses amis, redemandés seulement si on ne les connaît pas, ou s'il y a plus de « fraicheur » millisecondes. */
  function rafraichirMesAmis(fraicheur = 60000) {
    if (!compte.connexion) return Promise.resolve({ ok: false, erreur: 'session' });
    if (amisConnus() && horloge() - amisLusLe < fraicheur) return Promise.resolve({ ok: true, amis: amisConnus() });
    return lireMesAmis();
  }

  /**
   * Un geste sur un joueur : « ajouter » (le demander en ami, ou accepter sa demande) ou « retirer » (annuler sa
   * demande, refuser la sienne, ne plus être amis). Rend { ok: true, etat, refus } (voir reponseDAmiLue dans
   * js/amis.js), puis redemande ses amis au compte.
   */
  async function gesteDAmi(geste, pseudo) {
    const reponse = await avecMaConnexion((connexion) => (geste === 'ajouter' ? nuage.ajouterUnAmi(connexion, pseudo) : nuage.retirerUnAmi(connexion, pseudo)));
    if (!reponse.ok) return reponse;
    const lue = reponseDAmiLue(reponse.reponse);
    await lireMesAmis();
    return lue ? { ok: true, ...lue } : { ok: false, erreur: 'refus' };
  }

  // ---------- Les échanges ----------
  //
  // Ses propositions d'échange sont gardées en mémoire tant que la page reste ouverte (etat().echanges) : l'écran
  // des échanges les montre, et le menu compte celles qu'on lui a faites. On les redemande au compte une fois par
  // connexion, quand la page revient à l'écran, quand l'écran des échanges s'affiche, et après chaque geste.

  /** Ses propositions d'échange, si on les connaît pour la personne connectée ; sinon null. */
  function echangesConnus() {
    return compte.connexion && echangesDe === compte.connexion.id ? echanges : null;
  }

  /** Retient ce que le compte dit de ses propositions, et prévient si ça change quelque chose. */
  function retenirLesEchanges(id, donnees) {
    if (!compte.connexion || compte.connexion.id !== id) return;
    const lus = mesEchangesLus(donnees);
    if (!lus) return;
    const connus = echangesConnus();
    echanges = lus;
    echangesDe = id;
    echangesLusLe = horloge();
    if (!connus || JSON.stringify(connus) !== JSON.stringify(lus)) prevenir();
  }

  /** Demande au compte les propositions d'échange de la personne connectée : { ok: true, echanges }. */
  async function lireMesEchanges() {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    const id = compte.connexion.id;
    const reponse = await avecMaConnexion((connexion) => nuage.lireMesEchanges(connexion));
    if (!reponse.ok) return reponse;
    retenirLesEchanges(id, reponse.echanges);
    return { ok: true, echanges: echangesConnus() };
  }

  /** Ses propositions, redemandées seulement si on ne les connaît pas, ou s'il y a plus de « fraicheur » millisecondes. */
  function rafraichirMesEchanges(fraicheur = 60000) {
    if (!compte.connexion) return Promise.resolve({ ok: false, erreur: 'session' });
    if (echangesConnus() && horloge() - echangesLusLe < fraicheur) return Promise.resolve({ ok: true, echanges: echangesConnus() });
    return lireMesEchanges();
  }

  /** Les échanges « tout prêts » de la personne connectée : { ok: true, possibles }, à relire (voir js/echanges.js). */
  function lireLesEchangesPossibles() {
    return avecMaConnexion((connexion) => nuage.lireLesEchangesPossibles(connexion));
  }

  /**
   * Un geste sur un échange : 'proposer' ({ pseudo, donne, recoit }), 'accepter', 'refuser' ou 'annuler' ({ id }).
   * Rend { ok: true, etat, refus } (voir reponseDEchangeLue dans js/echanges.js), puis redemande ses propositions.
   */
  async function gesteDEchange(geste, { pseudo = '', donne = '', recoit = '', id = 0 } = {}) {
    const reponse = await avecMaConnexion((connexion) => {
      if (geste === 'proposer') return nuage.proposerUnEchange(connexion, pseudo, donne, recoit);
      if (geste === 'annuler') return nuage.annulerUnEchange(connexion, id);
      return nuage.repondreAUnEchange(connexion, id, geste === 'accepter');
    });
    if (!reponse.ok) return reponse;
    const lue = reponseDEchangeLue(reponse.reponse);
    await lireMesEchanges();
    return lue ? { ok: true, ...lue } : { ok: false, erreur: 'refus' };
  }

  // ---------- Le mot de passe ----------

  /**
   * Change le mot de passe du compte. On redemande le mot de passe actuel, et c'est le service qui dit s'il est
   * le bon : sans cela, quelqu'un qui trouverait l'appareil allumé pourrait garder le compte pour lui. Pour le
   * vérifier, on ouvre une connexion de plus avec ce mot de passe, qu'on referme aussitôt. Une fois le mot de
   * passe changé, cet appareil reste connecté, et les autres appareils de la personne devront se reconnecter.
   * Rend { ok: true } ou { ok: false, erreur } ; 'mot-de-passe-actuel' : l'actuel n'est pas le bon.
   */
  async function changerLeMotDePasse(actuel, nouveau) {
    if (!compte.connexion) return { ok: false, erreur: 'session' };
    if (travail) await travail;
    if (!(await connexionPrete())) return { ok: false, erreur: panne || 'session' };
    const id = compte.connexion.id;
    const essai = await nuage.connecter(compte.connexion.pseudo, actuel);
    if (!essai.ok) return { ok: false, erreur: essai.erreur === 'identifiants' ? 'mot-de-passe-actuel' : essai.erreur };
    // Cette connexion n'a servi qu'à vérifier. Si elle ne se referme pas, tant pis : le changement la fermera.
    await nuage.deconnecter(essai.connexion);
    // Le mot de passe est bon, mais ce n'est pas ce compte-là (ce qui ne devrait jamais arriver) : on ne touche à rien.
    if (essai.connexion.id !== id || !compte.connexion || compte.connexion.id !== id) return { ok: false, erreur: 'session' };
    // Si la connexion de cet appareil a été fermée entre-temps, « demander » s'en aperçoit et le déconnecte.
    const reponse = await demander((connexion) => nuage.changerLeMotDePasse(connexion, nouveau));
    if (!reponse.ok) return reponse;
    // Le mot de passe est maintenant le sien : plus rien à rappeler.
    if (compte.provisoire) {
      changer((c) => {
        c.provisoire = false;
      });
      prevenir();
    }
    return { ok: true };
  }

  return {
    etat,
    /** Appelle « ecouteur » à chaque changement (connexion, envoi, panne, conflit). Rend de quoi arrêter. */
    ecouter(ecouteur) {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
    /** À l'ouverture du site : si quelqu'un est connecté, on va voir son compte. */
    demarrer() {
      return synchroniser();
    },
    inscrire,
    connecter,
    deconnecter,
    supprimer,
    aChange,
    visiter,
    synchroniser,
    resoudre,
    relire,
    lireLeContact,
    changerLeContact,
    lireMaPresentation,
    reglerMaPresentation,
    /** L'adresse d'une image de profil, d'après sa clé (voir adresseDUneImage dans js/nuage.js). */
    adresseDUneImage(cle) {
      return nuage ? nuage.adresseDUneImage(cle) : '';
    },
    /**
     * Le profil d'un joueur, tel que tout le monde le voit, d'après son pseudo (voir lireUnProfil dans js/nuage.js).
     * Pas besoin d'être connecté, ni même que le navigateur accepte d'enregistrer : il suffit que les comptes soient
     * ouverts ici.
     */
    lireUnProfil(pseudo) {
      return ouvert && nuage ? nuage.lireUnProfil(pseudo) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    lireLesAvisDUnJeu,
    /** Les avis d'un joueur, d'après son pseudo. Pas besoin d'être connecté non plus. */
    lireLesAvisDUnJoueur(pseudo) {
      return ouvert && nuage ? nuage.lireLesAvisDUnJoueur(pseudo) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    lireMesAvis,
    publierUnAvis,
    effacerUnAvis,
    lireMonClasseur,
    ouvrirUnBooster,
    vendreDesDoubles,
    vendreMesDoubles,
    /** Ce que le profil d'un joueur montre de ses cartes, d'après son pseudo. Pas besoin d'être connecté. */
    lireLesCartesDUnJoueur(pseudo) {
      return ouvert && nuage ? nuage.lireLesCartesDUnJoueur(pseudo) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    lireMesCartesPreferees,
    choisirMesCartesPreferees,
    // Les combats de l'aventure : il faut être connecté.
    lireMonAventure,
    terminerUnCombat,
    // La campagne de l'aventure, le jeu de cartes : il faut être connecté.
    lireMaCampagne,
    commencerUnDuel,
    terminerUnDuel,
    // La communauté : trois demandes ouvertes à tout le monde, connecté ou non.
    chercherDesJoueurs(debut) {
      return ouvert && nuage ? nuage.chercherDesJoueurs(debut) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    lireLesDerniersAvis(combien) {
      return ouvert && nuage ? nuage.lireLesDerniersAvis(combien) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    lireLesDernieresLR(combien) {
      return ouvert && nuage ? nuage.lireLesDernieresLR(combien) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    // Les amis : les siens (il faut être connecté), et ceux d'un joueur (tout le monde peut les lire).
    lireMesAmis,
    rafraichirMesAmis,
    /** Demande ce joueur en ami, ou accepte sa demande : { ok: true, etat, refus }. */
    ajouterUnAmi(pseudo) {
      return gesteDAmi('ajouter', pseudo);
    },
    /** Annule sa demande, refuse celle de ce joueur, ou met fin à une amitié : { ok: true, etat, refus }. */
    retirerUnAmi(pseudo) {
      return gesteDAmi('retirer', pseudo);
    },
    lireLesAmisDUnJoueur(pseudo) {
      return ouvert && nuage ? nuage.lireLesAmisDUnJoueur(pseudo) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    // Les échanges : il faut être connecté.
    lireMesEchanges,
    rafraichirMesEchanges,
    lireLesEchangesPossibles,
    /** Propose à ce joueur de lui donner « donne » contre « recoit » : { ok: true, etat, refus }. */
    proposerUnEchange(pseudo, donne, recoit) {
      return gesteDEchange('proposer', { pseudo, donne, recoit });
    },
    /** Accepte (l'échange se fait) ou refuse une proposition reçue : { ok: true, etat, refus }. */
    repondreAUnEchange(id, accepter) {
      return gesteDEchange(accepter ? 'accepter' : 'refuser', { id });
    },
    /** Retire une proposition qu'on a faite : { ok: true, etat, refus }. */
    annulerUnEchange(id) {
      return gesteDEchange('annuler', { id });
    },
    /** Le classement des collections (voir lireLeClassement dans js/nuage.js). Pas besoin d'être connecté. */
    lireLeClassement() {
      return ouvert && nuage ? nuage.lireLeClassement() : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    /** La collection d'un joueur, pour tout le monde (voir lireLaCollectionDUnJoueur dans js/nuage.js). */
    lireLaCollectionDUnJoueur(pseudo) {
      return ouvert && nuage ? nuage.lireLaCollectionDUnJoueur(pseudo) : Promise.resolve({ ok: false, erreur: 'panne' });
    },
    changerLeMotDePasse,
  };
}
