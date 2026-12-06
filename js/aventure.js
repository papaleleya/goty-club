// Goaty Games : l'aventure de la personne, telle que le service des comptes la garde (hors maquette).
//
// L'aventure, ce sont des combats contre l'ordinateur, un chapitre par année (voir js/combat.js). Le navigateur
// joue le combat ; à la victoire, il envoie au service son équipe et la suite de ses actions, et le service rejoue
// le combat avant de compter la victoire et de donner ce qu'elle rapporte (le point 18 de outils/comptes.sql).
// Personne ne peut donc se donner une victoire, des étoiles ou des gemmes en changeant ce que son navigateur sait.
//
// Ce fichier tient l'aventure pour l'écran (js/ecran-aventure.js) : il la demande au compte, la garde en mémoire
// tant que la page reste ouverte, et envoie les victoires. Il ne touche pas à la page, et n'enregistre rien dans
// le navigateur.

import { empreinteDesRegles } from './classeur.js';
import { aventureDe, aventureLue, reglesDesCombats, traitsDeCombat, victoireLue } from './combat.js';

/** Si l'aventure a été lue il y a moins longtemps que ça, on ne la redemande pas en changeant d'écran. */
const FRAICHEUR = 20000;

/**
 * Prépare l'aventure de la personne.
 * - compte     : son compte (voir creerCompte dans js/compte.js) ;
 * - serie      : les cartes du site (voir creerLaSerie dans js/cartes.js) ; categories : data/categories.json ;
 * - classeur   : son classeur (voir js/classeur.js), qu'on redemande après une victoire : ses gemmes ont changé ;
 * - horloge    : l'heure, remplaçable pour les essais.
 *
 * etat() rend { statut, victoires, equipe, erreur, decale, occupe } :
 * - statut    : 'sans-compte' (personne n'est connecté), 'attente' (on attend la première réponse du service),
 *               'pret', ou 'panne' (le service n'a pas répondu) ;
 * - victoires : pour chaque combat gagné, le masque de ses objectifs atteints ({ "1995-1": 7 }) ;
 * - equipe    : les trois cartes de sa dernière victoire (une liste vide si elle n'a encore rien gagné) ;
 * - erreur    : le nom de la dernière panne (voir messageDErreur dans js/comptes.js), ou une chaîne vide ;
 * - decale    : vrai si le service n'a pas les mêmes combats que cette page (elle est restée ouverte pendant une
 *               mise à jour du site : il faut la recharger) ;
 * - occupe    : vrai pendant qu'une victoire est en route.
 * traits() et chapitres() rendent ce que le site sait des cartes pour le combat et les chapitres de l'aventure
 * (voir traitsDeCombat et aventureDe) : ils sont calculés à la première demande, pas au démarrage du site.
 */
