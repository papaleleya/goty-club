// GOTY Club : les cartes à collectionner, sans aucun affichage.
// Chaque jeu du site a sa carte. On les obtient en ouvrant des boosters de cinq cartes ; les jeux les plus
// connus sont les cartes les plus rares ; une carte en double se revend contre des gemmes.
// Rien ici ne touche à la page, au stockage ni à l'horloge : tout se teste seul (npm test). L'heure et le
// hasard sont toujours donnés par celui qui appelle : le jour où le site aura des comptes, un serveur pourra
// appliquer exactement les mêmes règles.
//
// Vocabulaire :
// - carte    : { id, annee, title, studio, rarete, numero, nomme }. Une par jeu du catalogue.
//              rarete = sa place dans RARETES (0 pour R, 4 pour LR) ;
//              numero = sa place dans la collection entière, de 1 au nombre de jeux du site ;
//              nomme  = vrai pour un nommé, faux pour un jeu de la réserve.
// - série    : toutes les cartes du site, { cartes, parId } (voir creerLaSerie).
// - pioche   : les cartes qu'un booster peut contenir, rangées par rareté : cinq listes, de R à LR.
//              Le booster « Tous les jeux » pioche dans toute la série ; un booster à thème, dans une catégorie.
// - classeur : ce que la personne possède, { possedees, gemmes, stock, ouverts, sansLR, recentes }.
//              possedees      = le nombre d'exemplaires de chaque carte, { "2007-1": 2 } ;
//              gemmes         = sa monnaie ;
//              stock          = ses boosters gratuits, { nombre, repere } : « nombre » boosters à l'instant
//                               « repere » (en millisecondes), et un de plus à chaque RECHARGE écoulée depuis ;
//              ouverts        = le nombre de boosters ouverts depuis le début ;
//              sansLR = le nombre de boosters ouverts depuis sa dernière LR ;
//              recentes       = les dernières cartes obtenues, la plus récente d'abord.
// Une fonction qui change un classeur en renvoie toujours un nouveau.

import { anneesDe } from './logique.js';

// ---------- Les réglages du jeu ----------

/**
 * Les raretés, de la plus courante à la plus rare, nommées comme dans les jeux gacha : R, SR, SSR, UR, LR.
 * « sigle » est ce qui s'écrit en gros sur la carte, « nom » ce qu'on lit en toutes lettres, « gemmes » la
 * valeur d'une carte : ce qu'on reçoit quand on revend un exemplaire en double.
 */
export const RARETES = [
  { id: 'r', sigle: 'R', nom: 'Rare', gemmes: 5 },
  { id: 'sr', sigle: 'SR', nom: 'Super rare', gemmes: 12 },
  { id: 'ssr', sigle: 'SSR', nom: 'Super super rare', gemmes: 30 },
  { id: 'ur', sigle: 'UR', nom: 'Ultra rare', gemmes: 120 },
  { id: 'lr', sigle: 'LR', nom: 'Légende rare', gemmes: 500 },
];

const LR = RARETES.length - 1;

/**
 * La rareté que donne chaque niveau de notoriété, de 0 (personne ne connaît le jeu) à 8 (tout le monde) :
 * voir « Notoriété » dans la notice. Plus un jeu est connu, plus sa carte est rare.
 */
const RARETE_DU_NIVEAU = [0, 0, 0, 0, 1, 2, 3, 4, 4];

/**
 * Les têtes d'affiche : les trois premiers nommés de chaque année montent d'une rareté, et le tout premier
 * est toujours une LR. La notoriété vient du nombre de notes chez IGDB, qui sous-estime des jeux
 * anciens ou japonais (Final Fantasy VII, Shenmue) : leur place dans la liste rattrape ça, et chaque année
 * a sa LR.
 */
export const TETES_D_AFFICHE = 3;

/**
 * Les cartes dont la rareté est choisie à la main, quand celle que donnent la notoriété et la place dans la
 * liste ne convient pas : { idDuJeu: idDeLaRareté }. Cyberpunk 2077 serait une UR ; c'est une LR. La raison
 * de chaque choix est dans la notice (« Les cartes à collectionner »). Un id ou une rareté inconnus sont ignorés.
 */
export const RARETES_CHOISIES = {
  '2020-13': 'lr',
};

/** Le nombre de cartes dans un booster. */
export const CARTES_PAR_BOOSTER = 5;

/**
 * Les chances de chaque rareté, en pour cent, pour les quatre premières cartes d'un booster, puis pour la
 * dernière, qui est toujours au moins une SSR.
 */
