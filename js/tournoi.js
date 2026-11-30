// GOTY Club : le tournoi du GOAT (« Game of All Time », le jeu de tous les temps), sans aucun affichage.
// Deux jeux s'affrontent, on en garde un, l'autre est éliminé, et ainsi de suite jusqu'au dernier.
// Rien ici ne touche à la page, au stockage ni à l'horloge : tout se teste seul (npm test).
//
// Vocabulaire :
// - participant : un jeu inscrit au tournoi, { id, annee, title, studio }. Il emporte son titre et son studio
//                 avec lui : un tournoi commencé se termine même si le fichier des nommés change entre-temps.
// - tournoi     : { source, categorie, auHasard, participants, choix }.
//                 source       = 'nommes' (un tournoi tiré des nommés) ou 'liste' (les GOTY de la personne) ;
//                 categorie    = null pour le grand tournoi, ou l'identifiant d'une catégorie ('rpg', 'fps'…)
//                                pour un tournoi par catégorie (voir js/categories.js) ;
//                 auHasard     = vrai pour un grand tournoi dont les jeux ont été tirés au sort parmi tous
//                                les nommés, faux quand ce sont les premiers nommés de chaque année ;
//                 participants = les jeux, dans l'ordre du tirage au sort ;
//                 choix        = la suite des décisions, une lettre par duel : 'g' (le jeu de gauche) ou 'd' (celui de droite).
//                 Tout le reste (le tour, le duel en cours, le vainqueur) se recalcule à partir de là.
//                 Annuler un choix, c'est retirer la dernière lettre.
// - sacre       : le vainqueur d'un tournoi terminé, { id, annee, title, studio, parmi } (parmi = le nombre de jeux
//                 au départ), avec « auHasard: true » si les jeux avaient été tirés au sort.
// - goat        : tout ce que le site retient sur le GOAT, { tournoi, sacres: { nommes, liste, categories } } :
//                 le tournoi en cours ou le dernier terminé, et le palmarès de chaque sorte de tournoi
//                 (le grand tournoi, celui de la liste, et un par catégorie : sacres.categories.rpg…).
//                 Un palmarès est la liste de ses éditions : un sacre par tournoi terminé, du premier au dernier.
//                 Le dernier est le GOAT en titre ; les autres sont gardés (« Première édition », « Deuxième »…).
// Une fonction qui change un tournoi ou un goat en renvoie toujours un nouveau.

import { STUDIO_MAX, TITRE_MAX, anneesDe, gotyDe, nettoyer } from './logique.js';
import { CATEGORIES, nomDeCategorie } from './categories.js';

/** Les tailles proposées pour le grand tournoi : le nombre de jeux au départ. */
export const TAILLES = [32, 64, 128, 256];

/** Un tournoi par catégorie peut aussi se jouer à 16 : certaines catégories ont peu de jeux. */
export const TAILLES_PAR_CATEGORIE = [16, 32, 64, 128, 256];

/**
 * « Les favoris » du grand tournoi : le sort choisit parmi les vingt premiers nommés de chaque année, quelle
 * que soit la taille du tournoi. Ce sont les jeux de la liste d'origine, les plus populaires de l'année.
 * Même le plus grand tournoi en demande moins que ça à chaque année : le sort a toujours le choix.
 */
export const FAVORIS_PAR_ANNEE = 20;

/**
 * Les catégories qui ne jouent pas le grand tournoi : les jeux mobiles. Ils ont leurs propres tournois
 * (« Jeux mobiles », « Gacha ») ; le grand tournoi, lui, élit le jeu de tous les temps sans eux.
 */
export const HORS_DU_GRAND_TOURNOI = ['mobile'];

/**
 * Ce que la notoriété ajoute aux chances d'un jeu de sortir dans un tournoi. Un jeu que personne ne connaît
 * (niveau 0) pèse 1 ; chaque niveau ajoute 0,3 ; le plus connu (niveau 8) pèse donc 3,4. « Un peu plus de
 * chances », pas davantage : le jeu le plus connu a trois fois plus de chances qu'un inconnu d'être tiré en
 * premier, et les tournois ne réunissent pas toujours les mêmes. À 0, la notoriété ne compte plus du tout.
 */
export const POIDS_PAR_NIVEAU = 0.3;

const estUneCategorie = (id) => CATEGORIES.some((categorie) => categorie.id === id);

/** Les deux sortes de tournoi. */
export const SOURCES = ['nommes', 'liste'];

/** Il faut au moins deux jeux pour un duel. */
export const MINIMUM = 2;

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

// ---------- Le tirage au sort ----------

/** Une copie de la liste, mélangée. « hasard » renvoie un nombre entre 0 et 1, comme Math.random. */
export function melanger(elements, hasard = Math.random) {
  const melange = elements.slice();
  for (let i = melange.length - 1; i > 0; i -= 1) {
    const j = Math.floor(hasard() * (i + 1));
    [melange[i], melange[j]] = [melange[j], melange[i]];
  }
  return melange;
}

/** Le filtre d'une catégorie : dit si un nommé en fait partie. « categories » est le contenu de data/categories.json. */
export function dansLaCategorie(categories, categorie) {
  return (jeu) => {
    const lesSiennes = categories ? categories[jeu.id] : null;
    return Array.isArray(lesSiennes) && lesSiennes.includes(categorie);
  };
}

/**
 * Le filtre du grand tournoi : garde un jeu s'il n'est dans aucune des catégories écartées (HORS_DU_GRAND_TOURNOI).
 * « categories » est le contenu de data/categories.json. Sans lui, on ne sait rien des jeux : tous sont gardés.
 */
export function admisAuGrandTournoi(categories) {
  return (jeu) => {
    const lesSiennes = categories ? categories[jeu.id] : null;
    return !Array.isArray(lesSiennes) || !lesSiennes.some((categorie) => HORS_DU_GRAND_TOURNOI.includes(categorie));
  };
}

/**
 * Les tailles de tournoi que le fichier des nommés permet de remplir.
 * Sans filtre : celles du grand tournoi. Avec un filtre (une catégorie) : celles d'un tournoi par catégorie,
 * d'après le nombre de jeux qui passent le filtre.
 */
export function taillesPossibles(nommes, garder = null) {
  const total = nombreDeNommes(nommes, garder);
  return (garder ? TAILLES_PAR_CATEGORIE : TAILLES).filter((taille) => taille <= total);
}

/**
 * Le poids d'un jeu dans un tirage, d'après sa notoriété. « notoriete » est le contenu de data/notoriete.json :
 * { "2007-1": 7 }, le niveau de chaque jeu, de 1 à 8 (un jeu absent est au niveau 0).
 * Sans ce fichier, tous les jeux pèsent 1 : le sort est le même pour tous.
 */
