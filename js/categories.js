// GOTY Club : les catégories de jeux (RPG, shooter, plateforme…), pour les tournois par catégorie de la section GOAT.
// Rien ici ne touche à la page ni au réseau : tout se teste seul (npm test).
//
// Les catégories d'un jeu sont déduites des étiquettes qu'IGDB lui donne (ses « genres », ses « thèmes »,
// ses « points de vue »). Un jeu peut en avoir plusieurs, ou aucune. Le résultat est écrit une fois pour
// toutes dans data/categories.json par « npm run categories » : le site ne fait que le lire.
// Une seule catégorie ne se déduit pas : « Gacha » est une liste de jeux dressée à la main (voir GACHAS).

/** Les catégories proposées, dans l'ordre où le site les affiche. */
export const CATEGORIES = [
  { id: 'rpg', nom: 'RPG' },
  { id: 'fps', nom: 'Shooter' }, // les jeux de tir, FPS et TPS ; l'identifiant est resté « fps » pour les tournois déjà enregistrés
  { id: 'action-aventure', nom: 'Action et aventure' },
  { id: 'plateforme', nom: 'Plateforme' },
  { id: 'combat', nom: 'Combat' },
  { id: 'course', nom: 'Course' },
  { id: 'sport', nom: 'Sport' },
  { id: 'strategie', nom: 'Stratégie' },
  { id: 'simulation', nom: 'Simulation et gestion' },
  { id: 'horreur', nom: 'Horreur' },
  { id: 'reflexion', nom: 'Réflexion et énigmes' },
  { id: 'monde-ouvert', nom: 'Monde ouvert' },
  { id: 'inde', nom: 'Indé' },
  { id: 'musique', nom: 'Musique et rythme' },
  { id: 'mobile', nom: 'Jeux mobiles' },
  { id: 'gacha', nom: 'Gacha' },
  { id: 'anime', nom: 'Anime et manga' },
];

const IDS = CATEGORIES.map((categorie) => categorie.id);

/** Les catégories qui disent quel genre de jeu c'est. Les autres (horreur, monde ouvert, indé, jeux mobiles, gacha, anime et manga) disent autre chose : une ambiance, une forme, une origine. */
const GENRES = ['rpg', 'fps', 'action-aventure', 'plateforme', 'combat', 'course', 'sport', 'strategie', 'simulation', 'reflexion', 'musique'];

/**
 * Les licences d'anime et de manga, telles qu'IGDB nomme leurs séries, en minuscules. Un jeu dont une série
 * porte l'un de ces noms, ou commence par lui, est un jeu à licence : il va dans « Anime et manga ».
 * Pokémon, Yo-kai Watch, Inazuma Eleven, Fate ou Persona n'y sont pas : ils sont nés en jeu vidéo.
 */
export const LICENCES = [
  'dragon ball',
  'naruto',
  'boruto',
  'one piece',
  'bleach',
  'captain tsubasa',
  'yu-gi-oh!',
  'digimon',
  'gundam',
  'dynasty warriors: gundam',
  'sd gundam',
  'mobile suit gundam',
  "jojo's bizarre adventure",
  'saint seiya',
  'sword art online',
  'my hero academia',
  "my hero one's justice",
  'jump',
  'fist of the north star',
  'shaman king',
  'attack on titan',
  'hunter x hunter',
  'hunter × hunter',
  'gintama',
  'fullmetal alchemist',
  'beyblade',
  'zatch bell',
  'the seven deadly sins',
  'inuyasha',
  'ghost in the shell',
  'dr. slump',
  'd.gray-man',
  'berserk',
  'fairy tail',
  'demon slayer',
  'jujutsu kaisen',
  'one punch man',
  'one-punch man',
  'black clover',
  'astro boy',
  'sailor moon',
  'detective conan',
  'case closed',
  'lupin',
  'doraemon',
  'crayon shin-chan',
  'neon genesis evangelion',
  'evangelion',
  'macross',
  'initial d',
  'rurouni kenshin',
  'yu yu hakusho',
  'yuyu hakusho',
  'cowboy bebop',
  'kinnikuman',
  'ultimate muscle',
  'slam dunk',
  'hajime no ippo',
  'victorious boxers',
  'super robot wars',
  'super robot taisen',
  're:zero',
  'konosuba',
  'tokyo ghoul',
  'kill la kill',
  'little witch academia',
  'made in abyss',
  'spy x family',
  'spy × family',
  'chainsaw man',
  'bakugan',
  'katekyo hitman reborn',
  'toriko',
  'eyeshield 21',
  'the prince of tennis',
  'haikyu',
  "kuroko's basketball",
  'blue lock',
  'solo leveling',
  'kaiju no. 8',
  'dr. stone',
  'fire force',
  'trigun',
  'hellsing',
  'soul eater',
  'blue exorcist',
  'code geass',
  'puella magi madoka magica',
  'that time i got reincarnated as a slime',
  'record of lodoss war',
  'slayers',
  'magic knight rayearth',
  'cardcaptor sakura',
  'ranma',
  'city hunter',
  'space adventure cobra',
  'mazinger',
  'getter robo',
  'devilman',
  'space battleship yamato',
  'patlabor',
  'tenchi muyo',
  'robotech',
  'akira',
  'tokyo revengers',
  'mob psycho',
  'dragon quest: the adventure of dai',
];