export const CHANCES = [60, 27, 10, 2.5, 0.5];
export const CHANCES_DE_LA_DERNIERE = [0, 0, 80, 16.5, 3.5];

/** Au plus tard au trentième booster ouvert sans LR, la dernière carte en est une. */
export const GARANTIE = 30;

/** Le nombre de boosters gratuits qu'on peut avoir d'avance, et le temps qu'il faut pour en regagner un. */
export const STOCK_MAX = 10;
export const RECHARGE = 20 * 60 * 1000;

/** Ce que coûte un booster quand le stock est vide. Plus que ce que rapportent ses cinq cartes revendues. */
export const PRIX_DU_BOOSTER = 200;

/** Le nombre de cartes gardées dans « recentes ». */
const RECENTES_MAX = 10;

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const entier = (valeur, min, max) => {
  const nombre = Math.floor(Number(valeur));
  return Number.isFinite(nombre) ? Math.min(Math.max(nombre, min), max) : min;
};

// ---------- Les cartes ----------

/**
 * La rareté d'un jeu, de 0 (R) à 4 (LR), d'après son niveau de notoriété (0 à 8) et son rang
 * parmi les nommés de son année (0 pour le N°01 ; -1 pour un jeu de la réserve).
 */
export function rareteDUnJeu(niveau, rang = -1) {
  if (rang === 0) return LR;
  const rarete = RARETE_DU_NIVEAU[entier(niveau, 0, RARETE_DU_NIVEAU.length - 1)];
  return rang > 0 && rang < TETES_D_AFFICHE ? Math.min(rarete + 1, LR) : rarete;
}

/**
 * Toutes les cartes du site : une par jeu du catalogue, dans l'ordre du site (année après année, les nommés
 * puis la réserve). « nommes » est le contenu de data/nommes.json, « catalogue » les nommés et la réserve
 * réunis (sans lui : les seuls nommés), « notoriete » le contenu de data/notoriete.json (sans lui : toutes
 * les cartes sont R, sauf les têtes d'affiche), « choisies » les raretés choisies à la main, qui passent
 * avant le calcul (RARETES_CHOISIES).
 */
export function creerLaSerie(nommes, catalogue = null, notoriete = null, choisies = RARETES_CHOISIES) {
  const cartes = [];
  for (const annee of anneesDe(nommes)) {
    const rangs = new Map(nommes[annee].map((jeu, rang) => [jeu.id, rang]));
    const jeux = catalogue && Array.isArray(catalogue[annee]) ? catalogue[annee] : nommes[annee];
    for (const jeu of jeux) {
      const rang = rangs.has(jeu.id) ? rangs.get(jeu.id) : -1;
      const choisie = choisies && Object.prototype.hasOwnProperty.call(choisies, jeu.id) ? RARETES.findIndex((rarete) => rarete.id === choisies[jeu.id]) : -1;
      cartes.push({
        id: jeu.id,
        annee,
        title: jeu.title,
        studio: jeu.studio || '',
        rarete: choisie >= 0 ? choisie : rareteDUnJeu(notoriete ? notoriete[jeu.id] : 0, rang),
        numero: cartes.length + 1,
        nomme: rang >= 0,
      });
    }
  }
  return { cartes, parId: new Map(cartes.map((carte) => [carte.id, carte])) };
}

/** La valeur d'une carte en gemmes. */
export function valeurDe(carte) {
  return RARETES[carte.rarete].gemmes;
}

/**
 * La pioche d'un booster : les cartes qu'il peut contenir, rangées par rareté. Sans filtre, toute la série ;
 * avec « garder » (une catégorie, une année), seulement les cartes qui le passent.
 */
export function piocheDe(serie, garder = null) {
  const pioche = RARETES.map(() => []);
  for (const carte of serie.cartes) if (!garder || garder(carte)) pioche[carte.rarete].push(carte);
  return pioche;
}

/** Le nombre de cartes d'une pioche. */
export function tailleDeLaPioche(pioche) {
  return pioche.reduce((total, cartes) => total + cartes.length, 0);
}

// ---------- Le tirage ----------

/**
 * Tire une rareté d'après ses chances, parmi celles que la pioche contient : une rareté sans carte ne sort
 * pas, et ses chances vont aux autres. Si aucune des raretés voulues n'a de carte, la plus haute qui en a.
 */