export function poidsParNotoriete(notoriete) {
  return (jeu) => {
    const niveau = notoriete && jeu ? Number(notoriete[jeu.id]) : 0;
    return 1 + POIDS_PAR_NIVEAU * (Number.isFinite(niveau) ? Math.min(Math.max(niveau, 0), 8) : 0);
  };
}

/**
 * Une copie de la liste dans un ordre tiré au sort, où un élément lourd a plus de chances d'arriver tôt :
 * le premier est tiré avec une chance proportionnelle à son poids, le deuxième de même parmi ceux qui restent,
 * et ainsi de suite. Garder les premiers de cette liste, c'est donc tirer au sort en favorisant les plus lourds.
 * « poidsDe » rend le poids d'un élément. Sans lui, c'est melanger() : tous ont la même chance.
 */
export function melangerAvecPoids(elements, hasard = Math.random, poidsDe = null) {
  if (!poidsDe) return melanger(elements, hasard);
  const restants = elements.map((element) => {
    const poids = Number(poidsDe(element));
    return { element, poids: Number.isFinite(poids) && poids > 0 ? poids : 0.000001 };
  });
  let total = restants.reduce((somme, restant) => somme + restant.poids, 0);
  const ordre = [];
  while (restants.length > 0) {
    let cible = hasard() * total;
    let rang = 0;
    while (rang < restants.length - 1 && cible >= restants[rang].poids) {
      cible -= restants[rang].poids;
      rang += 1;
    }
    const [choisi] = restants.splice(rang, 1);
    total -= choisi.poids;
    ordre.push(choisi.element);
  }
  return ordre;
}

/** Le nombre de nommés du fichier, ou seulement de ceux qui passent le filtre « garder » (une catégorie). */
export function nombreDeNommes(nommes, garder = null) {
  let total = 0;
  for (const annee of anneesDe(nommes)) total += garder ? nommes[annee].filter(garder).length : nommes[annee].length;
  return total;
}

/**
 * Les nommés rang par rang : tous les N°01 (une année après l'autre), puis tous les N°02, et ainsi de suite.
 * Avec un filtre « garder », seulement ceux qui le passent. Chaque jeu est rendu comme un participant.
 */
function nommesParRang(nommes, garder) {
  const annees = anneesDe(nommes);
  const plusLongueAnnee = Math.max(0, ...annees.map((annee) => nommes[annee].length));
  const rangs = [];
  for (let rang = 0; rang < plusLongueAnnee; rang += 1) {
    rangs.push(
      annees
        .filter((annee) => nommes[annee][rang] && (!garder || garder(nommes[annee][rang])))
        .map((annee) => {
          const jeu = nommes[annee][rang];
          return { id: jeu.id, annee, title: jeu.title, studio: jeu.studio || '' };
        }),
    );
  }
  return rangs;
}

/** Un tournoi par catégorie tire ses jeux parmi les mieux placés de la catégorie : trois fois plus qu'il n'en faut. */
const LARGEUR_DU_CHOIX = 3;

/**
 * Les participants d'un tournoi tiré des mieux placés. On réunit d'abord les jeux les mieux placés (les N°01 de
 * chaque année, puis les N°02, et ainsi de suite), trois fois plus qu'il n'en faut ; puis le sort choisit parmi
 * eux, et décide de l'ordre, donc des affiches. Deux tournois de suite ne réunissent donc pas les mêmes jeux.
 * Avec un filtre « garder » (une catégorie), seuls les nommés qui le passent comptent : c'est le tirage des
 * tournois par catégorie. Si la catégorie a moins de jeux que trois fois la taille, tous peuvent être tirés.
 * Avec « poidsDe » (voir poidsParNotoriete), les jeux les plus connus ont un peu plus de chances d'être choisis
 * parmi les mieux placés ; l'ordre des affiches, lui, reste laissé au seul hasard.
 */
export function participantsDesNommes(nommes, taille, hasard = Math.random, garder = null, poidsDe = null) {
  const mieuxPlaces = premiersNommes(nommes, LARGEUR_DU_CHOIX * taille, garder);
  if (!poidsDe) return melanger(mieuxPlaces, hasard).slice(0, Math.max(0, taille));
  const choisis = melangerAvecPoids(mieuxPlaces, hasard, poidsDe).slice(0, Math.max(0, taille));
  return melanger(choisis, hasard);
}

/**
 * Les jeux les mieux placés, sans hasard : les N°01 de chaque année, puis les N°02… jusqu'à en avoir « nombre ».
 * Si un rang ne rentre pas en entier, on y pioche à intervalles réguliers, pour garder des jeux de toutes
 * les époques plutôt que les plus anciens seulement. Sert à réunir les jeux qu'un tournoi par catégorie peut
 * tirer, et à en montrer un aperçu.
 */
export function premiersNommes(nommes, nombre, garder = null) {
  const retenus = [];
  for (const duRang of nommesParRang(nommes, garder)) {
    const place = nombre - retenus.length;
    if (place <= 0) break;
    if (duRang.length <= place) retenus.push(...duRang);
    else for (let i = 0; i < place; i += 1) retenus.push(duRang[Math.floor((i * duRang.length) / place)]);
  }
  return retenus;
}

/**
 * Les participants d'un grand tournoi : le sort choisit autant de jeux dans chaque année. Avec 32 années, un
 * tournoi de 64 jeux prend deux jeux par année. Quand le compte ne tombe pas juste, le sort désigne les années
 * qui en donnent un de plus. Puis le sort décide de l'ordre, donc des affiches.
 * « garder » écarte des jeux avant le tirage (les jeux mobiles, voir admisAuGrandTournoi) : ils ne comptent
 * alors ni parmi les jeux qui peuvent sortir, ni dans la profondeur.
 * « profondeur » dit jusqu'où le sort peut aller dans chaque année : sans elle, n'importe quel nommé peut sortir
 * (le tirage « Au hasard ») ; avec FAVORIS_PAR_ANNEE, seulement les vingt premiers nommés (« Les favoris »).
 * Dans les deux cas, deux tournois de suite ne réunissent pas les mêmes jeux.
 * Avec « poidsDe » (voir poidsParNotoriete), dans chaque année, les jeux les plus connus ont un peu plus de
 * chances d'être choisis.
 */
