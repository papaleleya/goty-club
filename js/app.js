// GOTY Club : le chef d'orchestre.
// Il charge les nommés, garde la liste et le tournoi du GOAT en mémoire, affiche le bon écran selon l'adresse
// (#accueil, #2007, #liste, #goat, #duel, #cartes, #collection) et passe la main au module de chaque écran.
// Si la personne a un compte, il le prévient à chaque changement : ses sauvegardes y sont gardées (js/compte.js).
// Les cartes, elles, ne sont pas une sauvegarde du navigateur : c'est le service des comptes qui les tire et qui
// garde la collection (js/classeur.js).

import { VERSION_DE_SAUVEGARDE, anneesDe, listeVide } from './logique.js';
import { creerAccueil } from './ecran-accueil.js';
import { creerCreation } from './ecran-creation.js';
import { creerListe } from './ecran-liste.js';
import { creerProfil } from './ecran-profil.js';
import { creerEcranDuCompte } from './ecran-compte.js';
import { creerJoueur } from './ecran-joueur.js';
import { creerCommunaute } from './ecran-communaute.js';
import { creerPresentation } from './ecran-presentation.js';
import { creerGoat } from './ecran-goat.js';
import { creerDuel } from './ecran-duel.js';
import { creerCartes } from './ecran-cartes.js';
import { creerCollection } from './ecran-collection.js';
import { creerClassement } from './ecran-classement.js';
import { creerEchanges } from './ecran-echanges.js';
import { creerEcranAventure } from './ecran-aventure.js';
import { creerAventure } from './aventure.js';
import { adresseDeLaCollection, joueurDeLaCollection } from './classement.js';
import { boostersDuSite, classeurVide, creerLaSerie } from './cartes.js';
import { CATEGORIES } from './categories.js';
import { creerClasseur } from './classeur.js';
import { CLE_DU_COMPTE, creerCompte } from './compte.js';
import { comptesOuverts } from './comptes.js';
import { creerAvis } from './ecran-avis.js';
import { creerFete } from './fete.js';
import { creerFiche } from './fiche.js';
import { adresseDuJoueur, joueurDeLAdresse } from './joueur.js';
import {
  GOATY_GAMES_EN_LIGNE,
  creerMenu,
  demandeDEssai,
  ecrireLEssai,
  ecrireLEssaiDesLR,
  essaiDesLROuvert,
  lireLEssai,
  lireLEssaiDesLR,
  mondeDe,
  mondeOuvert,
} from './menu.js';
import { creerNuage } from './nuage.js';
import { creerPartage } from './partage.js';
import { creerSons } from './sons.js';
import { VERSION_DU_GOAT, goatVide, tournoiGarde } from './tournoi.js';
import { animer } from './dom.js';
import { CLE, CLE_DU_GOAT, chargerGoat, chargerListe, enregistrerGoat, enregistrerListe, stockageDuNavigateur, texteDuGoat, texteEnregistre } from './stockage.js';

const TITRES_DE_PAGE = {
  accueil: 'GOTY Club · Accueil',
  creation: 'GOTY Club · Créer ma liste',
  liste: 'GOTY Club · Ma liste',
  profil: 'GOTY Club · Mon profil',
  'profil-prive': 'GOTY Club · Éditer mon profil',
  joueur: 'GOTY Club · Profil d\'un joueur', // l'écran y met le pseudo une fois le profil arrivé (voir js/ecran-joueur.js)
  communaute: 'GOTY Club · Communauté',
  goat: 'GOTY Club · Tournoi du GOAT',
  duel: 'GOTY Club · Tournoi du GOAT',
  cartes: 'Goaty Games · Boosters',
  collection: 'Goaty Games · Ma collection', // celle d'un autre joueur : l'écran y met son pseudo (voir js/ecran-collection.js)
  classement: 'Goaty Games · Classement',
  echanges: 'Goaty Games · Échanges',
  aventure: 'Goaty Games · Aventure',
};

