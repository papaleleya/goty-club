// GOTY Club : les comptes (hors maquette). La logique pure : elle ne touche ni à la page, ni au réseau.
//
// Un compte, c'est un pseudo et un mot de passe. Il garde en ligne les trois sauvegardes du site (la liste, les
// tournois, les cartes), pour les retrouver d'un appareil à l'autre. Le service qui garde les comptes (voir
// js/nuage.js) ne sait connecter quelqu'un que par une adresse e-mail : on lui en fabrique une à partir du
// pseudo, « leya@goty-club.invalid ». Cette adresse n'existe pas et ne peut pas exister (« .invalid » est
// réservé pour ça) : personne ne la voit, et rien n'y est jamais envoyé.
//
// Ce fichier dit : ce qu'est un bon pseudo et un bon mot de passe ; ce que le navigateur retient d'un compte ;
// et, pour chaque sauvegarde, s'il faut l'envoyer au compte, la recevoir du compte, ou demander à la personne.

import { chezSoi } from './menu.js';

/**
 * Les comptes sont-ils ouverts à tout le monde ? Oui, depuis le 3 décembre 2026 : toute personne qui visite le
 * site peut créer le sien. Avec « false », ils ne se verraient que là où le site est fabriqué
 * (http://localhost:8000) : en ligne, rien n'en parlerait et rien ne serait envoyé nulle part.
 * Pour les refermer : écrire « false » ici, puis mettre en ligne. Les comptes déjà créés ne seraient pas
 * effacés : ils attendraient la réouverture, et chacun garderait ses sauvegardes sur son appareil.
 */
export const COMPTES_EN_LIGNE = true;

/** Vrai si les comptes se montrent à cette adresse (« hote » : location.hostname). */
export function comptesOuverts(hote, enLigne = COMPTES_EN_LIGNE) {
  return enLigne === true || chezSoi(hote);
}

/** Les trois sauvegardes qu'un compte garde, sous le nom qu'elles portent dans le compte. */
export const SAUVEGARDES = ['liste', 'goat', 'cartes'];

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const nombreDeCles = (valeur) => (estUnObjet(valeur) ? Object.keys(valeur).length : 0);

// ---------- Le pseudo, le mot de passe, l'adresse facultative ----------

export const PSEUDO_MIN = 3;
export const PSEUDO_MAX = 20;
/** Ce dont un pseudo est fait. La même règle est écrite dans les tables du compte (outils/comptes.sql). */
const FORME_DU_PSEUDO = /^[A-Za-z0-9_-]+$/;

/** La fin de l'adresse fabriquée pour chaque compte. Ne jamais la changer : elle fait partie des comptes existants. */
export const DOMAINE_DES_COMPTES = 'goty-club.invalid';

/** Le pseudo tel qu'on le garde : sans les espaces tapés avant ou après par mégarde. */
export function pseudoNet(pseudo) {
  return typeof pseudo === 'string' ? pseudo.trim() : '';
}

/** Ce qui ne va pas dans un pseudo, en une phrase à afficher. Une chaîne vide s'il est bon. */
export function erreurDuPseudo(pseudo) {
  const texte = pseudoNet(pseudo);
  if (texte === '') return 'Écris ton pseudo.';
  if (texte.length < PSEUDO_MIN || texte.length > PSEUDO_MAX) return `Un pseudo fait de ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères.`;
  if (!FORME_DU_PSEUDO.test(texte)) return 'Un pseudo s\'écrit avec des lettres sans accent, des chiffres et des tirets (- ou _), sans espace.';
  return '';
}

/** L'adresse fabriquée pour un pseudo. Les majuscules ne comptent pas : « Leya » et « leya » sont le même compte. */
export function adresseDuPseudo(pseudo) {
  return `${pseudoNet(pseudo).toLowerCase()}@${DOMAINE_DES_COMPTES}`;
}

/** Le pseudo qu'on lit dans une adresse fabriquée, en minuscules. Une chaîne vide si ce n'en est pas une. */
export function pseudoDeLAdresse(adresse) {
  if (typeof adresse !== 'string' || !adresse.endsWith(`@${DOMAINE_DES_COMPTES}`)) return '';
  const pseudo = adresse.slice(0, -DOMAINE_DES_COMPTES.length - 1);
  return erreurDuPseudo(pseudo) === '' ? pseudo : '';
}

export const MOT_DE_PASSE_MIN = 8;
/** Au-delà, le service qui garde les comptes n'en tient plus compte. */
export const MOT_DE_PASSE_MAX = 72;