export function participantsAuHasard(nommes, taille, hasard = Math.random, profondeur = Infinity, garder = null, poidsDe = null) {
  const annees = anneesDe(nommes);
  if (annees.length === 0 || taille <= 0) return [];
  const parAnnee = Math.floor(taille / annees.length);
  const unDePlus = new Set(melanger(annees, hasard).slice(0, taille - parAnnee * annees.length));
  const retenus = [];
  const restes = []; // des jeux qui pouvaient sortir et ne sont pas sortis
  const fonds = []; // des jeux trop loin dans leur année pour sortir
  for (const annee of annees) {
    const participant = (jeu) => ({ id: jeu.id, annee, title: jeu.title, studio: jeu.studio || '' });
    const admis = garder ? nommes[annee].filter(garder) : nommes[annee];
    const jeux = melangerAvecPoids(admis.slice(0, profondeur), hasard, poidsDe).map(participant);
    const part = parAnnee + (unDePlus.has(annee) ? 1 : 0);
    retenus.push(...jeux.slice(0, part));
    restes.push(...jeux.slice(part));
    fonds.push(...admis.slice(profondeur).map(participant));
  }
  // Une année trop courte pour donner sa part : on complète avec ce qui reste des autres années, les mieux placés d'abord.
  if (retenus.length < taille) retenus.push(...melanger(restes, hasard).slice(0, taille - retenus.length));
  if (retenus.length < taille) retenus.push(...melanger(fonds, hasard).slice(0, taille - retenus.length));
  return melanger(retenus, hasard);
}

/** Les participants du tournoi de la liste : tous les GOTY de la personne, dans un ordre tiré au sort. */
export function participantsDeLaListe(nommes, liste, hasard = Math.random) {
  const gotys = [];
  for (const annee of anneesDe(nommes)) {
    const jeu = gotyDe(nommes, liste, annee);
    if (jeu) gotys.push({ id: jeu.id, annee, title: jeu.title, studio: jeu.studio });
  }
  return melanger(gotys, hasard);
}

/**
 * Un tournoi tout neuf, ou null s'il n'y a pas assez de jeux pour un duel.
 * « categorie » ne vaut que pour un tournoi tiré des nommés : l'identifiant de la catégorie, ou rien pour le grand tournoi.
 * « auHasard » ne vaut que pour le grand tournoi : vrai si ses jeux ont été tirés au sort parmi tous les nommés.
 */
export function creerTournoi(source, participants, categorie = null, auHasard = false) {
  if (!SOURCES.includes(source) || participants.length < MINIMUM) return null;
  const retenue = source === 'nommes' && estUneCategorie(categorie) ? categorie : null;
  const tireAuSort = source === 'nommes' && !retenue && auHasard === true;
  return { source, categorie: retenue, auHasard: tireAuSort, participants: participants.slice(), choix: '' };
}

/** Le nom d'un tournoi, tel que le site l'écrit : « Le grand tournoi », « Tes GOTY », « Catégorie RPG ». */
export function nomDuTournoi(tournoi) {
  if (tournoi.source === 'liste') return 'Tes GOTY';
  return tournoi.categorie ? `Catégorie ${nomDeCategorie(tournoi.categorie)}` : 'Le grand tournoi';
}

// ---------- Le déroulement ----------

const NOMS_DES_TOURS = {
  2: 'Finale',
  4: 'Demi-finales',
  8: 'Quarts de finale',
  16: 'Huitièmes de finale',
  32: 'Seizièmes de finale',
};

/**
 * Le nom d'un tour d'après le nombre de jeux qui le disputent : « Finale », « Quarts de finale »,
 * « 32es de finale » pour 64 jeux. Le tour préliminaire n'existe que si le nombre de jeux au départ
 * n'est pas 2, 4, 8, 16… : quelques jeux s'y affrontent pendant que les autres passent d'office.
 */
export function nomDuTour(joueurs, preliminaire = false) {
  if (preliminaire) return 'Tour préliminaire';
  return NOMS_DES_TOURS[joueurs] || `${joueurs / 2}es de finale`;
}

/**
 * Où en est un tournoi, recalculé à partir de ses participants et de ses choix :
 * - termine          : vrai quand il ne reste qu'un jeu ;
 * - tour, tours      : le numéro du tour en cours (1 pour le premier) et le nombre de tours ;
 * - nomDuTour        : « Quarts de finale » ;
 * - duel, duels      : le numéro du duel dans ce tour et le nombre de duels de ce tour ;
 * - fait, total      : les duels déjà joués et le nombre de duels du tournoi (un de moins que de jeux) ;
 * - enCourse         : le nombre de jeux pas encore éliminés ;
 * - gauche, droite   : les deux jeux du duel en cours (null si le tournoi est terminé) ;
 * - prochains        : les deux jeux du duel suivant quand on les connaît déjà (même tour), sinon [] ;
 * - dernier          : le dernier duel joué, { gagnant, perdant }, ou null ;
 * - vainqueur        : le GOAT, une fois le tournoi terminé ;
 * - finaliste        : le perdant de la finale ;
 * - demiFinalistes   : les perdants des demi-finales.
 */
export function etatDuTournoi(tournoi) {
  const { participants, choix } = tournoi;
  const nombre = participants.length;
  const total = Math.max(nombre - 1, 0); // chaque duel élimine un jeu

  // Le plus grand tableau « parfait » (2, 4, 8, 16…) que le nombre de jeux permet. Les jeux en trop
  // disputent un tour préliminaire : autant de duels que de jeux en trop.
  let tableau = 1;
  while (tableau * 2 <= nombre) tableau *= 2;
  const enTrop = nombre - tableau;
  const tours = Math.round(Math.log2(tableau)) + (enTrop > 0 ? 1 : 0);

  let enLice = participants.map((_, rang) => rang);
  let fait = 0;
  let tour = 0;
  let dernier = null;
  const elimines = []; // { joueur, joueursDuTour, preliminaire }

  const podium = () => ({
    finaliste: participants[elimines.find((e) => e.joueursDuTour === 2 && !e.preliminaire)?.joueur] || null,
    demiFinalistes: elimines
      .filter((e) => e.joueursDuTour === 4 && !e.preliminaire)
      .map((e) => participants[e.joueur]),
  });

  while (enLice.length > 1) {
    tour += 1;
    const preliminaire = tour === 1 && enTrop > 0;
    const duels = preliminaire ? enTrop : enLice.length / 2;
    const qualifies = [];
    for (let rang = 0; rang < duels; rang += 1) {
      const gauche = enLice[2 * rang];
      const droite = enLice[2 * rang + 1];
      if (fait >= choix.length) {
        // C'est le duel en cours.
        const suivant = rang + 1 < duels ? [participants[enLice[2 * rang + 2]], participants[enLice[2 * rang + 3]]] : [];
        return {
          termine: false,
          tour,
          tours,
          nomDuTour: nomDuTour(enLice.length, preliminaire),
          duel: rang + 1,
          duels,
          fait,
          total,
          enCourse: nombre - fait,
          gauche: participants[gauche],
          droite: participants[droite],
          prochains: suivant,
          dernier,
          vainqueur: null,
          ...podium(),
        };
      }
      const gagne = choix[fait] === 'g' ? gauche : droite;
      const perd = choix[fait] === 'g' ? droite : gauche;
      qualifies.push(gagne);
      elimines.push({ joueur: perd, joueursDuTour: enLice.length, preliminaire });
      dernier = { gagnant: participants[gagne], perdant: participants[perd] };
      fait += 1;
    }
    // Au tour préliminaire, les jeux qui n'ont pas joué passent d'office au tour suivant.
    enLice = qualifies.concat(enLice.slice(2 * duels));
  }

  return {
    termine: true,
    tour: tours,
    tours,
    nomDuTour: nomDuTour(2),
    duel: 1,
    duels: 1,
    fait,
    total,
    enCourse: Math.min(nombre, 1),
    gauche: null,
    droite: null,
    prochains: [],
    dernier,
    vainqueur: participants[enLice[0]] || null,
    ...podium(),
  };
}