// Tout ce que les écrans ont besoin de connaître.
const app = {
  nommes: {}, // le contenu de data/nommes.json
  annees: [], // les années du site, dans l'ordre
  jaquettes: {}, // le contenu de data/jaquettes.json : l'image de chaque nommé
  categories: {}, // le contenu de data/categories.json : les catégories de chaque jeu (RPG, FPS…)
  notoriete: {}, // le contenu de data/notoriete.json : le niveau de notoriété de chaque jeu, pour les tirages
  catalogue: {}, // tous les jeux du site, année par année : les nommés, puis la réserve (data/reserve.json).
  // La réserve ne s'affiche pas dans les listes de GOTY : elle nourrit les tournois par catégorie.
  liste: listeVide(), // la liste de la personne : ses GOTY et ses jeux ajoutés
  goat: goatVide(), // le tournoi du GOAT en cours et les GOAT déjà sacrés (voir js/tournoi.js)
  // Les cartes à collectionner (voir js/cartes.js) : une carte par jeu du catalogue, les boosters qu'on peut
  // ouvrir (celui de tous les jeux, le Premium de la semaine), et le classeur de la personne (ses cartes, ses
  // gemmes, son stock de boosters). Le classeur est tenu par le service des comptes : « cartes » le lui demande
  // et lui passe les demandes (voir js/classeur.js), et « classeur » est ce qu'il a rendu en dernier.
  serie: { cartes: [], parId: new Map() },
  boosters: [],
  classeur: classeurVide(),
  cartes: null,
  cinematiques: {}, // le contenu de data/cinematiques.json : les cartes qui ont un film (voir js/ouverture.js)
  // 'accueil', 'creation', 'liste', 'profil' (son profil : tel que les autres le voient quand on est connecté, sinon
  // la vue privée), 'profil-prive' (la vue privée : son compte, ses tournois, la roulette), 'joueur' (le profil
  // d'un autre joueur), 'communaute',
  ecran: 'accueil',
  // 'goat' (le hall du tournoi), 'duel' (le tournoi), 'cartes' (les boosters) ou 'collection' (les cartes gagnées)
  annee: null, // l'année affichée par l'écran de création
  joueur: '', // le pseudo du joueur dont on regarde le profil, lu dans l'adresse (« #joueur-Leya ») ; le sien sur « #profil »
  collectionDe: '', // le pseudo du joueur dont on regarde la collection (« #collection-Mika ») ; vide pour la sienne
  revu: null, // le tournoi de l'historique qu'on est en train de revoir (voir historiqueDe dans js/tournoi.js), ou null
  fete: creerFete(document.getElementById('fete')), // les confettis
  sons: creerSons(stockageDuNavigateur()), // les petits sons
  partage: null, // la fenêtre de partage (voir js/partage.js), créée au démarrage
  fiche: null, // la fiche d'un jeu, ouverte par les boutons « Résumé » (voir js/fiche.js), créée au démarrage
  avis: null, // les avis des joueurs : le bloc de la fiche et les listes des profils (voir js/ecran-avis.js), créés au démarrage
  compte: null, // le compte de la personne (voir js/compte.js), préparé au démarrage : la connexion, et ses sauvegardes en ligne
  ecranDuCompte: null, // le bloc « Ton compte » du profil et sa fenêtre (voir js/ecran-compte.js), créés au démarrage
  presentation: null, // la fenêtre « Personnaliser mon profil » (voir js/ecran-presentation.js), créée au démarrage
  aller,
  changerListe,
  relireLaListe,
  changerGoat,
  relireLeGoat,
  mesurerLaBarre,
};

const zones = {
  accueil: document.getElementById('ecran-accueil'),
  creation: document.getElementById('ecran-creation'),
  liste: document.getElementById('ecran-liste'),
  profil: document.getElementById('ecran-profil'),
  joueur: document.getElementById('ecran-joueur'),
  communaute: document.getElementById('ecran-communaute'),
  goat: document.getElementById('ecran-goat'),
  duel: document.getElementById('ecran-duel'),
  cartes: document.getElementById('ecran-cartes'),
  collection: document.getElementById('ecran-collection'),
  classement: document.getElementById('ecran-classement'),
  echanges: document.getElementById('ecran-echanges'),
  aventure: document.getElementById('ecran-aventure'),
};
let menu = null; // le menu du site (voir js/menu.js), branché au démarrage
// Goaty Games (les cartes) est ouvert à tout le monde depuis le 5 décembre 2026 (voir GOATY_GAMES_EN_LIGNE dans
// js/menu.js). S'il ne l'était pas : en ligne, le menu ne le proposerait pas et ses adresses ramèneraient à
// l'accueil, sauf sur un appareil qui aurait suivi le lien caché de l'essai (voir MOT_DE_L_ESSAI, au même
// endroit). La feuille de style lit ces deux marques :
// « data-goaty-ouvert » montre les cartes dans le menu, « data-goaty-essai » la ligne « Version d'essai ».
const lienSuivi = suivreLeLienDeLEssai(); // ce que demandait l'adresse d'arrivée, si c'était un lien de l'essai
const essaiSuivi = lienSuivi === 'entrer' || lienSuivi === 'lr'; // même si le navigateur refuse de le retenir : pour cette page
const enEssai = essaiSuivi || lireLEssai(stockageDuNavigateur());
const goatyOuvert = mondeOuvert('goaty', location.hostname, GOATY_GAMES_EN_LIGNE, enEssai);
document.documentElement.toggleAttribute('data-goaty-ouvert', goatyOuvert);
app.goatyOuvert = goatyOuvert; // le profil d'un joueur ne montre ses cartes que là où elles sont ouvertes
document.documentElement.toggleAttribute('data-goaty-essai', enEssai && !GOATY_GAMES_EN_LIGNE);
// L'essai des LR (voir MOT_DES_LR dans js/menu.js) : sur un appareil entré par ce lien-là, chaque booster est
// gratuit et contient une LR. L'écran des boosters le lit ici ; « data-goaty-lr » montre la ligne qui le dit.
app.essaiDesLR = essaiDesLROuvert(enEssai, lienSuivi, lireLEssaiDesLR(stockageDuNavigateur()));
document.documentElement.toggleAttribute('data-goaty-lr', app.essaiDesLR);
const teinteDuNavigateur = document.querySelector('meta[name="theme-color"]');
const alerteSauvegarde = document.getElementById('alerte-sauvegarde');
let ecrans = null;
let dejaAffiche = false;
let texteConnu = null; // ce que contenait le stockage du navigateur la dernière fois qu'on l'a lu ou écrit
let texteDuGoatConnu = null; // la même chose pour le tournoi du GOAT
let sauvegardeEnPanne = false; // vrai tant que le dernier choix n'a pas pu être enregistré

