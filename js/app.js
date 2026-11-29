// GOTY Club : le chef d'orchestre.
// Il charge les nommés, garde la liste et le tournoi du GOAT en mémoire, affiche le bon écran selon
// l'adresse (#accueil, #2007, #liste, #goat, #duel) et passe la main au module de chaque écran.

import { anneesDe, listeVide, premiereAnneeLibre } from './logique.js';
import { creerAccueil } from './ecran-accueil.js';
import { creerCreation } from './ecran-creation.js';
import { creerListe } from './ecran-liste.js';
import { creerGoat } from './ecran-goat.js';
import { creerDuel } from './ecran-duel.js';
import { creerFete } from './fete.js';
import { creerFiche } from './fiche.js';
import { creerPartage } from './partage.js';
import { creerSons } from './sons.js';
import { goatVide } from './tournoi.js';
import { animer } from './dom.js';
import {
  CLE,
  CLE_DU_GOAT,
  chargerGoat,
  chargerListe,
  enregistrerGoat,
  enregistrerListe,
  stockageDuNavigateur,
  texteDuGoat,
  texteEnregistre,
} from './stockage.js';

const TITRES_DE_PAGE = {
  accueil: 'GOTY Club · Accueil',
  creation: 'GOTY Club · Créer ma liste',
  liste: 'GOTY Club · Ma liste',
  goat: 'GOTY Club · Tournoi du GOAT',
  duel: 'GOTY Club · Tournoi du GOAT',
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
  ecran: 'accueil', // 'accueil', 'creation', 'liste', 'goat' (le hall du tournoi) ou 'duel' (le tournoi)
  annee: null, // l'année affichée par l'écran de création
  fete: creerFete(document.getElementById('fete')), // les confettis
  sons: creerSons(stockageDuNavigateur()), // les petits sons
  partage: null, // la fenêtre de partage (voir js/partage.js), créée au démarrage
  fiche: null, // la fiche d'un jeu, ouverte par les boutons « Résumé » (voir js/fiche.js), créée au démarrage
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
  goat: document.getElementById('ecran-goat'),
  duel: document.getElementById('ecran-duel'),
};
const liensDeNavigation = Array.from(document.querySelectorAll('.nav__lien'));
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
  if (ecran === 'goat') return '#goat';
  if (ecran === 'duel') return '#duel';
  return '#accueil';
}

function lireLAdresse() {
  const texte = location.hash.slice(1);
  if (texte === 'liste') return { ecran: 'liste', annee: null };
  if (texte === 'goat') return { ecran: 'goat', annee: null };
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
  if (destination.ecran === 'creation') {
    app.annee = destination.annee;
    if (location.hash !== adresseDe('creation', destination.annee)) {
      history.replaceState(null, '', adresseDe('creation', destination.annee));
    }
  }
  // « #duel » sans tournoi : on remet dans la barre d'adresse celle du hall, que l'écran montre vraiment.
  if (destination.ecran === 'goat' && location.hash !== adresseDe('goat')) {
    history.replaceState(null, '', adresseDe('goat'));
  }

  if (sauvegardeEnPanne) enregistrer(); // nouvel essai : le navigateur accepte peut-être de nouveau
  for (const ecran of Object.values(ecrans)) ecran.reinitialiser();
  if (app.partage) app.partage.fermer(); // on change d'écran : la fenêtre de partage ne suit pas
  if (app.fiche) app.fiche.fermer(); // la fiche d'un jeu non plus
  afficher();
  window.scrollTo(0, 0);
  if (ecrans[app.ecran].cadrer) ecrans[app.ecran].cadrer(); // l'écran peut descendre jusqu'à ce qui compte

  if (dejaAffiche) placerLeFocus(elementActif, ecranDAvant !== app.ecran);
  dejaAffiche = true;
}

function afficher() {
  document.title = TITRES_DE_PAGE[app.ecran];
  for (const [nom, zone] of Object.entries(zones)) {
    zone.hidden = nom !== app.ecran;
  }
  // Dans le menu, le tournoi fait partie de « Tournoi du GOAT ».
  const rubrique = app.ecran === 'duel' ? 'goat' : app.ecran;
  for (const lien of liensDeNavigation) {
    if (lien.dataset.ecran === rubrique) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  }
  ecrans[app.ecran].afficher();
  mesurerLaBarre();
}

/**
 * Dit à la page la hauteur de la barre du bas de l'écran affiché (zéro s'il n'en a pas) :
 * au clavier, l'élément qui reçoit le focus ne passe jamais dessous (voir « scroll-padding-bottom »).
 */
function mesurerLaBarre() {
  const zone = zones[app.ecran];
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
  const titres = Array.from(zones[app.ecran].querySelectorAll('[data-titre-ecran]'));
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
  if (enregistrerGoat(goat, stockage)) texteDuGoatConnu = texteDuGoat(stockage);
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
  if (app.ecran === 'duel' && !app.goat.tournoi) aller('goat');
  else afficher();
}

// ---------- Démarrage ----------

function brancherLEntete() {
  document.getElementById('logo').addEventListener('click', () => aller('accueil'));
  for (const lien of liensDeNavigation) {
    lien.addEventListener('click', () => {
      if (lien.dataset.ecran === 'creation') {
        // Déjà en train de créer : on reste sur l'année affichée. Sinon : la première année sans GOTY.
        aller('creation', app.ecran === 'creation' ? app.annee : premiereAnneeLibre(app.nommes, app.liste));
      } else {
        aller(lien.dataset.ecran);
      }
    });
  }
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
  // sans notoriété, les tirages donnent la même chance à tous les jeux.
  const enPlus = Promise.all([
    chargerEnPlus('data/jaquettes.json'),
    chargerEnPlus('data/categories.json'),
    chargerEnPlus('data/reserve.json'),
    chargerEnPlus('data/notoriete.json'),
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

  const [jaquettes, categories, reserve, notoriete] = await enPlus;
  app.jaquettes = jaquettes;
  app.categories = categories;
  app.notoriete = notoriete;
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
  if (!stockage) {
    sauvegardeEnPanne = true;
    signalerLaSauvegarde(false);
  }

  app.partage = creerPartage(app);
  app.fiche = creerFiche(app);
  ecrans = {
    accueil: creerAccueil(app),
    creation: creerCreation(app),
    liste: creerListe(app),
    goat: creerGoat(app),
    duel: creerDuel(app),
  };
  brancherLEntete();
  window.addEventListener('hashchange', appliquerLAdresse);
  // Sur iPhone, un bouton ne montre qu'on appuie dessus (« :active » dans la feuille de style) que si la page
  // écoute le toucher. Cette écoute ne fait rien d'autre.
  document.addEventListener('touchstart', () => {}, { passive: true });
  // La hauteur de l'en-tête change quand la fenêtre change de largeur : on remesure.
  window.addEventListener('resize', mesurerLaBarre);

  // La liste peut changer dans un autre onglet : on la relit dès qu'on l'apprend, et quand la page revient à l'écran.
  window.addEventListener('storage', (evenement) => {
    if (evenement.key === CLE || evenement.key === CLE_DU_GOAT || evenement.key === null) resynchroniser();
  });
  window.addEventListener('pageshow', (evenement) => {
    if (evenement.persisted) resynchroniser();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resynchroniser();
  });
  appliquerLAdresse();
}

demarrer();