/**
 * Le tableau du tournoi, prêt à être dessiné comme un organigramme : une colonne par tour,
 * et pour chaque duel sa place dans la hauteur du tableau.
 * « toursMax » ne garde que les derniers tours, en comptant depuis la finale (4 : des huitièmes à la finale).
 * Le premier tour gardé reprend alors toute la hauteur, une rangée par duel. Sans lui : le tournoi entier.
 *
 * Renvoie { rangees, coupes, tours, vainqueur } :
 * - rangees   : la hauteur du tableau, en rangées (une rangée = la place qu'il faut à un duel du premier tour) ;
 * - coupes    : le nombre de tours laissés de côté au début (0 pour le tournoi entier) ;
 * - tours     : [{ nom, duels }], du premier tour gardé à la finale ;
 * - un duel   : { gauche, droite, choix, rangee, hauteur, liens }
 *     gauche, droite  = les deux jeux (null tant qu'on ne les connaît pas : le tournoi n'est pas fini) ;
 *     choix           = 'g' ou 'd' (le jeu gardé), ou null si le duel n'est pas encore joué ;
 *     rangee, hauteur = sa première rangée (0 pour celle du haut) et le nombre de rangées qu'il occupe.
 *                       Un duel est dessiné au milieu de sa hauteur ;
 *     liens           = là où arrivent, dans sa hauteur, les traits venus des duels du tour d'avant qui lui
 *                       envoient leur vainqueur : des nombres entre 0 (tout en haut) et 1 (tout en bas),
 *                       0,25 et 0,75 pour un duel ordinaire. Vide au premier tour, et quand les deux jeux
 *                       sont qualifiés d'office ;
 * - vainqueur : le GOAT, ou null si le tournoi n'est pas terminé.
 *
 * Les duels sont dans le même ordre que celui où on les joue (voir etatDuTournoi).
 */
export function tableauDuTournoi(tournoi, toursMax = Infinity) {
  const { participants, choix } = tournoi;
  const nombre = participants.length;
  if (nombre < MINIMUM) return { rangees: 0, coupes: 0, tours: [], vainqueur: null };

  let tableau = 1;
  while (tableau * 2 <= nombre) tableau *= 2;
  const enTrop = nombre - tableau; // autant de duels préliminaires

  // 1. Qui joue contre qui, tour par tour, en rejouant les choix dans l'ordre.
  let fait = 0;
  const trancher = (gauche, droite) => {
    const lettre = gauche !== null && droite !== null && fait < choix.length ? choix[fait] : null;
    if (lettre) fait += 1;
    return { gauche, droite, choix: lettre, gagnant: lettre === 'g' ? gauche : lettre === 'd' ? droite : null };
  };
  const duelsDe = (joueurs, combien) => {
    const duels = [];
    for (let rang = 0; rang < combien; rang += 1) duels.push(trancher(joueurs[2 * rang], joueurs[2 * rang + 1]));
    return duels;
  };

  const rondes = [];
  let enLice = participants.map((_, rang) => rang);
  if (enTrop > 0) {
    const duels = duelsDe(enLice, enTrop);
    rondes.push({ joueurs: enLice.length, preliminaire: true, duels });
    enLice = duels.map((duel) => duel.gagnant).concat(enLice.slice(2 * enTrop));
  }
  while (enLice.length > 1) {
    const duels = duelsDe(enLice, enLice.length / 2);
    rondes.push({ joueurs: enLice.length, preliminaire: false, duels });
    enLice = duels.map((duel) => duel.gagnant);
  }

  // 2. La place de chaque duel. Le premier tour complet donne la hauteur du tableau : une rangée par duel,
  //    ou deux quand ses deux jeux sortent chacun d'un duel préliminaire (il faut la place de les dessiner).
  //    Les duels préliminaires occupent les premières places : le duel k envoie son vainqueur à la place k.
  const premierComplet = enTrop > 0 ? 1 : 0;
  const places = rondes.map(() => []);
  let rangees = 0;
  rondes[premierComplet].duels.forEach((_, rang) => {
    const arrivees = Math.min(Math.max(enTrop - 2 * rang, 0), 2); // 0, 1 ou 2 jeux venus d'un duel préliminaire
    const hauteur = arrivees === 2 ? 2 : 1;
    places[premierComplet].push({
      rangee: rangees,
      hauteur,
      liens: arrivees === 2 ? [0.25, 0.75] : arrivees === 1 ? [0.5] : [],
    });
    rangees += hauteur;
  });
  if (enTrop > 0) {
    for (let k = 0; k < enTrop; k += 1) {
      const cible = places[1][Math.floor(k / 2)];
      places[0].push({ rangee: cible.rangee + (cible.hauteur === 2 ? k % 2 : 0), hauteur: 1, liens: [] });
    }
  }
  // Les tours suivants : chaque duel couvre la hauteur des deux duels qui l'alimentent.
  for (let ronde = premierComplet + 1; ronde < rondes.length; ronde += 1) {
    rondes[ronde].duels.forEach((_, rang) => {
      const haut = places[ronde - 1][2 * rang];
      const bas = places[ronde - 1][2 * rang + 1];
      const hauteur = haut.hauteur + bas.hauteur;
      const milieu = (place) => (place.rangee + place.hauteur / 2 - haut.rangee) / hauteur;
      places[ronde].push({ rangee: haut.rangee, hauteur, liens: [milieu(haut), milieu(bas)] });
    });
  }

  // 3. Si on ne garde que les derniers tours, le premier tour gardé reprend toute la hauteur : une rangée
  //    par duel, sans traits à gauche (ce qui l'alimentait n'est plus là), et les suivants se posent dessus.
  const gardes = Math.max(1, Math.min(rondes.length, toursMax));
  const coupes = rondes.length - gardes;
  if (coupes > 0) {
    places[coupes] = rondes[coupes].duels.map((_, rang) => ({ rangee: rang, hauteur: 1, liens: [] }));
    rangees = places[coupes].length;
    for (let ronde = coupes + 1; ronde < rondes.length; ronde += 1) {
      places[ronde] = rondes[ronde].duels.map((_, rang) => {
        const haut = places[ronde - 1][2 * rang];
        const bas = places[ronde - 1][2 * rang + 1];
        const hauteur = haut.hauteur + bas.hauteur;
        const milieu = (place) => (place.rangee + place.hauteur / 2 - haut.rangee) / hauteur;
        return { rangee: haut.rangee, hauteur, liens: [milieu(haut), milieu(bas)] };
      });
    }
  }

  const jeu = (rang) => (rang === null || rang === undefined ? null : participants[rang]);
  return {
    rangees,
    coupes,
    tours: rondes.slice(coupes).map((ronde, r) => ({
      nom: nomDuTour(ronde.joueurs, ronde.preliminaire),
      duels: ronde.duels.map((duel, rang) => ({
        gauche: jeu(duel.gauche),
        droite: jeu(duel.droite),
        choix: duel.choix,
        ...places[coupes + r][rang],
      })),
    })),
    vainqueur: jeu(enLice[0]),
  };
}