// ---------- Adresses : une par écran, pour que « Retour » et le rechargement fonctionnent ----------

function adresseDe(ecran, annee) {
  if (ecran === 'creation') return `#${annee}`;
  if (ecran === 'liste') return '#liste';
  if (ecran === 'profil') return '#profil';
  if (ecran === 'profil-prive') return '#profil-prive';
  if (ecran === 'joueur') return adresseDuJoueur(annee); // le profil d'un joueur, par son pseudo : « #joueur-Leya »
  if (ecran === 'communaute') return '#communaute';
  if (ecran === 'goat') return '#goat';
  if (ecran === 'duel') return '#duel';
  if (ecran === 'revoir') return `#revoir-${annee}`; // un tournoi de l'historique, par son numéro
  if (ecran === 'cartes') return '#cartes';
  if (ecran === 'collection') return annee ? adresseDeLaCollection(annee) : '#collection'; // celle d'un autre joueur, par son pseudo
  if (ecran === 'classement') return '#classement';
  if (ecran === 'echanges') return '#echanges';
  if (ecran === 'aventure') return annee ? `#aventure-${annee}` : '#aventure'; // un combat, par son identifiant : « #aventure-2007-3 »
  return '#accueil';
}

/**
 * Le lien caché de l'essai des cartes (voir MOT_DE_L_ESSAI dans js/menu.js). Si l'adresse de la page en est un,
 * le navigateur retient qu'il est dans l'essai (ou qu'il n'y est plus, pour « #essai-fin »), et l'adresse laisse
 * la place à celle d'un écran : les boosters, ou l'accueil. Un mot qui n'est pas le bon ramène à l'accueil, sans
 * rien dire. Le lien de l'essai des LR (voir MOT_DES_LR) fait entrer dans l'essai, et retient en plus qu'on y
 * est pour voir sortir des LR ; le lien ordinaire et « #essai-fin » font oublier ce second point. Rend ce que
 * l'adresse demandait, ou null si ce n'était pas une adresse de l'essai.
 */
function suivreLeLienDeLEssai() {
  const demande = demandeDEssai(location.hash.slice(1));
  if (!demande) return null;
  const dedans = demande === 'entrer' || demande === 'lr';
  if (dedans || demande === 'sortir') {
    ecrireLEssai(stockageDuNavigateur(), dedans);
    ecrireLEssaiDesLR(stockageDuNavigateur(), demande === 'lr');
  }
  // Une fois les cartes ouvertes à tout le monde, un ancien lien de l'essai mène encore aux boosters.
  const versLesCartes = dedans || (demande === 'rien' && GOATY_GAMES_EN_LIGNE);
  history.replaceState(null, '', adresseDe(versLesCartes ? 'cartes' : 'accueil'));
  return demande;
}

/** Le pseudo de la personne connectée, là où les comptes sont ouverts ; sinon une chaîne vide. */
function monPseudo() {
  if (!app.compte || !comptesOuverts(location.hostname)) return '';
  const etat = app.compte.etat();
  return etat.connecte ? etat.pseudo : '';
}

/**
 * Ce que « Profil » montre : pour quelqu'un de connecté, son profil tel que les autres le voient (son pseudo) ;
 * sinon, ou tant que son compte et l'appareil attendent qu'il choisisse entre deux sauvegardes, la vue privée
 * (une chaîne vide), où l'on crée son compte et où l'on fait ce choix.
 */
function vueDuProfil() {
  const moi = monPseudo();
  return moi !== '' && !app.compte.etat().conflit ? moi : '';
}