/**
 * Ce qui ne va pas dans un mot de passe. « nouveau » : c'est un mot de passe qu'on choisit (à l'inscription, ou
 * quand on en change), et il doit être assez long. Pour se connecter, on demande seulement qu'il soit écrit : un
 * mot de passe choisi avec d'autres règles reste bon.
 */
export function erreurDuMotDePasse(motDePasse, { nouveau = false } = {}) {
  const texte = typeof motDePasse === 'string' ? motDePasse : '';
  if (texte === '') return 'Écris ton mot de passe.';
  if (!nouveau) return '';
  if (texte.length < MOT_DE_PASSE_MIN) return `Un mot de passe fait au moins ${MOT_DE_PASSE_MIN} caractères.`;
  if (texte.length > MOT_DE_PASSE_MAX) return `Un mot de passe fait au plus ${MOT_DE_PASSE_MAX} caractères.`;
  return '';
}

/**
 * Ce qui ne va pas quand on veut changer de mot de passe, avant de rien demander au service : { champ, texte },
 * « champ » disant où est le problème ('actuel' ou 'nouveau'). null si tout est bon. Le mot de passe actuel,
 * lui, c'est le service qui dira s'il est le bon.
 */
export function erreurDuChangement(actuel, nouveau) {
  if (typeof actuel !== 'string' || actuel === '') return { champ: 'actuel', texte: 'Écris ton mot de passe actuel.' };
  if (typeof nouveau !== 'string' || nouveau === '') return { champ: 'nouveau', texte: 'Écris ton nouveau mot de passe.' };
  const probleme = erreurDuMotDePasse(nouveau, { nouveau: true });
  if (probleme !== '') return { champ: 'nouveau', texte: probleme };
  if (nouveau === actuel) return { champ: 'nouveau', texte: messageDErreur('meme-mot-de-passe') };
  return null;
}

/**
 * Un mot de passe provisoire : celui que la personne qui s'occupe du site donne à quelqu'un qui a oublié le
 * sien. Il a toujours la même forme, trois groupes de quatre signes (« 3f9a-0c41-b7e2 ») : c'est
 * gestion.mot_de_passe_provisoire, dans outils/comptes.sql, qui le fabrique.
 */
const FORME_DU_PROVISOIRE = /^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/;

/** Vrai si ce mot de passe a la forme d'un mot de passe provisoire : il faut alors proposer d'en changer. */
export function motDePasseProvisoire(motDePasse) {
  return typeof motDePasse === 'string' && FORME_DU_PROVISOIRE.test(motDePasse);
}

export const CONTACT_MAX = 254;
const FORME_DU_CONTACT = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** L'adresse e-mail telle qu'on la garde : sans espaces autour. Une chaîne vide si la personne n'en donne pas. */
export function contactNet(adresse) {
  return typeof adresse === 'string' ? adresse.trim() : '';
}

/** Ce qui ne va pas dans l'adresse e-mail que la personne donne. Elle est facultative : vide, elle est bonne. */
export function erreurDuContact(adresse) {
  const texte = contactNet(adresse);
  if (texte === '') return '';
  if (texte.length < 6 || texte.length > CONTACT_MAX || !FORME_DU_CONTACT.test(texte)) return 'Cette adresse e-mail n\'a pas l\'air complète.';
  return '';
}

// ---------- Ce qu'on dit quand ça ne marche pas ----------

/** Les pannes que le site sait nommer (voir js/nuage.js), et la phrase à afficher pour chacune. */
const MESSAGES = {
  'pseudo-pris': 'Ce pseudo est déjà pris. Choisis-en un autre.',
  identifiants: 'Pseudo ou mot de passe incorrect.',
  'mot-de-passe-faible': 'Ce mot de passe est trop simple. Choisis-en un plus long.',
  'mot-de-passe-actuel': 'Ton mot de passe actuel n\'est pas le bon.',
  'meme-mot-de-passe': 'Choisis un mot de passe différent de l\'actuel.',
  'trop-d-essais': 'Trop d\'essais d\'affilée. Attends quelques minutes, puis réessaie.',
  refus: 'Ce compte n\'a pas pu être créé. Vérifie ton pseudo.',
  session: 'Ta connexion a expiré. Reconnecte-toi.',
  disparu: 'Ce compte n\'existe plus.',
  'trop-gros': 'Ta sauvegarde est trop grosse pour être envoyée.',
  image: 'Cette image n\'a pas pu être enregistrée. Choisis-en une autre.',
  appareil: 'Cet appareil refuse d\'enregistrer ta connexion.',
  ancien: 'Le site a changé depuis que cette page est ouverte. Recharge la page.',
  panne: 'Les comptes ne répondent pas pour l\'instant. Réessaie dans un moment.',
};