/**
 * Le parcours du vainqueur : les jeux qu'il a battus, du premier tour à la finale.
 * Une étape par duel gagné, { tour: 'Quarts de finale', battu: le jeu éliminé }. Un jeu passé d'office
 * au tour préliminaire n'a pas d'étape pour ce tour. Vide tant que le tournoi n'est pas terminé.
 */
export function parcoursDuVainqueur(tournoi) {
  const dessin = tableauDuTournoi(tournoi);
  const vainqueur = dessin.vainqueur;
  if (!vainqueur) return [];
  const etapes = [];
  for (const tour of dessin.tours) {
    for (const duel of tour.duels) {
      const gagnant = duel.choix === 'g' ? duel.gauche : duel.choix === 'd' ? duel.droite : null;
      if (gagnant && gagnant.id === vainqueur.id) {
        etapes.push({ tour: tour.nom, battu: duel.choix === 'g' ? duel.droite : duel.gauche });
      }
    }
  }
  return etapes;
}

/** Le nom d'un tournoi tel que la personne le dit quand elle le partage : « Le tournoi de mes GOTY ». */
export function nomDuTournoiPartage(tournoi) {
  if (tournoi.source === 'liste') return 'Le tournoi de mes GOTY';
  return tournoi.categorie ? `Catégorie ${nomDeCategorie(tournoi.categorie)}` : 'Le grand tournoi';
}

/**
 * Le récap d'un tournoi terminé, en texte, pour le coller où on veut :
 *   Mon GOAT : BioShock (2007)
 *   Le grand tournoi : 32 jeux, 31 duels.
 *   Son parcours :
 *   Seizièmes de finale : Crysis
 *   Finale : Portal
 * Vide tant que le tournoi n'est pas terminé.
 */
export function texteDuTournoi(tournoi) {
  const etat = etatDuTournoi(tournoi);
  if (!etat.termine || !etat.vainqueur) return '';
  const nombre = tournoi.participants.length;
  const auSort = tournoi.source !== 'liste' && tournoi.auHasard ? ' tirés au sort' : '';
  const lignes = [
    `Mon GOAT : ${etat.vainqueur.title} (${etat.vainqueur.annee})`,
    `${nomDuTournoiPartage(tournoi)} : ${nombre} jeux${auSort}, ${etat.total} duel${etat.total > 1 ? 's' : ''}.`,
    'Son parcours :',
  ];
  for (const etape of parcoursDuVainqueur(tournoi)) lignes.push(`${etape.tour} : ${etape.battu.title}`);
  return lignes.join('\n');
}

/**
 * Le tableau du tournoi coupé en deux moitiés, pour le dessiner « en face à face » comme une affiche :
 * à gauche les duels qui mènent au premier finaliste, à droite ceux qui mènent au second, la finale au milieu.
 * « toursMax » limite le nombre de tours gardés, en comptant depuis la finale (5 : des seizièmes à la finale) ;
 * « coupes » dit combien de tours ont été laissés de côté, et « montres » combien de jeux on voit.
 *
 * Chaque moitié : { rangees, tours: [{ nom, duels }] }, du tour le plus ancien au plus récent. Les deux
 * moitiés ont le même nombre de tours (un tour peut n'avoir aucun duel d'un côté). Un duel :
 * { gauche, droite, choix, milieu, liens, duVainqueur }. « milieu » est la hauteur du centre du duel, en rangées
 * depuis le haut de sa moitié (une rangée : la place d'un duel du premier tour gardé) ; « liens », les hauteurs
 * où arrivent les traits des duels qui l'alimentent ; « duVainqueur », vrai si le futur vainqueur y joue.
 * Renvoie null tant que le tournoi n'est pas terminé.
 */
export function arbreDuTournoi(tournoi, toursMax = Infinity) {
  const dessin = tableauDuTournoi(tournoi, toursMax);
  const vainqueur = dessin.vainqueur;
  if (!vainqueur || dessin.tours.length === 0) return null;

  const { tours, coupes } = dessin;
  const derniere = tours[tours.length - 1].duels[0];
  const joue = (duel) => [duel.gauche, duel.droite].some((jeu) => jeu && jeu.id === vainqueur.id);

  const moities = [0, 1].map((cote) => {
    // Les duels de ce côté : ceux dont le vainqueur finit par arriver dans cette moitié de la finale.
    const duCote = tours.slice(0, -1).map((tour, rang) => {
      const pas = tours.length - 2 - rang; // le nombre de tours entre celui-ci et les demi-finales
      return tour.duels.filter((_, indice) => indice >> pas === cote);
    });
    const tous = duCote.flat();
    const haut = tous.length > 0 ? Math.min(...tous.map((duel) => duel.rangee)) : 0;
    const bas = tous.length > 0 ? Math.max(...tous.map((duel) => duel.rangee + duel.hauteur)) : 0;
    return {
      rangees: bas - haut,
      tours: duCote.map((duels, rang) => ({
        nom: tours[rang].nom,
        duels: duels.map((duel) => ({
          gauche: duel.gauche,
          droite: duel.droite,
          choix: duel.choix,
          milieu: duel.rangee + duel.hauteur / 2 - haut,
          liens: duel.liens.map((part) => duel.rangee + part * duel.hauteur - haut),
          duVainqueur: joue(duel),
        })),
      })),
    };
  });

  let montres = tournoi.participants.length;
  if (tours.length === 1) montres = 2;
  else if (coupes > 0) montres = 2 * tours[0].duels.length;

  return {
    nombre: tournoi.participants.length,
    montres,
    coupes,
    vainqueur,
    finale: { nom: tours[tours.length - 1].nom, gauche: derniere.gauche, droite: derniere.droite, choix: derniere.choix },
    moities,
  };
}