function lireLAdresse() {
  const texte = location.hash.slice(1);
  if (texte === 'liste') return { ecran: 'liste', annee: null };
  // « Profil », dans le menu : la vue que dit vueDuProfil. « Éditer le profil » mène à la vue privée.
  if (texte === 'profil') return { ecran: 'profil', annee: null, joueur: vueDuProfil() };
  if (texte === 'profil-prive') return { ecran: 'profil-prive', annee: null };
  // Le profil d'un joueur, par son pseudo. Si ce qui suit n'est pas un pseudo, l'écran dit que le lien ne mène à
  // aucun profil. Là où les comptes ne sont pas ouverts, il n'y a pas de profils : l'accueil. Son propre profil,
  // c'est « Profil ».
  if (texte.startsWith('joueur-') && comptesOuverts(location.hostname)) {
    const joueur = joueurDeLAdresse(texte);
    const moi = monPseudo();
    if (moi !== '' && joueur.toLowerCase() === moi.toLowerCase()) return { ecran: 'profil', annee: null, joueur: vueDuProfil(), adresse: '#profil' };
    return { ecran: 'joueur', annee: null, joueur };
  }
  // La communauté : là où les comptes sont ouverts, comme les profils qu'on y trouve.
  if (texte === 'communaute' && comptesOuverts(location.hostname)) return { ecran: 'communaute', annee: null };
  if (texte === 'goat') return { ecran: 'goat', annee: null };
  // Les écrans des cartes n'existent que si Goaty Games est ouvert ici. Sinon : l'accueil.
  if (texte === 'cartes' && goatyOuvert) return { ecran: 'cartes', annee: null };
  if (texte === 'collection' && goatyOuvert) return { ecran: 'collection', annee: null };
  // Le classement des collections, et la collection d'un autre joueur (« #collection-Mika ») : là où les cartes et
  // les comptes sont ouverts. Sa propre collection, c'est « #collection » ; une adresse qui ne porte pas un pseudo
  // mène au classement.
  if (texte === 'classement' && goatyOuvert && comptesOuverts(location.hostname)) return { ecran: 'classement', annee: null };
  // Les échanges : là où les cartes et les comptes sont ouverts, eux aussi.
  if (texte === 'echanges' && goatyOuvert && comptesOuverts(location.hostname)) return { ecran: 'echanges', annee: null };
  // L'aventure, et l'un de ses combats (« #aventure-2007-3 ») : là où les cartes et les comptes sont ouverts, encore.
  // Un combat ne se lance que depuis l'aventure : l'écran ramène au hall une adresse de combat venue d'ailleurs.
  if (goatyOuvert && comptesOuverts(location.hostname)) {
    if (texte === 'aventure') return { ecran: 'aventure', annee: null };
    const combat = /^aventure-((?:19|20)[0-9]{2}-[1-9])$/.exec(texte);
    if (combat) return { ecran: 'aventure', annee: null, combat: combat[1] };
  }
  if (texte.startsWith('collection-') && goatyOuvert && comptesOuverts(location.hostname)) {
    const joueur = joueurDeLaCollection(texte);
    if (joueur === '') return { ecran: 'classement', annee: null, adresse: '#classement' };
    const moi = monPseudo();
    if (moi !== '' && joueur.toLowerCase() === moi.toLowerCase()) return { ecran: 'collection', annee: null, adresse: '#collection' };
    return { ecran: 'collection', annee: null, collectionDe: joueur };
  }
  // Revoir un ancien tournoi : l'écran des duels, avec ce tournoi-là. S'il n'est plus dans l'historique : le profil.
  const revoir = /^revoir-(\d{1,4})$/.exec(texte);
  if (revoir) {
    const revu = tournoiGarde(app.goat, Number(revoir[1]));
    return revu ? { ecran: 'duel', annee: null, revu } : { ecran: 'profil-prive', annee: null };
  }
  // L'écran des duels n'existe que s'il y a un tournoi à montrer. Sinon : le hall du GOAT.
  if (texte === 'duel') return { ecran: app.goat.tournoi ? 'duel' : 'goat', annee: null };
  if (/^\d{1,6}$/.test(texte)) {
    // Une année hors du programme est ramenée à la plus proche.
    const voulue = Number(texte);
    const annee = app.annees.reduce((proche, a) => (Math.abs(a - voulue) < Math.abs(proche - voulue) ? a : proche));
    return { ecran: 'creation', annee };
  }
  return { ecran: 'accueil', annee: null };
}

/** Change d'écran ou d'année. Tous les boutons du site passent par ici. */
function aller(ecran, annee) {
  const adresse = adresseDe(ecran, annee);
  const adresseActuelle = location.hash || adresseDe('accueil'); // sans dièse, on est sur l'accueil
  if (adresseActuelle === adresse) {
    // Même adresse (clic sur l'année déjà affichée, par exemple) : on remet simplement l'écran à neuf.
    appliquerLAdresse();
  } else {
    location.hash = adresse; // déclenche « hashchange », donc appliquerLAdresse()
  }
}

