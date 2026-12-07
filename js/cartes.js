// GOTY Club : les cartes à collectionner, sans aucun affichage.
// Chaque jeu du site a sa carte. On les obtient en ouvrant des boosters de cinq cartes ; les jeux qui comptent
// le plus (leur popularité, leurs notes, leur licence) sont les cartes les plus rares ; une carte en double se
// revend contre des gemmes.
// Rien ici ne touche à la page, au stockage ni à l'horloge : tout se teste seul (npm test). L'heure et le
// hasard sont toujours donnés par celui qui appelle : le jour où le site aura des comptes, un serveur pourra
// appliquer exactement les mêmes règles.
//
// Vocabulaire :
// - carte    : { id, annee, title, studio, rarete, numero, nomme }. Une par jeu du catalogue.
//              rarete = sa place dans RARETES (0 pour R, 5 pour LR) ;
//              numero = sa place dans la collection entière, de 1 au nombre de jeux du site ;
//              nomme  = vrai pour un nommé, faux pour un jeu de la réserve.
// - série    : toutes les cartes du site, { cartes, parId } (voir creerLaSerie).
// - pioche   : les cartes qu'un booster peut contenir, rangées par rareté : six listes, de R à LR.
//              Le booster « Tous les jeux » pioche dans toute la série ; le Premium, dans les seuls nommés ; un
//              booster à thème, dans une catégorie.
// - booster  : { id, nom, garder, pioche, chances, garantie, enAvant }. Celui de tous les jeux, le Premium de la
//              semaine, puis un par catégorie (voir boostersDe). Tous se prennent dans le même stock. Dans le
//              Premium, les cartes rares sortent plus souvent, et quelques cartes sont « en avant » (voir PREMIUM).
//              Dans un booster de catégorie, les cartes les plus rares sont retenues (voir AVANTAGE_MAX), et la LR
//              garantie n'en sort pas.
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
 * Les raretés, de la plus courante à la plus rare, nommées comme dans les jeux gacha : R, RR, SR, SSR, UR, LR.
 * « sigle » est ce qui s'écrit en gros sur la carte, « nom » ce qu'on lit en toutes lettres, « gemmes » la
 * valeur d'une carte : ce qu'on reçoit quand on revend un exemplaire en double.
 * Une carte n'est jamais enregistrée avec sa rareté (le classeur ne garde que son identifiant) : ajouter une
 * rareté au milieu de la liste, comme la RR le 2 décembre 2026, ne fait rien perdre à personne.
 */
export const RARETES = [
  { id: 'r', sigle: 'R', nom: 'Rare', gemmes: 5 },
  { id: 'rr', sigle: 'RR', nom: 'Double rare', gemmes: 8 },
  { id: 'sr', sigle: 'SR', nom: 'Super rare', gemmes: 12 },
  { id: 'ssr', sigle: 'SSR', nom: 'Super super rare', gemmes: 30 },
  { id: 'ur', sigle: 'UR', nom: 'Ultra rare', gemmes: 120 },
  { id: 'lr', sigle: 'LR', nom: 'Légende rare', gemmes: 500 },
];

const LR = RARETES.length - 1;

// La rareté de chaque carte est écrite dans data/raretes.json par « npm run raretes » (outils/raretes.js) : les LR
// sont les jeux de l'année et ceux qu'on choisit à la main (data/raretes-corrections.json), le reste vient de la
// popularité du jeu, de ses notes et de sa licence.
// Les deux réglages qui suivent ne servent que si ce fichier manque : la rareté est alors calculée ici, à
// l'ancienne, d'après la notoriété du jeu et sa place parmi les nommés de son année.

/**
 * Sans le fichier des raretés : la rareté que donne chaque niveau de notoriété, de 0 (personne ne connaît le
 * jeu) à 8 (tout le monde) : voir « Notoriété » dans la notice. Elle ne donne jamais une LR : sans le fichier,
 * seul le premier nommé de chaque année en est une.
 */
const RARETE_DU_NIVEAU = [0, 0, 0, 0, 1, 2, 3, 4, 4];

/**
 * Sans le fichier des raretés : les trois premiers nommés de chaque année montent d'une rareté (jamais jusqu'à
 * LR), et le tout premier est toujours une LR.
 */
export const TETES_D_AFFICHE = 3;

/** Le nombre de cartes dans un booster. */
export const CARTES_PAR_BOOSTER = 5;

/**
 * Les chances de chaque rareté (R, RR, SR, SSR, UR, LR), en pour cent, dans le booster de tous les jeux : pour
 * les quatre premières cartes, puis pour la dernière, qui est toujours au moins une SR.
 * Elles sont réglées sur le nombre de cartes de chaque rareté (voir data/raretes.json) : à partir de SR, plus une
 * rareté est haute, moins une carte donnée de cette rareté a de chances de sortir, LR garantie comprise, et une
 * LR donnée est la carte la plus dure à avoir du booster. Un test le vérifie : si le nombre de cartes d'une rareté
 * change beaucoup, il dira de revoir ces nombres.
 * Les LR y sont plus rares depuis le 3 décembre 2026 (0,05 % et 0,5 % avant) : avec un booster toutes les quinze
 * minutes, la cible est d'une ou deux LR par semaine, et c'est le Premium qui en donne le plus (voir CADENCE).
 * Les SSR et les UR, elles, y sortent plus souvent depuis le soir du même jour (avant : 3,5 % et 0,55 %, puis
 * 22 % et 5 % pour la dernière carte), et plus encore depuis le 4 décembre 2026 (jusque-là : 6 % et 1,4 %, puis
 * 33 % et 9,5 %). Ce jour-là, les raretés ont été revues, moins sévères : 501 SSR et 124 UR, au lieu de 341 et
 * 95. Les chances devaient au moins suivre, pour qu'une SSR donnée ne devienne pas plus dure à avoir ; elles
 * font un peu plus. Aujourd'hui : une SSR ou mieux dans trois boosters sur quatre, une UR dans un booster sur
 * cinq ; sur dix boosters, 9,2 SSR et 2,2 UR (5,7 et 1,5 avant). Ce sont les R et les RR qui cèdent la place.
 * Les SR en gardent une grosse : carte par carte, une SR reste plus facile à avoir qu'une SSR, et une SSR
 * qu'une UR. C'est ce qui borne les UR : il y a quatre fois moins d'UR que de SSR, il en sort donc quatre fois
 * moins.
 * Le 6 décembre 2026, elles ont été un peu baissées, avec celles du Premium, qui doit rester au-dessus (voir
 * PREMIUM) : sur dix boosters, 8,1 SSR et 1,95 UR, une UR dans un booster sur cinq et demi (jusque-là : R 30 %,
 * RR 28 %, SR 27,18 %, SSR 12,5 % et UR 2,3 %, puis SR 44,75 %, SSR 42 % et UR 13 % pour la dernière carte). Ce
 * que les SSR et les UR ont perdu est allé aux R, aux RR et aux SR, à proportion de leurs chances : une SR ne
 * passe pas devant une RR, et un booster sans SSR, sans UR ni LR garde exactement les mêmes chances. Ce booster
 * est fermé pour l'instant (voir BOOSTERS_FERMES) : ces chances valent le jour où il rouvre.
 */
