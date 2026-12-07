// GOTY Club : l'écran des boosters, la rubrique « Boosters » de Goaty Games (hors maquette).
// On y voit ce qu'on a (ses boosters, ses gemmes, ses cartes), on y choisit son booster (celui de tous les jeux,
// le Premium de la semaine, ou celui d'une catégorie) et on l'ouvre : la scène est celle de js/ouverture.js. Les
// règles du jeu (le tirage, le stock, les gemmes, les boosters) sont dans js/cartes.js ; mais ce n'est pas cet
// écran qui tire les cartes : il le demande au service des comptes (voir js/classeur.js), qui les tire, les donne
// à la personne et garde sa collection. Les cartes sont gagnées dès qu'il a répondu, avant même d'être
// retournées. Sans compte, pas de collection : l'écran invite à en créer un.
// Quand le site a peu de boosters (deux cette semaine), on les choisit dans la page, au-dessus de la scène ; avec
// beaucoup (un par catégorie), dans une fenêtre, le présentoir.
// Un booster peut être fermé pour l'instant (voir BOOSTERS_FERMES dans js/cartes.js) : sa case reste là, sous un
// cadenas et avec son message, mais elle ne répond pas, et c'est le premier booster ouvert qui est choisi.

import {
  AVANTAGE_MAX,
  BOOSTER_DE_TOUS,
  BOOSTER_PREMIUM,
  CARTES_PAR_BOOSTER,
  CHANCES,
  CHANCES_DE_LA_DERNIERE,
  PRIX_DU_BOOSTER,
  RARETES,
  STOCK_MAX,
  avantLaGarantie,
  bilanDeLaPioche,
  bilanDuClasseur,
  boostersARanger,
  chancesDe,
  etatDuStock,
  exemplairesDe,
  garantieDe,
  moyenDOuvrir,
  premierOuvert,
  tailleDeLaPioche,
  vedettesDUnBooster,
} from './cartes.js';
import { chargerLImage, creerPetitSachet, sachetDUnBooster } from './booster.js';
import { creerCarteJeu, enMilliers, faireBrillerLesCartes } from './carte-jeu.js';
import { creerOuverture } from './ouverture.js';
import { FICHIERS_DES_SONS, jouerUnSonDesCartes, sonEnregistre } from './sons-cartes.js';
import { messageDesCartes } from './classeur.js';
import { messageDErreur } from './comptes.js';
import { copierGabarit, creer, ecrire, poserJaquette } from './dom.js';
import { dernieresLRLues, ilYA } from './communaute.js';
import { adresseDuJoueur } from './joueur.js';

/** Le nombre de cartes qu'une case du présentoir montre : les plus rares du booster. Sur téléphone, une de moins. */
export const VEDETTES_PAR_BOOSTER = 4;

/** Ce que la scène dit sous le booster fermé quand le stock est vide : un clic ne l'ouvrirait pas. */
const SANS_BOOSTER_GRATUIT = "Plus de booster gratuit pour l'instant.";

/** Ce qu'elle dit quand personne n'est connecté, pendant que le service des comptes répond, et s'il ne répond pas. */
const SANS_COMPTE = 'Il faut un compte pour ouvrir ce booster.';
const UN_INSTANT = 'Un instant…';
const SANS_REPONSE = "Les comptes ne répondent pas pour l'instant.";

/** La largeur d'une de ces petites jaquettes à l'écran, dite au navigateur pour qu'il charge la plus petite image. */
const LARGEUR_DES_VEDETTES = '48px';

/** Jusqu'à ce nombre de boosters, on les choisit dans la page, au-dessus de la scène ; au-delà, dans une fenêtre. */
export const BOOSTERS_DANS_LA_PAGE = 3;

/** La largeur à l'écran d'une carte « de la semaine », dite au navigateur pour qu'il charge la bonne jaquette. */
const LARGEUR_DES_CARTES_DE_LA_SEMAINE = '132px';

/** Les dernières LR sorties d'un booster, chez tous les joueurs : combien on en montre, sous la scène. */
const DERNIERES_LR_MONTREES = 10;

/** Un temps d'attente écrit simplement : « 12 min 05 s », « 45 s ». */
export function dureeEnClair(millisecondes) {
  const secondes = Math.max(0, Math.ceil((Number(millisecondes) || 0) / 1000));
  const minutes = Math.floor(secondes / 60);
  const reste = secondes % 60;
  if (minutes === 0) return `${reste} s`;
  return `${minutes} min ${String(reste).padStart(2, '0')} s`;
}

/**
 * Un pourcentage écrit à la française : « 60 % », « 2,5 % », « 60,3 % ». Au dixième près, et au centième sous
 * 1 % : dans un petit booster, une UR sort 0,03 fois sur cent, pas « 0 fois ».
 */
function enPourcent(chance) {
  if (chance > 0 && chance < 0.005) return `moins de 0,01 %`;
  const arrondi = chance < 1 ? Math.round(chance * 100) / 100 : Math.round(chance * 10) / 10;
  return `${String(arrondi).replace('.', ',')} %`;
}