function tirerUneRarete(chances, pioche, hasard) {
  const possibles = chances.map((chance, rarete) => (pioche[rarete].length > 0 ? chance : 0));
  const total = possibles.reduce((somme, chance) => somme + chance, 0);
  if (total <= 0) {
    for (let rarete = LR; rarete >= 0; rarete -= 1) if (pioche[rarete].length > 0) return rarete;
    return -1;
  }
  let cible = hasard() * total;
  let rarete = 0;
  while (rarete < LR && cible >= possibles[rarete]) {
    cible -= possibles[rarete];
    rarete += 1;
  }
  // Un arrondi peut faire tomber sur une rareté vide, tout en haut : on redescend à la première qui a des cartes.
  while (rarete > 0 && pioche[rarete].length === 0) rarete -= 1;
  return rarete;
}

/** Tire une carte de cette rareté. Elle n'est pas déjà dans le booster, tant que la pioche le permet. */
function tirerUneCarte(cartes, dejaTirees, hasard) {
  const depart = Math.min(Math.floor(hasard() * cartes.length), cartes.length - 1);
  for (let pas = 0; pas < cartes.length; pas += 1) {
    const carte = cartes[(depart + pas) % cartes.length];
    if (!dejaTirees.has(carte.id)) return carte;
  }
  return cartes[depart];
}

/**
 * Le contenu d'un booster : cinq cartes de la pioche, de la moins rare à la plus rare (la plus belle se
 * découvre en dernier). Quatre cartes suivent CHANCES ; la cinquième est au moins une SSR, ou une LR
 * si « lrGarantie » est vrai. « hasard » renvoie un nombre entre 0 et 1, comme Math.random.
 */
export function tirerUnBooster(pioche, hasard = Math.random, lrGarantie = false) {
  const tirees = [];
  const dejaTirees = new Set();
  for (let place = 0; place < CARTES_PAR_BOOSTER; place += 1) {
    const derniere = place === CARTES_PAR_BOOSTER - 1;
    let chances = derniere ? CHANCES_DE_LA_DERNIERE : CHANCES;
    if (derniere && lrGarantie) chances = RARETES.map((rarete, rang) => (rang === LR ? 100 : 0));
    const rarete = tirerUneRarete(chances, pioche, hasard);
    if (rarete < 0) break; // la pioche est vide
    const carte = tirerUneCarte(pioche[rarete], dejaTirees, hasard);
    dejaTirees.add(carte.id);
    tirees.push(carte);
  }
  // Le tri garde l'ordre du tirage entre deux cartes de même rareté.
  return tirees.map((carte, place) => ({ carte, place })).sort((a, b) => a.carte.rarete - b.carte.rarete || a.place - b.place).map(({ carte }) => carte);
}

// ---------- Le classeur : ce que la personne possède ----------

/** Un classeur tout neuf : aucune carte, aucune gemme, le stock de boosters plein. */
export function classeurVide(maintenant = 0) {
  return { possedees: {}, gemmes: 0, stock: { nombre: STOCK_MAX, repere: maintenant }, ouverts: 0, sansLR: 0, recentes: [] };
}

/** Le nombre d'exemplaires d'une carte dans le classeur. */
export function exemplairesDe(classeur, id) {
  return Object.prototype.hasOwnProperty.call(classeur.possedees, id) ? classeur.possedees[id] : 0;
}

/**
 * Où en est le stock de boosters gratuits à l'instant « maintenant » (en millisecondes) :
 * { nombre, prochain }, « prochain » étant le temps qu'il reste avant le booster suivant (0 si le stock est plein).
 * Une horloge qui recule ne fait rien perdre : tant qu'elle n'a pas rattrapé le repère, le stock ne bouge pas et
 * le compte à rebours reste entier. Le repère est remis à l'heure dès qu'on ouvre un booster, et à chaque
 * relecture de la sauvegarde (voir depuisSauvegardeDesCartes) : le compte à rebours repart alors de là.
 */
export function etatDuStock(classeur, maintenant) {
  const { nombre } = classeur.stock;
  if (nombre >= STOCK_MAX) return { nombre, prochain: 0 };
  const ecoule = Math.max(0, maintenant - Math.min(classeur.stock.repere, maintenant));
  const aJour = nombre + Math.floor(ecoule / RECHARGE);
  if (aJour >= STOCK_MAX) return { nombre: STOCK_MAX, prochain: 0 };
  return { nombre: aJour, prochain: RECHARGE - (ecoule % RECHARGE) };
}

/** Le stock remis à l'heure : le nombre de boosters à l'instant « maintenant », et l'instant où le suivant a commencé à se recharger. */
function stockAJour(classeur, maintenant) {
  const { nombre, prochain } = etatDuStock(classeur, maintenant);
  return { nombre, repere: prochain > 0 ? maintenant - (RECHARGE - prochain) : maintenant };
}