function appliquerLAdresse() {
  const elementActif = document.activeElement;
  const ecranDAvant = app.ecran;
  const destination = lireLAdresse();

  app.ecran = destination.ecran;
  app.revu = destination.revu || null;
  app.joueur = destination.joueur || '';
  app.collectionDe = destination.collectionDe || '';
  app.combat = destination.combat || '';
  // Son propre profil, demandé par son adresse de joueur : l'adresse devient « #profil ».
  if (destination.adresse && location.hash !== destination.adresse) history.replaceState(null, '', destination.adresse);
  if (destination.ecran === 'creation') {
    app.annee = destination.annee;
    if (location.hash !== adresseDe('creation', destination.annee)) {
      history.replaceState(null, '', adresseDe('creation', destination.annee));
    }
  }
  // « #duel » sans tournoi : on remet dans la barre d'adresse celle du hall, que l'écran montre vraiment.
  if (destination.ecran === 'goat' && !destination.revu && location.hash !== adresseDe('goat')) {
    history.replaceState(null, '', adresseDe('goat'));
  }

  if (sauvegardeEnPanne) enregistrer(); // nouvel essai : le navigateur accepte peut-être de nouveau
  for (const ecran of Object.values(ecrans)) ecran.reinitialiser();
  if (menu) menu.fermer(); // on change d'écran : le tiroir du menu se referme
  if (app.partage) app.partage.fermer(); // la fenêtre de partage ne suit pas
  if (app.fiche) app.fiche.fermer(); // la fiche d'un jeu non plus
  afficher();
  window.scrollTo(0, 0);
  if (ecrans[app.ecran].cadrer) ecrans[app.ecran].cadrer(); // l'écran peut descendre jusqu'à ce qui compte

  if (dejaAffiche) placerLeFocus(elementActif, ecranDAvant !== app.ecran);
  dejaAffiche = true;
}

/**
 * L'habit de la page, celui du monde où l'on est : « Rouge et noir » sur les écrans des cartes (« goaty »),
 * « Nuit bleue » partout ailleurs (« goty »). La feuille de style fait le reste (voir « L'habit de Goaty
 * Games », à la fin de css/cartes.css). L'en-tête suit : son logo, ses rubriques, sa porte. Sur un
 * téléphone, la barre du navigateur prend la couleur du haut de la page.
 */
function habiller() {
  const racine = document.documentElement;
  racine.dataset.monde = mondeDe(app.ecran);
  const couleur = getComputedStyle(racine).getPropertyValue('--nuit').trim();
  if (couleur && teinteDuNavigateur) teinteDuNavigateur.content = couleur;
}

/**
 * La zone de la page qu'un écran montre. « Profil » en a deux : celle du profil d'un joueur (le sien, tel que les
 * autres le voient), pour quelqu'un de connecté ; sinon celle de la vue privée, comme « Éditer le profil ».
 */
function zoneDe(ecran) {
  if (ecran === 'profil') return app.joueur !== '' ? zones.joueur : zones.profil;
  if (ecran === 'profil-prive') return zones.profil;
  return zones[ecran];
}

function afficher() {
  document.title = TITRES_DE_PAGE[app.ecran];
  habiller();
  const affichee = zoneDe(app.ecran);
  for (const zone of Object.values(zones)) {
    zone.hidden = zone !== affichee;
  }
  // La collection d'un autre joueur : on y arrive par le classement, qui reste allumé dans le menu.
  if (menu) menu.afficher(app.ecran === 'collection' && app.collectionDe ? 'classement' : app.ecran);
  ecrans[app.ecran].afficher();
  mesurerLaBarre();
}

/**
 * Dit à la page la hauteur de la barre du bas de l'écran affiché (zéro s'il n'en a pas) :
 * au clavier, l'élément qui reçoit le focus ne passe jamais dessous (voir « scroll-padding-bottom »).
 */
function mesurerLaBarre() {
  const zone = zoneDe(app.ecran);
  const barre = zone.querySelector('.barre-bas');
  const reglages = document.documentElement.style;
  reglages.setProperty('--hauteur-barre-bas', `${barre ? barre.offsetHeight : 0}px`);
  // Ce qu'il y a au-dessus de l'écran affiché : l'en-tête, et le bandeau d'alerte s'il est là. Avec la barre,
  // la feuille de style en déduit la hauteur qu'il reste, pour qu'un écran presque vide remplisse quand même
  // la fenêtre et que sa barre reste tout en bas (voir « .creation » dans css/styles.css).
  reglages.setProperty('--hauteur-entete', `${Math.round(zone.getBoundingClientRect().top + window.scrollY)}px`);
}

// ---------- Clavier : où va le focus après un changement d'écran ou d'année ----------

/** Le titre de l'écran affiché. L'écran du tournoi en a deux (le duel, le sacre) : on prend celui qui se voit. */
function titreDeLEcran() {
  const titres = Array.from(zoneDe(app.ecran).querySelectorAll('[data-titre-ecran]'));
  return titres.find((titre) => titre.getClientRects().length > 0) || titres[0];
}

function placerLeFocus(elementActif, ecranChange) {
  const encoreUtilisable =
    elementActif instanceof HTMLElement &&
    elementActif.isConnected &&
    !elementActif.disabled &&
    elementActif.getClientRects().length > 0;

  // Dans la frise et la barre du bas, le focus reste où il est : on peut enchaîner
  // « Année suivante » ou « Passer » avec la touche Entrée.
  if (!ecranChange && encoreUtilisable && elementActif.closest('.frise, .barre-bas')) return;

  // « Passer » disparaît quand l'année a déjà son GOTY : « Année suivante » prend le relais.
  if (!ecranChange && elementActif instanceof HTMLElement && elementActif.id === 'creation-passer') {
    document.getElementById('creation-suivant').focus({ preventScroll: true });
    return;
  }

  // Sinon, le focus va sur le titre du nouvel écran : la touche Tab repart de là.
  titreDeLEcran().focus({ preventScroll: true });
}