/** « 1 carte », « 12 cartes ». */
const tantDeCartes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'cartes' : 'carte'}`;

/** Le rang écrit en toutes lettres de la dernière carte d'un booster, et le nombre de celles qui la précèdent. */
const RANGS = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];
const NOMBRES = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq'];

/**
 * Les chances d'un booster, dites en clair : « Dans un booster, les quatre premières cartes : R 52 %, RR 30 %…
 * La cinquième : SR 72,5 %, SSR 22 %, UR 5 %, LR 0,5 %. » Les deux listes sont écrites : la dernière carte n'a pas
 * les chances des autres, et c'est d'elle que viennent la plupart des cartes rares. (Jusqu'au 2 décembre 2026, la
 * phrase ne donnait que les chances des premières cartes : une LR y paraissait dix fois plus rare qu'elle n'est.)
 * Sans booster : les chances des réglages de js/cartes.js. Avec un booster (voir boostersDe) : ses chances
 * réelles (une rareté qu'il n'a pas ne sort pas) et les raretés qui lui manquent ; et aussi son nom et son nombre
 * de cartes, sauf si « nommer » est faux (quand le site n'a qu'un booster, inutile de le nommer).
 * Avec « reference », le nom du booster de tous les jeux, elle dit aussi quelles raretés ce booster retient :
 * dans un booster de catégorie, une SSR, une UR ou une LR ne sort pas beaucoup plus souvent que de celui-là.
 */
export function texteDesChances(booster = null, reference = '', nommer = true) {
  let chancesDuBooster = { cartes: CHANCES, derniere: CHANCES_DE_LA_DERNIERE };
  if (booster) chancesDuBooster = booster.chances || chancesDe(booster.pioche);
  const { cartes, derniere } = chancesDuBooster;
  const liste = (chances) =>
    RARETES.map((rarete, rang) => (chances[rang] > 0 ? `${rarete.sigle} ${enPourcent(chances[rang])}` : ''))
      .filter(Boolean)
      .join(', ');
  const debut = booster && nommer ? `Dans un booster « ${booster.nom} » (${tantDeCartes(tailleDeLaPioche(booster.pioche))})` : 'Dans un booster';

  // La dernière carte a ses propres chances : on écrit les deux listes. Si elle n'a rien de plus que les autres
  // (un booster qui n'a qu'une rareté, par exemple), une seule suffit.
  const pareilles = cartes.every((chance, rang) => Math.abs(chance - derniere[rang]) < 1e-9);
  let phrase;
  if (pareilles) {
    phrase = `${debut} : ${liste(cartes)}.`;
  } else {
    const premieres = NOMBRES[CARTES_PAR_BOOSTER - 1] || String(CARTES_PAR_BOOSTER - 1);
    const rang = RANGS[CARTES_PAR_BOOSTER - 1] || 'dernière';
    phrase = `${debut}, les ${premieres} premières cartes : ${liste(cartes)}. La ${rang} : ${liste(derniere)}.`;
  }

  // Un booster de catégorie n'a pas toujours toutes les raretés : on le dit.
  const absentes = booster ? RARETES.filter((rarete, rang) => booster.pioche[rang].length === 0).map((rarete) => rarete.sigle) : [];
  if (absentes.length === 1) phrase += ` Ce booster ne contient pas de ${absentes[0]}.`;
  else if (absentes.length > 1) phrase += ` Ce booster ne contient ni ${absentes.join(' ni ')}.`;

  // Les raretés que ce booster retient : celles qui y sortent moins que ce que sa pioche donnerait seule.
  if (booster && booster.chances && reference) {
    const sansPlafond = chancesDe(booster.pioche);
    const retenues = RARETES.filter((rarete, rang) => booster.chances.cartes[rang] < sansPlafond.cartes[rang] - 1e-9).map((rarete) => rarete.sigle);
    const lesquelles = retenues.length > 1 ? `${retenues.slice(0, -1).join(', ')} ou ${retenues[retenues.length - 1]}` : retenues[0];
    if (retenues.length > 0) phrase += ` Une carte ${lesquelles} y sort au plus ${AVANTAGE_MAX} fois plus souvent que d'un booster « ${reference} ».`;
  }
  return phrase;
}

/** Ce que la case « Ma collection » dit sous son compte quand aucun booster ne donne de LR garantie. */
export const NOTE_DE_LA_COLLECTION = 'Chaque carte compte une fois.';

/**
 * Ce que l'écran dit de la LR garantie : le nombre de boosters qu'il reste avant elle. « ailleurs » est le nom du
 * booster d'où elle sort, quand ce n'est pas du booster choisi : un booster de catégorie ne la donne pas.
 */
export function texteDeLaGarantie(boosters, ailleurs = '') {
  if (ailleurs) {
    if (boosters <= 1) return `Ta LR garantie t'attend dans le booster « ${ailleurs} ».`;
    return `La LR garantie ne sort que du booster « ${ailleurs} ».`;
  }
  if (boosters <= 1) return 'Ton prochain booster contient une LR.';
  return `Une LR est garantie dans ${boosters} boosters au plus.`;
}

/**
 * Ce qu'une case du présentoir dit d'un booster : les cartes qu'on a déjà, sur toutes les siennes. En court
 * (« 12 sur 1 284 »), comme dans les cases du haut de l'écran ; « enEntier » l'écrit pour les lecteurs d'écran
 * (« 12 cartes sur 1 284 »).
 */
export function compteDUnBooster(bilan, enEntier = false) {
  return `${enEntier ? tantDeCartes(bilan.uniques) : enMilliers(bilan.uniques)} sur ${enMilliers(bilan.total)}`;
}

/**
 * Ce qu'un booster a tout en haut, dit en court dans sa case : « 18 LR · 31 UR », « Sans LR · 5 UR »,
 * « Sans LR ni UR ». « enEntier » l'écrit pour les lecteurs d'écran : « 18 LR, 31 UR », « sans LR, 5 UR ».
 */
export function sommetDUnBooster(pioche, enEntier = false) {
  const lr = RARETES.length - 1;
  const ur = lr - 1;
  const nombres = [lr, ur].map((rang) => ({ sigle: RARETES[rang].sigle, nombre: pioche[rang].length }));
  if (nombres.every(({ nombre }) => nombre === 0)) return `${enEntier ? 'sans' : 'Sans'} ${nombres.map(({ sigle }) => sigle).join(' ni ')}`;
  const morceaux = nombres.map(({ sigle, nombre }, place) => {
    if (nombre > 0) return `${enMilliers(nombre)} ${sigle}`;
    return `${enEntier || place > 0 ? 'sans' : 'Sans'} ${sigle}`;
  });
  return morceaux.join(enEntier ? ', ' : ' · ');
}

