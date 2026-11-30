// GOTY Club : le profil (hors maquette). La logique pure : elle ne touche jamais à la page.
// Le profil dit ce que la personne a fait en tournoi : combien de tournois terminés et de quelle sorte, les jeux
// qu'elle garde le plus souvent dans un duel, et une « roulette » : un petit plus, qui l'aide à trouver un jeu
// auquel elle aimerait jouer, dans un genre choisi, d'après ses goûts. Tout part du carnet des duels (voir
// js/tournoi.js), du palmarès et de la liste de GOTY : rien n'est envoyé nulle part, tout reste dans le
// navigateur de la personne.

import { CATEGORIES, NIVEAU_MAX, nomDeCategorie } from './categories.js';
import { normaliser } from './logique.js';

const INSECABLE = String.fromCharCode(160);

/** Le nombre de jeux que montre le classement « Les jeux que tu gardes le plus ». */
export const JEUX_DU_CLASSEMENT = 10;

/**
 * Le nombre de duels qu'il faut avoir joués avec une sorte de jeux (un genre, un studio, une époque) pour que
 * ce goût compte à plein. En dessous, il compte en proportion : deux duels ne disent pas grand-chose.
 */
export const DUELS_POUR_UN_GOUT = 8;

/**
 * Pour connaître les goûts de la personne, la roulette regarde ses duels, mais aussi ses GOTY et ses GOAT (les
 * vainqueurs de ses tournois) : ce sont ses jeux préférés. Un GOTY compte comme trois duels gagnés, un tournoi
 * gagné comme quatre.
 */
export const DUELS_POUR_UN_GOTY = 3;
export const DUELS_POUR_UN_GOAT = 4;

/**
 * La roulette propose aussi un jeu que la personne a croisé en duel sans jamais le garder : elle l'a peut-être
 * écarté un peu vite. Mais à partir de trois fois, c'est qu'elle n'en veut pas : il n'est plus proposé. Chaque
 * fois qu'un jeu a été écarté lui coûte un peu dans la note de la roulette.
 */
export const ECARTS_DE_TROP = 3;
const COUT_D_UN_ECART = 0.15;

/** Ce que pèse chaque goût dans le choix de la roulette, et la notoriété du jeu (elle départage les inconnus). */
export const POIDS_DE_LA_ROULETTE = { categorie: 1, studio: 1.5, epoque: 0.75, notoriete: 0.6 };

/** La roulette tire au sort parmi les mieux notés : assez pour ne pas proposer toujours le même jeu. */
export const MEILLEURS_DE_LA_ROULETTE = 12;

/**
 * Parmi ces mieux notés, pas plus de deux jeux du même studio : sans cela, quand la personne aime un studio qui
 * a beaucoup de jeux dans le genre, la roulette ne proposerait plus que lui.
 */
export const JEUX_PAR_STUDIO = 2;

/** En dessous, un goût est trop faible pour être donné comme raison : on dit seulement que le jeu est connu. */
const GOUT_QUI_SE_DIT = 0.15;

/** À partir de ce niveau de notoriété (voir js/categories.js), on dit d'un jeu qu'il est « l'un des plus connus ». */
const NIVEAU_D_UN_JEU_CONNU = 5;

// ---------- Les tournois et les duels ----------

/**
 * Les tournois terminés, sorte par sorte, dans l'ordre du hall : le grand tournoi, celui de la liste, puis les
 * catégories. { total, sortes: [{ sorte, categorie, nom, editions, goat }] } : « editions » est le nombre de
 * tournois terminés de cette sorte, « goat » son vainqueur le plus récent. Une sorte jamais terminée n'y est pas.
 */
export function tournoisDuProfil(goat) {
  const sortes = [];
  const noter = (sorte, categorie, nom, editions) => {
    if (!Array.isArray(editions) || editions.length === 0) return;
    sortes.push({ sorte, categorie, nom, editions: editions.length, goat: editions[editions.length - 1] });
  };
  noter('nommes', null, 'Le grand tournoi', goat.sacres.nommes);
  noter('liste', null, 'Tes GOTY', goat.sacres.liste);
  for (const categorie of CATEGORIES) noter('categorie', categorie.id, `Catégorie ${categorie.nom}`, goat.sacres.categories[categorie.id]);
  return { total: sortes.reduce((somme, sorte) => somme + sorte.editions, 0), sortes };
}

/**
 * Les tournois terminés, en une phrase : « 6 tournois terminés : 2 grands tournois, 1 avec tes GOTY, 2 en RPG
 * et 1 en Shooter. » Rien si aucun tournoi n'est terminé.
 */