/**
 * Les jeux gacha : ceux où l'on obtient ses personnages, ses cartes ou ses objets en les tirant au sort
 * (les « tirages », payants ou gagnés en jouant), et qui sont construits autour de ça. Genshin Impact,
 * Dragon Ball Z: Dokkan Battle, Fate/Grand Order… mais aussi Clash Royale (ses coffres) et Pokémon Trading
 * Card Game Pocket (ses boosters).
 * IGDB n'a pas d'étiquette fiable pour ça : son mot-clé « gacha » oublie Clash Royale ou Dokkan Battle, et se
 * trompe sur d'autres (le Fire Emblem de 2003). La liste est donc dressée à la main : chaque jeu y est noté par
 * le nom de sa fiche IGDB (la fin de l'adresse de sa page sur igdb.com), que l'outil « npm run categories »
 * garde dans les étiquettes du jeu. Pour ajouter un jeu gacha : ajouter le nom de sa fiche ici, puis relancer l'outil.
 * N'y sont pas : les jeux de cartes nés sur ordinateur ou sur console (Hearthstone, Yu-Gi-Oh! Master Duel), ni
 * les jeux où le tirage au sort n'est qu'un à-côté (les coffres d'un jeu de tir, les biscuits d'Animal Crossing:
 * Pocket Camp).
 */