export const CHANCES = [30.63, 28.59, 27.76, 11, 2, 0.02];
export const CHANCES_DE_LA_DERNIERE = [0, 0, 51.25, 37, 11.5, 0.25];

/**
 * Dans le booster de tous les jeux, au plus tard au deux centième booster ouvert sans LR, la dernière carte en
 * est une. Chaque booster a son seuil (voir boostersDe et garantieDe) : cent quarante pour le Premium, aucun pour
 * un booster de catégorie. Le compte des boosters sans LR, lui, est commun à tous.
 * (Trente jusqu'au 2 décembre 2026, quand il y avait une centaine de LR, puis cinquante jusqu'au 3 : une LR
 * sortait alors tous les quarante boosters, trois par semaine pour qui en ouvre vingt par jour.)
 */
export const GARANTIE = 200;

/**
 * La LR garantie (la « pity ») est retirée depuis le 7 décembre 2026 : plus aucun booster du site n'en donne. Une
 * LR ne sort plus que par chance. Elle est rangée, pas jetée : le seuil de chaque booster est toujours écrit
 * (GARANTIE, PREMIUM.garantie), le tirage et le service des comptes savent toujours l'appliquer, et le compte
 * des boosters ouverts sans LR continue. Pour la remettre : écrire « true » ici, puis donner les nouvelles
 * règles au service (« npm run service ») avant de mettre en ligne.
 */
export const LR_GARANTIE = false;

/**
 * Le booster Premium : le booster « à taux augmentés » de la semaine (3 décembre 2026).
 * - Sa pioche est plus petite : les nommés (les 70 jeux de chaque année), soit moins de la moitié des cartes du
 *   site, mais toutes les UR et presque toutes les SSR ; et toutes les LR, même celle qui ne serait pas un nommé.
 * - Les SSR, les UR et les LR y sortent plus souvent que du booster de tous les jeux (« chances » pour les quatre
 *   premières cartes, « derniere » pour la cinquième), et la LR garantie y arrive plus tôt (« garantie »).
 * - Quelques cartes y sont « en avant », comme dans un jeu gacha : quand une carte de leur rareté sort, c'est
 *   l'une d'elles « partEnAvant » fois sur cent. Les autres cartes de cette rareté se partagent le reste : elles
 *   y sont toutes, mais chacune sort bien moins souvent.
 * Pour une nouvelle semaine : changer « enAvant » (les identifiants des cartes : voir data/nommes.json).
 * Le site le compose au démarrage (js/app.js) ; un test vérifie la cible d'une ou deux LR par semaine.
 * Ses SSR et ses UR ont été montées le soir du 3 décembre 2026, avec celles du booster de tous les jeux (avant :
 * 5 % et 0,8 %, puis 28 % et 7,5 % pour la dernière carte), puis de nouveau le 4, quand les raretés ont été
 * revues (jusque-là : 8 % et 1,9 %, puis 40 % et 11,5 %) : une SSR ou mieux dans plus de huit boosters sur dix,
 * une UR dans un booster sur quatre ; sur dix boosters, 11,2 SSR et 2,7 UR (7,2 et 1,9 avant). Il restait un
 * cinquième au-dessus du booster de tous les jeux, pas plus : un booster s'ouvre tous les quarts d'heure.
 * Le 6 décembre 2026, elles ont été jugées un peu trop fréquentes (« baisse très légèrement le taux d'UR », et les
 * SSR à proportion, puis « baisse un peu plus ») : sur dix boosters, 9,1 SSR et 2,16 UR, une UR dans un booster
 * sur cinq (jusque-là : 16 % et 3 %, puis 48 % et 15 % pour la dernière carte) ; ce que les SSR et les UR ont
 * perdu est allé aux SR. Les chances du booster de tous les jeux ont baissé avec elles, pour que le Premium reste
 * un dixième au-dessus. C'est le plus bas sans toucher aux LR : à 2,4 % et 12 %, une UR donnée est tout juste
 * plus facile à avoir qu'une LR en avant.
 * À partir de SR, une carte plus rare y reste plus dure à avoir, carte par carte ; et aucune R ni aucune RR n'y
 * sort plus souvent qu'une SR donnée. (Jusqu'au 4 décembre 2026, la pyramide tenait de R à UR. Sa pioche n'a que
 * 250 R pour 500 SSR : la tenir encore aurait gardé les SSR et les UR tout près de ce qu'elles étaient.)
 */
export const BOOSTER_PREMIUM = 'premium';
export const PREMIUM = {
  nom: 'Premium',
  chances: [14.5, 34, 36.07, 13, 2.4, 0.03],
  derniere: [0, 0, 48.5, 39, 12, 0.5],
  garantie: 140,
  // Skyrim, Cyberpunk 2077, World of Warcraft, Disco Elysium, Breath of the Wild.
  enAvant: ['2011-1', '2020-13', '2004-2', '2019-4', '2017-1'],
  partEnAvant: 80,
};

/**
 * Ce qui sert à régler les chances : le nombre de boosters qu'on suppose ouverts chaque jour par un joueur moyen
 * (deux stocks pleins), et le nombre de LR qu'il doit gagner par semaine avec le Premium, garantie comprise :
 * une et demie en moyenne, la cible fixée le 3 décembre 2026 (le booster de tous les jeux en donne une environ).
 * La garantie du Premium, 140, est une semaine de ce joueur : au pire, il gagne une LR par semaine.
 * Ce ne sont pas des règles du jeu : le site ne s'en sert pas. Un test s'en sert pour dire si les chances et les
 * garanties tiennent encore la cible le jour où l'on y touche.
 */
export const CADENCE = { boostersParJour: 20, lrParSemaine: [1, 1.5] };

/**
 * La même chose sans la LR garantie (voir LR_GARANTIE), pour le même joueur : ce que la seule chance donne par
 * semaine, au moins et au plus. Aujourd'hui, un peu moins d'une LR par semaine avec le Premium (une tous les 161
 * boosters), et une tous les quinze jours avec le booster de tous les jeux (une tous les 303).
 */