export function resumeDesTournois(tournois) {
  if (tournois.total === 0) return '';
  const morceaux = tournois.sortes.map((sorte) => {
    if (sorte.sorte === 'nommes') return `${sorte.editions} ${sorte.editions > 1 ? 'grands tournois' : 'grand tournoi'}`;
    if (sorte.sorte === 'liste') return `${sorte.editions} avec tes GOTY`;
    return `${sorte.editions} en ${nomDeCategorie(sorte.categorie)}`;
  });
  const liste = morceaux.length > 1 ? `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}` : morceaux[0];
  return `${libelleDesTournois(tournois.total)}${INSECABLE}: ${liste}.`;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Le jour d'un instant (des millisecondes, comme Date.now()) : « 30 novembre 2026 ». Rien si on ne le connaît pas. */
export function jourEnClair(instant) {
  if (!Number.isFinite(instant) || instant <= 0) return '';
  const date = new Date(instant);
  return `${date.getDate() === 1 ? '1er' : date.getDate()} ${MOIS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Le nombre de duels du carnet. Chaque duel a un gagnant, et un seul : on compte les victoires. */
export function nombreDeDuels(carnet) {
  return Object.values(carnet).reduce((somme, ligne) => somme + ligne.gagnes, 0);
}

/**
 * Les jeux qui ont gagné le plus de duels : [{ id, annee, title, studio, gagnes, perdus }]. À égalité, celui qui
 * en a perdu le moins passe devant, puis l'ordre alphabétique. Un jeu qui n'a jamais gagné n'y est pas.
 */
export function classementDesJeux(carnet, limite = JEUX_DU_CLASSEMENT) {
  return Object.entries(carnet)
    .map(([id, ligne]) => ({ id, annee: ligne.annee, title: ligne.title, studio: ligne.studio, gagnes: ligne.gagnes, perdus: ligne.perdus }))
    .filter((jeu) => jeu.gagnes > 0)
    .sort((a, b) => b.gagnes - a.gagnes || a.perdus - b.perdus || a.title.localeCompare(b.title, 'fr') || a.id.localeCompare(b.id))
    .slice(0, limite);
}

/** « 1 tournoi terminé », « 3 tournois terminés ». Zéro s'accorde au singulier, comme partout sur le site. */
export function libelleDesTournois(nombre) {
  return `${nombre} ${nombre > 1 ? 'tournois terminés' : 'tournoi terminé'}`;
}

/** « 1 duel joué », « 94 duels joués ». */
export function libelleDesDuels(nombre) {
  return `${nombre} ${nombre > 1 ? 'duels joués' : 'duel joué'}`;
}

/** « 14 duels gagnés sur 16 », « 1 duel gagné sur 1 ». */
export function libelleDUnJeu(jeu) {
  return `${jeu.gagnes} ${jeu.gagnes > 1 ? 'duels gagnés' : 'duel gagné'} sur ${jeu.gagnes + jeu.perdus}`;
}

// ---------- Les goûts ----------

/** L'époque d'un jeu : sa décennie. 2007 → 2000. */
export function epoqueDe(annee) {
  return Math.floor(Number(annee) / 10) * 10;
}

/**
 * À quel point la personne garde une sorte de jeux, de -1 (elle les élimine toujours) à 1 (elle les garde
 * toujours) ; 0 : autant de fois l'un que l'autre, ou pas de duel du tout.
 */
function goutDe(joues, gagnes) {
  if (joues <= 0) return 0;
  return Math.min(1, joues / DUELS_POUR_UN_GOUT) * (gagnes / joues - 0.5) * 2;
}

/**
 * Les goûts de la personne, d'après son carnet : pour chaque catégorie, chaque studio et chaque époque,
 * { nom, joues, gagnes, gout }. « categoriesDesJeux » est le contenu de data/categories.json.
 * Rend { categories, studios, epoques } : trois tables (Map), rangées par identifiant de catégorie, par nom de
 * studio sans majuscules ni accents, et par décennie.
 */
export function goutsDe(carnet, categoriesDesJeux = {}) {
  const tables = { categories: new Map(), studios: new Map(), epoques: new Map() };
  const verser = (table, cle, nom, ligne) => {
    const tas = table.get(cle) || { nom, joues: 0, gagnes: 0, gout: 0 };
    tas.joues += ligne.gagnes + ligne.perdus;
    tas.gagnes += ligne.gagnes;
    table.set(cle, tas);
  };
  for (const [id, ligne] of Object.entries(carnet)) {
    const siennes = Array.isArray(categoriesDesJeux[id]) ? categoriesDesJeux[id] : [];
    for (const categorie of siennes) verser(tables.categories, categorie, nomDeCategorie(categorie), ligne);
    const studio = normaliser(ligne.studio || '');
    if (studio) verser(tables.studios, studio, ligne.studio, ligne);
    verser(tables.epoques, epoqueDe(ligne.annee), `années ${epoqueDe(ligne.annee)}`, ligne);
  }
  for (const table of Object.values(tables)) {
    for (const tas of table.values()) tas.gout = goutDe(tas.joues, tas.gagnes);
  }
  return tables;
}

/** Les genres que la personne garde le plus, du plus net au moins net : leurs noms. Aucun si rien n'est net. */
export function genresPreferes(gouts, nombre = 3) {
  return Array.from(gouts.categories.values())
    .filter((genre) => genre.gout >= GOUT_QUI_SE_DIT)
    .sort((a, b) => b.gout - a.gout || b.joues - a.joues || a.nom.localeCompare(b.nom, 'fr'))
    .slice(0, nombre)
    .map((genre) => genre.nom);
}

// ---------- La roulette ----------

/**
 * Tout ce que la roulette sait des préférences de la personne, sous la forme d'un carnet : ses duels, plus ses
 * GOTY et ses GOAT, qui comptent comme des duels gagnés. « goty » et « goats » : des jeux { id, annee, title, studio }
 * (un jeu sacré deux fois est donné deux fois).
 */
export function preferencesDe(carnet, goty = [], goats = []) {
  const suite = {};
  for (const [id, ligne] of Object.entries(carnet)) suite[id] = { ...ligne };
  const crediter = (jeu, duels) => {
    const ligne = Object.prototype.hasOwnProperty.call(suite, jeu.id) ? suite[jeu.id] : { annee: jeu.annee, title: jeu.title, studio: jeu.studio || '', gagnes: 0, perdus: 0 };
    suite[jeu.id] = { ...ligne, gagnes: ligne.gagnes + duels };
  };
  for (const jeu of goty) crediter(jeu, DUELS_POUR_UN_GOTY);
  for (const jeu of goats) crediter(jeu, DUELS_POUR_UN_GOAT);
  return suite;
}

/**
 * Les jeux que la roulette peut proposer dans une catégorie, du mieux noté au moins bien noté :
 * [{ id, annee, title, studio, score, ecarte, raison }].
 * - Elle propose un jeu que la personne n'a jamais croisé, ou un jeu qu'elle a croisé en duel sans jamais le
 *   garder (« ecarte » vaut alors true) : elle l'a peut-être écarté un peu vite.
 * - Elle ne propose pas ce que la personne aime déjà : ses GOTY, ses GOAT, et les jeux qu'elle a gardés au
 *   moins une fois en duel. Ni un jeu écarté trois fois ou plus : elle n'en veut pas.
 * - La note d'un jeu additionne les goûts de la personne pour ses autres catégories, son studio et son époque
 *   (voir preferencesDe), plus un peu de sa notoriété, moins un peu pour chaque fois qu'il a été écarté. Sans
 *   aucun duel ni aucun GOTY, les jeux les plus connus du genre sortent d'abord.
 * - « raison » dit pourquoi ce jeu : { sorte, valeur }, avec « sorte » parmi 'studio', 'categorie', 'epoque'
 *   (le goût qui a le plus pesé), 'connu' (rien de net, mais c'est un jeu très connu) ou 'decouverte'.
 * « catalogue » : les jeux du site, année par année. « goty », « goats » : les GOTY et les GOAT de la personne.
 */
export function candidatsDeLaRoulette({ catalogue, categoriesDesJeux = {}, notoriete = {}, carnet = {}, goty = [], goats = [], categorie }) {
  const gouts = goutsDe(preferencesDe(carnet, goty, goats), categoriesDesJeux);
  const dejaAimes = new Set([...goty, ...goats].map((jeu) => jeu.id));
  const candidats = [];
  for (const [texteDeLAnnee, jeux] of Object.entries(catalogue)) {
    const annee = Number(texteDeLAnnee);
    for (const jeu of jeux) {
      const siennes = Array.isArray(categoriesDesJeux[jeu.id]) ? categoriesDesJeux[jeu.id] : [];
      if (!siennes.includes(categorie) || dejaAimes.has(jeu.id)) continue;
      const ligne = Object.prototype.hasOwnProperty.call(carnet, jeu.id) ? carnet[jeu.id] : null;
      if (ligne && (ligne.gagnes > 0 || ligne.perdus >= ECARTS_DE_TROP)) continue;
      const ecarts = ligne ? ligne.perdus : 0;

      const parts = [];
      for (const autre of siennes) {
        const genre = autre === categorie ? null : gouts.categories.get(autre);
        if (genre) parts.push({ sorte: 'categorie', valeur: autre, part: POIDS_DE_LA_ROULETTE.categorie * genre.gout });
      }
      const studio = gouts.studios.get(normaliser(jeu.studio || ''));
      if (studio) parts.push({ sorte: 'studio', valeur: jeu.studio, part: POIDS_DE_LA_ROULETTE.studio * studio.gout });
      const epoque = gouts.epoques.get(epoqueDe(annee));
      if (epoque) parts.push({ sorte: 'epoque', valeur: epoqueDe(annee), part: POIDS_DE_LA_ROULETTE.epoque * epoque.gout });

      const niveau = Number(notoriete[jeu.id]) || 0;
      const score = parts.reduce((somme, part) => somme + part.part, 0) + POIDS_DE_LA_ROULETTE.notoriete * (niveau / NIVEAU_MAX) - COUT_D_UN_ECART * ecarts;
      const sansGoutNet = { sorte: niveau >= NIVEAU_D_UN_JEU_CONNU ? 'connu' : 'decouverte', valeur: null, part: GOUT_QUI_SE_DIT };
      const raison = parts.reduce((meilleure, part) => (part.part > meilleure.part ? part : meilleure), sansGoutNet);
      candidats.push({ id: jeu.id, annee, title: jeu.title, studio: jeu.studio || '', score, niveau, ecarte: ecarts > 0, raison: { sorte: raison.sorte, valeur: raison.valeur } });
    }
  }
  return candidats
    .sort((a, b) => b.score - a.score || b.niveau - a.niveau || a.annee - b.annee || a.id.localeCompare(b.id))
    .map(({ niveau, ...candidat }) => candidat);
}

/**
 * Fait tourner la roulette : un jeu parmi les mieux notés des candidats, ou null s'il n'y en a aucun.
 * Les premiers ont plus de chances que les suivants, sans être sûrs de sortir, et un même studio n'y a jamais
 * plus de deux jeux. « dejaProposes » : les jeux déjà
 * sortis depuis que la page est ouverte ; ils ne ressortent pas tant qu'il en reste d'autres.
 * « hasard » renvoie un nombre entre 0 et 1, comme Math.random.
 */
export function tirerALaRoulette(candidats, hasard = Math.random, dejaProposes = new Set()) {
  const neufs = candidats.filter((candidat) => !dejaProposes.has(candidat.id));
  // Les mieux notés, en passant les jeux d'un studio déjà pris deux fois.
  const meilleurs = [];
  const parStudio = new Map();
  for (const candidat of neufs.length > 0 ? neufs : candidats) {
    const studio = normaliser(candidat.studio || '');
    const pris = studio ? parStudio.get(studio) || 0 : 0;
    if (studio && pris >= JEUX_PAR_STUDIO) continue;
    if (studio) parStudio.set(studio, pris + 1);
    meilleurs.push(candidat);
    if (meilleurs.length === MEILLEURS_DE_LA_ROULETTE) break;
  }
  if (meilleurs.length === 0) return null;
  // Le premier pèse autant que le nombre de jeux en lice, le dernier pèse 1.
  const total = (meilleurs.length * (meilleurs.length + 1)) / 2;
  let cible = Math.min(Math.max(hasard(), 0), 0.999999) * total;
  for (let rang = 0; rang < meilleurs.length; rang += 1) {
    cible -= meilleurs.length - rang;
    if (cible < 0) return meilleurs[rang];
  }
  return meilleurs[meilleurs.length - 1];
}

/**
 * Pourquoi la roulette propose ce jeu, en une phrase. « ecarte » : la personne l'a déjà croisé en duel sans le
 * garder ; la phrase le lui rappelle.
 */
export function raisonEnClair(raison, ecarte = false) {
  let phrase = '';
  if (raison.sorte === 'studio') phrase = `tu gardes souvent les jeux de ${raison.valeur}.`;
  else if (raison.sorte === 'categorie') phrase = `tu gardes souvent les jeux de la catégorie ${nomDeCategorie(raison.valeur)}.`;
  else if (raison.sorte === 'epoque') phrase = `tu gardes souvent les jeux des années ${raison.valeur}.`;
  else if (raison.sorte === 'connu') phrase = "c'est l'un des jeux les plus connus du genre.";
  if (ecarte) return phrase ? `Tu l'as écarté en duel, mais ${phrase}` : `Tu l'as écarté en duel${INSECABLE}: il mérite peut-être une seconde chance.`;
  return phrase ? phrase[0].toUpperCase() + phrase.slice(1) : "Un jeu du genre que tu n'as pas encore croisé.";
}