/**
 * Ce qu'un lecteur d'écran dit d'une case du présentoir : « RPG : 12 cartes sur 1 284. 18 LR, 31 UR. Ses cartes
 * les plus rares : Chrono Trigger, Final Fantasy VII. » « vedettes » : les cartes montrées dans la case.
 */
export function etiquetteDUnBooster(booster, bilan, vedettes = []) {
  let texte = `${booster.nom} : ${compteDUnBooster(bilan, true)}. ${sommetDUnBooster(booster.pioche, true).replace(/^s/, 'S')}.`;
  if (vedettes.length > 0) texte += ` Ses cartes les plus rares : ${vedettes.map((carte) => carte.title).join(', ')}.`;
  return texte;
}

/**
 * Le mot qui dit ce qu'un booster a de particulier, dans sa case de la page : « Toutes les cartes » pour celui de
 * tous les jeux, « Taux augmentés » pour le Premium (plus de SSR, d'UR et de LR), et pour un autre ce qu'il a
 * tout en haut (« 18 LR · 31 UR »).
 */
export function motDUnBooster(booster) {
  // Un booster fermé pour l'instant : son message (voir BOOSTERS_FERMES dans js/cartes.js).
  if (booster.ferme) return booster.ferme;
  if (booster.id === BOOSTER_DE_TOUS) return 'Toutes les cartes';
  if (booster.id === BOOSTER_PREMIUM) return 'Taux augmentés';
  return sommetDUnBooster(booster.pioche);
}

/** Ce qu'un lecteur d'écran dit d'une case de la page : « Premium : 12 cartes sur 2 240. Taux augmentés. » */
export function etiquetteDUnPack(booster, bilan) {
  // Un booster fermé : son nom et son message, sans majuscule au milieu de la phrase.
  if (booster.ferme) return `${booster.nom} : ${booster.ferme.charAt(0).toLowerCase()}${booster.ferme.slice(1)}.`;
  return `${booster.nom} : ${compteDUnBooster(bilan, true)}. ${motDUnBooster(booster)}.`;
}

/**
 * Le titre du bloc des cartes qu'un booster met en avant cette semaine : « Les 5 LR de la semaine », « La LR de la
 * semaine », ou « Les 3 cartes de la semaine » si elles n'ont pas toutes la même rareté. Rien s'il n'en met aucune.
 */
export function titreDeLaSemaine(booster) {
  const cartes = booster && booster.enAvant ? booster.enAvant.cartes : [];
  if (cartes.length === 0) return '';
  const memeRarete = cartes.every((carte) => carte.rarete === cartes[0].rarete);
  if (cartes.length === 1) return `La ${memeRarete ? RARETES[cartes[0].rarete].sigle : 'carte'} de la semaine`;
  return `Les ${cartes.length} ${memeRarete ? RARETES[cartes[0].rarete].sigle : 'cartes'} de la semaine`;
}

/**
 * Ce que « en avant » veut dire, pour ce booster : « Quand une LR sort d'un booster « Premium », c'est l'une de ces
 * cinq cartes 8 fois sur 10. Les 36 autres LR du booster sortent aussi, mais bien plus rarement. » La part vient
 * des réglages du booster (voir PREMIUM dans js/cartes.js). Rien s'il ne met aucune carte en avant.
 */
export function texteDeLaSemaine(booster) {
  const enAvant = booster ? booster.enAvant : null;
  if (!enAvant || enAvant.cartes.length === 0) return '';
  const nombre = enAvant.cartes.length;
  const souvent = enAvant.part % 10 === 0 ? `${enAvant.part / 10} fois sur 10` : `dans ${enPourcent(enAvant.part)} des cas`;
  const rang = enAvant.cartes[0].rarete;
  const memeRarete = enAvant.cartes.every((carte) => carte.rarete === rang);
  const sigle = RARETES[rang].sigle;
  const quand = memeRarete ? `Quand une ${sigle} sort` : 'Quand une carte de leur rareté sort';
  const laquelle = nombre > 1 ? `l'une de ces ${NOMBRES[nombre] || nombre} cartes` : 'cette carte';
  let phrase = `${quand} d'un booster « ${booster.nom} », c'est ${laquelle} ${souvent}.`;
  if (memeRarete) {
    const autres = booster.pioche[rang].length - nombre;
    if (autres > 1) phrase += ` Les ${enMilliers(autres)} autres ${sigle} du booster sortent aussi, mais bien plus rarement.`;
    else if (autres === 1) phrase += ` L'autre ${sigle} du booster sort aussi, mais bien plus rarement.`;
  }
  return phrase;
}

