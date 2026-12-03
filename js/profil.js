// GOTY Club : le profil (hors maquette). La logique pure : elle ne touche jamais à la page.
// Le profil dit ce que la personne a fait en tournoi : combien de tournois terminés et de quelle sorte, les jeux
// qu'elle garde le plus souvent dans un duel, et une « roulette » : un petit plus, qui l'aide à trouver un jeu
// auquel elle aimerait jouer, dans un genre choisi, d'après ses goûts. Tout part du carnet des duels (voir
// js/tournoi.js), du palmarès et de la liste de GOTY : rien n'est envoyé nulle part, tout reste dans le
// navigateur de la personne.
// La roulette s'appuie aussi sur les « traits » des jeux (data/traits.json, écrit par outils/traits.js) : la
// série de chaque jeu, les jeux qui lui sont proches, ses thèmes, ses rééditions, sa durée de vie. Elle propose
// d'abord ce qui tient à un jeu que la personne aime. Sans ce fichier, elle fait avec le reste.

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

/**
 * Ce que pèse chaque critère dans le choix de la roulette. Les goûts de la personne : pour les autres catégories
 * du jeu, pour son studio, pour son époque, pour ses thèmes, pour son style visuel et pour sa durée de vie. Sa
 * ressemblance avec un jeu qu'elle aime (c'est ce qui compte le plus). Et la notoriété du jeu, qui départage
 * les inconnus. Les thèmes, le style, la durée et la ressemblance viennent de data/traits.json : sans ce
 * fichier, ils ne comptent pas.
 */
export const POIDS_DE_LA_ROULETTE = { categorie: 1, studio: 1.5, epoque: 0.75, notoriete: 0.6, theme: 0.8, style: 0.8, duree: 0.4, ressemblance: 2.5 };

/**
 * Ce qui rapproche deux jeux, et de combien (voir proximiteDe) : la même série, la même licence (à défaut de
 * série), un lien « jeux semblables » chez IGDB, le même studio, et la part de leurs marques communes (genres,
 * thèmes, point de vue, modes de jeu, style visuel). Le total est ramené à 1 au plus.
 * Les liens d'IGDB sont inégaux (il rapproche LEGO Batman 3 de Portal 2) : un lien que les deux jeux se
 * rendent (« lienDouble ») pèse plus qu'un lien à sens unique (« lien »).
 */
export const POIDS_DE_LA_PROXIMITE = { serie: 0.5, univers: 0.35, lienDouble: 0.45, lien: 0.35, studio: 0.15, marques: 0.4 };

/**
 * À partir de cette proximité, la roulette peut donner un jeu aimé comme raison (« Parce que tu as élu
 * Bloodborne GOTY 2015. ») : il faut un lien chez IGDB, et en plus le même studio ou une bonne part de marques
 * communes. Une série ou une licence partagée se dit toujours : c'est un fait.
 */
export const PROXIMITE_QUI_SE_DIT = 0.6;

/** Un jeu compte parmi ceux que la personne aime dès qu'il a gagné plus de duels qu'il n'en a perdu ; il compte à plein avec quatre d'avance. */
export const DUELS_POUR_AIMER = 4;

/** La roulette compare chaque jeu à ceux que la personne aime le plus : pas plus que ce nombre, pour rester rapide. */
export const JEUX_AIMES_COMPTES = 40;

/** La roulette tire au sort parmi les mieux notés : assez pour ne pas proposer toujours le même jeu. */
export const MEILLEURS_DE_LA_ROULETTE = 12;

/**
 * Parmi ces mieux notés, pas plus de deux jeux du même studio : sans cela, quand la personne aime un studio qui
 * a beaucoup de jeux dans le genre, la roulette ne proposerait plus que lui.
 */
export const JEUX_PAR_STUDIO = 2;

/** Ni plus de trois jeux proposés parce qu'ils ressemblent au même jeu : sinon tout ressemblerait au GOAT. */
export const JEUX_PAR_REFERENCE = 3;

/**
 * Pour choisir la raison donnée à la personne, certains critères parlent plus que d'autres, à poids égal : un
 * studio ou un style visuel en disent plus qu'un thème répandu (un jeu sur trois est « de fantasy »). Ce réglage
 * ne change que la phrase, jamais la note. L'époque, elle, ne se dit qu'en dernier recours (voir plus bas).
 */