/** La phrase à afficher pour une panne. Une panne inconnue est dite comme une panne du service. */
export function messageDErreur(code) {
  return Object.prototype.hasOwnProperty.call(MESSAGES, code) ? MESSAGES[code] : MESSAGES.panne;
}

// ---------- La connexion : ce que le navigateur en retient ----------

/**
 * Lit ce que le service rend à l'inscription, à la connexion ou au renouvellement, et en fait une connexion :
 * { id, pseudo, jeton, relance, fin }. « jeton » ouvre les tables pendant une heure ; « relance » sert à en
 * obtenir un autre ; « fin » est l'heure où le jeton expire, comptée avec l'horloge de l'appareil (« maintenant »,
 * en millisecondes). Rend null si la réponse n'est pas une connexion.
 */
export function connexionLue(reponse, maintenant) {
  if (!estUnObjet(reponse) || typeof reponse.access_token !== 'string' || reponse.access_token === '') return null;
  if (typeof reponse.refresh_token !== 'string' || reponse.refresh_token === '') return null;
  const personne = estUnObjet(reponse.user) ? reponse.user : {};
  if (typeof personne.id !== 'string' || personne.id === '') return null;
  const duree = Number(reponse.expires_in);
  const fin = maintenant + (Number.isFinite(duree) && duree > 0 ? duree : 3600) * 1000;
  // Le pseudo tel que la personne l'a écrit est dans ses données ; son adresse le donne en minuscules. Si les
  // deux ne vont pas ensemble, c'est l'adresse qui fait foi : c'est elle qui ouvre le compte.
  const deLAdresse = pseudoDeLAdresse(personne.email);
  const ecrit = estUnObjet(personne.user_metadata) ? pseudoNet(personne.user_metadata.pseudo) : '';
  const pseudo = ecrit !== '' && ecrit.toLowerCase() === deLAdresse ? ecrit : deLAdresse;
  return { id: personne.id, pseudo, jeton: reponse.access_token, relance: reponse.refresh_token, fin };
}

/** Vrai si le jeton d'une connexion expire bientôt (dans moins d'une minute) : il faut le renouveler avant de s'en servir. */
export function aRenouveler(connexion, maintenant, marge = 60000) {
  return !connexion || !Number.isFinite(connexion.fin) || connexion.fin - maintenant < marge;
}

/** Change de numéro quand la forme de ce que le navigateur retient d'un compte change. */
export const VERSION_DU_COMPTE = 1;

/** Ce que le navigateur retient quand personne n'est connecté. */
export function compteVide() {
  return { connexion: null, memoire: null, modifie: {}, provisoire: false, visible: null };
}

function connexionGardee(valeur) {
  if (!estUnObjet(valeur)) return null;
  const { id, pseudo, jeton, relance, fin } = valeur;
  if (typeof id !== 'string' || id === '' || typeof jeton !== 'string' || jeton === '' || typeof relance !== 'string' || relance === '') return null;
  return { id, pseudo: erreurDuPseudo(pseudo) === '' ? pseudoNet(pseudo) : '', jeton, relance, fin: Number.isFinite(fin) ? fin : 0 };
}

function souvenirGarde(valeur) {
  if (!estUnObjet(valeur) || typeof valeur.empreinte !== 'string') return null;
  return { vu: typeof valeur.vu === 'string' ? valeur.vu : null, empreinte: valeur.empreinte };
}

/**
 * Relit ce que le navigateur a retenu d'un compte. Ne plante jamais : ce qui est illisible est oublié.
 * - connexion : la personne connectée, ou null ;
 * - memoire   : pour le compte « id », ce qu'on a noté de chaque sauvegarde la dernière fois que l'appareil et
 *               le compte étaient d'accord ({ vu, empreinte }, voir quoiFaire) ;
 * - modifie   : pour chaque sauvegarde, l'heure du dernier changement fait sur cet appareil ;
 * - provisoire : vrai si la personne s'est connectée avec un mot de passe provisoire et n'en a pas encore
 *               changé : le site le lui rappelle ;
 * - visible   : vrai si elle montre son profil aux autres, faux si elle le garde pour elle, null tant qu'on
 *               ne l'a pas demandé au compte (voir js/joueur.js).
 */