// ---------- La liste de la personne ----------

/** Chaque choix passe par ici : la liste est enregistrée tout de suite dans le navigateur. */
function changerListe(liste) {
  app.liste = liste;
  enregistrer();
  if (!sauvegardeEnPanne) app.compte.aChange('liste'); // elle part aussi dans le compte, si la personne en a un
}

function enregistrer() {
  const stockage = stockageDuNavigateur();
  sauvegardeEnPanne = !enregistrerListe(app.nommes, app.liste, stockage);
  if (!sauvegardeEnPanne) texteConnu = texteEnregistre(stockage);
  signalerLaSauvegarde(!sauvegardeEnPanne);
}

/**
 * Relit la liste si elle a changé ailleurs (dans un autre onglet, par exemple).
 * Appelée avant chaque choix : un onglet resté ouvert n'écrase jamais ce qui a été élu dans un autre.
 * Renvoie true si la liste en mémoire a été remplacée.
 */
function relireLaListe() {
  if (sauvegardeEnPanne) return false; // ce qu'on a en mémoire n'est pas encore enregistré : on le garde
  const stockage = stockageDuNavigateur();
  const texte = texteEnregistre(stockage);
  if (texte === texteConnu) return false;
  texteConnu = texte;
  app.liste = chargerListe(app.nommes, stockage);
  return true;
}

function signalerLaSauvegarde(reussie) {
  // Le texte n'est écrit qu'au moment de l'afficher, pour que les lecteurs d'écran l'annoncent.
  alerteSauvegarde.firstElementChild.textContent = reussie
    ? ''
    : "Impossible d'enregistrer ta liste sur cet appareil. Elle sera perdue si tu fermes la page.";
  alerteSauvegarde.hidden = reussie;
}

// ---------- Le tournoi du GOAT ----------

/** Chaque choix du tournoi passe par ici : il est enregistré tout de suite dans le navigateur. */
function changerGoat(goat) {
  app.goat = goat;
  const stockage = stockageDuNavigateur();
  if (enregistrerGoat(goat, stockage)) {
    texteDuGoatConnu = texteDuGoat(stockage);
    app.compte.aChange('goat');
  }
}

/**
 * Relit le tournoi s'il a changé ailleurs (dans un autre onglet, par exemple). Appelée avant chaque choix.
 * Renvoie true si le tournoi en mémoire a été remplacé.
 */
function relireLeGoat() {
  const stockage = stockageDuNavigateur();
  const texte = texteDuGoat(stockage);
  if (texte === texteDuGoatConnu) return false;
  texteDuGoatConnu = texte;
  app.goat = chargerGoat(stockage);
  return true;
}

/** Si la liste ou le tournoi ont changé ailleurs, on les relit et on met l'écran à jour. */
function resynchroniser() {
  const listeChangee = relireLaListe();
  const goatChange = relireLeGoat();
  if (!listeChangee && !goatChange) return;
  // Le tournoi affiché a disparu (remis à zéro ailleurs) : retour au hall du GOAT.
  // Un tournoi qu'on revoit a peut-être changé de place dans l'historique : on relit l'adresse.
  if (app.revu) appliquerLAdresse();
  else if (app.ecran === 'duel' && !app.goat.tournoi) aller('goat');
  else afficher();
}

// ---------- Démarrage ----------

function brancherLEntete() {
  menu = creerMenu(app); // le logo, les rubriques, le tiroir du téléphone, la porte entre les deux mondes
  document.getElementById('evitement').addEventListener('click', () => titreDeLEcran().focus());
  brancherLesSons();
}

function brancherLesSons() {
  const bouton = document.getElementById('son');
  const montrerLEtat = () => {
    const actif = app.sons.estActif();
    bouton.setAttribute('aria-pressed', actif ? 'true' : 'false');
    bouton.title = actif ? 'Couper le son' : 'Remettre le son';
  };
  montrerLEtat();
  bouton.addEventListener('click', () => {
    app.sons.basculer();
    montrerLEtat();
    animer(bouton.firstElementChild, [{ scale: 1 }, { scale: 1.25, offset: 0.4 }, { scale: 1 }], { duration: 280, easing: 'ease-out' });
  });

  // Chaque bouton fait un petit « toc ». Le premier écouteur passe avant tous les autres, le second après :
  // si le clic a déjà joué son propre son entre les deux (une élection, par exemple), le « toc » se tait.
  // Le bouton d'envoi d'un formulaire n'en fait pas : l'envoi joue toujours son propre son juste après.
  document.addEventListener('click', () => app.sons.debutDeClic(), true);
  document.addEventListener('click', (evenement) => {
    const clique = evenement.target instanceof Element ? evenement.target.closest('button, a') : null;
    if (clique && clique.type !== 'submit') app.sons.toc();
  });
}