export const CADENCE_SANS_GARANTIE = { lrParSemaine: [0.4, 1] };

/**
 * Dans un booster de catégorie, une carte rare ne doit pas devenir facile à avoir parce que sa catégorie a peu
 * de cartes (décidé le 2 décembre 2026 : sans cette règle, la seule UR d'une petite catégorie sortait d'un
 * booster sur quatre). Une carte de ces raretés y a donc au plus AVANTAGE_MAX fois plus de chances de sortir
 * que du booster de tous les jeux ; ce que ces raretés y perdent va aux autres. Pour la même raison, la LR
 * garantie ne sort pas d'un booster de catégorie. Les SSR sont retenues aussi depuis qu'elles sont peu
 * nombreuses ; les SR ne le sont pas, pour que la dernière carte d'un booster reste au moins une SR partout.
 * Le Premium n'est pas concerné : ses chances sont choisies à la main (voir PREMIUM).
 */
export const AVANTAGE_MAX = 3;
export const RARETES_LIMITEES = ['ssr', 'ur', 'lr'];

/**
 * Les boosters par catégorie sont rangés pour l'instant (décidé le 2 décembre 2026) : le site n'ouvre que le
 * booster de tous les jeux et, depuis le 3, le Premium de la semaine, où certaines cartes sortent plus souvent
 * (voir PREMIUM). Tout ce qui fait marcher les boosters par catégorie reste ici, et reste testé (boostersDe,
 * chancesDe, la fenêtre où l'on choisit son booster) : pour les revoir tels qu'ils étaient, écrire true.
 */
export const BOOSTERS_A_THEME = false;

/**
 * Les boosters fermés pour l'instant (5 décembre 2026) : pour chacun, par son identifiant, le message écrit sur
 * sa case. Le site le montre, sous un cadenas et avec ce message, mais ne le propose pas : on ne peut ni le
 * choisir ni l'ouvrir, et le premier booster qu'on peut ouvrir est choisi d'office. Aujourd'hui : le booster de
 * tous les jeux. Pour le rouvrir : retirer sa ligne. Pour en fermer un autre : ajouter la sienne.
 * Un booster fermé n'est pas donné au service des comptes (voir reglesPourLeService) : il ne le connaît pas,
 * donc personne ne peut l'ouvrir, même sans passer par le site. Fermer ou rouvrir un booster change donc les
 * règles du service : après avoir touché à cette liste, « npm run service », lancer outils/cartes-du-service.sql
 * chez Supabase, puis mettre en ligne aussitôt (dans cet ordre : le service d'abord, le site ensuite).
 */
export const BOOSTERS_FERMES = { tous: 'Pas encore fini' };

/** Les raretés limitées, par leur place dans RARETES. */
const LIMITEES = new Set(RARETES_LIMITEES.map((id) => RARETES.findIndex((rarete) => rarete.id === id)).filter((rang) => rang >= 0));

/**
 * Le plus long compte de boosters sans LR qu'on retient : le plus grand des seuils de garantie. Au-delà, le
 * compte reste au bout, en attendant un booster qui a le droit de donner la LR.
 */
const SANS_LR_MAX = Math.max(GARANTIE, PREMIUM.garantie);

/**
 * Le nombre de boosters gratuits qu'on peut avoir d'avance, et le temps qu'il faut pour en regagner un : un quart
 * d'heure (vingt minutes jusqu'au 3 décembre 2026).
 */
export const STOCK_MAX = 10;
export const RECHARGE = 15 * 60 * 1000;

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
 * Relit le fichier des raretés (data/raretes.json) : { lr: [ids], ur: [ids], ssr: [ids], sr: [ids], rr: [ids] },
 * les jeux de chaque rareté. Un jeu qui n'y est pas est une R. Rend une Map id -> place dans RARETES, ou null si le fichier
 * manque ou ne dit rien. Un jeu écrit deux fois garde sa rareté la plus haute ; ce qui est illisible est oublié.
 */
export function lireLesRaretes(donnees) {
  if (!estUnObjet(donnees)) return null;
  const raretes = new Map();
  for (let rang = LR; rang >= 0; rang -= 1) {
    const ids = donnees[RARETES[rang].id];
    if (!Array.isArray(ids)) continue;
    for (const id of ids) if (typeof id === 'string' && !raretes.has(id)) raretes.set(id, rang);
  }
  return raretes.size > 0 ? raretes : null;
}

/**
 * Sans le fichier des raretés : la rareté d'un jeu, de 0 (R) à 5 (LR), d'après son niveau de notoriété (0 à 8)
 * et son rang parmi les nommés de son année (0 pour le N°01 ; -1 pour un jeu de la réserve).
 */
export function rareteDUnJeu(niveau, rang = -1) {
  if (rang === 0) return LR;
  const rarete = RARETE_DU_NIVEAU[entier(niveau, 0, RARETE_DU_NIVEAU.length - 1)];
  return rang > 0 && rang < TETES_D_AFFICHE ? Math.min(rarete + 1, LR - 1) : rarete;
}

/**
 * Toutes les cartes du site : une par jeu du catalogue, dans l'ordre du site (année après année, les nommés
 * puis la réserve). « nommes » est le contenu de data/nommes.json, « catalogue » les nommés et la réserve
 * réunis (sans lui : les seuls nommés), « raretes » le contenu de data/raretes.json : c'est lui qui dit la
 * rareté de chaque carte. Sans lui, elle est calculée d'après « notoriete », le contenu de data/notoriete.json,
 * et la place du jeu parmi les nommés (voir rareteDUnJeu) ; sans l'un ni l'autre, toutes les cartes sont R, sauf
 * les têtes d'affiche.
 */