export const GACHAS = [
  'action-taimanin--1', 'aether-gazer', 'afk-arena', 'afk-journey',
  'alchemy-stars', 'another-eden', 'arknights', 'arknights-endfield',
  'azur-lane', 'bang-dream-girls-band-party', 'bleach-brave-souls', 'bleach-soul-resonance',
  'blue-archive', 'blue-lock-project-world-champion', 'brave-frontier', 'brawl-stars',
  'brown-dust-ii', 'captain-tsubasa-ace', 'captain-tsubasa-dream-team', 'chain-chronicle',
  'chaos-zero-nightmare--1', 'clash-royale', 'cookie-run-kingdom', 'cookie-run-ovenbreak',
  'counterside', 'd4dj-groovy-mix', 'destiny-child', 'devil-may-cry-peak-of-combat',
  'digimon-rearise', 'dislyte', 'disney-mirrorverse', 'disney-twisted-wonderland',
  'dissidia-final-fantasy-opera-omnia', 'dragalia-lost', 'dragon-ball-legends', 'dragon-ball-z-dokkan-battle',
  'dragon-quest-tact', 'dragon-quest-walk', 'dragonheir-silent-gods', 'ensemble-stars-music',
  'epic-seven', 'etheria-restart', 'eversoul', 'fate-slash-grand-order',
  'final-fantasy-brave-exvius', 'final-fantasy-record-keeper', 'final-fantasy-vii-ever-crisis', 'fire-emblem-heroes',
  'fist-of-the-north-star-legends-revive', 'fullmetal-alchemist-mobile', 'gakuen-idolmaster', 'genshin-impact',
  'girls-frontline', 'girls-frontline-2-exilium', 'goddess-of-victory-nikke--1', 'granblue-fantasy',
  'grand-summoners', 'guardian-tales', 'guns-girlz', 'hatsune-miku-colorful-stage',
  'heaven-burns-red', 'heroes-of-dragon-age', 'honkai-impact-3rd', 'honkai-star-rail',
  'idoly-pride', 'infinity-nikki', 'jujutsu-kaisen-phantom-parade', 'kantai-collection',
  'kingdom-hearts-union-x-cross', 'kings-raid', 'konosuba-fantastic-days', 'langrisser-mobile',
  'last-cloudia', 'limbus-company', 'love-and-deepspace', 'love-live-school-idol-festival',
  'love-nikki-dress-up-queen', 'madoka-magica-magia-exedra', 'mahjong-soul', 'mario-kart-tour',
  'marvel-contest-of-champions', 'marvel-future-fight', 'marvel-puzzle-quest', 'marvel-strike-force',
  'mega-man-x-dive', 'mementomori', 'mobile-legends-adventure', 'mobius-final-fantasy',
  'monster-strike', 'my-hero-academia-the-strongest-hero', 'my-hero-academia-ultra-impact', 'naruto-shippuden-ultimate-ninja-blazing',
  'naruto-x-boruto-ninja-voltage', 'ni-no-kuni-cross-worlds', 'nier-re-in-carnation', 'nte-neverness-to-everness',
  'obey-me-one-master-to-rule-them-all', 'octopath-traveler-champions-of-the-continent', 'one-piece-bounty-rush', 'one-piece-thousand-storm',
  'one-piece-treasure-cruise', 'one-punch-man-world', 'onmyoji', 'path-to-nowhere',
  'persona5-the-phantom-x--1', 'pokemon-duel', 'pokemon-masters-ex', 'pokemon-trading-card-game-pocket',
  'princess-connect-re-dive', 'puella-magi-madoka-magica-side-story-magia-record', 'punishing-gray-raven', 'puzzle-and-dragons',
  'rage-of-bahamut', 'raid-shadow-legends', 'reverse-1999', 'romancing-saga-re-universe',
  'saint-seiya-awakening', 'sd-gundam-g-generation-eternal', 'sdorica', 'seven-knights',
  'shadowverse', 'shin-megami-tensei-liberation-dx2', 'shining-nikki', 'sinoalice',
  'snowbreak-containment-zone', 'solo-leveling-arise', 'star-ocean-anamnesis', 'star-wars-galaxy-of-heroes',
  'stella-sora', 'street-fighter-duel', 'summoners-war-chronicles', 'summoners-war-sky-arena--1',
  'sword-art-online-integral-factor', 'sword-art-online-memory-defrag', 'sword-of-convallaria-for-this-world-of-peace', 'tales-of-crestoria',
  'tales-of-the-rays', 'tears-of-themis', 'terra-battle', 'the-battle-cats',
  'the-idolmaster-cinderella-girls-starlight-stage', 'the-king-of-fighters-allstar', 'the-seven-deadly-sins-grand-cross', 'the-seven-deadly-sins-origin',
  'touken-ranbu', 'tower-of-fantasy', 'tower-of-saviors', 'tribe-nine',
  'umamusume-pretty-derby', 'war-of-the-visions-final-fantasy-brave-exvius', 'white-cat-project', 'wizardry-variants-daphne',
  'world-flipper', 'wuthering-waves', 'yo-kai-watch-wibble-wobble', 'yu-gi-oh-cross-duel',
  'yu-gi-oh-duel-links', 'zenless-zone-zero',
];

/** Le plus haut niveau de notoriété : celui des jeux qui ont reçu des milliers de notes. */
export const NIVEAU_MAX = 8;