/** Charge un fichier de données qui n'est qu'un plus : s'il manque ou s'il est illisible, le site fait sans. */
async function chargerEnPlus(adresse) {
  try {
    const reponse = await fetch(adresse);
    const contenu = reponse.ok ? await reponse.json() : null;
    return contenu && typeof contenu === 'object' && !Array.isArray(contenu) ? contenu : {};
  } catch {
    return {};
  }
}

async function demarrer() {
  // Les jaquettes et les catégories sont demandées tout de suite, en même temps que les nommés.
  // Sans jaquettes, le site marche quand même, sans images ; sans catégories, pas de tournoi par catégorie ;
  // sans notoriété, les tirages donnent la même chance à tous les jeux ; sans le fichier des raretés, celle des
  // cartes est calculée d'après la notoriété.
  const enPlus = Promise.all([
    chargerEnPlus('data/jaquettes.json'),
    chargerEnPlus('data/categories.json'),
    chargerEnPlus('data/reserve.json'),
    chargerEnPlus('data/notoriete.json'),
    chargerEnPlus('data/cinematiques.json'),
    chargerEnPlus('data/raretes.json'),
  ]);

  try {
    const reponse = await fetch('data/nommes.json');
    if (!reponse.ok) throw new Error(`data/nommes.json : réponse ${reponse.status}`);
    app.nommes = await reponse.json();
    app.annees = anneesDe(app.nommes);
    if (app.annees.length === 0) throw new Error('data/nommes.json ne contient aucune année');
  } catch (erreur) {
    // Sans les nommés, rien à afficher : on le dit simplement.
    document.getElementById('ecran-panne').hidden = false;
    return;
  }

  const [jaquettes, categories, reserve, notoriete, cinematiques, raretes] = await enPlus;
  app.jaquettes = jaquettes;
  app.categories = categories;
  app.notoriete = notoriete;
  app.cinematiques = cinematiques;
  // Le catalogue : pour chaque année du site, ses nommés puis sa réserve. Sans le fichier de la réserve,
  // ce sont simplement les nommés.
  app.catalogue = Object.fromEntries(
    app.annees.map((annee) => [annee, app.nommes[annee].concat(Array.isArray(reserve[annee]) ? reserve[annee] : [])]),
  );

  const stockage = stockageDuNavigateur();
  texteConnu = texteEnregistre(stockage);
  app.liste = chargerListe(app.nommes, stockage);
  texteDuGoatConnu = texteDuGoat(stockage);
  app.goat = chargerGoat(stockage);
  // Les cartes : une par jeu du catalogue. Leur rareté est dans data/raretes.json ; sans ce fichier, elle est
  // calculée d'après la notoriété, et sans la notoriété elles sont presque toutes R : le jeu marche quand même.
  app.serie = creerLaSerie(app.nommes, app.catalogue, app.notoriete, raretes);
  // Deux boosters : celui de tous les jeux, et le Premium de la semaine (voir PREMIUM dans js/cartes.js). Les
  // boosters par catégorie, eux, sont rangés (voir BOOSTERS_A_THEME) ; sans le fichier des catégories non plus,
  // il n'y en aurait pas.
  app.boosters = boostersDuSite(app.serie, CATEGORIES, app.categories);
  if (!stockage) {
    sauvegardeEnPanne = true;
    signalerLaSauvegarde(false);
  }

  // Le compte : hors des adresses où les comptes sont ouverts (voir COMPTES_EN_LIGNE dans js/comptes.js), il ne
  // demande rien à personne. Quand il reçoit des sauvegardes d'un autre appareil, il les écrit dans le
  // navigateur et le site les relit, comme s'il les avait changées dans un autre onglet.
  app.compte = creerCompte({
    nuage: creerNuage(),
    stockage,
    cles: { liste: CLE, goat: CLE_DU_GOAT },
    versions: { liste: VERSION_DE_SAUVEGARDE, goat: VERSION_DU_GOAT },
    ouvert: comptesOuverts(location.hostname),
    surReception: resynchroniser,
  });
  // Le classeur de la personne : ses cartes, ses gemmes, son stock de boosters. C'est le service des comptes
  // qui le garde et qui tire les cartes : il faut être connecté. Il n'est demandé que lorsqu'un écran des cartes
  // s'affiche. (Dans l'essai des LR, les cartes sont tirées ici, pour voir, et ne sont gardées nulle part.)
  app.cartes = creerClasseur({ compte: app.compte, serie: app.serie, boosters: app.boosters, essaiDesLR: app.essaiDesLR });
  app.classeur = app.cartes.etat().classeur;
  app.cartes.ecouter((etat) => {
    app.classeur = etat.classeur;
  });
  // L'aventure de la personne : ses victoires et ses étoiles. C'est le service des comptes qui les garde, et qui
  // rejoue chaque combat gagné avant de le compter. Elle n'est demandée que lorsque l'écran de l'aventure s'affiche.
  app.aventure = creerAventure({ compte: app.compte, serie: app.serie, categories: app.categories, classeur: app.cartes });

  app.partage = creerPartage(app);
  app.avis = creerAvis(app); // avant la fiche, qui montre les avis du jeu, et avant les profils, qui en listent
  app.fiche = creerFiche(app);
  app.ecranDuCompte = creerEcranDuCompte(app); // avant les écrans : le profil l'affiche, le profil d'un joueur l'ouvre
  app.presentation = creerPresentation(app); // la fenêtre « Personnaliser mon profil » : le bloc du compte et le profil d'un joueur l'ouvrent
  const vuePrivee = creerProfil(app);
  const profilDUnJoueur = creerJoueur(app);
  ecrans = {
    accueil: creerAccueil(app),
    creation: creerCreation(app),
    liste: creerListe(app),
    // « Profil » : connecté, son profil tel que les autres le voient (l'écran d'un joueur, à son pseudo) ; sinon,
    // la vue privée. Les deux écrans se remettent à neuf par leur propre nom, plus bas.
    profil: {
      afficher: () => (app.joueur !== '' ? profilDUnJoueur.afficher() : vuePrivee.afficher()),
      reinitialiser: () => {},
    },
    'profil-prive': vuePrivee,
    joueur: profilDUnJoueur,
    communaute: creerCommunaute(app),
    goat: creerGoat(app),
    duel: creerDuel(app),
    cartes: creerCartes(app),
    collection: creerCollection(app),
    classement: creerClassement(app),
    echanges: creerEchanges(app),
    aventure: creerEcranAventure(app),
  };
  brancherLEntete();
  window.addEventListener('hashchange', () => {
    // Le lien de l'essai suivi dans une page déjà ouverte : elle se recharge, pour que tout le site le sache.
    const demande = suivreLeLienDeLEssai();
    if (demande === 'entrer' || demande === 'lr' || demande === 'sortir') location.reload();
    else appliquerLAdresse();
  });
  // Sur iPhone, un bouton ne montre qu'on appuie dessus (« :active » dans la feuille de style) que si la page
  // écoute le toucher. Cette écoute ne fait rien d'autre.
  document.addEventListener('touchstart', () => {}, { passive: true });
  // La hauteur de l'en-tête change quand la fenêtre change de largeur : on remesure.
  window.addEventListener('resize', mesurerLaBarre);

  // La liste peut changer dans un autre onglet : on la relit dès qu'on l'apprend, et quand la page revient à l'écran.
  window.addEventListener('storage', (evenement) => {
    if (evenement.key === CLE_DU_COMPTE || evenement.key === null) app.compte.relire(); // connexion ou déconnexion dans un autre onglet
    if (evenement.key === CLE || evenement.key === CLE_DU_GOAT || evenement.key === null) resynchroniser();
  });
  window.addEventListener('pageshow', (evenement) => {
    if (evenement.persisted) resynchroniser();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    resynchroniser();
    app.compte.visiter(); // un autre appareil a peut-être changé quelque chose dans le compte
    app.cartes.revenir(); // ou ouvert des boosters
    app.aventure.revenir(); // ou gagné un combat
  });
  // Les amis : le menu montre combien de demandes attendent la réponse de la personne (une pastille sur
  // « Profil »). On les demande au compte une fois par connexion, puis quand la page revient à l'écran. Pareil pour
  // les propositions d'échange qu'on lui a faites (une pastille sur « Échanges »), là où les cartes sont ouvertes.
  // Et quand la vue que « Profil » doit montrer change (la personne se connecte, se déconnecte, change de compte, ou
  // une sauvegarde attend son choix : voir vueDuProfil), « Profil » la suit. Seulement à ce moment-là, pour qu'un
  // envoi au compte ne change jamais l'écran sous ses yeux ; et pas pendant que la fenêtre du compte est ouverte :
  // elle s'en charge en se fermant (voir js/ecran-compte.js).
  let amisDemandesPour = '';
  let vueSuivie = '';
  const echangesOuverts = goatyOuvert && comptesOuverts(location.hostname);
  const suivreLeCompte = (etat) => {
    menu.pastilles({
      profil: etat.amis ? etat.amis.recues.length : 0,
      echanges: echangesOuverts && etat.echanges ? etat.echanges.recues.length : 0,
    });
    if (!etat.connecte) amisDemandesPour = '';
    else if (etat.pseudo !== amisDemandesPour) {
      amisDemandesPour = etat.pseudo;
      app.compte.rafraichirMesAmis();
      if (echangesOuverts) app.compte.rafraichirMesEchanges();
    }
    const vue = vueDuProfil();
    if (vue === vueSuivie) return;
    vueSuivie = vue;
    if (app.ecran === 'profil' && app.joueur !== vue && !app.ecranDuCompte.ouverte()) appliquerLAdresse();
  };
  app.compte.ecouter(suivreLeCompte);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    app.compte.rafraichirMesAmis();
    if (echangesOuverts) app.compte.rafraichirMesEchanges();
  });
  appliquerLAdresse();
  vueSuivie = vueDuProfil();
  app.compte.demarrer();
  suivreLeCompte(app.compte.etat());
}

demarrer();