/** Le nombre de boosters qu'il reste à ouvrir avant la LR garantie (1 : c'est le prochain). */
export function avantLaGarantie(classeur) {
  return Math.max(1, GARANTIE - classeur.sansLR);
}

/**
 * Ce que coûte le prochain booster : 'stock' s'il reste un booster gratuit, 'gemmes' si la personne a de quoi
 * en acheter un, null si elle doit attendre.
 */
export function moyenDOuvrir(classeur, maintenant) {
  if (etatDuStock(classeur, maintenant).nombre > 0) return 'stock';
  return classeur.gemmes >= PRIX_DU_BOOSTER ? 'gemmes' : null;
}

/**
 * Ouvre un booster : { classeur, cartes, moyen }, ou null s'il n'y a ni booster gratuit ni assez de gemmes.
 * « cartes » sont les cinq cartes tirées, de la moins rare à la plus rare : [{ carte, nouvelle, exemplaires }],
 * avec « nouvelle » vrai si la personne ne l'avait pas, et « exemplaires » le nombre qu'elle en a maintenant
 * (c'est ce que la scène d'ouverture affiche, voir js/ouverture.js) ; « moyen » dit ce que le booster a coûté
 * ('stock' ou 'gemmes').
 * Un booster ouvert alors que le stock était plein lance le compte à rebours du suivant.
 */
export function ouvrirUnBooster(classeur, pioche, maintenant, hasard = Math.random) {
  const moyen = moyenDOuvrir(classeur, maintenant);
  if (!moyen || tailleDeLaPioche(pioche) === 0) return null;

  const garantie = classeur.sansLR >= GARANTIE - 1 && pioche[LR].length > 0;
  const tirees = tirerUnBooster(pioche, hasard, garantie);
  const possedees = { ...classeur.possedees };
  const cartes = tirees.map((carte) => {
    const nouvelle = !Object.prototype.hasOwnProperty.call(possedees, carte.id);
    possedees[carte.id] = (nouvelle ? 0 : possedees[carte.id]) + 1;
    return { carte, nouvelle, exemplaires: possedees[carte.id] };
  });

  const stock = stockAJour(classeur, maintenant);
  if (moyen === 'stock') stock.nombre -= 1;
  const aUneLR = tirees.some((carte) => carte.rarete === LR);
  return {
    moyen,
    cartes,
    classeur: {
      ...classeur,
      possedees,
      gemmes: classeur.gemmes - (moyen === 'gemmes' ? PRIX_DU_BOOSTER : 0),
      stock,
      ouverts: classeur.ouverts + 1,
      sansLR: aUneLR ? 0 : Math.min(classeur.sansLR + 1, GARANTIE),
      // Les plus belles en premier, puis celles d'avant.
      recentes: tirees
        .map((carte) => carte.id)
        .reverse()
        .concat(classeur.recentes)
        .slice(0, RECENTES_MAX),
    },
  };
}

/**
 * Revend des exemplaires en double d'une carte contre leur valeur en gemmes. On garde toujours un exemplaire :
 * demander plus que ce qui est en double ne vend que les doubles. Une carte inconnue ne se vend pas.
 */
export function vendre(serie, classeur, id, nombre = 1) {
  const carte = serie.parId.get(id);
  const enDouble = exemplairesDe(classeur, id) - 1;
  const vendus = carte ? Math.min(entier(nombre, 0, enDouble), enDouble) : 0;
  if (vendus <= 0) return classeur;
  return {
    ...classeur,
    possedees: { ...classeur.possedees, [id]: classeur.possedees[id] - vendus },
    gemmes: classeur.gemmes + vendus * valeurDe(carte),
  };
}

/**
 * Revend d'un coup tous les exemplaires en double : { classeur, vendues, gemmes }, le nombre de cartes vendues
 * et ce qu'elles ont rapporté. Avec « garder », seulement les doubles des cartes qui passent ce filtre.
 */
export function vendreLesDoublons(serie, classeur, garder = null) {
  const possedees = { ...classeur.possedees };
  let vendues = 0;
  let gemmes = 0;
  for (const carte of serie.cartes) {
    const enDouble = exemplairesDe(classeur, carte.id) - 1;
    if (enDouble <= 0 || (garder && !garder(carte))) continue;
    possedees[carte.id] = 1;
    vendues += enDouble;
    gemmes += enDouble * valeurDe(carte);
  }
  if (vendues === 0) return { classeur, vendues, gemmes };
  return { classeur: { ...classeur, possedees, gemmes: classeur.gemmes + gemmes }, vendues, gemmes };
}