export function creerCartes(app) {
  // Ce qui dépend du service des comptes : l'invitation à créer un compte, et ce qu'on dit s'il ne répond pas.
  const invite = document.getElementById('cartes-invite');
  const alerte = document.getElementById('cartes-alerte');
  const texteDeLAlerte = document.getElementById('cartes-alerte-texte');
  const reessayer = document.getElementById('cartes-reessayer');
  const avoirs = document.getElementById('cartes-avoirs');
  const stock = document.getElementById('cartes-stock');
  const recharge = document.getElementById('cartes-recharge');
  const gemmes = document.getElementById('cartes-gemmes');
  const compte = document.getElementById('cartes-compte');
  const garantie = document.getElementById('cartes-garantie');
  const facons = document.getElementById('cartes-facons');
  const autre = document.getElementById('cartes-autre');
  const acheter = document.getElementById('cartes-acheter');
  const texteDAchat = document.getElementById('cartes-acheter-texte');
  const tout = document.getElementById('cartes-tout');
  const changer = document.getElementById('cartes-changer');
  const voir = document.getElementById('cartes-voir');
  const note = document.getElementById('cartes-note');
  const regles = document.getElementById('cartes-regles');
  // Le présentoir : la fenêtre où l'on choisit son booster.
  const presentoir = document.getElementById('presentoir');
  const croix = document.getElementById('presentoir-fermer');
  const titreDuPresentoir = document.getElementById('presentoir-titre');
  const cases = document.getElementById('presentoir-liste');
  // Les boosters de la semaine, choisis dans la page, et les cartes que le booster choisi met en avant.
  const packs = document.getElementById('cartes-packs');
  const listeDesPacks = document.getElementById('cartes-packs-liste');
  const semaine = document.getElementById('cartes-semaine');
  const titreDeSemaine = document.getElementById('cartes-semaine-titre');
  const texteDeSemaine = document.getElementById('cartes-semaine-texte');
  const cartesDeSemaine = document.getElementById('cartes-semaine-liste');
  // Les dernières LR sorties d'un booster, chez tous les joueurs.
  const dernieres = document.getElementById('cartes-dernieres');
  const listeDesDernieres = document.getElementById('cartes-dernieres-liste');
  let dernieresLR = []; // les dernières reçues (voir dernieresLRLues dans js/communaute.js)
  let demandeDesDernieres = 0; // change à chaque demande : une réponse arrivée trop tard est jetée
  let arreterLesClinsDOeil = null; // de temps en temps, une carte de la semaine brille (voir faireBrillerLesCartes)
  let facon = 'pile'; // la façon de retourner les cartes : 'pile' (une par une) ou 'rangee' (les cinq posées)
  let choisi = BOOSTER_DE_TOUS; // le booster choisi : celui de tous les jeux, le Premium, ou l'identifiant d'une catégorie
  let horloge = 0; // remet le stock à l'heure, chaque seconde, tant que l'écran est affiché
  let affiche; // ce que l'écran propose en ce moment (le statut du classeur, et 'stock', 'gemmes' ou rien) : voir montrerLesBoutons
  let demande = false; // vrai pendant qu'on attend la réponse du service à « ouvre ce booster »

  /**
   * Le booster choisi. S'il n'existe plus, ou s'il est fermé pour l'instant (voir BOOSTERS_FERMES dans
   * js/cartes.js), c'est le premier qu'on peut ouvrir.
   */
  const boosterChoisi = () => {
    const voulu = app.boosters.find((booster) => booster.id === choisi);
    return voulu && !voulu.ferme ? voulu : premierOuvert(app.boosters) || app.boosters[0];
  };

  /** Où l'on choisit son booster : dans la page s'il y en a peu, sinon dans la fenêtre (« Changer de booster »). */
  const parLaFenetre = () => app.boosters.length > BOOSTERS_DANS_LA_PAGE;
  const dansLaPage = () => app.boosters.length > 1 && !parLaFenetre();

  /**
   * Le booster d'où sort la LR garantie : le booster choisi s'il la donne (celui de tous les jeux et le Premium la
   * donnent, chacun à son seuil), sinon le premier qui la donne : un booster de catégorie ne la donne pas.
   */
  const boosterGaranti = () => {
    const booster = boosterChoisi();
    if (garantieDe(booster) > 0) return booster;
    return app.boosters.find((candidat) => !candidat.ferme && garantieDe(candidat) > 0) || null;
  };

  /**
   * Son nom, quand ce n'est pas le booster choisi (sinon, rien). C'est aussi le booster auquel les chances d'un
   * booster de catégorie sont comparées.
   */
  const nomDuGaranti = () => {
    const garanti = boosterGaranti();
    return garanti && garanti !== boosterChoisi() ? garanti.nom : '';
  };

  /**
   * La phrase des chances, sous la scène : toujours les chances réelles du booster choisi. Tant qu'il n'y a qu'un
   * booster, elle ne le nomme pas (« Dans un booster, les quatre premières cartes… ») ; avec plusieurs, elle donne
   * son nom et son nombre de cartes.
   */
  const phraseDesChances = () => texteDesChances(boosterChoisi(), nomDuGaranti(), app.boosters.length > 1);

  /** Le sachet du booster choisi : son nom, la couleur de la lumière qui en sort, et son image s'il en a une. */
  const sachet = () => sachetDUnBooster(boosterChoisi());

  const ouverture = creerOuverture(document.getElementById('cartes-scene'), {
    sons: app.sons,
    fete: app.fete,
    jaquettes: app.jaquettes,
    cinematiques: app.cinematiques,
    // Les sons d'un tirage : quelques bruitages enregistrés, doux et peu nombreux (voir js/sons-cartes.js).
    sonsEnregistres: sonEnregistre,
    surDemande: () => ouvrir(false),
    surFin(cartes) {
      const nouvelles = cartes.filter((carte) => carte.nouvelle).length;
      ecrire(note, `${nouvelles} ${nouvelles > 1 ? 'nouvelles cartes' : 'nouvelle carte'} sur ${cartes.length}.`);
      tout.hidden = true;
      montrerLaCollection(); // les cartes sont retournées : le nombre de cartes et la LR garantie peuvent se dire
      montrerLesPacks(); // on peut de nouveau changer de booster, et les comptes ont changé
      montrerLaSemaine();
      affiche = undefined; // les boutons sont à refaire
      montrerLesBoutons();
      // Les dernières LR : une fois les cartes retournées, pour ne pas dévoiler une LR encore dans le sachet.
      lireLesDernieres();
    },
  });

  /** Où en est le classeur de la personne (voir creerClasseur dans js/classeur.js) : son statut, et ce qui ne va pas. */
  const service = () => app.cartes.etat();

  /**
   * Ce qui dépend du service des comptes. Sans compte, pas de collection : l'invitation prend la place des trois
   * cases. Si le service ne répond pas, ou si cette page est plus vieille que lui, on le dit.
   */
  function montrerLeService() {
    const { statut, erreur, decale } = service();
    invite.hidden = statut !== 'sans-compte';
    avoirs.hidden = statut === 'sans-compte';
    let texte = '';
    if (statut === 'panne') texte = messageDesCartes(erreur);
    else if (decale) texte = messageDErreur('ancien');
    alerte.hidden = texte === '';
    ecrire(texteDeLAlerte, texte);
    // « Réessayer » redemande le classeur. Une page trop vieille, elle, se recharge : pas de bouton.
    reessayer.hidden = statut !== 'panne';
  }

  /** Les trois cases du haut : les boosters, les gemmes, la collection. */
  function montrerLesAvoirs() {
    const { statut } = service();
    if (statut !== 'pret') {
      // Le classeur n'est pas arrivé : on n'affiche pas des zéros qui n'en sont pas.
      ecrire(stock, '…');
      ecrire(recharge, statut === 'attente' ? UN_INSTANT : '');
      ecrire(gemmes, '…');
      return;
    }
    const etat = etatDuStock(app.classeur, Date.now());
    ecrire(stock, `${etat.nombre} sur ${STOCK_MAX}`);
    ecrire(recharge, etat.prochain > 0 ? `Un de plus dans ${dureeEnClair(etat.prochain)}.` : 'Le stock est plein.');
    ecrire(gemmes, enMilliers(app.classeur.gemmes));
  }

  /** Ce qui ne change que lorsqu'on ouvre un booster ou qu'on en choisit un autre : le nombre de cartes, la LR garantie. */
  function montrerLaCollection() {
    if (service().statut !== 'pret') {
      ecrire(compte, '…');
      ecrire(garantie, '');
      return;
    }
    const bilan = bilanDuClasseur(app.serie, app.classeur);
    ecrire(compte, `${enMilliers(bilan.uniques)} sur ${enMilliers(bilan.total)}`);
    // Sans booster qui la donne (la LR garantie est retirée : voir LR_GARANTIE dans js/cartes.js), on n'en dit rien.
    const garanti = boosterGaranti();
    ecrire(garantie, garanti ? texteDeLaGarantie(avantLaGarantie(app.classeur, garanti), nomDuGaranti()) : NOTE_DE_LA_COLLECTION);
  }

  /**
   * Les boutons sous la scène, selon ce que la personne peut faire. Tant qu'un booster est en train de s'ouvrir,
   * il n'y a que « Tout retourner ». Sinon : un booster gratuit l'attend sur la scène, ou elle peut en ouvrir un
   * avec ses gemmes, ou elle doit attendre le prochain. Et elle peut changer de booster, s'il y en a plusieurs :
   * par ce bouton quand ils sont nombreux, sinon par leurs cases, dans la page.
   * Sans compte, ou tant que le service n'a pas rendu son classeur, le booster est là mais ne s'ouvre pas : la
   * scène dit pourquoi.
   */
  function montrerLesBoutons() {
    const etat = ouverture.etat();
    const { statut } = service();
    const moyen = statut === 'pret' ? moyenDOuvrir(app.classeur, Date.now()) : null;
    if (etat === 'ouverture' || etat === 'cartes') {
      autre.hidden = true;
      acheter.hidden = true;
      changer.hidden = true;
      return;
    }
    changer.hidden = !parLaFenetre() || demande;
    const ferme = boosterChoisi().ferme; // seulement si tous les boosters sont fermés : aucun ne s'ouvre
    const propose = `${statut} ${moyen} ${demande} ${ferme}`;
    if (propose === affiche && etat !== 'vide') return;
    affiche = propose;
    // Sous le booster fermé : « Clique sur le booster pour l'ouvrir. », ou ce qui l'en empêche.
    let consigne = '';
    if (ferme) consigne = `${ferme}.`;
    else if (demande || statut === 'attente') consigne = UN_INSTANT;
    else if (statut === 'sans-compte') consigne = SANS_COMPTE;
    else if (statut === 'panne') consigne = SANS_REPONSE;
    else if (moyen !== 'stock') consigne = SANS_BOOSTER_GRATUIT;
    ouverture.direEnAttente(consigne);

    const fini = etat === 'fini';
    autre.hidden = !(fini && moyen === 'stock') || Boolean(ferme);
    acheter.hidden = moyen !== 'gemmes' || demande || Boolean(ferme);
    ecrire(texteDAchat, `Ouvrir un booster pour ${PRIX_DU_BOOSTER} gemmes`);
    if (fini) return; // les cinq cartes restent à l'écran, avec leur bilan : la note ne change pas
    if (etat === 'vide') ouverture.montrerLeBooster(sachet());
    if (statut !== 'pret' || moyen === 'stock' || ferme) ecrire(note, '');
    else if (moyen === 'gemmes') ecrire(note, `Plus de booster gratuit pour l'instant. Tu peux en ouvrir un avec tes gemmes.`);
    else ecrire(note, `Plus de booster pour l'instant. Reviens un peu plus tard, ou vends tes doubles dans ta collection.`);
  }

  /**
   * Ouvre un booster : gratuit s'il en reste, sinon avec des gemmes si la personne l'a demandé. La demande part
   * au service des comptes, qui tire les cinq cartes ; la scène s'ouvre quand il a répondu.
   */
  async function ouvrir(avecDesGemmes) {
    const etat = ouverture.etat();
    if (etat === 'ouverture' || etat === 'cartes' || demande) return;
    if (boosterChoisi().ferme) {
      app.sons.jouer('erreur'); // aucun booster ne s'ouvre pour l'instant : la scène dit pourquoi
      return;
    }
    const { statut } = service();
    if (statut === 'sans-compte') {
      // Sans compte, pas de collection : la fenêtre du compte s'ouvre par-dessus la page.
      app.ecranDuCompte.ouvrir('inscription');
      return;
    }
    const moyen = statut === 'pret' ? moyenDOuvrir(app.classeur, Date.now()) : null;
    if (!moyen || (moyen === 'gemmes' && !avecDesGemmes)) {
      // Rien à ouvrir : deux notes graves, et l'écran redit pourquoi. Si le service n'avait pas répondu, on redemande.
      app.sons.jouer('erreur');
      if (statut === 'panne') app.cartes.actualiser();
      affiche = undefined;
      montrerLesAvoirs();
      montrerLesBoutons();
      return;
    }
    const booster = boosterChoisi();
    demande = true;
    if (etat !== 'attente') ouverture.montrerLeBooster(sachet());
    affiche = undefined;
    montrerLesBoutons(); // « Un instant… » sous le booster, et plus de bouton
    autre.hidden = true;
    reglerLesPacks(true); // pendant qu'il s'ouvre, on ne change pas de booster
    const resultat = await app.cartes.ouvrir(booster, avecDesGemmes === true);
    demande = false;
    affiche = undefined;
    // La personne a quitté l'écran pendant que le service répondait : ses cartes sont dans son classeur, elle les
    // retrouvera dans sa collection.
    if (app.ecran !== 'cartes') return;
    if (!resultat.ok || ouverture.etat() !== 'attente') {
      if (!resultat.ok) app.sons.jouer('erreur');
      reglerLesPacks();
      montrerLeService();
      montrerLesAvoirs();
      montrerLaCollection();
      montrerLesBoutons();
      // Pas de booster à ouvrir : l'écran vient de le redire. Une panne : on la dit.
      if (!resultat.ok && resultat.erreur !== 'rien' && resultat.erreur !== 'sans-compte') ecrire(note, messageDesCartes(resultat.erreur));
      return;
    }

    if (resultat.moyen === 'gemmes') jouerUnSonDesCartes(app.sons, 'gemmes');
    ecrire(note, '');
    autre.hidden = true;
    acheter.hidden = true;
    changer.hidden = true;
    tout.hidden = false;
    // Le stock et les gemmes changent tout de suite. Le nombre de cartes et le compte de la LR garantie, eux,
    // attendent que les cinq cartes soient retournées (voir surFin) : sinon, un compte remis à zéro annonçait
    // la LR pendant qu'elle était encore dans le sachet.
    montrerLesAvoirs();
    ouverture.ouvrir(resultat.cartes, { facon });
    reglerLesPacks(true);
  }

  // ---------- Le présentoir : choisir son booster ----------

  /**
   * Une case du présentoir : un petit sachet (l'image du booster s'il en a une, sinon un rectangle de sa couleur),
   * son nom, ce qu'on a déjà de ses cartes, ce qu'il a tout en haut (« 18 LR · 31 UR »), et ses cartes les plus
   * rares en petites jaquettes : on voit ce qu'un booster a d'intéressant avant de l'ouvrir.
   * « dansLaPage » : la case d'un booster de la semaine, posée dans la page. Plus simple : le sachet, le nom, les
   * cartes qu'on a déjà, et un mot sur ce que le booster a de particulier. Ses cartes en avant, elles, sont
   * montrées sous la scène (voir montrerLaSemaine).
   */
  function caseDuPresentoir(booster, pourLaPage = false) {
    const bouton = creer('button', 'presentoir__choix');
    bouton.type = 'button';
    bouton.dataset.booster = booster.id;
    bouton.setAttribute('aria-pressed', booster.id === boosterChoisi().id ? 'true' : 'false');
    const dessin = creerPetitSachet(sachetDUnBooster(booster));
    const bilan = bilanDeLaPioche(booster.pioche, app.classeur);
    const textes = creer('span', 'presentoir__textes');
    const element = creer('li', 'presentoir__case');
    element.append(bouton);
    if (booster.ferme) {
      // Fermé pour l'instant : le sachet assombri sous un cadenas, le nom, et le message. La case ne répond pas.
      bouton.disabled = true;
      bouton.dataset.ferme = 'oui';
      const cadenas = creer('span', 'presentoir__cadenas');
      cadenas.setAttribute('aria-hidden', 'true');
      textes.append(creer('span', 'presentoir__nom', booster.nom), creer('span', 'presentoir__verrou', booster.ferme));
      bouton.setAttribute('aria-label', etiquetteDUnPack(booster, bilan));
      bouton.append(dessin, cadenas, textes);
      return element;
    }
    if (pourLaPage) {
      textes.append(
        creer('span', 'presentoir__nom', booster.nom),
        creer('span', 'presentoir__compte', compteDUnBooster(bilan, true)),
        creer('span', 'presentoir__note', motDUnBooster(booster)),
      );
      bouton.setAttribute('aria-label', etiquetteDUnPack(booster, bilan));
      bouton.append(dessin, textes);
      return element;
    }
    textes.append(
      creer('span', 'presentoir__nom', booster.nom),
      creer('span', 'presentoir__compte', compteDUnBooster(bilan)),
      creer('span', 'presentoir__note', sommetDUnBooster(booster.pioche)),
    );
    // Ses cartes les plus rares (ou, pour un booster qui en met en avant, celles-là) : la jaquette du jeu, cerclée
    // de la couleur de sa rareté. Le nom vient au survol ; les lecteurs d'écran le lisent dans le nom du bouton.
    const vedettes = vedettesDUnBooster(booster, VEDETTES_PAR_BOOSTER, app.notoriete).slice(0, VEDETTES_PAR_BOOSTER);
    const rangee = creer('span', 'presentoir__vedettes');
    rangee.setAttribute('aria-hidden', 'true');
    for (const carte of vedettes) {
      const vignette = creer('span', 'presentoir__vedette');
      vignette.dataset.rarete = RARETES[carte.rarete].id;
      vignette.title = `${RARETES[carte.rarete].sigle} : ${carte.title}`;
      const jaquette = copierGabarit('gabarit-jaquette');
      jaquette.querySelector('.jaquette__image').loading = 'lazy';
      poserJaquette(jaquette, app.jaquettes, carte.id, LARGEUR_DES_VEDETTES);
      vignette.append(jaquette);
      rangee.append(vignette);
    }
    bouton.setAttribute('aria-label', etiquetteDUnBooster(booster, bilan, vedettes));
    bouton.append(dessin, textes, rangee);
    return element;
  }

  // ---------- Les boosters de la semaine : le choix dans la page ----------

  /**
   * Met les cases de la page à l'heure : celle du booster choisi est claire, et pendant qu'un booster s'ouvre
   * aucune ne répond (on ne change pas de booster en cours de route).
   */
  function reglerLesPacks(occupe = demande || ['ouverture', 'cartes'].includes(ouverture.etat())) {
    const identifiant = boosterChoisi().id;
    for (const bouton of listeDesPacks.querySelectorAll('[data-booster]')) {
      bouton.disabled = occupe || bouton.dataset.ferme === 'oui'; // un booster fermé ne répond jamais
      bouton.setAttribute('aria-pressed', bouton.dataset.booster === identifiant ? 'true' : 'false');
    }
  }

  /** Les cases des boosters, dans la page, quand ils sont peu nombreux : refaites avec les comptes du moment. */
  function montrerLesPacks() {
    packs.hidden = !dansLaPage();
    listeDesPacks.replaceChildren(...(packs.hidden ? [] : boostersARanger(app.boosters).map((booster) => caseDuPresentoir(booster, true))));
    reglerLesPacks();
  }

  /**
   * Les cartes que le booster choisi met en avant cette semaine, sous la scène : de vraies cartes, en petit, leur
   * nom dessous, et « Tu l'as. » sur celles qu'on a déjà. Rien si le booster n'en met aucune en avant.
   */
  function montrerLaSemaine() {
    const booster = boosterChoisi();
    const cartes = booster.enAvant ? booster.enAvant.cartes : [];
    semaine.hidden = cartes.length === 0;
    if (semaine.hidden) {
      cartesDeSemaine.replaceChildren();
      return;
    }
    ecrire(titreDeSemaine, titreDeLaSemaine(booster));
    ecrire(texteDeSemaine, texteDeLaSemaine(booster));
    cartesDeSemaine.replaceChildren(
      ...cartes.map((carte) => {
        const exemplaires = exemplairesDe(app.classeur, carte.id);
        const bloc = creer('li', 'semaine__case');
        bloc.append(creerCarteJeu(carte, { jaquettes: app.jaquettes, place: LARGEUR_DES_CARTES_DE_LA_SEMAINE }), creer('span', 'semaine__nom', carte.title));
        if (exemplaires > 0) bloc.append(creer('span', 'semaine__etat', exemplaires > 1 ? `Tu en as ${exemplaires}.` : "Tu l'as."));
        return bloc;
      }),
    );
  }

  // ---------- Les dernières LR, chez tous les joueurs ----------

  /**
   * Les dernières LR sorties d'un booster, sous la scène : la carte, en petit, son nom, son joueur (un lien vers
   * son profil, sinon « un joueur ») et depuis quand. Rien s'il n'y en a aucune.
   */
  function montrerLesDernieres() {
    const sorties = dernieresLR.slice(0, DERNIERES_LR_MONTREES);
    dernieres.hidden = sorties.length === 0;
    listeDesDernieres.replaceChildren(
      ...sorties.map((sortie) => {
        const bloc = creer('li', 'semaine__case dernieres-lr__case');
        bloc.append(creerCarteJeu(sortie.carte, { jaquettes: app.jaquettes, place: LARGEUR_DES_CARTES_DE_LA_SEMAINE }), creer('span', 'semaine__nom', sortie.carte.title));
        const qui = creer('span', 'semaine__etat dernieres-lr__qui');
        if (sortie.pseudo) {
          const lien = creer('a', 'dernieres-lr__pseudo', sortie.pseudo);
          lien.href = adresseDuJoueur(sortie.pseudo);
          lien.addEventListener('click', (evenement) => {
            if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
            evenement.preventDefault();
            app.aller('joueur', sortie.pseudo);
          });
          qui.append('par ', lien);
        } else {
          qui.append('par un joueur');
        }
        const quand = creer('span', 'semaine__etat dernieres-lr__quand', ilYA(sortie.quand, Date.now()));
        quand.dataset.quand = String(sortie.quand);
        bloc.append(qui, quand);
        return bloc;
      }),
    );
  }

  /** Remet à l'heure les « il y a 5 min » des dernières LR, sans refaire leurs cartes. */
  function remettreLesHeures() {
    for (const quand of listeDesDernieres.querySelectorAll('.dernieres-lr__quand')) ecrire(quand, ilYA(Number(quand.dataset.quand), Date.now()));
  }

  /** Demande les dernières LR au service des comptes. S'il ne répond pas, on garde ce qu'on montrait. */
  async function lireLesDernieres() {
    demandeDesDernieres += 1;
    const numero = demandeDesDernieres;
    const reponse = await app.compte.lireLesDernieresLR(DERNIERES_LR_MONTREES);
    if (numero !== demandeDesDernieres || app.ecran !== 'cartes' || !reponse.ok) return;
    dernieresLR = dernieresLRLues(app.serie, reponse.lr, Date.now());
    montrerLesDernieres();
  }

  function ouvrirLePresentoir() {
    const etat = ouverture.etat();
    if (etat === 'ouverture' || etat === 'cartes' || demande) return; // on ne change pas de booster pendant qu'il s'ouvre
    cases.replaceChildren(...boostersARanger(app.boosters).map((booster) => caseDuPresentoir(booster)));
    if (!presentoir.open) {
      if (typeof presentoir.showModal === 'function') presentoir.showModal();
      else presentoir.setAttribute('open', '');
    }
    titreDuPresentoir.focus({ preventScroll: true });
  }

  function fermerLePresentoir() {
    cases.replaceChildren(); // ses cases sont refaites à chaque ouverture, avec les comptes du moment
    if (!presentoir.open) return;
    if (typeof presentoir.close === 'function') presentoir.close();
    else presentoir.removeAttribute('open');
  }

  /** Le booster choisi se pose sur la scène, à la place de celui qui y était ou des cartes du dernier. */
  function choisir(id) {
    fermerLePresentoir();
    const etat = ouverture.etat();
    if (etat === 'ouverture' || etat === 'cartes' || demande) return;
    const voulu = app.boosters.find((booster) => booster.id === id);
    if (!voulu || voulu.ferme) return; // un booster fermé pour l'instant ne se choisit pas
    if (id === boosterChoisi().id && etat === 'attente') return; // c'est déjà lui qui attend
    choisi = id;
    ecrire(note, '');
    ecrire(regles, phraseDesChances());
    montrerLaCollection(); // la LR garantie n'arrive pas au même moment d'un booster à l'autre
    reglerLesPacks();
    montrerLaSemaine();
    affiche = undefined;
    ouverture.montrerLeBooster(sachet());
    montrerLesBoutons();
  }

  autre.addEventListener('click', () => {
    // Un nouveau sachet se pose sur la scène : on clique dessus pour l'ouvrir, comme le premier.
    ecrire(note, '');
    autre.hidden = true;
    affiche = undefined;
    ouverture.montrerLeBooster(sachet());
    montrerLesBoutons();
  });
  acheter.addEventListener('click', () => ouvrir(true));
  // Sans compte : la fenêtre du compte s'ouvre par-dessus la page. Une fois connecté, le classeur arrive tout seul.
  document.getElementById('cartes-creer').addEventListener('click', () => app.ecranDuCompte.ouvrir('inscription'));
  document.getElementById('cartes-connecter').addEventListener('click', () => app.ecranDuCompte.ouvrir('connexion'));
  reessayer.addEventListener('click', () => app.cartes.actualiser());
  // Le classeur vient de changer (il est arrivé, quelqu'un s'est connecté, un booster a été ouvert ailleurs).
  app.cartes.ecouter(() => {
    if (app.ecran !== 'cartes') return;
    montrerLeService();
    montrerLesAvoirs();
    // Pendant qu'un booster s'ouvre, le nombre de cartes et la LR garantie attendent que ses cartes soient
    // retournées (voir surFin).
    const etat = ouverture.etat();
    if (demande || etat === 'ouverture' || etat === 'cartes') return;
    montrerLaCollection();
    montrerLesPacks();
    montrerLaSemaine();
    montrerLesBoutons();
  });
  tout.addEventListener('click', () => ouverture.toutRetourner());
  voir.addEventListener('click', () => app.aller('collection'));
  facons.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-facon]') : null;
    if (!bouton) return;
    facon = bouton.dataset.facon;
    for (const choix of facons.querySelectorAll('[data-facon]')) choix.setAttribute('aria-pressed', choix === bouton ? 'true' : 'false');
  });
  changer.addEventListener('click', ouvrirLePresentoir);
  croix.addEventListener('click', fermerLePresentoir);
  cases.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-booster]') : null;
    if (bouton) choisir(bouton.dataset.booster);
  });
  listeDesPacks.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-booster]') : null;
    if (bouton && !bouton.disabled) choisir(bouton.dataset.booster);
  });
  // Un clic à côté de la fenêtre la ferme : c'est alors la fenêtre elle-même qui reçoit le clic, hors de son
  // cadre. La touche Échap la ferme aussi : le navigateur s'en charge.
  presentoir.addEventListener('click', (evenement) => {
    if (evenement.target !== presentoir) return;
    const cadre = presentoir.getBoundingClientRect();
    const dedans =
      evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    if (!dedans) fermerLePresentoir();
  });
  presentoir.addEventListener('close', () => cases.replaceChildren()); // fermée par la touche Échap

  function afficher() {
    app.cartes.regarder(true); // le classeur est demandé au service des comptes, s'il n'est pas déjà là
    // Les images des sachets partent se charger : elles seront là quand on changera de booster.
    for (const booster of app.boosters) {
      const { image } = sachetDUnBooster(booster);
      if (image) chargerLImage(image);
    }
    // Les sons d'un tirage aussi : ils seront prêts au premier booster.
    app.sons.chargerDesFichiers(FICHIERS_DES_SONS);
    ecrire(regles, phraseDesChances());
    montrerLeService();
    montrerLesAvoirs();
    montrerLaCollection();
    montrerLesPacks();
    montrerLaSemaine();
    montrerLesBoutons();
    montrerLesDernieres(); // celles qu'on avait, en attendant celles qu'on demande
    lireLesDernieres();
    // De temps en temps, une carte de la semaine, ou une des dernières LR, brille toute seule (une à la fois).
    if (!arreterLesClinsDOeil) arreterLesClinsDOeil = faireBrillerLesCartes(semaine.parentElement);
    clearInterval(horloge);
    let secondes = 0;
    horloge = setInterval(() => {
      montrerLesAvoirs();
      montrerLesBoutons(); // un booster vient peut-être d'arriver
      secondes += 1;
      if (secondes % 30 === 0) remettreLesHeures();
    }, 1000);
  }

  /** On quitte l'écran : la scène se vide (un film et sa musique s'éteignent), l'horloge s'arrête. */
  function reinitialiser() {
    app.cartes.regarder(false);
    clearInterval(horloge);
    horloge = 0;
    if (arreterLesClinsDOeil) arreterLesClinsDOeil();
    arreterLesClinsDOeil = null;
    fermerLePresentoir();
    ouverture.vider();
    cartesDeSemaine.replaceChildren();
    listeDesDernieres.replaceChildren(); // les cartes ne restent pas dans la page quand on est ailleurs
    demandeDesDernieres += 1;
    affiche = undefined;
    autre.hidden = true;
    acheter.hidden = true;
    tout.hidden = true;
    ecrire(note, '');
  }

  return { afficher, reinitialiser };
}
