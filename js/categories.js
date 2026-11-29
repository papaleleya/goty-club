// GOTY Club : les catégories de jeux (RPG, FPS, plateforme…), pour les tournois par catégorie de la section GOAT.
// Rien ici ne touche à la page ni au réseau : tout se teste seul (npm test).
//
// Les catégories d'un jeu sont déduites des étiquettes qu'IGDB lui donne (ses « genres », ses « thèmes »,
// ses « points de vue »). Un jeu peut en avoir plusieurs, ou aucune. Le résultat est écrit une fois pour
// toutes dans data/categories.json par « npm run categories » : le site ne fait que le lire.

/** Les catégories proposées, dans l'ordre où le site les affiche. */
export const CATEGORIES = [
  { id: 'rpg', nom: 'RPG' },
  { id: 'fps', nom: 'FPS' },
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
];

const IDS = CATEGORIES.map((categorie) => categorie.id);

/** Les catégories qui disent quel genre de jeu c'est. Les trois autres (horreur, monde ouvert, indé) disent autre chose : une ambiance, une forme, une origine. */
const GENRES = ['rpg', 'fps', 'action-aventure', 'plateforme', 'combat', 'course', 'sport', 'strategie', 'simulation', 'reflexion', 'musique'];

/** Le nom d'une catégorie d'après son identifiant, ou '' si elle n'existe pas. */
export function nomDeCategorie(id) {
  const categorie = CATEGORIES.find((candidate) => candidate.id === id);
  return categorie ? categorie.nom : '';
}

/**
 * Les catégories d'un jeu d'après ses étiquettes IGDB : { genres, themes, vues }, trois listes de noms en anglais
 * tels qu'IGDB les écrit (« Role-playing (RPG) », « Open world », « First person »…).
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

  // FPS : un jeu de tir vu à la première personne. Quand le jeu propose aussi la vue de dos, il faut que
  // ce soit un pur jeu de tir (Halo), pas un jeu d'aventure, de rôle ou de voitures où l'on peut viser (GTA).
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
  };

  // Les jeux d'action qui n'ont trouvé leur place dans aucun genre : jeux de tir vus de dos (Max Payne,
  // Gears of War, Splatoon), beat'em up, run and gun, infiltration. Ils vont dans « Action et aventure ».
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