export function depuisSauvegardeDuCompte(donnees) {
  const compte = compteVide();
  if (!estUnObjet(donnees) || donnees.version !== VERSION_DU_COMPTE) return compte;
  compte.connexion = connexionGardee(donnees.connexion);
  if (estUnObjet(donnees.memoire) && typeof donnees.memoire.id === 'string' && donnees.memoire.id !== '') {
    compte.memoire = { id: donnees.memoire.id };
    for (const nom of SAUVEGARDES) {
      const souvenir = souvenirGarde(donnees.memoire[nom]);
      if (souvenir) compte.memoire[nom] = souvenir;
    }
  }
  if (estUnObjet(donnees.modifie)) {
    for (const nom of SAUVEGARDES) {
      if (Number.isFinite(donnees.modifie[nom]) && donnees.modifie[nom] > 0) compte.modifie[nom] = donnees.modifie[nom];
    }
  }
  compte.provisoire = compte.connexion !== null && donnees.provisoire === true;
  compte.visible = compte.connexion !== null && typeof donnees.visible === 'boolean' ? donnees.visible : null;
  return compte;
}

/** Ce qu'on écrit dans le navigateur pour retenir un compte. */
export function pourSauvegardeDuCompte(compte) {
  return {
    version: VERSION_DU_COMPTE,
    connexion: compte.connexion,
    memoire: compte.memoire,
    modifie: compte.modifie,
    provisoire: compte.provisoire === true,
    visible: compte.connexion && typeof compte.visible === 'boolean' ? compte.visible : null,
  };
}

// ---------- Les sauvegardes : ce qu'elles contiennent ----------

/**
 * Une marque courte pour un texte : deux textes différents n'ont, en pratique, jamais la même. Elle sert à savoir
 * si une sauvegarde a changé sur l'appareil depuis la dernière fois, sans garder le texte en double.
 */
export function empreinte(texte) {
  if (typeof texte !== 'string') return '';
  let marque = 0x811c9dc5;
  for (let i = 0; i < texte.length; i += 1) {
    marque ^= texte.charCodeAt(i);
    marque = Math.imul(marque, 0x01000193);
  }
  return `${texte.length}-${(marque >>> 0).toString(36)}`;
}

/** Le nombre de tournois terminés qu'une sauvegarde des tournois a gardés : un vainqueur par tournoi. */
function nombreDeSacres(sacres) {
  if (!estUnObjet(sacres)) return 0;
  const liste = (valeur) => (Array.isArray(valeur) ? valeur.length : 0);
  const parCategorie = estUnObjet(sacres.categories) ? Object.values(sacres.categories).reduce((total, valeur) => total + liste(valeur), 0) : 0;
  return liste(sacres.nommes) + liste(sacres.liste) + parCategorie;
}

/**
 * Vrai si une sauvegarde ne contient rien que la personne ait fait : c'est celle d'un site jamais utilisé.
 * « donnees » est la sauvegarde telle que le site l'écrit (voir pourSauvegarde dans js/logique.js,
 * pourSauvegardeDuGoat dans js/tournoi.js et pourSauvegardeDesCartes dans js/cartes.js).
 */
export function sauvegardeVide(nom, donnees) {
  if (!estUnObjet(donnees)) return true;
  if (nom === 'liste') return nombreDeCles(donnees.choix) === 0 && nombreDeCles(donnees.ajouts) === 0;
  if (nom === 'goat') {
    const historique = Array.isArray(donnees.historique) ? donnees.historique.length : 0;
    return !estUnObjet(donnees.tournoi) && nombreDeSacres(donnees.sacres) === 0 && nombreDeCles(donnees.carnet) === 0 && historique === 0;
  }
  if (nom === 'cartes') return nombreDeCles(donnees.possedees) === 0 && !(Number(donnees.ouverts) > 0) && !(Number(donnees.gemmes) > 0);
  return true;
}

/** Le nombre de duels qu'un carnet a notés : chaque duel a fait gagner un jeu. */
function nombreDeDuels(carnet) {
  if (!estUnObjet(carnet)) return 0;
  return Object.values(carnet).reduce((total, ligne) => total + (estUnObjet(ligne) && Number.isInteger(ligne.gagnes) && ligne.gagnes > 0 ? ligne.gagnes : 0), 0);
}

/**
 * Ce que contiennent trois sauvegardes, en quatre nombres : les GOTY élus, les tournois terminés, les duels
 * joués, les cartes. C'est ce qu'on montre à la personne quand elle doit choisir entre deux sauvegardes.
 */
export function resumeDesSauvegardes(sauvegardes) {
  const { liste, goat, cartes } = estUnObjet(sauvegardes) ? sauvegardes : {};
  return {
    goty: estUnObjet(liste) ? nombreDeCles(liste.choix) : 0,
    tournois: estUnObjet(goat) ? nombreDeSacres(goat.sacres) : 0,
    duels: estUnObjet(goat) ? nombreDeDuels(goat.carnet) : 0,
    cartes: estUnObjet(cartes) ? nombreDeCles(cartes.possedees) : 0,
  };
}