export function creerAventure({ compte, serie, categories = null, classeur = null, horloge = () => Date.now() }) {
  let prepare = null; // { marque, traits, chapitres }, calculés à la première demande
  let statut = 'sans-compte';
  let victoires = {};
  let equipe = [];
  let erreur = '';
  let decale = false;
  let occupe = false;
  let qui = ''; // le pseudo du compte dont on tient l'aventure, en minuscules ; vide si personne n'est connecté
  let regarde = false; // vrai tant que l'écran de l'aventure est affiché
  let lecture = null; // la lecture en cours, s'il y en a une
  let derniereLecture = 0;
  const ecouteurs = new Set();

  /** Ce que le site sait des combats : calculé une fois, quand on en a besoin. */
  function preparer() {
    if (prepare) return prepare;
    const traits = traitsDeCombat(serie, categories);
    let marque = '';
    try {
      marque = empreinteDesRegles(reglesDesCombats(serie, categories));
    } catch {
      marque = ''; // des cartes que le service ne saurait pas lire : on ne compare pas
    }
    prepare = { marque, traits, chapitres: aventureDe(serie, traits) };
    return prepare;
  }

  function etat() {
    return { statut, victoires: { ...victoires }, equipe: equipe.slice(), erreur, decale, occupe };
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

  /** Quelqu'un s'est connecté, ou déconnecté : l'aventure d'avant n'est plus la bonne. */
  function suivreLeCompte() {
    const pseudo = connecte();
    if (pseudo === qui) return;
    qui = pseudo;
    victoires = {};
    equipe = [];
    statut = pseudo === '' ? 'sans-compte' : 'attente';
    erreur = '';
    decale = false;
    lecture = null;
    derniereLecture = 0;
    prevenir();
    if (pseudo !== '' && regarde) actualiser();
  }

  /** Garde l'aventure que le service vient de rendre, une fois relue (voir aventureLue). Rend false si elle est illisible. */
  function recevoir(lue) {
    if (!lue) return false;
    victoires = lue.victoires;
    // Une équipe dont une carte n'est plus sur le site est oubliée.
    equipe = lue.equipe.every((id) => serie.parId.has(id)) ? lue.equipe : [];
    derniereLecture = horloge();
    const marque = preparer().marque;
    if (typeof lue.regles === 'string' && lue.regles !== '') decale = marque !== '' && lue.regles !== marque;
    return true;
  }

  /** Demande l'aventure au service. Une seule lecture à la fois. Rend une promesse : true si elle est arrivée. */
  function actualiser() {
    suivreLeCompte();
    if (qui === '') return Promise.resolve(false);
    if (lecture) return lecture;
    const pour = qui;
    const cette = (async () => {
      const reponse = await compte.lireMonAventure();
      if (lecture === cette) lecture = null;
      if (pour !== qui) return false; // quelqu'un d'autre s'est connecté entre-temps
      if (!reponse.ok || !recevoir(aventureLue(reponse.aventure))) {
        erreur = reponse.ok ? 'panne' : reponse.erreur;
        // Si on avait déjà son aventure, on la garde à l'écran : seule la panne se dit.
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

  /** L'écran de l'aventure s'affiche (true) ou se referme (false). Tant qu'il est là, l'aventure est tenue à jour. */
  function regarder(oui) {
    regarde = oui === true;
    if (!regarde) return;
    suivreLeCompte();
    if (qui !== '' && (statut !== 'pret' || horloge() - derniereLecture >= FRAICHEUR)) actualiser();
  }

  /** La page revient à l'écran : un autre appareil a peut-être joué. */
  function revenir() {
    if (regarde && qui !== '' && !occupe && horloge() - derniereLecture >= FRAICHEUR) actualiser();
  }

  /**
   * Envoie une victoire au service : le combat, l'équipe (ses trois cartes, dans l'ordre) et la suite des actions.
   * Rend { ok: true, victoire }, où « victoire » dit ce que le service en a fait (voir victoireLue dans
   * js/combat.js : comptée, avec ses étoiles et ses gemmes, ou refusée, et pourquoi), ou { ok: false, erreur } s'il
   * n'a pas répondu : la même victoire peut alors être renvoyée, elle ne sera jamais comptée deux fois.
   */
  async function terminer(combat, cartes, actions) {
    if (occupe) return { ok: false, erreur: 'occupe' };
    suivreLeCompte();
    if (qui === '') return { ok: false, erreur: 'sans-compte' };
    const pour = qui;
    occupe = true;
    prevenir();
    const reponse = await compte.terminerUnCombat(combat, cartes, actions);
    occupe = false;
    if (pour !== qui) return { ok: false, erreur: 'session' };
    const victoire = reponse.ok ? victoireLue(reponse.reponse) : null;
    if (!victoire) {
      erreur = reponse.ok ? 'panne' : reponse.erreur;
      prevenir();
      return { ok: false, erreur };
    }
    erreur = '';
    if (victoire.aventure && recevoir(victoire.aventure)) statut = 'pret';
    prevenir();
    // Une victoire comptée a pu rapporter des gemmes : le classeur est redemandé au service.
    if (victoire.etat === 'gagne' && victoire.gemmes > 0 && classeur) classeur.actualiser();
    return { ok: true, victoire };
  }

  compte.ecouter(suivreLeCompte);
  suivreLeCompte();

  return {
    etat,
    /** Appelle « ecouteur » à chaque changement de l'aventure ou de son statut. Rend de quoi arrêter. */
    ecouter(ecouteur) {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
    regarder,
    revenir,
    actualiser,
    terminer,
    /** Ce que le site sait de chaque carte pour le combat (voir traitsDeCombat dans js/combat.js). */
    traits() {
      return preparer().traits;
    },
    /** Les chapitres de l'aventure (voir aventureDe dans js/combat.js). */
    chapitres() {
      return preparer().chapitres;
    },
  };
}