/** Tranche le duel en cours : on garde le jeu de gauche ('g') ou celui de droite ('d'). */
export function choisir(tournoi, cote) {
  if ((cote !== 'g' && cote !== 'd') || etatDuTournoi(tournoi).termine) return tournoi;
  return { ...tournoi, choix: tournoi.choix + cote };
}

/** Annule le dernier choix : le duel d'avant se rejoue. */
export function annuler(tournoi) {
  if (tournoi.choix === '') return tournoi;
  return { ...tournoi, choix: tournoi.choix.slice(0, -1) };
}

/** Le sacre d'un tournoi terminé, ou null s'il n'est pas fini. */
export function sacreDe(tournoi) {
  const etat = etatDuTournoi(tournoi);
  if (!etat.termine || !etat.vainqueur) return null;
  const sacre = { ...etat.vainqueur, parmi: tournoi.participants.length };
  if (tournoi.auHasard) sacre.auHasard = true;
  return sacre;
}

// ---------- Le carnet des duels : ce que le profil retient de chaque duel ----------

/**
 * Les duels déjà joués d'un tournoi, dans l'ordre où ils l'ont été : [{ gagnant, perdant }].
 * Recalculés à partir des participants et des choix, comme etatDuTournoi.
 */
export function duelsDuTournoi(tournoi) {
  const { participants, choix } = tournoi;
  const nombre = participants.length;
  let tableau = 1;
  while (tableau * 2 <= nombre) tableau *= 2;
  const enTrop = nombre - tableau; // les jeux en trop disputent un tour préliminaire
  const joues = [];
  let enLice = participants.map((_, rang) => rang);
  let preliminaire = enTrop > 0;
  while (enLice.length > 1) {
    const duels = preliminaire ? enTrop : enLice.length / 2;
    const qualifies = [];
    for (let rang = 0; rang < duels; rang += 1) {
      if (joues.length >= choix.length) return joues; // le duel en cours : on s'arrête là
      const garde = choix[joues.length] === 'g' ? 0 : 1;
      const gagnant = enLice[2 * rang + garde];
      const perdant = enLice[2 * rang + 1 - garde];
      qualifies.push(gagnant);
      joues.push({ gagnant: participants[gagnant], perdant: participants[perdant] });
    }
    enLice = qualifies.concat(enLice.slice(2 * duels));
    preliminaire = false;
  }
  return joues;
}

/**
 * Le carnet : pour chaque jeu qui a joué un duel, combien il en a gagné et perdu, tous tournois confondus.
 * { idDuJeu: { annee, title, studio, gagnes, perdus } }. Le titre et le studio y sont notés : un jeu ajouté à
 * la main, ou retiré du site depuis, garde son nom dans le profil.
 * « carnetAvec » y ajoute les duels joués d'un tournoi ; avec « sens » à -1, elle les en retire.
 */
export function carnetAvec(carnet, tournoi, sens = 1) {
  const suite = { ...carnet };
  const compter = (jeu, colonne) => {
    const ligne = Object.prototype.hasOwnProperty.call(suite, jeu.id) ? suite[jeu.id] : { gagnes: 0, perdus: 0 };
    const compte = { annee: jeu.annee, title: jeu.title, studio: jeu.studio, gagnes: ligne.gagnes, perdus: ligne.perdus };
    compte[colonne] = Math.max(0, compte[colonne] + sens);
    if (compte.gagnes === 0 && compte.perdus === 0) delete suite[jeu.id];
    else suite[jeu.id] = compte;
  };
  for (const { gagnant, perdant } of duelsDuTournoi(tournoi)) {
    compter(gagnant, 'gagnes');
    compter(perdant, 'perdus');
  }
  return suite;
}

// ---------- Ce que le site retient : le tournoi en cours, les sacres, le carnet des duels et l'historique ----------

/** L'historique garde les derniers tournois terminés, pas plus : au-delà, les plus anciens s'effacent. */
export const TOURNOIS_GARDES = 60;

/**
 * « carnet » ne compte que les tournois terminés et ceux qu'on a abandonnés pour en lancer un autre. Les duels
 * du tournoi en cours n'y sont pas encore : « Duel précédent » peut les défaire. Pour tout avoir, voir carnetComplet.
 * « historique » : les tournois terminés, du plus ancien au plus récent, chacun avec ses participants, ses
 * choix et l'instant où il a fini (« fini », en millisecondes, 0 si on ne le sait pas). C'est ce qui permet de
 * revoir le récap d'un ancien tournoi. Le tournoi terminé affiché par « tournoi » en est toujours le dernier.
 */
export function goatVide() {
  return { tournoi: null, sacres: { nommes: [], liste: [], categories: {} }, carnet: {}, historique: [] };
}

/** Vrai si ces deux tournois sont le même : la même sorte, les mêmes jeux dans le même ordre, les mêmes choix. */
function memeTournoi(a, b) {
  return (
    a.source === b.source &&
    a.categorie === b.categorie &&
    a.choix === b.choix &&
    a.participants.length === b.participants.length &&
    a.participants.every((jeu, rang) => jeu.id === b.participants[rang].id)
  );
}

/**
 * Le palmarès de cette sorte de tournoi (le grand tournoi, la liste, ou la catégorie du tournoi) :
 * ses éditions, de la première à la dernière. Vide tant qu'aucun tournoi de cette sorte n'a été terminé.
 */
export function editionsDe(goat, tournoi) {
  const editions = tournoi.categorie ? goat.sacres.categories[tournoi.categorie] : goat.sacres[tournoi.source];
  return editions || [];
}

/** Range le palmarès d'une sorte de tournoi à sa place. Une catégorie sans aucune édition n'est pas gardée. */
function avecLesEditions(sacres, tournoi, editions) {
  if (!tournoi.categorie) return { ...sacres, [tournoi.source]: editions };
  const categories = { ...sacres.categories };
  if (editions.length > 0) categories[tournoi.categorie] = editions;
  else delete categories[tournoi.categorie];
  return { ...sacres, categories };
}

/** Le GOAT en titre de cette sorte de tournoi : le vainqueur de sa dernière édition, ou null. */
export function sacreRetenu(goat, tournoi) {
  const editions = editionsDe(goat, tournoi);
  return editions.length > 0 ? editions[editions.length - 1] : null;
}

const ORDINAUX = [
  'Première',
  'Deuxième',
  'Troisième',
  'Quatrième',
  'Cinquième',
  'Sixième',
  'Septième',
  'Huitième',
  'Neuvième',
  'Dixième',
  'Onzième',
  'Douzième',
  'Treizième',
  'Quatorzième',
  'Quinzième',
  'Seizième',
  'Dix-septième',
  'Dix-huitième',
  'Dix-neuvième',
  'Vingtième',
];

/** Le nom d'une édition d'après son numéro : « Première édition », « Deuxième édition »… puis « 21e édition ». */
export function nomDeLEdition(numero) {
  return `${ORDINAUX[numero - 1] || `${numero}e`} édition`;
}