export function creerLaSerie(nommes, catalogue = null, notoriete = null, raretes = null) {
  const connues = raretes instanceof Map ? raretes : lireLesRaretes(raretes);
  const cartes = [];
  for (const annee of anneesDe(nommes)) {
    const rangs = new Map(nommes[annee].map((jeu, rang) => [jeu.id, rang]));
    const jeux = catalogue && Array.isArray(catalogue[annee]) ? catalogue[annee] : nommes[annee];
    for (const jeu of jeux) {
      const rang = rangs.has(jeu.id) ? rangs.get(jeu.id) : -1;
      cartes.push({
        id: jeu.id,
        annee,
        title: jeu.title,
        studio: jeu.studio || '',
        rarete: connues ? connues.get(jeu.id) || 0 : rareteDUnJeu(notoriete ? notoriete[jeu.id] : 0, rang),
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

/**
 * Les cartes en vue d'une pioche : ses « nombre » cartes les plus rares, la plus rare d'abord. Entre deux cartes
 * de même rareté : la plus connue d'abord (« notoriete » : le contenu de data/notoriete.json, un niveau de 0 à 8
 * par jeu), puis l'ordre du site. C'est ce qu'un booster montre de lui avant qu'on l'ouvre.
 */
export function vedettesDe(pioche, nombre = 4, notoriete = null) {
  const niveau = (carte) => (estUnObjet(notoriete) && Number.isFinite(notoriete[carte.id]) ? notoriete[carte.id] : 0);
  const vedettes = [];
  for (let rarete = pioche.length - 1; rarete >= 0 && vedettes.length < nombre; rarete -= 1) {
    const cartes = pioche[rarete].slice().sort((a, b) => niveau(b) - niveau(a) || a.numero - b.numero);
    vedettes.push(...cartes.slice(0, nombre - vedettes.length));
  }
  return vedettes;
}

/**
 * Les cartes qu'un booster montre de lui avant qu'on l'ouvre : ses cartes en avant s'il en a (toutes, dans l'ordre
 * de ses réglages), sinon ses « nombre » cartes les plus rares (voir vedettesDe).
 */
export function vedettesDUnBooster(booster, nombre = 4, notoriete = null) {
  if (booster.enAvant && booster.enAvant.cartes.length > 0) return booster.enAvant.cartes.slice();
  return vedettesDe(booster.pioche, nombre, notoriete);
}

/** Vrai si la pioche contient au moins une LR : sinon, la LR garantie ne peut pas en sortir. */
export function aUneLR(pioche) {
  return pioche[LR].length > 0;
}

// ---------- Les boosters ----------

/** L'identifiant du booster qui contient tous les jeux du site. Les autres portent celui de leur catégorie. */
export const BOOSTER_DE_TOUS = 'tous';

/**
 * Les boosters qu'on peut ouvrir : celui de tous les jeux, le Premium si on en donne les réglages, puis un par
 * catégorie, dans l'ordre des catégories. [{ id, nom, garder, pioche, chances, garantie, enAvant }] :
 * - garder   : dit si une carte peut en sortir (null : toutes) ;
 * - pioche   : ses cartes, rangées par rareté ;
 * - chances  : les chances de chaque rareté, pour les quatre premières cartes et pour la dernière (voir
 *              chancesDe). Dans un booster de catégorie, les raretés limitées sont plafonnées (AVANTAGE_MAX) ;
 * - garantie : au bout de combien de boosters sans LR celui-ci en donne une à coup sûr (voir garantieDe) ; false
 *              s'il ne la donne jamais, comme un booster de catégorie, et comme tous les boosters du site tant
 *              que la LR garantie est retirée (voir LR_GARANTIE) ;
 * - enAvant  : ses cartes en avant, { cartes, ids, raretes, part } (voir PREMIUM), ou null.
 * « categories » est la liste des catégories du site ([{ id, nom }], voir js/categories.js), « categoriesDesJeux »
 * le contenu de data/categories.json. Une catégorie qui n'a pas de quoi remplir un booster n'a pas le sien. Sans
 * le fichier des catégories, pas de booster de catégorie. « premium » : les réglages du Premium (PREMIUM), ou
 * null pour ne pas en proposer.
 */
export function boostersDe(serie, categories = [], categoriesDesJeux = null, premium = null) {
  const tous = piocheDe(serie);
  const boosters = [{ id: BOOSTER_DE_TOUS, nom: 'Tous les jeux', garder: null, pioche: tous, chances: chancesDe(tous), garantie: LR_GARANTIE ? GARANTIE : false, enAvant: null }];
  const lePremium = premium ? boosterPremium(serie, premium) : null;
  if (lePremium) boosters.push(lePremium);
  if (!estUnObjet(categoriesDesJeux)) return boosters;
  for (const categorie of categories) {
    const garder = (carte) => Array.isArray(categoriesDesJeux[carte.id]) && categoriesDesJeux[carte.id].includes(categorie.id);
    const pioche = piocheDe(serie, garder);
    if (tailleDeLaPioche(pioche) < CARTES_PAR_BOOSTER) continue;
    boosters.push({ id: categorie.id, nom: categorie.nom, garder, pioche, chances: chancesDe(pioche, tous), garantie: false, enAvant: null });
  }
  return boosters;
}

/**
 * Les boosters que le site ouvre aujourd'hui : celui de tous les jeux et le Premium de la semaine ; et un par
 * catégorie le jour où BOOSTERS_A_THEME repasse à « true ». « categories » : la liste des catégories du site
 * (CATEGORIES, dans js/categories.js) ; « categoriesDesJeux » : le contenu de data/categories.json. Le site
 * (js/app.js) et l'outil qui donne les cartes au service (outils/service.js) passent tous les deux par ici : ils
 * parlent des mêmes boosters.
 * Chacun porte en plus « ferme » : le message de sa case s'il est fermé pour l'instant (voir BOOSTERS_FERMES ;
 * « fermes » : cette liste, remplaçable pour les essais), sinon une chaîne vide. Le site montre un booster fermé
 * sans l'ouvrir, et le service ne le reçoit pas.
 */
export function boostersDuSite(serie, categories = [], categoriesDesJeux = null, fermes = BOOSTERS_FERMES) {
  const message = (id) => (estUnObjet(fermes) && typeof fermes[id] === 'string' ? fermes[id].trim() : '');
  return boostersDe(serie, BOOSTERS_A_THEME ? categories : [], categoriesDesJeux, PREMIUM).map((booster) => ({ ...booster, ferme: message(booster.id) }));
}

/** Le premier booster de la liste qu'on peut ouvrir : celui qui est choisi d'office. null s'ils sont tous fermés. */
export function premierOuvert(boosters) {
  return boosters.find((booster) => !booster.ferme) || null;
}

/** Les boosters dans l'ordre où on les montre : ceux qu'on peut ouvrir d'abord, ceux qui sont fermés ensuite. */
export function boostersARanger(boosters) {
  return boosters.filter((booster) => !booster.ferme).concat(boosters.filter((booster) => booster.ferme));
}

/**
 * Le booster Premium, d'après ses réglages (voir PREMIUM) : les nommés, et toutes les LR du site (aujourd'hui,
 * elles sont toutes des nommés ; le jour où un jeu de la réserve en deviendra une, elle y sera aussi), ses propres
 * chances, sa garantie et ses cartes en avant. Une carte en avant qui n'est pas dans sa pioche (un identifiant
 * inconnu, un jeu de la réserve) est oubliée. null si la série n'a pas de quoi remplir un tel booster.
 */
function boosterPremium(serie, reglages) {
  const garder = (carte) => carte.nomme === true || carte.rarete === LR;
  const pioche = piocheDe(serie, garder);
  if (tailleDeLaPioche(pioche) < CARTES_PAR_BOOSTER) return null;
  const voulues = Array.isArray(reglages.enAvant) ? reglages.enAvant : [];
  const cartes = Array.from(new Set(voulues), (id) => serie.parId.get(id)).filter((carte) => carte && garder(carte));
  const part = Math.min(Number(reglages.partEnAvant) || 0, 100);
  return {
    id: BOOSTER_PREMIUM,
    nom: typeof reglages.nom === 'string' && reglages.nom ? reglages.nom : 'Premium',
    garder,
    pioche,
    chances: chancesDe(pioche, null, { cartes: reglages.chances, derniere: reglages.derniere }),
    garantie: (LR_GARANTIE && garantieDe({ garantie: reglages.garantie })) || false,
    enAvant:
      cartes.length > 0 && part > 0
        ? { cartes, ids: new Set(cartes.map((carte) => carte.id)), raretes: new Set(cartes.map((carte) => carte.rarete)), part }
        : null,
  };
}

/**
 * Au bout de combien de boosters sans LR ce booster en donne une à coup sûr : son seuil. 0 s'il ne la donne
 * jamais (« garantie » vaut false). Sans booster, ou s'il ne dit rien (ou seulement « vrai ») : le seuil du
 * booster de tous les jeux.
 */
export function garantieDe(booster = null) {
  if (!booster || booster.garantie === undefined || booster.garantie === true) return GARANTIE;
  const seuil = Math.floor(Number(booster.garantie));
  return Number.isFinite(seuil) && seuil > 0 ? seuil : 0;
}

/**
 * Les boosters d'où cette carte peut sortir, celui où elle a le plus de chances d'abord (voir chanceDUneCarte).
 * Une carte sans catégorie ne sort que du booster de tous les jeux.
 */
export function boostersDUneCarte(boosters, carte) {
  return boosters
    .filter((booster) => !booster.garder || booster.garder(carte))
    .map((booster, rang) => ({ booster, rang, chance: chanceDUneCarte(booster, carte) }))
    .sort((a, b) => b.chance - a.chance || a.rang - b.rang)
    .map(({ booster }) => booster);
}

/**
 * Les chances réelles d'un booster tiré de cette pioche, en pour cent : { cartes, derniere }, une liste par
 * rareté pour les quatre premières cartes, une autre pour la dernière. Chaque liste fait cent, sauf si la
 * pioche est vide. C'est ce que le tirage suit (voir tirerUnBooster), et ce que l'écran annonce.
 * - Une rareté que la pioche n'a pas ne sort pas. Ses chances vont aux raretés courantes que la pioche contient
 *   (R, RR, SR), en proportion : jamais aux raretés limitées (SSR, UR, LR), qui ne dépassent pas les chances des
 *   réglages. Une carte rare ne devient donc pas facile à avoir parce qu'une autre rareté manque.
 * - Avec « reference » (la pioche du booster de tous les jeux), les raretés limitées sont plafonnées plus bas
 *   encore : une carte de ces raretés a au plus AVANTAGE_MAX fois plus de chances de sortir ici que du booster de
 *   référence. Ce qu'elles y perdent va aux raretés courantes, en proportion.
 * - « reglages » : les chances voulues, { cartes, derniere }, quand ce ne sont pas celles du booster de tous les
 *   jeux (le Premium a les siennes). Les mêmes règles s'y appliquent.
 */
export function chancesDe(pioche, reference = null, reglages = null) {
  const voulues = {
    cartes: reglages && Array.isArray(reglages.cartes) ? reglages.cartes : CHANCES,
    derniere: reglages && Array.isArray(reglages.derniere) ? reglages.derniere : CHANCES_DE_LA_DERNIERE,
  };
  const reparties = (chances) => {
    const presentes = chances.map((chance, rarete) => pioche[rarete].length > 0);
    const parts = chances.map(() => 0);
    if (!presentes.some(Boolean)) return parts;

    // Le plafond de chaque rareté, en pour cent. Une rareté qui n'est pas limitée n'en a pas ; une rareté limitée
    // ne dépasse jamais les chances des réglages, ni, avec une référence, AVANTAGE_MAX fois ce que sort une de
    // ses cartes du booster de référence.
    const plafonds = chances.map((chance, rarete) => {
      if (!LIMITEES.has(rarete)) return Infinity;
      if (!reference || reference[rarete].length === 0) return chance;
      return Math.min(chance, (AVANTAGE_MAX * chance * pioche[rarete].length) / reference[rarete].length);
    });

    // On partage ce qui reste en proportion des chances. Une rareté qui dépasserait son plafond y est ramenée,
    // et le partage recommence sans elle. (Un cheveu de marge : un partage en pour cent ne tombe pas toujours
    // juste au dernier chiffre.)
    const libres = chances.map((chance, rarete) => presentes[rarete] && chance > 0);
    let reste = 100;
    for (;;) {
      const poids = chances.reduce((somme, chance, rarete) => (libres[rarete] ? somme + chance : somme), 0);
      if (poids <= 0) break;
      const partDe = (rarete) => (chances[rarete] * reste) / poids;
      const enTrop = chances.map((chance, rarete) => libres[rarete] && partDe(rarete) > plafonds[rarete] + 1e-9);
      if (!enTrop.some(Boolean)) {
        chances.forEach((chance, rarete) => {
          if (libres[rarete]) parts[rarete] = partDe(rarete);
        });
        return parts;
      }
      enTrop.forEach((depasse, rarete) => {
        if (!depasse) return;
        parts[rarete] = plafonds[rarete];
        reste -= plafonds[rarete];
        libres[rarete] = false;
      });
    }

    // Plus aucune rareté ne peut prendre ce qui reste d'après ses chances : il va à la plus haute des raretés
    // sans plafond que la pioche contient (pour la dernière carte, faute de SR, une RR). S'il n'y en a pas (la
    // pioche n'a que des SSR, des UR et des LR), il va à la plus basse qu'elle contient : il faut bien que cinq
    // cartes sortent, et ce n'est pas à la LR d'en profiter.
    let cible = -1;
    for (let rarete = LR; rarete >= 0 && cible < 0; rarete -= 1) if (presentes[rarete] && plafonds[rarete] === Infinity) cible = rarete;
    for (let rarete = 0; rarete <= LR && cible < 0; rarete += 1) if (presentes[rarete]) cible = rarete;
    parts[cible] += reste;
    return parts;
  };
  return { cartes: reparties(voulues.cartes), derniere: reparties(voulues.derniere) };
}

/**
 * La part d'une carte parmi celles de sa rareté, dans ce booster : une sur N, sauf si le booster met des cartes
 * en avant. Dans ce cas, les cartes en avant de cette rareté se partagent « part » pour cent, et les autres le
 * reste. Une rareté sans carte en avant, ou toute en avant, se partage à égalité.
 */
function partDUneCarte(booster, carte) {
  const voisines = booster.pioche[carte.rarete];
  const enAvant = booster.enAvant;
  if (!enAvant) return 1 / voisines.length;
  const devant = voisines.filter((voisine) => enAvant.ids.has(voisine.id)).length;
  if (devant === 0 || devant === voisines.length) return 1 / voisines.length;
  return enAvant.ids.has(carte.id) ? enAvant.part / 100 / devant : (1 - enAvant.part / 100) / (voisines.length - devant);
}

/**
 * La chance qu'une carte a de sortir d'un booster : le nombre d'exemplaires qu'on en attend par booster
 * (0,004 : une fois sur 250). Les chances de sa rareté dans ce booster, partagées entre toutes ses cartes de
 * cette rareté (une carte en avant en prend plus que les autres). La LR garantie n'est pas comptée. 0 si la
 * carte ne sort pas de ce booster.
 */
export function chanceDUneCarte(booster, carte) {
  const voisines = booster.pioche[carte.rarete];
  if (!voisines.includes(carte)) return 0;
  const { cartes, derniere } = booster.chances || chancesDe(booster.pioche);
  return (((CARTES_PAR_BOOSTER - 1) * cartes[carte.rarete] + derniere[carte.rarete]) / 100) * partDUneCarte(booster, carte);
}

/**
 * Tous les combien de boosters une LR sort, en moyenne, garantie comprise : 75 veut dire « une LR tous les 75
 * boosters ». « chances » : { cartes, derniere }, en pour cent ; « garantie » : le seuil du booster (voir
 * garantieDe ; 0 s'il n'en a pas). Infinity si aucune LR ne peut sortir.
 * (La chance p qu'un booster contienne une LR ; avec une garantie au N-ième booster, une LR tous les
 * (1 - (1 - p)^N) / p boosters.)
 */
export function boostersParLR(chances, garantie = 0) {
  const sansLR = (1 - chances.cartes[LR] / 100) ** (CARTES_PAR_BOOSTER - 1) * (1 - chances.derniere[LR] / 100);
  const chance = 1 - sansLR;
  if (chance <= 0) return garantie > 0 ? garantie : Infinity;
  return garantie > 0 ? (1 - sansLR ** garantie) / chance : 1 / chance;
}

/** Ce que la personne a d'une pioche : { total, uniques }, ses cartes et celles qu'elle possède déjà. */
export function bilanDeLaPioche(pioche, classeur) {
  let total = 0;
  let uniques = 0;
  for (const cartes of pioche) {
    total += cartes.length;
    for (const carte of cartes) if (exemplairesDe(classeur, carte.id) > 0) uniques += 1;
  }
  return { total, uniques };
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
 * Tire une carte de cette rareté, dans un booster qui met des cartes en avant (« enAvant » : { ids, part }, voir
 * PREMIUM) : « part » fois sur cent, c'est l'une des cartes en avant de cette rareté ; le reste du temps, l'une
 * des autres. Une rareté sans carte en avant, ou toute en avant, se tire comme d'habitude. Si le groupe choisi
 * est déjà tout entier dans le booster, la carte vient de l'autre : pas deux fois la même tant que c'est possible.
 */
function tirerDansLaRarete(cartes, enAvant, dejaTirees, hasard, rarete) {
  if (!enAvant || !(enAvant.part > 0)) return tirerUneCarte(cartes, dejaTirees, hasard);
  // Un booster dit d'avance quelles raretés ont des cartes en avant : inutile de trier les autres.
  if (enAvant.raretes && !enAvant.raretes.has(rarete)) return tirerUneCarte(cartes, dejaTirees, hasard);
  const devant = cartes.filter((carte) => enAvant.ids.has(carte.id));
  if (devant.length === 0 || devant.length === cartes.length) return tirerUneCarte(cartes, dejaTirees, hasard);
  const autres = cartes.filter((carte) => !enAvant.ids.has(carte.id));
  const aDuNeuf = (groupe) => groupe.some((carte) => !dejaTirees.has(carte.id));
  let groupe = hasard() * 100 < enAvant.part ? devant : autres;
  if (!aDuNeuf(groupe)) {
    const autre = groupe === devant ? autres : devant;
    if (aDuNeuf(autre)) groupe = autre;
  }
  return tirerUneCarte(groupe, dejaTirees, hasard);
}

/**
 * Le contenu d'un booster : cinq cartes de la pioche, de la moins rare à la plus rare (la plus belle se
 * découvre en dernier). Quatre cartes suivent CHANCES ; la cinquième est au moins une SR, ou une LR
 * si « lrGarantie » est vrai. « hasard » renvoie un nombre entre 0 et 1, comme Math.random.
 * « chances » : les chances propres au booster, { cartes, derniere } (voir chancesDe et boostersDe). Sans
 * elles, ce sont celles que la pioche donne seule (chancesDe) : le tirage et ce que l'écran annonce suivent
 * toujours le même calcul.
 * « enAvant » : les cartes que le booster met en avant, { ids, part } (voir PREMIUM). La LR garantie suit la
 * même règle : elle est le plus souvent l'une des LR en avant.
 */
export function tirerUnBooster(pioche, hasard = Math.random, lrGarantie = false, chances = null, enAvant = null) {
  const reelles = chances || chancesDe(pioche);
  const desPremieres = reelles.cartes;
  const deLaDerniere = reelles.derniere;
  const tirees = [];
  const dejaTirees = new Set();
  for (let place = 0; place < CARTES_PAR_BOOSTER; place += 1) {
    const derniere = place === CARTES_PAR_BOOSTER - 1;
    let voulues = derniere ? deLaDerniere : desPremieres;
    if (derniere && lrGarantie) voulues = RARETES.map((rarete, rang) => (rang === LR ? 100 : 0));
    const rarete = tirerUneRarete(voulues, pioche, hasard);
    if (rarete < 0) break; // la pioche est vide
    const carte = tirerDansLaRarete(pioche[rarete], enAvant, dejaTirees, hasard, rarete);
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

/**
 * Le nombre de boosters qu'il reste à ouvrir avant la LR garantie (1 : c'est le prochain), pour ce booster : chacun
 * a son seuil (voir garantieDe). Sans booster : celui de tous les jeux. 0 si ce booster ne la donne jamais.
 */
export function avantLaGarantie(classeur, booster = null) {
  const seuil = garantieDe(booster);
  return seuil > 0 ? Math.max(1, seuil - classeur.sansLR) : 0;
}

/**
 * Pour l'essai des LR (voir MOT_DES_LR dans js/menu.js) : le même classeur, prêt à sortir une LR de son prochain
 * booster, quel qu'il soit. Le stock est plein, et le compte des boosters sans LR est au bout : c'est la LR
 * garantie qui joue, avec ses règles (les cartes en avant d'un Premium, par exemple).
 */
export function pretPourUneLR(classeur, maintenant = 0) {
  return { ...classeur, stock: { nombre: STOCK_MAX, repere: maintenant }, sansLR: SANS_LR_MAX };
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
 * « regles » : ce que ce booster a de particulier, { chances, garantie, enAvant } (un booster de boostersDe
 * convient) : ses chances, le seuil de sa LR garantie (false s'il ne la donne jamais) et ses cartes en avant.
 * Sans elles : les chances des réglages, et la garantie du booster de tous les jeux. Le compte des boosters sans
 * LR est commun à tous les boosters : un booster qui ne peut pas donner la LR garantie compte quand même, le
 * compte reste au bout, et elle sortira du premier booster qui en a le droit.
 */
export function ouvrirUnBooster(classeur, pioche, maintenant, hasard = Math.random, regles = null) {
  const moyen = moyenDOuvrir(classeur, maintenant);
  if (!moyen || tailleDeLaPioche(pioche) === 0) return null;

  const seuil = garantieDe(regles);
  const garantie = seuil > 0 && classeur.sansLR >= seuil - 1 && pioche[LR].length > 0;
  const tirees = tirerUnBooster(pioche, hasard, garantie, regles && regles.chances ? regles.chances : null, regles && regles.enAvant ? regles.enAvant : null);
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
      sansLR: aUneLR ? 0 : Math.min(classeur.sansLR + 1, SANS_LR_MAX),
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
  classeur.sansLR = entier(donnees.sansLR, 0, SANS_LR_MAX);
  if (Array.isArray(donnees.recentes)) {
    classeur.recentes = donnees.recentes.filter((id) => estUnId(id) && exemplairesDe(classeur, id) > 0).slice(0, RECENTES_MAX);
  }
  return classeur;
}

// ---------- Pour le service des comptes : les règles qu'on lui donne, le classeur qu'il rend ----------
//
// Depuis le 4 décembre 2026, ce n'est plus le navigateur qui tire les cartes d'un booster ni qui garde la
// collection : c'est le service des comptes (le point 11 de outils/comptes.sql), pour que personne ne puisse se
// donner des cartes. Il applique les règles de ce fichier, mais ne les connaît pas d'avance : on les lui donne.

/** Change de numéro quand la forme des règles données au service change (voir reglesPourLeService). */
export const VERSION_DES_REGLES = 1;

/**
 * Dans le catalogue donné au service, chaque carte tient en un signe : le chiffre de sa rareté (0 pour R, 5 pour
 * LR) pour un jeu de la réserve, une lettre pour un nommé (« a » pour R, « f » pour LR), et un tiret pour un
 * numéro qui n'a pas de carte.
 */
const SIGNES_DES_NOMMES = 'abcdef';
const SANS_CARTE = '-';
const FORME_D_UNE_CARTE = /^((?:19|20)[0-9]{2})-([1-9][0-9]{0,2})$/;

/** Un nombre de pour cent écrit sans les miettes d'un calcul (30.000000000000004). */
const net = (nombre) => Number(Number(nombre).toFixed(6));

/**
 * Ce qu'un booster pioche, dit d'un mot au service : 'toutes' (toutes les cartes du site) ou 'nommes' (les
 * nommés, et les LR). Le service ne connaît pas encore d'autre pioche : un booster de catégorie n'en a pas.
 */
function sorteDePioche(serie, booster) {
  const dedans = new Set(booster.pioche.flat().map((carte) => carte.id));
  const convient = (garder) => serie.cartes.every((carte) => dedans.has(carte.id) === garder(carte));
  if (convient(() => true)) return 'toutes';
  if (convient((carte) => carte.nomme === true || carte.rarete === LR)) return 'nommes';
  throw new Error(`Le service des comptes ne sait pas encore tirer dans le booster « ${booster.nom} ».`);
}

/**
 * Tout ce que le service doit savoir pour tirer comme le site, d'après la série et les boosters du site (voir
 * creerLaSerie et boostersDe) :
 * - cartes   : le catalogue, une ligne de signes par année ({ "2007": "fbc012…" }) : le premier signe est la
 *              carte « 2007-1 », le deuxième « 2007-2 »… (voir SIGNES_DES_NOMMES) ;
 * - boosters : pour chacun, sa pioche ('toutes' ou 'nommes'), ses chances réelles pour les quatre premières
 *              cartes et pour la dernière, le seuil de sa LR garantie (0 : jamais), ses cartes en avant et leur part ;
 * - le reste : le nombre de cartes d'un booster, le stock de boosters gratuits, le temps pour en regagner un (en
 *              millisecondes), le prix d'un booster, la valeur d'une carte de chaque rareté, le plus long compte
 *              de boosters sans LR, et le nombre de cartes récentes gardées.
 * Un booster fermé pour l'instant (« ferme », voir BOOSTERS_FERMES) n'y est pas : le service ne le connaît pas,
 * et refuse donc de l'ouvrir à qui le lui demanderait sans passer par le site.
 * C'est « npm run service » qui en fait le texte à installer chez Supabase (outils/cartes-du-service.sql). Le
 * faux service des tests s'en sert aussi. Plante si une carte ou un booster ne peut pas se dire ainsi.
 */
export function reglesPourLeService(serie, boosters) {
  const parAnnee = new Map();
  for (const carte of serie.cartes) {
    const trouve = FORME_D_UNE_CARTE.exec(carte.id);
    if (!trouve) throw new Error(`La carte « ${carte.id} » n'a pas un identifiant que le service connaît.`);
    const signes = parAnnee.get(trouve[1]) || [];
    const place = Number(trouve[2]) - 1;
    if (signes[place] !== undefined) throw new Error(`La carte « ${carte.id} » est deux fois dans la série.`);
    signes[place] = carte.nomme ? SIGNES_DES_NOMMES[carte.rarete] : String(carte.rarete);
    parAnnee.set(trouve[1], signes);
  }
  const cartes = {};
  for (const annee of Array.from(parAnnee.keys()).sort()) cartes[annee] = Array.from(parAnnee.get(annee), (signe) => signe || SANS_CARTE).join('');

  return {
    version: VERSION_DES_REGLES,
    cartes,
    boosters: boosters.filter((booster) => !booster.ferme).map((booster) => ({
      id: booster.id,
      pioche: sorteDePioche(serie, booster),
      chances: booster.chances.cartes.map(net),
      derniere: booster.chances.derniere.map(net),
      garantie: garantieDe(booster),
      enAvant: booster.enAvant ? booster.enAvant.cartes.map((carte) => carte.id) : [],
      part: booster.enAvant ? net(booster.enAvant.part) : 0,
    })),
    parBooster: CARTES_PAR_BOOSTER,
    stock: STOCK_MAX,
    recharge: RECHARGE,
    prix: PRIX_DU_BOOSTER,
    gemmes: RARETES.map((rarete) => rarete.gemmes),
    sansLRMax: SANS_LR_MAX,
    recentes: RECENTES_MAX,
  };
}

/**
 * Relit des règles données au service, pour tirer comme lui : { parId, boosters }, où « parId » range chaque
 * carte par son identifiant ({ id, annee, numero, rarete, nomme }) et « boosters » chaque booster par le sien,
 * avec sa pioche (six listes, de R à LR, dans l'ordre des années puis des numéros : c'est l'ordre du service) et
 * ce qu'il faut à ouvrirUnBooster ({ chances, garantie, enAvant }). C'est ce que fait gestion.regler_les_cartes
 * dans outils/comptes.sql ; le faux service des tests passe par ici.
 */
export function cartesDesRegles(regles) {
  const parId = new Map();
  const toutes = [];
  for (const annee of Object.keys(regles.cartes).sort()) {
    Array.from(regles.cartes[annee]).forEach((signe, place) => {
      if (signe === SANS_CARTE) return;
      const nomme = SIGNES_DES_NOMMES.includes(signe);
      const carte = { id: `${annee}-${place + 1}`, annee: Number(annee), numero: place + 1, rarete: nomme ? SIGNES_DES_NOMMES.indexOf(signe) : Number(signe), nomme };
      parId.set(carte.id, carte);
      toutes.push(carte);
    });
  }
  const boosters = new Map();
  for (const booster of regles.boosters) {
    const garder = booster.pioche === 'nommes' ? (carte) => carte.nomme || carte.rarete === LR : () => true;
    const pioche = RARETES.map(() => []);
    for (const carte of toutes) if (garder(carte)) pioche[carte.rarete].push(carte);
    const devant = booster.enAvant.map((id) => parId.get(id)).filter((carte) => carte && garder(carte));
    boosters.set(booster.id, {
      id: booster.id,
      pioche,
      chances: { cartes: booster.chances, derniere: booster.derniere },
      garantie: booster.garantie > 0 ? booster.garantie : false,
      enAvant: devant.length > 0 && booster.part > 0 ? { cartes: devant, ids: new Set(devant.map((carte) => carte.id)), raretes: new Set(devant.map((carte) => carte.rarete)), part: booster.part } : null,
    });
  }
  return { parId, boosters };
}

/**
 * Relit le classeur que le service rend (voir classeur_de dans outils/comptes.sql) : celui d'une sauvegarde, avec
 * en plus « maintenant », l'heure du service. Le stock y est compté à l'heure du service : on le ramène à celle
 * de l'appareil (« maintenant », en millisecondes), pour que le compte à rebours ne dépende pas d'une horloge mal
 * réglée. Rend null si ce n'est pas un classeur. On ne fait pas plus confiance à cette réponse qu'à une
 * sauvegarde : ce qui est illisible est oublié.
 */
export function classeurLu(donnees, maintenant = 0) {
  if (!estUnObjet(donnees) || !estUnObjet(donnees.possedees)) return null;
  const heureDuService = Number(donnees.maintenant);
  const decalage = Number.isFinite(heureDuService) && heureDuService > 0 && maintenant > 0 ? maintenant - heureDuService : 0;
  const stock =
    estUnObjet(donnees.stock) && Number.isFinite(Number(donnees.stock.repere))
      ? { nombre: donnees.stock.nombre, repere: Number(donnees.stock.repere) + decalage }
      : null;
  return depuisSauvegardeDesCartes(
    { version: VERSION_DES_CARTES, possedees: donnees.possedees, gemmes: donnees.gemmes, stock, ouverts: donnees.ouverts, sansLR: donnees.sansLR, recentes: donnees.recentes },
    maintenant,
  );
}

// ---------- Les cartes d'un joueur sur son profil ----------
//
// Un joueur montre sur son profil cinq cartes, en éventail : celles qu'il choisit dans sa
// collection (« Montrer sur mon profil », dans la carte en grand), la première au centre. Tant qu'il n'en a choisi
// aucune, ce sont ses cinq plus rares. C'est le service des comptes qui garde ce choix (le point 12 de
// outils/comptes.sql) et qui refuse une carte qu'on n'a pas.

/** Le nombre de cartes qu'un joueur montre sur son profil, au plus. */
export const CARTES_DU_PROFIL = 5;

/**
 * Relit les cartes qu'un joueur montre, telles que le service les rend : les identifiants de cartes du site,
 * chacune une fois, dans l'ordre, cinq au plus. Rend null si ce n'est pas une liste.
 */
export function prefereesLues(donnees, serie) {
  if (!Array.isArray(donnees)) return null;
  const lues = [];
  for (const id of donnees) {
    if (typeof id === 'string' && serie.parId.has(id) && !lues.includes(id)) lues.push(id);
  }
  return lues.slice(0, CARTES_DU_PROFIL);
}

/**
 * Les cartes montrées, avec celle-ci en plus, au centre de l'éventail (la première). Rend null s'il y en a déjà
 * cinq. Une carte déjà montrée passe au centre.
 */
export function avecCetteCarte(preferees, id) {
  if (preferees.includes(id)) return auCentre(preferees, id);
  if (preferees.length >= CARTES_DU_PROFIL) return null;
  return [id, ...preferees];
}

/** Les cartes montrées, sans celle-ci. */
export function sansCetteCarte(preferees, id) {
  return preferees.filter((une) => une !== id);
}

/** Les cartes montrées, celle-ci au centre de l'éventail (la première), les autres dans leur ordre. */
export function auCentre(preferees, id) {
  return [id, ...preferees.filter((une) => une !== id)];
}