const CE_QUE_DIT_UNE_RAISON = { ressemblance: 1, studio: 1.2, style: 1.3, theme: 1, categorie: 1, epoque: 1 };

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
 * et 1 en Shooter. » Rien si aucun tournoi n'est terminé. « aQui » : à qui sont les GOTY, « tes » quand on parle
 * à la personne de son profil, « ses » quand on montre le profil d'un autre joueur.
 */
export function resumeDesTournois(tournois, aQui = 'tes') {
  if (tournois.total === 0) return '';
  const morceaux = tournois.sortes.map((sorte) => {
    if (sorte.sorte === 'nommes') return `${sorte.editions} ${sorte.editions > 1 ? 'grands tournois' : 'grand tournoi'}`;
    if (sorte.sorte === 'liste') return `${sorte.editions} avec ${aQui} GOTY`;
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
 * Rend { categories, studios, epoques, themes, styles, durees } : des tables (Map), rangées par identifiant de
 * catégorie, par nom de studio sans majuscules ni accents, par décennie, par thème, par style visuel et par
 * tranche de durée. Les trois dernières restent vides sans « traits » (voir lireLesTraits).
 */
export function goutsDe(carnet, categoriesDesJeux = {}, traits = null) {
  const tables = { categories: new Map(), studios: new Map(), epoques: new Map(), themes: new Map(), styles: new Map(), durees: new Map() };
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
    const fiche = traits ? traits.jeux.get(id) : null;
    if (fiche) {
      for (const theme of fiche.themes) if (!THEMES_DEJA_COMPTES.includes(theme)) verser(tables.themes, theme, theme, ligne);
      for (const style of fiche.styles) verser(tables.styles, style, style, ligne);
      if (fiche.duree > 0) verser(tables.durees, trancheDeDuree(fiche.duree), trancheDeDuree(fiche.duree), ligne);
    }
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
 * (un jeu sacré deux fois est donné deux fois). Une ligne dit aussi si le jeu est un GOTY (« goty ») ou s'il a
 * gagné un tournoi (« goat ») : la roulette s'en sert pour dire pourquoi elle propose un jeu qui lui ressemble.
 */
export function preferencesDe(carnet, goty = [], goats = []) {
  const suite = {};
  for (const [id, ligne] of Object.entries(carnet)) suite[id] = { ...ligne };
  const crediter = (jeu, duels, marque) => {
    const ligne = Object.prototype.hasOwnProperty.call(suite, jeu.id) ? suite[jeu.id] : { annee: jeu.annee, title: jeu.title, studio: jeu.studio || '', gagnes: 0, perdus: 0 };
    suite[jeu.id] = { ...ligne, gagnes: ligne.gagnes + duels, [marque]: true };
  };
  for (const jeu of goty) crediter(jeu, DUELS_POUR_UN_GOTY, 'goty');
  for (const jeu of goats) crediter(jeu, DUELS_POUR_UN_GOAT, 'goat');
  return suite;
}

// ---------- Les traits des jeux, et ce qui rapproche deux jeux ----------

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/**
 * Les thèmes d'IGDB qui ne comptent pas à part dans les goûts : « Action », que presque tous les jeux portent,
 * et ceux que nos catégories disent déjà (Horreur, Monde ouvert).
 */
const THEMES_DEJA_COMPTES = ['Action', 'Horror', 'Open world', 'Sandbox'];

/** Les thèmes qu'on sait dire dans une raison : « Tu gardes souvent les jeux… ». Les autres comptent sans se dire. */
const THEMES_EN_CLAIR = {
  Fantasy: 'de fantasy',
  'Science fiction': 'de science-fiction',
  Stealth: "d'infiltration",
  Survival: 'de survie',
  Historical: 'historiques',
  Warfare: 'de guerre',
  Comedy: 'drôles',
  Mystery: "d'enquête et de mystère",
  Thriller: 'à suspense',
};

/**
 * Les styles visuels qu'on sait dire dans une raison : « Tu gardes souvent les jeux… ». Leurs identifiants sont
 * ceux de l'outil (STYLES, dans outils/traits.js) ; « stylise » compte sans se dire, il est trop vague.
 */
const STYLES_EN_CLAIR = {
  pixel: 'en pixel art',
  anime: 'au style anime',
  dessin: 'dessinés à la main',
  cartoon: 'au style cartoon',
  bd: 'au style bande dessinée',
  realiste: 'réalistes',
  'dark-fantasy': 'de dark fantasy',
  sombre: "à l'ambiance sombre",
  noir: 'façon film noir',
  mignon: 'mignons et colorés',
  retro: "à l'allure rétro",
  epure: 'au style épuré',
  'low-poly': 'en low-poly',
  'cel-shading': 'en cel-shading',
};

/** La tranche de durée d'un jeu, d'après sa durée de vie en heures : court, moyen, long ou très long. */
export function trancheDeDuree(heures) {
  if (heures < 8) return 'court';
  if (heures < 20) return 'moyen';
  return heures < 45 ? 'long' : 'tres-long';
}

/** « environ 35 heures » : la durée de vie d'un jeu, arrondie comme on la dirait. Rien si on ne la connaît pas. */
export function dureeEnClair(heures) {
  if (!Number.isFinite(heures) || heures <= 0) return '';
  let arrondi = Math.round(heures);
  if (heures >= 100) arrondi = Math.round(heures / 10) * 10;
  else if (heures >= 20) arrondi = Math.round(heures / 5) * 5;
  return `environ${INSECABLE}${arrondi}${INSECABLE}${arrondi > 1 ? 'heures' : 'heure'}`;
}

/**
 * Relit data/traits.json (écrit par « npm run traits ») : ce que la roulette sait de chaque jeu en plus de ses
 * catégories et de son studio. Rend { jeux, poids }, ou null si le fichier est illisible.
 * - jeux : une table (Map), id → { marques, themes, styles, series, univers, duree, proches, edition }.
 *   « marques » : ses genres, ses thèmes, ses points de vue et ses modes de jeu, tels qu'IGDB les nomme
 *   (« g:Shooter », « t:Fantasy », « v:First person », « m:Single player »), et ses styles visuels (« s:pixel » :
 *   connus pour un jeu sur quatre seulement). « series », « univers » : des numéros, les mêmes pour deux jeux de
 *   la même série ou de la même licence. « duree » : en heures, 0 si on ne sait pas. « proches » : les ids des
 *   jeux du site qui lui ressemblent, d'après IGDB. « edition » : le même numéro pour un jeu et ses rééditions
 *   (Dark Souls et Dark Souls: Remastered), 0 pour un jeu qui n'en a pas dans le site.
 * - poids : ce que pèse chaque marque quand deux jeux la partagent. Une marque rare (l'infiltration) rapproche
 *   plus qu'une marque que presque tous les jeux portent (l'action).
 */
export function lireLesTraits(donnees) {
  if (!estUnObjet(donnees) || !Array.isArray(donnees.ids) || !Array.isArray(donnees.jeux)) return null;
  const legende = (champ) => (Array.isArray(donnees[champ]) ? donnees[champ].map((nom) => String(nom)) : []);
  const legendes = { genres: legende('genres'), themes: legende('themes'), vues: legende('vues'), modes: legende('modes'), styles: legende('styles') };
  const entiers = (liste) => (Array.isArray(liste) ? liste.filter((valeur) => Number.isInteger(valeur) && valeur >= 0) : []);
  const nommer = (liste, noms) => entiers(liste).filter((place) => place < noms.length).map((place) => noms[place]);

  const jeux = new Map();
  donnees.ids.forEach((id, rang) => {
    const ligne = donnees.jeux[rang];
    if (typeof id !== 'string' || !Array.isArray(ligne)) return;
    const themes = nommer(ligne[1], legendes.themes);
    const styles = nommer(ligne[9], legendes.styles);
    jeux.set(id, {
      marques: [
        ...nommer(ligne[0], legendes.genres).map((nom) => `g:${nom}`),
        ...themes.map((nom) => `t:${nom}`),
        ...nommer(ligne[2], legendes.vues).map((nom) => `v:${nom}`),
        ...nommer(ligne[3], legendes.modes).map((nom) => `m:${nom}`),
        ...styles.map((nom) => `s:${nom}`),
      ],
      themes,
      styles,
      series: entiers(ligne[4]),
      univers: entiers(ligne[5]),
      duree: Number.isInteger(ligne[6]) && ligne[6] > 0 ? ligne[6] : 0,
      proches: entiers(ligne[7])
        .map((place) => donnees.ids[place])
        .filter((proche) => typeof proche === 'string' && proche !== id),
      edition: Number.isInteger(ligne[8]) && ligne[8] > 0 ? ligne[8] : 0,
    });
  });
  if (jeux.size === 0) return null;

  const compte = new Map();
  for (const jeu of jeux.values()) for (const marque of jeu.marques) compte.set(marque, (compte.get(marque) || 0) + 1);
  const poids = new Map();
  for (const [marque, nombre] of compte) poids.set(marque, Math.log(1 + jeux.size / nombre));
  return { jeux, poids };
}

/** La part des marques que deux jeux ont en commun, de 0 à 1, chaque marque comptant pour son poids. */
function partDesMarquesCommunes(poids, a, b) {
  if (a.marques.length === 0 || b.marques.length === 0) return 0;
  let communes = 0;
  let toutes = 0;
  for (const marque of a.marques) {
    const pese = poids.get(marque) || 0;
    toutes += pese;
    if (b.marques.includes(marque)) communes += pese;
  }
  for (const marque of b.marques) if (!a.marques.includes(marque)) toutes += poids.get(marque) || 0;
  return toutes > 0 ? communes / toutes : 0;
}

/**
 * À quel point deux jeux se ressemblent : { valeur, lien }. « valeur » va de 0 (rien de commun) à 1 ; voir
 * POIDS_DE_LA_PROXIMITE pour ce qui la fait monter. « lien » dit ce qui les rapproche le plus : 'serie' (la même
 * série), 'univers' (la même licence) ou 'proche' (le reste). « memeStudio » : à dire par celui qui appelle,
 * les traits ne connaissent pas les studios.
 */
export function proximiteDe(traits, idA, idB, memeStudio = false) {
  const a = traits ? traits.jeux.get(idA) : null;
  const b = traits ? traits.jeux.get(idB) : null;
  let valeur = memeStudio ? POIDS_DE_LA_PROXIMITE.studio : 0;
  if (!a || !b || idA === idB) return { valeur, lien: 'proche' };
  const memeSerie = a.series.some((serie) => b.series.includes(serie));
  const memeUnivers = !memeSerie && a.univers.some((licence) => b.univers.includes(licence));
  if (memeSerie) valeur += POIDS_DE_LA_PROXIMITE.serie;
  else if (memeUnivers) valeur += POIDS_DE_LA_PROXIMITE.univers;
  const aller = a.proches.includes(idB);
  const retour = b.proches.includes(idA);
  if (aller && retour) valeur += POIDS_DE_LA_PROXIMITE.lienDouble;
  else if (aller || retour) valeur += POIDS_DE_LA_PROXIMITE.lien;
  valeur += POIDS_DE_LA_PROXIMITE.marques * partDesMarquesCommunes(traits.poids, a, b);
  return { valeur: Math.min(1, valeur), lien: memeSerie ? 'serie' : memeUnivers ? 'univers' : 'proche' };
}

/**
 * Les jeux que la personne aime le plus, d'après ses préférences (voir preferencesDe), du plus aimé au moins
 * aimé : [{ id, annee, title, studio, force, statut }]. « force » va de 0 à 1 (voir DUELS_POUR_AIMER).
 * « statut » dit d'où on le sait : 'goty', 'goat' (il a gagné un tournoi), 'duels' (elle le garde souvent) ou
 * 'duel' (elle l'a gardé une fois de plus qu'elle ne l'a écarté).
 */
export function jeuxAimes(preferences, limite = JEUX_AIMES_COMPTES) {
  return Object.entries(preferences)
    .map(([id, ligne]) => {
      const avance = ligne.gagnes - ligne.perdus;
      let statut = avance >= 2 ? 'duels' : 'duel';
      if (ligne.goty) statut = 'goty';
      else if (ligne.goat) statut = 'goat';
      return { id, annee: ligne.annee, title: ligne.title, studio: ligne.studio || '', force: Math.min(1, avance / DUELS_POUR_AIMER), statut, gagnes: ligne.gagnes };
    })
    .filter((jeu) => jeu.force > 0)
    .sort((a, b) => b.force - a.force || b.gagnes - a.gagnes || a.id.localeCompare(b.id))
    .slice(0, limite)
    .map(({ gagnes, ...jeu }) => jeu);
}

/**
 * Ce qui écarte un jeu de la roulette, calculé une fois : { dejaAimes, editions }. « dejaAimes » : les GOTY et
 * les GOAT de la personne. « editions » : les numéros d'édition (voir lireLesTraits) des jeux qu'elle aime déjà,
 * GOTY, GOAT ou gardés en duel : leurs rééditions sont le même jeu, on ne les propose pas non plus.
 */
function ceQuiEcarte(carnet, goty, goats, traits) {
  const dejaAimes = new Set([...goty, ...goats].map((jeu) => jeu.id));
  const editions = new Set();
  if (traits) {
    const gardes = Object.keys(carnet).filter((id) => carnet[id].gagnes > 0);
    for (const id of [...dejaAimes, ...gardes]) {
      const fiche = traits.jeux.get(id);
      if (fiche && fiche.edition > 0) editions.add(fiche.edition);
    }
  }
  return { dejaAimes, editions };
}

/**
 * Vrai si la roulette peut proposer ce jeu : ni un jeu que la personne aime déjà (ou l'une de ses rééditions),
 * ni un jeu qu'elle a trop écarté.
 */
function peutSortir(id, carnet, ecarte, traits) {
  if (ecarte.dejaAimes.has(id)) return false;
  const ligne = Object.prototype.hasOwnProperty.call(carnet, id) ? carnet[id] : null;
  if (ligne && (ligne.gagnes > 0 || ligne.perdus >= ECARTS_DE_TROP)) return false;
  const fiche = traits ? traits.jeux.get(id) : null;
  return !(fiche && fiche.edition > 0 && ecarte.editions.has(fiche.edition));
}

/**
 * Combien de jeux la roulette peut proposer dans chaque catégorie : une table (Map), identifiant → nombre.
 * Les mêmes règles que candidatsDeLaRoulette, sans rien noter : c'est ce qu'on écrit sous chaque genre.
 * Avec « traits », un jeu et ses rééditions ne comptent que pour un.
 */
export function nombreAProposer({ catalogue, categoriesDesJeux = {}, carnet = {}, goty = [], goats = [], traits = null }) {
  const ecarte = ceQuiEcarte(carnet, goty, goats, traits);
  const nombres = new Map();
  const editionsComptees = new Set(); // « catégorie|édition » : déjà comptée
  for (const jeux of Object.values(catalogue)) {
    for (const jeu of jeux) {
      const siennes = Array.isArray(categoriesDesJeux[jeu.id]) ? categoriesDesJeux[jeu.id] : [];
      if (siennes.length === 0 || !peutSortir(jeu.id, carnet, ecarte, traits)) continue;
      const fiche = traits ? traits.jeux.get(jeu.id) : null;
      for (const categorie of siennes) {
        if (fiche && fiche.edition > 0) {
          const cle = `${categorie}|${fiche.edition}`;
          if (editionsComptees.has(cle)) continue;
          editionsComptees.add(cle);
        }
        nombres.set(categorie, (nombres.get(categorie) || 0) + 1);
      }
    }
  }
  return nombres;
}

/**
 * Les jeux que la roulette peut proposer dans une catégorie, du mieux noté au moins bien noté :
 * [{ id, annee, title, studio, score, ecarte, duree, raison }].
 * - Elle propose un jeu que la personne n'a jamais croisé, ou un jeu qu'elle a croisé en duel sans jamais le
 *   garder (« ecarte » vaut alors true) : elle l'a peut-être écarté un peu vite.
 * - Elle ne propose pas ce que la personne aime déjà : ses GOTY, ses GOAT, et les jeux qu'elle a gardés au
 *   moins une fois en duel. Ni un jeu écarté trois fois ou plus : elle n'en veut pas. Avec « traits », ni la
 *   réédition d'un jeu qu'elle aime déjà ; et d'un jeu et de ses rééditions, seul le plus ancien reste (Half-Life
 *   plutôt que Half-Life: Source) : c'est le même jeu, autant le nommer par son premier nom.
 * - La note d'un jeu additionne les goûts de la personne pour ses autres catégories (leur moyenne), son studio
 *   et son époque (voir preferencesDe), plus un peu de sa notoriété, moins un peu pour chaque fois qu'il a été
 *   écarté. Sans aucun duel ni aucun GOTY, les jeux les plus connus du genre sortent d'abord.
 * - Avec « traits » (voir lireLesTraits), la note compte aussi les goûts de la personne pour les thèmes du jeu,
 *   pour son style visuel et pour sa durée de vie, et surtout sa ressemblance avec le jeu aimé dont il est le plus proche (la même
 *   série, un jeu semblable, les mêmes genres et les mêmes thèmes : voir proximiteDe). « duree » : sa durée de
 *   vie en heures, 0 si on ne la connaît pas.
 * - « raison » dit pourquoi ce jeu : { sorte, valeur }. « sorte » : le critère qui a le plus pesé (à poids égal,
 *   un studio ou un style visuel passent devant ; l'époque ne vient qu'en dernier recours), parmi
 *   'ressemblance' (« valeur » : { id, title, annee, statut, lien }, le jeu aimé dont il est proche), 'studio',
 *   'categorie', 'theme', 'style', 'epoque' ; sinon 'connu' (rien de net, mais c'est un jeu très connu) ou 'decouverte'.
 * « catalogue » : les jeux du site, année par année. « goty », « goats » : les GOTY et les GOAT de la personne.
 */
export function candidatsDeLaRoulette({ catalogue, categoriesDesJeux = {}, notoriete = {}, carnet = {}, goty = [], goats = [], categorie, traits = null }) {
  const preferences = preferencesDe(carnet, goty, goats);
  const gouts = goutsDe(preferences, categoriesDesJeux, traits);
  const aimes = traits ? jeuxAimes(preferences).map((jeu) => ({ ...jeu, studioSimple: normaliser(jeu.studio) })) : [];
  const ecarte = ceQuiEcarte(carnet, goty, goats, traits);
  const candidats = [];
  for (const [texteDeLAnnee, jeux] of Object.entries(catalogue)) {
    const annee = Number(texteDeLAnnee);
    for (const jeu of jeux) {
      const siennes = Array.isArray(categoriesDesJeux[jeu.id]) ? categoriesDesJeux[jeu.id] : [];
      if (!siennes.includes(categorie) || !peutSortir(jeu.id, carnet, ecarte, traits)) continue;
      const ecarts = Object.prototype.hasOwnProperty.call(carnet, jeu.id) ? carnet[jeu.id].perdus : 0;

      // Chaque critère apporte sa part à la note. « seDit » : on peut en faire la raison donnée à la personne.
      const parts = [];
      // Ses autres catégories : la moyenne des goûts de la personne pour chacune (une somme avantagerait les jeux
      // rangés dans beaucoup de catégories). Celle qu'elle préfère peut se dire.
      const sesGenres = siennes.filter((autre) => autre !== categorie && gouts.categories.has(autre)).map((autre) => ({ id: autre, gout: gouts.categories.get(autre).gout }));
      if (sesGenres.length > 0) {
        const moyenne = sesGenres.reduce((somme, genre) => somme + genre.gout, 0) / sesGenres.length;
        const prefere = sesGenres.reduce((meilleur, genre) => (genre.gout > meilleur.gout ? genre : meilleur));
        parts.push({ sorte: 'categorie', valeur: prefere.id, part: POIDS_DE_LA_ROULETTE.categorie * moyenne, seDit: prefere.gout >= GOUT_QUI_SE_DIT });
      }
      const studioSimple = normaliser(jeu.studio || '');
      const studio = gouts.studios.get(studioSimple);
      if (studio) parts.push({ sorte: 'studio', valeur: jeu.studio, part: POIDS_DE_LA_ROULETTE.studio * studio.gout, seDit: true });
      const epoque = gouts.epoques.get(epoqueDe(annee));
      if (epoque) parts.push({ sorte: 'epoque', valeur: epoqueDe(annee), part: POIDS_DE_LA_ROULETTE.epoque * epoque.gout, seDit: true });

      const fiche = traits ? traits.jeux.get(jeu.id) : null;
      if (fiche) {
        // Ses thèmes : la moyenne des goûts de la personne pour chacun. Celui qu'elle préfère peut se dire.
        const sesThemes = fiche.themes.map((theme) => gouts.themes.get(theme)).filter(Boolean);
        if (sesThemes.length > 0) {
          const moyenne = sesThemes.reduce((somme, theme) => somme + theme.gout, 0) / sesThemes.length;
          const prefere = sesThemes.reduce((meilleur, theme) => (theme.gout > meilleur.gout ? theme : meilleur));
          const seDit = prefere.gout >= GOUT_QUI_SE_DIT && Object.prototype.hasOwnProperty.call(THEMES_EN_CLAIR, prefere.nom);
          parts.push({ sorte: 'theme', valeur: prefere.nom, part: POIDS_DE_LA_ROULETTE.theme * moyenne, seDit });
        }
        // Son style visuel, de la même façon : le pixel art, l'anime, le dessin à la main…
        const sesStyles = fiche.styles.map((style) => gouts.styles.get(style)).filter(Boolean);
        if (sesStyles.length > 0) {
          const moyenne = sesStyles.reduce((somme, style) => somme + style.gout, 0) / sesStyles.length;
          const prefere = sesStyles.reduce((meilleur, style) => (style.gout > meilleur.gout ? style : meilleur));
          const seDit = prefere.gout >= GOUT_QUI_SE_DIT && Object.prototype.hasOwnProperty.call(STYLES_EN_CLAIR, prefere.nom);
          parts.push({ sorte: 'style', valeur: prefere.nom, part: POIDS_DE_LA_ROULETTE.style * moyenne, seDit });
        }
        // Sa durée de vie : les jeux courts ou longs, selon ce que la personne garde.
        const tranche = fiche.duree > 0 ? gouts.durees.get(trancheDeDuree(fiche.duree)) : null;
        if (tranche) parts.push({ sorte: 'duree', valeur: null, part: POIDS_DE_LA_ROULETTE.duree * tranche.gout, seDit: false });
      }
      // Sa ressemblance avec le jeu aimé dont il est le plus proche. Plus la personne aime ce jeu, plus ça compte.
      let reference = null;
      for (const aime of aimes) {
        const proximite = proximiteDe(traits, jeu.id, aime.id, Boolean(studioSimple) && studioSimple === aime.studioSimple);
        const part = proximite.valeur * aime.force;
        if (part > 0 && (!reference || part > reference.part)) reference = { part, proximite, aime };
      }
      if (reference) {
        const { aime, proximite } = reference;
        parts.push({
          sorte: 'ressemblance',
          valeur: { id: aime.id, title: aime.title, annee: aime.annee, statut: aime.statut, lien: proximite.lien },
          part: POIDS_DE_LA_ROULETTE.ressemblance * reference.part,
          seDit: proximite.lien !== 'proche' || proximite.valeur >= PROXIMITE_QUI_SE_DIT,
        });
      }

      const niveau = Number(notoriete[jeu.id]) || 0;
      const score = parts.reduce((somme, part) => somme + part.part, 0) + POIDS_DE_LA_ROULETTE.notoriete * (niveau / NIVEAU_MAX) - COUT_D_UN_ECART * ecarts;
      const sansGoutNet = { sorte: niveau >= NIVEAU_D_UN_JEU_CONNU ? 'connu' : 'decouverte', valeur: null, part: GOUT_QUI_SE_DIT };
      // La raison donnée : parmi les critères qui se disent et qui ont assez pesé, celui qui parle le plus (voir
      // CE_QUE_DIT_UNE_RAISON). L'époque est la moins parlante (« les jeux des années 2010 », pour qui n'a élu
      // que des jeux récents) : elle ne se dit que si rien d'autre ne se dit.
      const dites = parts.filter((part) => part.seDit && part.part > GOUT_QUI_SE_DIT);
      const horsEpoque = dites.filter((part) => part.sorte !== 'epoque');
      const parle = (part) => part.part * CE_QUE_DIT_UNE_RAISON[part.sorte];
      const raison = (horsEpoque.length > 0 ? horsEpoque : dites).reduce((meilleure, part) => (!meilleure || parle(part) > parle(meilleure) ? part : meilleure), null) || sansGoutNet;
      candidats.push({
        id: jeu.id,
        annee,
        title: jeu.title,
        studio: jeu.studio || '',
        score,
        niveau,
        ecarte: ecarts > 0,
        duree: fiche ? fiche.duree : 0,
        edition: fiche ? fiche.edition : 0,
        raison: { sorte: raison.sorte, valeur: raison.valeur },
      });
    }
  }
  // D'un jeu et de ses rééditions, seul le plus ancien reste : le premier rencontré, puisque le catalogue se lit
  // année après année. Puis du mieux noté au moins bien noté.
  const originaux = new Map();
  for (const candidat of candidats) if (candidat.edition > 0 && !originaux.has(candidat.edition)) originaux.set(candidat.edition, candidat.id);
  return candidats
    .filter((candidat) => candidat.edition === 0 || originaux.get(candidat.edition) === candidat.id)
    .sort((a, b) => b.score - a.score || b.niveau - a.niveau || a.annee - b.annee || a.id.localeCompare(b.id))
    .map(({ niveau, edition, ...candidat }) => candidat);
}

/**
 * Fait tourner la roulette : un jeu parmi les mieux notés des candidats, ou null s'il n'y en a aucun.
 * Les premiers ont plus de chances que les suivants, sans être sûrs de sortir. Un même studio n'y a jamais plus
 * de deux jeux, et trois jeux au plus y ressemblent au même jeu aimé. « dejaProposes » : les jeux déjà sortis
 * depuis que la page est ouverte ; ils ne ressortent pas tant qu'il en reste d'autres.
 * « hasard » renvoie un nombre entre 0 et 1, comme Math.random.
 */
export function tirerALaRoulette(candidats, hasard = Math.random, dejaProposes = new Set()) {
  const neufs = candidats.filter((candidat) => !dejaProposes.has(candidat.id));
  // Les mieux notés, en passant les jeux d'un studio déjà pris deux fois, et ceux qui ressemblent à un jeu
  // auquel trois autres ressemblent déjà.
  const meilleurs = [];
  const parStudio = new Map();
  const parReference = new Map();
  for (const candidat of neufs.length > 0 ? neufs : candidats) {
    const studio = normaliser(candidat.studio || '');
    const pris = studio ? parStudio.get(studio) || 0 : 0;
    if (studio && pris >= JEUX_PAR_STUDIO) continue;
    const reference = candidat.raison && candidat.raison.sorte === 'ressemblance' ? candidat.raison.valeur.id : '';
    const memes = reference ? parReference.get(reference) || 0 : 0;
    if (reference && memes >= JEUX_PAR_REFERENCE) continue;
    if (studio) parStudio.set(studio, pris + 1);
    if (reference) parReference.set(reference, memes + 1);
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
 * Pourquoi la roulette propose un jeu qui tient à un jeu aimé (« valeur » : { title, annee, statut, lien }).
 * - La même série, la même licence : « De la même série que Bloodborne, que tu as élu GOTY 2015. »
 * - Sinon, on ne prétend pas que les deux jeux se ressemblent (les liens d'IGDB sont inégaux) : on dit d'où
 *   vient la proposition. « Parce que tu as élu Bloodborne GOTY 2015. »
 */
function raisonDUnJeuAime({ title, annee, statut, lien }, ecarte) {
  if (lien === 'serie' || lien === 'univers') {
    let dOu = 'que tu as gardé en duel';
    if (statut === 'goty') dOu = `que tu as élu GOTY ${annee}`;
    else if (statut === 'goat') dOu = "qui a gagné l'un de tes tournois";
    else if (statut === 'duels') dOu = 'que tu gardes souvent en duel';
    const rapport = lien === 'serie' ? `de la même série que ${title}` : `du même univers que ${title}`;
    return ecarte ? `Tu l'as écarté en duel, mais il est ${rapport}, ${dOu}.` : `${rapport[0].toUpperCase()}${rapport.slice(1)}, ${dOu}.`;
  }
  let cause = `tu as gardé ${title} en duel`;
  if (statut === 'goty') cause = `tu as élu ${title} GOTY ${annee}`;
  else if (statut === 'goat') cause = `${title} a gagné l'un de tes tournois`;
  else if (statut === 'duels') cause = `tu gardes souvent ${title} en duel`;
  return ecarte ? `Tu l'as écarté en duel. Il revient parce que ${cause}.` : `Parce que ${cause}.`;
}

/**
 * Pourquoi la roulette propose ce jeu, en une phrase. « ecarte » : la personne l'a déjà croisé en duel sans le
 * garder ; la phrase le lui rappelle.
 */
export function raisonEnClair(raison, ecarte = false) {
  if (raison.sorte === 'ressemblance') return raisonDUnJeuAime(raison.valeur, ecarte);
  let phrase = '';
  if (raison.sorte === 'theme') phrase = `tu gardes souvent les jeux ${THEMES_EN_CLAIR[raison.valeur] || ''}.`;
  else if (raison.sorte === 'style') phrase = `tu gardes souvent les jeux ${STYLES_EN_CLAIR[raison.valeur] || ''}.`;
  else if (raison.sorte === 'studio') phrase = `tu gardes souvent les jeux de ${raison.valeur}.`;
  else if (raison.sorte === 'categorie') phrase = `tu gardes souvent les jeux de la catégorie ${nomDeCategorie(raison.valeur)}.`;
  else if (raison.sorte === 'epoque') phrase = `tu gardes souvent les jeux des années ${raison.valeur}.`;
  else if (raison.sorte === 'connu') phrase = "c'est l'un des jeux les plus connus du genre.";
  if (ecarte) return phrase ? `Tu l'as écarté en duel, mais ${phrase}` : `Tu l'as écarté en duel${INSECABLE}: il mérite peut-être une seconde chance.`;
  return phrase ? phrase[0].toUpperCase() + phrase.slice(1) : "Un jeu du genre que tu n'as pas encore croisé.";
}