/**
 * Lance un tournoi : il remplace celui qui était en cours. Un tournoi null (pas assez de jeux) ne change rien.
 * Les duels déjà joués du tournoi qu'on abandonne restent au carnet : la personne a bien fait ces choix.
 */
export function lancer(goat, tournoi) {
  if (!tournoi) return goat;
  const abandonne = tournoiEnCours(goat);
  return { ...goat, tournoi, carnet: abandonne ? carnetAvec(goat.carnet, abandonne) : goat.carnet };
}

/**
 * Tranche le duel en cours. Si c'était la finale, le vainqueur est sacré : une édition de plus au palmarès,
 * tous les duels du tournoi entrent au carnet, et le tournoi rejoint l'historique. « maintenant » : l'instant
 * du choix, en millisecondes (Date.now()), pour dater le tournoi dans l'historique.
 */
export function jouer(goat, cote, maintenant = 0) {
  if (!goat.tournoi) return goat;
  const tournoi = choisir(goat.tournoi, cote);
  if (tournoi === goat.tournoi) return goat;
  const sacre = sacreDe(tournoi);
  if (!sacre) return { ...goat, tournoi };
  return {
    ...goat,
    tournoi,
    sacres: avecLesEditions(goat.sacres, tournoi, editionsDe(goat, tournoi).concat(sacre)),
    carnet: carnetAvec(goat.carnet, tournoi),
    historique: goat.historique.concat([{ ...tournoi, fini: Number.isFinite(maintenant) && maintenant > 0 ? maintenant : 0 }]).slice(-TOURNOIS_GARDES),
  };
}

/**
 * Annule le dernier choix. Si le tournoi était terminé, sa finale se rejoue : son édition, la dernière
 * de son palmarès, est retirée, ses duels ressortent du carnet et le tournoi quitte l'historique (ils y
 * rentreront à la nouvelle finale). Les éditions d'avant ne bougent pas.
 */
export function revenir(goat) {
  if (!goat.tournoi) return goat;
  const tournoi = annuler(goat.tournoi);
  if (tournoi === goat.tournoi) return goat;
  const sacreAnnule = sacreDe(goat.tournoi);
  const editions = editionsDe(goat, tournoi);
  const derniere = editions[editions.length - 1];
  const aRetirer = sacreAnnule && derniere && derniere.id === sacreAnnule.id && derniere.parmi === sacreAnnule.parmi;
  const dernierGarde = goat.historique[goat.historique.length - 1];
  return {
    ...goat,
    tournoi,
    sacres: aRetirer ? avecLesEditions(goat.sacres, tournoi, editions.slice(0, -1)) : goat.sacres,
    carnet: sacreAnnule ? carnetAvec(goat.carnet, goat.tournoi, -1) : goat.carnet,
    historique: sacreAnnule && dernierGarde && memeTournoi(dernierGarde, goat.tournoi) ? goat.historique.slice(0, -1) : goat.historique,
  };
}

/** Le tournoi en cours, s'il y en a un qui n'est pas terminé. */
export function tournoiEnCours(goat) {
  return goat.tournoi && !etatDuTournoi(goat.tournoi).termine ? goat.tournoi : null;
}

/**
 * L'historique tel que le profil l'affiche, du tournoi le plus récent au plus ancien :
 * [{ numero, tournoi, edition, vainqueur, fini }]. « numero » est sa place dans l'historique (1 pour le plus
 * ancien gardé) : c'est lui qu'on met dans l'adresse pour revoir le tournoi. « edition » : le numéro de son
 * édition au palmarès de sa sorte de tournoi (la dernière édition est le tournoi le plus récent de cette sorte).
 */
export function historiqueDe(goat) {
  const plusRecents = new Map(); // sorte de tournoi → combien de tournois plus récents de la même sorte
  const liste = [];
  for (let rang = goat.historique.length - 1; rang >= 0; rang -= 1) {
    const tournoi = goat.historique[rang];
    const sorte = tournoi.categorie || tournoi.source;
    const apres = plusRecents.get(sorte) || 0;
    plusRecents.set(sorte, apres + 1);
    liste.push({
      numero: rang + 1,
      tournoi,
      edition: Math.max(1, editionsDe(goat, tournoi).length - apres),
      vainqueur: etatDuTournoi(tournoi).vainqueur,
      fini: tournoi.fini || 0,
    });
  }
  return liste;
}

/** Le tournoi de l'historique qui porte ce numéro (voir historiqueDe), ou null. */
export function tournoiGarde(goat, numero) {
  return historiqueDe(goat).find((entree) => entree.numero === numero) || null;
}

/** Tous les duels de la personne, à cet instant : le carnet, plus les duels déjà joués du tournoi en cours. */
export function carnetComplet(goat) {
  const enCours = tournoiEnCours(goat);
  return enCours ? carnetAvec(goat.carnet, enCours) : goat.carnet;
}

/**
 * Le GOAT de la liste : le vainqueur du tournoi de ses GOTY, tant qu'il est encore l'un de ses GOTY.
 * Si la personne a changé d'avis pour cette année-là depuis, il n'y a plus de GOAT : le tournoi est à refaire.
 */
export function goatDeLaListe(nommes, liste, goat) {
  const sacre = goat.sacres.liste[goat.sacres.liste.length - 1];
  if (!sacre) return null;
  const jeu = gotyDe(nommes, liste, sacre.annee);
  return jeu && jeu.id === sacre.id ? { ...sacre, title: jeu.title, studio: jeu.studio } : null;
}

// ---------- Sauvegarde : ce qu'on écrit dans le navigateur, et comment on le relit ----------

export const VERSION_DU_GOAT = 1;

/** Le plus grand tournoi qu'on accepte de relire : de quoi loger tous les nommés, avec de la marge. */
const PARTICIPANTS_MAX = 2048;

/** Le plus long palmarès qu'on accepte de relire, pour une sorte de tournoi. Au-delà, on garde les dernières éditions. */
const EDITIONS_MAX = 500;

/** Le plus gros carnet qu'on accepte de relire : plus de jeux que le site n'en compte, avec de la marge. */
const JEUX_DU_CARNET_MAX = 8000;

/** Le plus grand nombre de duels qu'on accepte de relire pour un jeu. */
const DUELS_MAX = 1000000;

/**
 * Dans la sauvegarde, un tournoi de l'historique ne garde de ses jeux que leurs identifiants : leur titre, leur
 * studio et leur année sont déjà dans le carnet, puisque chaque jeu d'un tournoi terminé y a joué un duel.
 * Soixante tournois de 256 jeux tiennent ainsi dans 200 kilooctets au lieu de plus d'un mégaoctet.
 */