/**
 * Un nommé est connu par définition : les vingt premiers de chaque année (« Les favoris ») ont au moins le
 * niveau 5, les autres nommés au moins le niveau 3, quel que soit leur nombre de notes. Sans ce plancher, un
 * grand classique serait pris pour un inconnu chaque fois que sa jaquette vient d'une fiche IGDB peu visitée
 * (une édition spéciale de Final Fantasy VII, 10 notes), et les jeux de l'année en cours aussi, faute de recul.
 */
export const PLANCHER_DES_FAVORIS = 5;
export const PLANCHER_DES_NOMMES = 3;

/**
 * Le niveau de notoriété d'un jeu, de 0 (personne ne le connaît) à 8 (tout le monde), d'après le nombre de
 * notes qu'il a reçues chez IGDB. Il monte d'un cran chaque fois que ce nombre est multiplié par trois environ :
 * 0 note, niveau 0 ; 9 notes, niveau 2 ; 99 notes, niveau 4 ; 999 notes, niveau 6 ; au-delà de 5 600, niveau 8.
 * Dans un tournoi, un niveau de plus donne un peu plus de chances de sortir (voir poidsParNotoriete dans
 * js/tournoi.js). L'outil « npm run categories » écrit le niveau de chaque jeu dans data/notoriete.json.
 */
export function niveauDeNotoriete(notes) {
  const nombre = Number(notes);
  if (!Number.isFinite(nombre) || nombre <= 0) return 0;
  return Math.min(NIVEAU_MAX, Math.round(2 * Math.log10(1 + nombre)));
}

/** Vrai si l'une de ces séries est une licence : « Jump Super Stars » oui, « Jumper » non. */
function estUneLicence(series) {
  return series.some((serie) => {
    const nom = String(serie).toLowerCase();
    return LICENCES.some((licence) => nom === licence || nom.startsWith(`${licence} `) || nom.startsWith(`${licence}:`));
  });
}

/** Les plateformes d'IGDB qui sont des téléphones ou des tablettes, et celles qui sont des consoles ou des bornes. */
const TELEPHONES = ['iOS', 'Android', 'Windows Phone', 'Legacy Mobile Device', 'BlackBerry OS'];
const CONSOLE = /PlayStation|Xbox|Nintendo|Wii|Game Boy|Switch|Sega|Dreamcast|Saturn|Genesis|Mega Drive|Master System|Game Gear|Arcade|Atari|Neo Geo|TurboGrafx|PC Engine|3DO|N-Gage|WonderSwan|Stadia/i;

/** Le nom d'une catégorie d'après son identifiant, ou '' si elle n'existe pas. */
export function nomDeCategorie(id) {
  const categorie = CATEGORIES.find((candidate) => candidate.id === id);
  return categorie ? categorie.nom : '';
}

/**
 * Les catégories d'un jeu d'après ses étiquettes IGDB : { genres, themes, vues }, trois listes de noms en anglais
 * tels qu'IGDB les écrit (« Role-playing (RPG) », « Open world », « First person »…), et pour les trois catégories
 * qui ne sont pas des genres : { series } (les séries et licences du jeu), { plateformes } (toutes ses plateformes),
 * { premieres } (celles de sa toute première sortie) et { fiche } (le nom de sa fiche IGDB, pour la liste des gachas).
 *
 * Les étiquettes d'IGDB sont généreuses : Grand Theft Auto y est aussi un jeu de course, Half-Life 2 un jeu
 * d'horreur, Zelda un casse-tête. Chaque règle écarte donc les mélanges qui n'ont pas de sens pour un tournoi.
 * Elles ont été réglées le 29 novembre 2026 sur 80 jeux connus ; les cas qui leur échappent se corrigent
 * à la main dans data/categories-corrections.json.
 */