/**
 * Le bilan d'un classeur : { total, uniques, doublons, gemmesDesDoublons, valeur, parRarete }.
 * total = le nombre de cartes de la série ; uniques = le nombre de cartes différentes possédées ;
 * doublons = le nombre d'exemplaires en double, et ce qu'ils rapporteraient ; valeur = ce que vaut la
 * collection, un exemplaire de chaque carte ; parRarete = pour chaque rareté, { total, uniques }.
 * Avec « garder », le bilan ne compte que les cartes qui passent ce filtre (une année, une catégorie).
 */
export function bilanDuClasseur(serie, classeur, garder = null) {
  const bilan = { total: 0, uniques: 0, doublons: 0, gemmesDesDoublons: 0, valeur: 0, parRarete: RARETES.map(() => ({ total: 0, uniques: 0 })) };
  for (const carte of serie.cartes) {
    if (garder && !garder(carte)) continue;
    const exemplaires = exemplairesDe(classeur, carte.id);
    bilan.total += 1;
    bilan.parRarete[carte.rarete].total += 1;
    if (exemplaires <= 0) continue;
    bilan.uniques += 1;
    bilan.parRarete[carte.rarete].uniques += 1;
    bilan.valeur += valeurDe(carte);
    bilan.doublons += exemplaires - 1;
    bilan.gemmesDesDoublons += (exemplaires - 1) * valeurDe(carte);
  }
  return bilan;
}

// ---------- Sauvegarde : ce qu'on écrit dans le navigateur, et comment on le relit ----------

export const VERSION_DES_CARTES = 1;

/** Les plus grands nombres qu'on accepte de relire : de quoi jouer des années, sans laisser passer n'importe quoi. */
const EXEMPLAIRES_MAX = 9999;
const CARTES_MAX = 50000;
const GEMMES_MAX = 999999999;
const BOOSTERS_MAX = 9999;

const estUnId = (valeur) => typeof valeur === 'string' && /^[a-z0-9-]{1,40}$/i.test(valeur);

export function pourSauvegardeDesCartes(classeur) {
  return {
    version: VERSION_DES_CARTES,
    possedees: classeur.possedees,
    gemmes: classeur.gemmes,
    stock: classeur.stock,
    ouverts: classeur.ouverts,
    sansLR: classeur.sansLR,
    recentes: classeur.recentes,
  };
}

/**
 * Relit une sauvegarde des cartes. Ne plante jamais : ce qui est illisible est oublié, le reste est gardé.
 * Une carte dont le jeu n'est plus dans le catalogue reste dans le classeur : elle reviendra avec lui.
 * « maintenant » est l'heure de la relecture, en millisecondes. Elle sert à deux choses : une sauvegarde sans
 * stock lisible repart avec un stock plein à cette heure-là ; et un repère resté dans le futur (l'horloge de
 * l'appareil a reculé depuis) est ramené à maintenant, sinon le compte à rebours attendrait que l'horloge le
 * rattrape. Sans elle (0), le stock est relu tel quel.
 */
export function depuisSauvegardeDesCartes(donnees, maintenant = 0) {
  const classeur = classeurVide(maintenant);
  if (!estUnObjet(donnees) || donnees.version !== VERSION_DES_CARTES) return classeur;

  if (estUnObjet(donnees.possedees)) {
    for (const id of Object.keys(donnees.possedees).slice(0, CARTES_MAX)) {
      const exemplaires = entier(donnees.possedees[id], 0, EXEMPLAIRES_MAX);
      if (estUnId(id) && exemplaires > 0) classeur.possedees[id] = exemplaires;
    }
  }
  classeur.gemmes = entier(donnees.gemmes, 0, GEMMES_MAX);
  if (estUnObjet(donnees.stock) && Number.isFinite(Number(donnees.stock.repere))) {
    const repere = Number(donnees.stock.repere);
    classeur.stock = { nombre: entier(donnees.stock.nombre, 0, BOOSTERS_MAX), repere: maintenant > 0 ? Math.min(repere, maintenant) : repere };
  }
  classeur.ouverts = entier(donnees.ouverts, 0, GEMMES_MAX);
  classeur.sansLR = entier(donnees.sansLR, 0, GARANTIE);
  if (Array.isArray(donnees.recentes)) {
    classeur.recentes = donnees.recentes.filter((id) => estUnId(id) && exemplairesDe(classeur, id) > 0).slice(0, RECENTES_MAX);
  }
  return classeur;
}