export function pourSauvegardeDuGoat(goat) {
  const historique = goat.historique.map((tournoi) => ({
    source: tournoi.source,
    categorie: tournoi.categorie,
    auHasard: tournoi.auHasard,
    jeux: tournoi.participants.map((jeu) => jeu.id),
    choix: tournoi.choix,
    fini: tournoi.fini || 0,
  }));
  return { version: VERSION_DU_GOAT, tournoi: goat.tournoi, sacres: goat.sacres, carnet: goat.carnet, historique };
}

function participantLu(valeur) {
  if (!estUnObjet(valeur) || typeof valeur.id !== 'string' || valeur.id === '') return null;
  const annee = Number(valeur.annee);
  const title = nettoyer(valeur.title).slice(0, TITRE_MAX).trim();
  if (!Number.isInteger(annee) || !title) return null;
  return { id: valeur.id, annee, title, studio: nettoyer(valeur.studio).slice(0, STUDIO_MAX).trim() };
}

function tournoiLu(valeur) {
  if (!estUnObjet(valeur) || !SOURCES.includes(valeur.source) || !Array.isArray(valeur.participants)) return null;
  if (valeur.participants.length < MINIMUM || valeur.participants.length > PARTICIPANTS_MAX) return null;
  const participants = valeur.participants.map(participantLu);
  if (participants.includes(null)) return null; // un jeu illisible fausserait tout le tableau : on repart de zéro
  const lettres = typeof valeur.choix === 'string' ? valeur.choix : '';
  const choix = /^[gd]*$/.test(lettres) ? lettres.slice(0, participants.length - 1) : '';
  // Une catégorie inconnue (retirée du site depuis) : le tournoi se termine quand même, comme un grand tournoi.
  const categorie = valeur.source === 'nommes' && estUneCategorie(valeur.categorie) ? valeur.categorie : null;
  const auHasard = valeur.source === 'nommes' && !categorie && valeur.auHasard === true;
  return { source: valeur.source, categorie, auHasard, participants, choix };
}

function sacreLu(valeur) {
  const jeu = participantLu(valeur);
  const parmi = estUnObjet(valeur) ? Number(valeur.parmi) : 0;
  if (!jeu || !Number.isInteger(parmi) || parmi < MINIMUM) return null;
  const sacre = { ...jeu, parmi };
  if (valeur.auHasard === true) sacre.auHasard = true;
  return sacre;
}

/** Relit le carnet des duels : une ligne illisible est oubliée, les autres restent. */
function carnetLu(valeur) {
  const carnet = {};
  if (!estUnObjet(valeur)) return carnet;
  for (const [id, ligne] of Object.entries(valeur).slice(0, JEUX_DU_CARNET_MAX)) {
    const jeu = participantLu({ ...(estUnObjet(ligne) ? ligne : {}), id });
    if (!jeu) continue;
    const gagnes = Number(ligne.gagnes);
    const perdus = Number(ligne.perdus);
    const lisibles = [gagnes, perdus].every((nombre) => Number.isInteger(nombre) && nombre >= 0 && nombre <= DUELS_MAX);
    if (!lisibles || gagnes + perdus === 0) continue;
    carnet[id] = { annee: jeu.annee, title: jeu.title, studio: jeu.studio, gagnes, perdus };
  }
  return carnet;
}

/**
 * Relit l'historique : chaque tournoi retrouve ses jeux dans le carnet. Un tournoi dont un jeu manque, ou qui
 * n'est pas terminé, est oublié : on ne pourrait pas en montrer le récap. Les autres restent.
 */
function historiqueLu(valeur, carnet) {
  if (!Array.isArray(valeur)) return [];
  const tournois = [];
  for (const ligne of valeur.slice(-TOURNOIS_GARDES)) {
    if (!estUnObjet(ligne) || !Array.isArray(ligne.jeux)) continue;
    const participants = ligne.jeux.map((id) =>
      typeof id === 'string' && Object.prototype.hasOwnProperty.call(carnet, id)
        ? { id, annee: carnet[id].annee, title: carnet[id].title, studio: carnet[id].studio }
        : null,
    );
    const tournoi = tournoiLu({ source: ligne.source, categorie: ligne.categorie, auHasard: ligne.auHasard, participants, choix: ligne.choix });
    if (!tournoi || !etatDuTournoi(tournoi).termine) continue;
    const fini = Number(ligne.fini);
    tournois.push({ ...tournoi, fini: Number.isFinite(fini) && fini > 0 ? fini : 0 });
  }
  return tournois;
}

/**
 * Relit le palmarès d'une sorte de tournoi. Avant le 29 novembre 2026, le site ne gardait qu'un sacre
 * par sorte de tournoi, écrit seul : il devient la première édition.
 */
function editionsLues(valeur) {
  const liste = Array.isArray(valeur) ? valeur : [valeur];
  return liste.slice(-EDITIONS_MAX).map(sacreLu).filter(Boolean);
}

/** Relit une sauvegarde du GOAT. Ne plante jamais : ce qui est illisible est simplement oublié. */
export function depuisSauvegardeDuGoat(donnees) {
  const goat = goatVide();
  if (!estUnObjet(donnees) || donnees.version !== VERSION_DU_GOAT) return goat;
  goat.tournoi = tournoiLu(donnees.tournoi);
  if (estUnObjet(donnees.sacres)) {
    for (const source of SOURCES) goat.sacres[source] = editionsLues(donnees.sacres[source]);
    // Les palmarès par catégorie : une sauvegarde d'avant les catégories n'en a pas, et c'est très bien.
    const parCategorie = estUnObjet(donnees.sacres.categories) ? donnees.sacres.categories : {};
    for (const categorie of CATEGORIES) {
      const editions = editionsLues(parCategorie[categorie.id]);
      if (editions.length > 0) goat.sacres.categories[categorie.id] = editions;
    }
  }
  // Le carnet des duels existe depuis le 30 novembre 2026. Une sauvegarde d'avant n'en a pas : les duels de
  // son dernier tournoi, s'il est terminé, y entrent à la relecture (c'est le seul dont le détail a été gardé).
  if (donnees.carnet === undefined) {
    if (goat.tournoi && etatDuTournoi(goat.tournoi).termine) goat.carnet = carnetAvec({}, goat.tournoi);
  } else {
    goat.carnet = carnetLu(donnees.carnet);
  }
  // L'historique, lui aussi, date du 30 novembre 2026. Une sauvegarde d'avant n'a gardé que son dernier tournoi :
  // s'il est terminé, il devient le premier de l'historique, sans date.
  if (donnees.historique === undefined) {
    if (goat.tournoi && etatDuTournoi(goat.tournoi).termine) goat.historique = [{ ...goat.tournoi, fini: 0 }];
  } else {
    goat.historique = historiqueLu(donnees.historique, goat.carnet);
  }
  return goat;
}