export function categoriesDe(etiquettes) {
  const genres = new Set(etiquettes.genres || []);
  const themes = new Set(etiquettes.themes || []);
  const vues = new Set(etiquettes.vues || []);
  const g = (...noms) => noms.some((nom) => genres.has(nom));
  const t = (...noms) => noms.some((nom) => themes.has(nom));

  const tir = g('Shooter');
  const rpg = g('Role-playing (RPG)');
  const aventure = g('Adventure');
  const action = t('Action');
  const mainsNues = g("Hack and slash/Beat 'em up");
  const premierePersonne = vues.has('First person');
  const troisiemePersonne = vues.has('Third person');
  const vueDeCote = vues.has('Side view');
  const plateformes = etiquettes.plateformes || [];
  const premieres = etiquettes.premieres || [];
  const surTelephone = (nom) => TELEPHONES.includes(nom);

  // Shooter, première moitié : le jeu de tir vu à la première personne (FPS). Quand le jeu propose aussi la
  // vue de dos, il faut que ce soit un pur jeu de tir (Halo, Battlefield), pas un jeu d'aventure, de rôle ou
  // de voitures où l'on peut viser (GTA). La règle laisse encore passer des jeux où l'on tire sans que ce
  // soit le cœur du jeu (Deus Ex, Dying Light, Metroid Prime, Ace Combat) : ils sont retirés à la main, dans
  // data/categories-corrections.json.
  const fps = tir && premierePersonne && (!troisiemePersonne || (!aventure && !rpg && !g('Racing')));

  const trouvees = {
    rpg,
    fps,
    // De l'aventure et de l'action. Un jeu de rôle n'y entre que s'il est avant tout un jeu d'action
    // (God of War, Red Dead Redemption 2), pas s'il est un pur jeu de rôle (The Witcher 3, Skyrim).
    // Un pur jeu de plateforme (Super Mario 64) reste dans sa catégorie.
    'action-aventure':
      aventure && action && !fps && !g('Sport') && (!g('Racing') || tir) && (!rpg || mainsNues || tir) && (!g('Platform') || tir || mainsNues),
    // Plateforme : pas les jeux vus seulement à la première personne (Metroid Prime, Mirror's Edge).
    // Un jeu de tir n'y entre que s'il est vu de côté et n'est pas un jeu d'arcade : Mega Man, oui ;
    // Metal Slug ou Ratchet & Clank, non (ils iront dans « Action et aventure »).
    plateforme:
      g('Platform') &&
      !g('Fighting') &&
      !(premierePersonne && !troisiemePersonne && !vueDeCote) &&
      (!tir || (vueDeCote && !g('Arcade'))),
    combat: g('Fighting') && !tir && !rpg && !g('Racing', 'Simulator', 'Strategy'),
    course: g('Racing') && !tir && !rpg && !g('Platform', 'Fighting'),
    sport: g('Sport') && !tir && !aventure && !g('Racing', 'Music', 'Platform'),
    // Stratégie : temps réel, tour par tour, tactique, 4X. Un jeu de rôle et d'aventure n'y entre que s'il
    // parle de guerre (Fire Emblem), pas parce que ses combats se jouent au tour par tour (Baldur's Gate 3).
    strategie:
      !tir &&
      !g('Platform', 'Point-and-click') &&
      (!(rpg && aventure) || t('Warfare')) &&
      (g('Real Time Strategy (RTS)', 'Turn-based strategy (TBS)', 'MOBA', 'Tactical') ||
        t('4X (explore, expand, exploit, and exterminate)') ||
        (g('Strategy') && !aventure && !g('Puzzle'))),
    // Simulation et gestion : les jeux où l'on gère ou l'on vit une vie, pas les jeux d'action « réalistes ».
    simulation:
      t('Business') ||
      (g('Simulator') &&
        !action &&
        !tir &&
        !rpg &&
        !mainsNues &&
        !g('Racing', 'Sport', 'Puzzle', 'Platform', 'Fighting', 'Point-and-click', 'Real Time Strategy (RTS)', 'Turn-based strategy (TBS)', 'Tactical')),
    // Horreur : il faut aussi de la survie, du suspense ou du mystère, ou alors pas d'action du tout.
    horreur: t('Horror') && !t('Warfare', 'Comedy') && (t('Survival', 'Thriller', 'Mystery') || !action),
    // Réflexion : casse-tête et pointer-cliquer, pas les jeux d'action ou de rôle qui ont quelques énigmes.
    reflexion: !t('Horror') && !rpg && !tir && (g('Point-and-click') || (g('Puzzle') && !action && !mainsNues && !g('Fighting'))),
    'monde-ouvert': t('Open world') && !g('Platform', 'Puzzle', 'Turn-based strategy (TBS)', 'Fighting'),
    inde: g('Indie'),
    musique: g('Music'),
    // Jeux mobiles : ceux qui sont sortis d'abord sur téléphone, seuls ou en même temps que sur ordinateur
    // (Clash Royale, Pokémon Go, Honkai: Star Rail). Un jeu sorti le même jour sur console n'en est pas un
    // d'office (les jeux Telltale sortaient partout à la fois) : ceux qui le sont quand même, comme Genshin
    // Impact, sont ajoutés à la main dans data/categories-corrections.json. Quand on ne connaît pas la date des
    // sorties, on regarde toutes les plateformes du jeu.
    mobile: (premieres.length > 0 ? premieres : plateformes).some(surTelephone) && !(premieres.length > 0 ? premieres : plateformes).some((nom) => CONSOLE.test(nom)),
    // Gacha : les jeux de la liste dressée à la main (voir GACHAS).
    gacha: typeof etiquettes.fiche === 'string' && GACHAS.includes(etiquettes.fiche),
    // Anime et manga : les jeux tirés d'une licence (Dragon Ball, Naruto, One Piece…).
    anime: estUneLicence(etiquettes.series || []),
  };

  // Shooter, seconde moitié : les purs jeux de tir sous un autre angle. Vus de dos (TPS : Gears of War,
  // Max Payne, Splatoon), de côté ou de dessus (Metal Slug, Hotline Miami). « Shooter » est un genre précis :
  // IGDB le dit de beaucoup de jeux où l'on tire sans que ce soit le cœur du jeu. On écarte donc les jeux
  // d'aventure (Tomb Raider, Uncharted, Resident Evil, Alan Wake), les jeux de rôle (Mass Effect),
  // l'infiltration (Splinter Cell, Hitman), les mondes ouverts (GTA), les beat'em up, la stratégie (Worms)
  // et les jeux déjà rangés en plateforme (Mega Man). Un jeu d'aventure ou d'horreur où l'on tire
  // (Resident Evil 4, Dead Space, Control) n'est pas un jeu de tir. Seuls les jeux de tir qui sont aussi des
  // jeux de rôle (Destiny, Borderlands, The Division) ont les deux catégories, et de purs jeux de tir que
  // les étiquettes rangent mal (Vanquish, Halo Infinite) sont ajoutés : tout cela à la main, dans
  // data/categories-corrections.json.
  if (
    tir &&
    !aventure &&
    !rpg &&
    !mainsNues &&
    !t('Stealth', 'Open world') &&
    !trouvees.plateforme &&
    !g('Puzzle', 'Racing', 'Music', 'Sport', 'Fighting', 'Point-and-click', 'Turn-based strategy (TBS)', 'Real Time Strategy (RTS)', 'MOBA')
  ) {
    trouvees.fps = true;
  }

  // Les jeux d'action qui n'ont trouvé leur place dans aucun genre : beat'em up, infiltration, jeux de tir
  // écartés ci-dessus. Ils vont dans « Action et aventure ».
  // L'horreur, le monde ouvert et l'indé ne comptent pas comme un genre ici : ils s'ajoutent aux autres.
  const aUnGenre = GENRES.some((id) => trouvees[id]);
  if (!aUnGenre && (tir || mainsNues || (action && (aventure || g('Platform'))))) trouvees['action-aventure'] = true;

  return IDS.filter((id) => trouvees[id]);
}

/**
 * Applique une correction écrite à la main (data/categories-corrections.json) :
 * { ajouter: ['reflexion'], retirer: ['course'] }. Les catégories inconnues sont ignorées.
 */
export function corriger(categories, correction) {
  if (!correction) return categories.slice();
  const retirer = new Set(correction.retirer || []);
  const ajouter = new Set((correction.ajouter || []).filter((id) => IDS.includes(id)));
  const gardees = new Set(categories.filter((id) => !retirer.has(id)));
  for (const id of ajouter) gardees.add(id);
  return IDS.filter((id) => gardees.has(id));
}