/** Un résumé en clair : « 12 GOTY, 3 tournois terminés, 45 duels joués et 40 cartes ». On ne dit que ce qu'il y a. */
export function resumeEnClair(resume) {
  const pluriel = (nombre, un, plusieurs) => `${nombre} ${nombre > 1 ? plusieurs : un}`;
  const morceaux = [];
  if (resume.goty > 0) morceaux.push(`${resume.goty} GOTY`);
  if (resume.tournois > 0) morceaux.push(pluriel(resume.tournois, 'tournoi terminé', 'tournois terminés'));
  if (resume.duels > 0) morceaux.push(pluriel(resume.duels, 'duel joué', 'duels joués'));
  if (resume.cartes > 0) morceaux.push(pluriel(resume.cartes, 'carte', 'cartes'));
  if (morceaux.length === 0) return 'Rien pour l\'instant';
  if (morceaux.length === 1) return morceaux[0];
  return `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}`;
}

/** Une valeur écrite toujours de la même façon, quel que soit l'ordre de ses rubriques. */
function enOrdre(valeur) {
  if (Array.isArray(valeur)) return valeur.map(enOrdre);
  if (!estUnObjet(valeur)) return valeur;
  return Object.fromEntries(Object.keys(valeur).sort().map((cle) => [cle, enOrdre(valeur[cle])]));
}

/** Vrai si deux sauvegardes disent la même chose. (Le compte ne rend pas les rubriques dans l'ordre où on les a écrites.) */
export function memesDonnees(a, b) {
  return JSON.stringify(enOrdre(a)) === JSON.stringify(enOrdre(b));
}

// ---------- Envoyer, recevoir, ou demander ----------

/**
 * Ce qu'il faut faire d'une sauvegarde, entre l'appareil et le compte : 'rien', 'envoyer' (l'appareil a du
 * nouveau), 'recevoir' (le compte a du nouveau) ou 'conflit' (les deux ont quelque chose de différent, et on ne
 * sait pas lequel garder : c'est à la personne de le dire).
 * - local    : ce que l'appareil a, { texte, donnees, vide } ;
 * - distant  : ce que le compte a, { maj, donnees, vide }. « maj » : la date de son dernier changement, écrite
 *              par le compte. « donnees » et « vide » ne servent que si on a dû lire la sauvegarde du compte :
 *              la première fois, quand sa date a changé depuis le souvenir, ou quand l'appareil n'a rien ;
 * - souvenir : ce qu'on avait noté la dernière fois que les deux étaient d'accord, { vu, empreinte } : la date
 *              du compte ce jour-là, et la marque du texte de l'appareil. null la première fois ;
 * - modifie  : l'heure du dernier changement fait sur cet appareil, en millisecondes (0 si on ne sait pas).
 *
 * Un appareil qui n'a rien ne vide jamais le compte : il reprend ce que le compte a. (Rien, sur le site, ne
 * permet de vider une sauvegarde : si elle est vide, c'est que le navigateur l'a perdue, ou qu'il est neuf.)
 * La première fois (à la connexion) : deux sauvegardes différentes font un conflit. Ensuite : celui des deux
 * qui a changé l'emporte ; si les deux ont changé (deux appareils, dont un resté sans réseau), le changement le
 * plus récent l'emporte.
 */
export function quoiFaire({ local, distant, souvenir = null, modifie = 0 }) {
  if (local.vide) return distant.vide ? 'rien' : 'recevoir';
  if (!souvenir) {
    if (distant.vide) return 'envoyer';
    return memesDonnees(local.donnees, distant.donnees) ? 'rien' : 'conflit';
  }
  const localChange = empreinte(local.texte) !== souvenir.empreinte;
  const distantChange = (distant.maj || null) !== (souvenir.vu || null);
  if (!distantChange) return localChange ? 'envoyer' : 'rien';
  // Le compte n'a plus cette sauvegarde (elle a été remise à zéro) : l'appareil la lui redonne.
  if (distant.vide) return 'envoyer';
  if (!localChange) return 'recevoir';
  if (memesDonnees(local.donnees, distant.donnees)) return 'rien';
  const dateDuCompte = Date.parse(distant.maj);
  return modifie > 0 && Number.isFinite(dateDuCompte) && modifie > dateDuCompte ? 'envoyer' : 'recevoir';
}
