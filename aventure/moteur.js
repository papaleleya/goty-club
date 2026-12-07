// GOTY Club : le moteur du combat de cartes de l'aventure. Un vrai jeu de cartes à collectionner, dans sa forme
// la plus courante : un deck de 20 cartes qu'on mélange, une main, la pioche, une carte active et un banc, une
// énergie par tour, des attaques qui coûtent de l'énergie, la retraite, des talents, des états, des cartes
// d'action (objets et soutiens), les suites (un jeu posé sur un jeu plus ancien de sa licence), et des points à
// marquer. Les cartes sont celles du site : chaque jeu a sa classe (tirée de son genre), son type, ses points de
// vie, son coup, son coup spécial et son talent.
// Tout est en nombres entiers, et tout le hasard (le mélange, le pile ou face, l'énergie du tour) sort d'une
// graine : le même combat, avec les mêmes gestes, donne toujours le même résultat.
// Rien ici ne touche à la page : c'est scene.js qui dessine. La campagne (les chapitres, les decks adverses, ce
// qu'un combat rapporte) est dans campagne.js.

export const FORCE = 0;
export const VITESSE = 1;
export const ESPRIT = 2;

export const TYPES = [
  { id: 'force', nom: 'Force' },
  { id: 'vitesse', nom: 'Vitesse' },
  { id: 'esprit', nom: 'Esprit' },
];

/** Un type bat le suivant : la Vitesse bat la Force, la Force bat l'Esprit, l'Esprit bat la Vitesse. */
export const bat = (attaquant, defenseur) => (attaquant - defenseur + 3) % 3 === 1;

export const REGLES = {
  deck: 20, // cartes dans un deck
  main: 5, // cartes piochées au départ
  mainMax: 10,
  banc: 3,
  exemplaires: 2, // d'une même carte d'action, dans un deck
  pointsPourGagner: 3,
  tours: 30, // les tours des deux joueurs se comptent ensemble
  faiblesse: 10, // ce qu'un coup fait en plus sur le type qu'il bat
  virus: 10,
  boss: 30, // les points de vie qu'un boss a en plus
  premierTour: 'sans-attaque', // ce dont celui qui commence est privé à son premier tour : 'sans-attaque' ou 'sans-energie'
  pv: [70, 80, 100, 120, 150, 180], // d'après la rareté, de R à LR
  coup: [20, 20, 20, 30, 30, 40],
  special: [40, 40, 50, 60, 80, 100],
  // Ce que coûte le coup spécial : [énergies du type de la carte, énergies de n'importe quel type].
  coutDuSpecial: [[1, 1], [1, 1], [1, 1], [2, 1], [2, 1], [2, 1]],
  points: [1, 1, 1, 1, 2, 2], // ce que vaut la carte pour l'adversaire quand elle est mise K.-O.
  experience: 3, // le Héros : combien de fois son Expérience peut monter (+10 à chaque fois)
  suite: 20, // les points de vie qu'une suite gagne par carte qu'elle recouvre (deux cartes comptées au plus)
  suiteEnergie: 1, // les énergies qu'une suite reçoit en arrivant, en plus de celles qu'elle garde
  // La revanche, pour celui dont la carte active vient d'être mise K.-O. : '' (rien), 'energie' (la carte qui entre
  // reçoit une énergie) ou 'pioche' (il pioche une carte).
  revanche: 'energie',
};

/**
 * Les classes : une par genre du site. Chacune a son type, son talent (toujours actif) et l'effet de son coup
 * spécial. « pv » s'ajoute aux points de vie de la rareté ; « retraite » est ce que coûte un retour au banc.
 */
export const CLASSES = {
  rpg: { nom: 'Héros', type: ESPRIT, pv: 0, retraite: 1, talent: ['experience', 'Expérience', 'Après chacune de ses attaques, il frappe 10 plus fort (30 au plus).'], special: ['Sort', 'tir', 'Touche aussi la carte du banc adverse qui a le moins de points de vie : 20.'] },
  strategie: { nom: 'Stratège', type: ESPRIT, pv: 10, retraite: 2, talent: ['renseignement', 'Renseignement', 'Quand tu le poses, pioche une carte.'], special: ['Encerclement', 'banc', 'Touche aussi chaque carte du banc adverse : 10.'] },
  reflexion: { nom: 'Cerveau', type: ESPRIT, pv: 0, retraite: 1, talent: ['analyse', 'Analyse', '+10 par énergie de la carte qu\'il attaque (30 au plus).'], special: ['Verrou', 'gel', 'La carte touchée est gelée : elle ne peut pas attaquer à son prochain tour.'] },
  simulation: { nom: 'Bâtisseur', type: ESPRIT, pv: 0, retraite: 2, talent: ['fortifications', 'Fortifications', 'Chaque attaque lui fait 10 de moins.'], special: ['Chantier', 'bouclier', 'Il gagne un bouclier de 20.'] },
  inde: { nom: 'Artisan', type: ESPRIT, pv: 0, retraite: 1, talent: ['outsider', 'Outsider', '+20 contre une carte plus rare que lui.'], special: ['Coup de génie', 'pioche', 'Pioche une carte.'] },
  fps: { nom: 'Tireur', type: FORCE, pv: 0, retraite: 1, talent: ['couverture', 'Tir de couverture', 'Sur ton banc : 10 à la carte active adverse, à la fin de ton tour (un seul tir par tour).'], special: ['Tir perçant', 'percant', 'Passe à travers les boucliers et les esquives.'] },
  combat: { nom: 'Bagarreur', type: FORCE, pv: 10, retraite: 1, talent: ['combo', 'Combo', '+20 s\'il a déjà attaqué à ton tour d\'avant.'], special: ['Enchaînement', 'acharnement', '+20 si la carte touchée est déjà blessée.'] },
  'action-aventure': { nom: 'Aventurier', type: FORCE, pv: 10, retraite: 1, talent: ['polyvalent', 'Polyvalent', 'Ses attaques se paient avec n\'importe quelle énergie.'], special: ['Assaut', 'soin', 'Il récupère 20 points de vie.'] },
  horreur: { nom: 'Cauchemar', type: FORCE, pv: 20, retraite: 1, talent: ['effroi', 'Effroi', 'Quand il devient ta carte active, celle d\'en face prend peur : −20 à sa prochaine attaque.'], special: ['Hantise', 'virus', 'Donne un virus : 10 à la fin de chaque tour.'] },
  'monde-ouvert': { nom: 'Explorateur', type: FORCE, pv: 20, retraite: 1, talent: ['bivouac', 'Bivouac', 'Sur ton banc, il récupère 10 à la fin de ton tour.'], special: ['Grand tour', 'repos', 'Chacune de tes cartes récupère 10 points de vie.'] },
  anime: { nom: 'Prodige', type: FORCE, pv: 0, retraite: 1, talent: ['transformation', 'Transformation', '+30 quand il lui reste la moitié de ses points de vie ou moins.'], special: ['Technique ultime', 'ultime', 'Coûte une énergie de plus, frappe 30 plus fort.'] },
  plateforme: { nom: 'Acrobate', type: VITESSE, pv: 0, retraite: 0, talent: ['esquive', 'Esquive', 'La première attaque qu\'il reçoit après être devenu actif fait 20 de moins.'], special: ['Rebond', 'esquive', 'Il retrouve son esquive : la prochaine attaque qu\'il reçoit fait 20 de moins.'] },
  course: { nom: 'Pilote', type: VITESSE, pv: 0, retraite: 0, talent: ['depart', 'Départ canon', 'Son premier Coup ne demande aucune énergie.'], special: ['Turbo', 'bloque', 'La carte touchée ne peut pas battre en retraite à son prochain tour.'] },
  sport: { nom: 'Champion', type: VITESSE, pv: 0, retraite: 1, talent: ['equipe', 'Esprit d\'équipe', '+10 par carte de ton banc (20 au plus).'], special: ['Action décisive', 'remontee', '+30 si l\'adversaire a plus de points que toi.'] },
  musique: { nom: 'Virtuose', type: VITESSE, pv: 10, retraite: 1, talent: ['tempo', 'Tempo', 'Une attaque sur deux frappe 30 plus fort.'], special: ['Final', 'relance', 'Attache une énergie à la carte de ton banc qui en a le moins.'] },
  mobile: { nom: 'Nomade', type: VITESSE, pv: -10, retraite: 0, talent: ['bonus', 'Bonus du jour', 'Il arrive en jeu avec une énergie.'], special: ['Notification', 'defausse', 'L\'adversaire défausse une carte de sa main, au hasard.'] },
  gacha: { nom: 'Chanceux', type: VITESSE, pv: 0, retraite: 1, talent: ['chance', 'Coup de chance', 'Pile ou face à chaque attaque : face, +30.'], special: ['Tirage', 'double', 'Lance deux pièces au lieu d\'une : +30 par face.'] },
};

/**
 * Les cartes d'action. Un objet se joue autant de fois qu'on veut dans un tour ; un soutien, une fois par tour.
 * « cible » : 'mienne' quand la carte se joue sur une de ses cartes en jeu, 'sienne' sur une carte du banc adverse ;
 * « viser » dit alors quoi toucher.
 */
export const ACTIONS = {
  soin: { nom: 'Trousse de soin', sorte: 'objet', cible: 'mienne', viser: 'Touche la carte à soigner.', texte: 'Rends 20 points de vie à une de tes cartes.' },
  catalogue: { nom: 'Catalogue', sorte: 'objet', cible: '', texte: 'Prends au hasard une carte de jeu dans ton deck.' },
  raccourci: { nom: 'Raccourci', sorte: 'objet', cible: '', texte: 'Ce tour, la retraite de ta carte active coûte une énergie de moins.' },
  patch: { nom: 'Patch', sorte: 'objet', cible: '', texte: 'Retire le virus, le gel, la peur et le blocage de ta carte active.' },
  bug: { nom: 'Bug', sorte: 'objet', cible: '', texte: 'L\'adversaire remet sa main dans son deck, le mélange et pioche 3 cartes.' },
  transfert: { nom: 'Transfert', sorte: 'objet', cible: 'mienne', viser: 'Touche la carte de ton banc qui donne une énergie.', texte: 'Déplace une énergie d\'une carte de ton banc vers ta carte active.' },
  memoire: { nom: 'Carte mémoire', sorte: 'objet', cible: '', texte: 'Reprends en main la dernière carte d\'action de ta défausse.' },
  guide: { nom: 'Guide de jeu', sorte: 'soutien', cible: '', texte: 'Pioche 2 cartes.' },
  alarme: { nom: 'Alarme', sorte: 'soutien', cible: '', texte: 'L\'adversaire remplace sa carte active par une carte de son banc, qu\'il choisit.' },
  triche: { nom: 'Code de triche', sorte: 'soutien', cible: '', texte: 'Ce tour, tes attaques font 10 dégâts de plus.' },
  projecteur: { nom: 'Projecteur', sorte: 'soutien', cible: 'sienne', viser: 'Touche la carte blessée du banc adverse à faire venir.', texte: 'Une carte blessée du banc adverse, de ton choix, prend la place de sa carte active.' },
};

/** Quand un jeu a plusieurs genres : le plus précis d'abord. */
const ORDRE_DES_CLASSES = ['gacha', 'musique', 'course', 'sport', 'combat', 'horreur', 'reflexion', 'simulation', 'strategie', 'plateforme', 'fps', 'rpg', 'anime', 'mobile', 'monde-ouvert', 'action-aventure', 'inde'];

export function classeDUnJeu(categories) {
  const liste = Array.isArray(categories) ? categories : [];
  return ORDRE_DES_CLASSES.find((classe) => liste.includes(classe)) || 'action-aventure';
}

/** Ce qu'une carte de jeu vaut au combat, avant les liens de son deck. « infos » : { categories, licence }. */
export function ficheDe(carte, infos = {}) {
  const classe = classeDUnJeu(infos.categories);
  const modele = CLASSES[classe];
  const rarete = carte.rarete;
  const ultime = modele.special[1] === 'ultime';
  const libre = modele.talent[0] === 'polyvalent';
  const cout = REGLES.coutDuSpecial[rarete];
  return {
    sorte: 'jeu',
    id: carte.id,
    titre: carte.title,
    annee: carte.annee,
    studio: carte.studio || '',
    licence: infos.licence || '',
    rarete,
    classe,
    type: modele.type,
    pvMax: REGLES.pv[rarete] + modele.pv,
    coup: { nom: 'Coup', cout: libre ? [0, 1] : [1, 0], degats: REGLES.coup[rarete], effet: '', texte: '' },
    special: { nom: modele.special[0], cout: libre ? [0, cout[0] + cout[1]] : [cout[0], cout[1] + (ultime ? 1 : 0)], degats: REGLES.special[rarete] + (ultime ? 30 : 0), effet: modele.special[1], texte: modele.special[2] },
    retraite: modele.retraite,
    points: REGLES.points[rarete],
    talent: { id: modele.talent[0], nom: modele.talent[1], texte: modele.talent[2] },
    boss: false,
  };
}

export function ficheDUneAction(id) {
  const modele = ACTIONS[id];
  return modele ? { sorte: modele.sorte, id, titre: modele.nom, cible: modele.cible, viser: modele.viser || '', texte: modele.texte } : null;
}

// ---------- Le deck : ce qu'il a le droit de contenir, et ses liens ----------

/**
 * Un deck : { cartes: [fiches], energies: [types] }. Vingt cartes ; chaque jeu une seule fois ; deux exemplaires
 * au plus d'une même carte d'action ; au moins un jeu ; d'un à trois types d'énergie, tous différents.
 * Rend '' si tout va bien, sinon ce qui cloche.
 */
export function defautDuDeck(deck) {
  if (!deck || !Array.isArray(deck.cartes) || !Array.isArray(deck.energies)) return 'forme';
  if (deck.cartes.length !== REGLES.deck) return 'taille';
  const comptes = new Map();
  let jeux = 0;
  for (const fiche of deck.cartes) {
    if (!fiche || !fiche.id) return 'forme';
    const cle = `${fiche.sorte === 'jeu' ? 'jeu' : 'action'}:${fiche.id}`;
    comptes.set(cle, (comptes.get(cle) || 0) + 1);
    if (fiche.sorte === 'jeu') { jeux += 1; if (comptes.get(cle) > 1) return 'doublon'; } else if (comptes.get(cle) > REGLES.exemplaires) return 'exemplaires';
  }
  if (jeux === 0) return 'sans-jeu';
  if (deck.energies.length < 1 || deck.energies.length > 3) return 'energies';
  if (new Set(deck.energies).size !== deck.energies.length || deck.energies.some((type) => !(type >= 0 && type <= 2))) return 'energies';
  return '';
}

const groupes = (fiches, cle) => {
  const parValeur = new Map();
  fiches.forEach((fiche, rang) => {
    if (fiche.sorte !== 'jeu') return;
    const valeur = cle(fiche);
    if (!valeur) return;
    if (!parValeur.has(valeur)) parValeur.set(valeur, []);
    parValeur.get(valeur).push(rang);
  });
  return Array.from(parValeur.entries());
};

/**
 * Les liens d'un deck : ce que ses cartes de jeu gagnent à être réunies.
 * - la licence : 2 cartes, +10 points de vie chacune ; 3, +20 ; 4 et plus, +20 et +10 dégâts ;
 * - le studio : 2 cartes, leur coup spécial frappe 10 plus fort ; 4 et plus, 20 ;
 * - l'année : 3 cartes et plus, +10 points de vie chacune ;
 * - la classe : 3 cartes et plus, leur Coup frappe 10 plus fort ;
 * - les trois types, deux cartes au moins de chaque : +10 points de vie pour toutes.
 * Rend { liens: [{ sorte, nom, cartes, palier, effet, suite }], bonus: [{ pv, degats, coup, special }], pistes }.
 * « cartes » : leur place dans la liste donnée. « pistes » : les liens à une carte près.
 */
export function liensDuDeck(fiches) {
  const bonus = fiches.map(() => ({ pv: 0, degats: 0, coup: 0, special: 0 }));
  const liens = [];
  const pistes = [];
  for (const [nom, cartes] of groupes(fiches, (f) => f.licence)) {
    if (cartes.length < 2) continue;
    const palier = cartes.length >= 4 ? 3 : cartes.length === 3 ? 2 : 1;
    for (const rang of cartes) { bonus[rang].pv += palier === 1 ? 10 : 20; if (palier === 3) bonus[rang].degats += 10; }
    liens.push({ sorte: 'licence', nom, cartes, palier, effet: palier === 3 ? '+20 PV et +10 dégâts' : palier === 2 ? '+20 PV' : '+10 PV', suite: palier === 1 ? 'À 3 cartes : +20 PV' : palier === 2 ? 'À 4 cartes : +10 dégâts en plus' : '' });
  }
  for (const [nom, cartes] of groupes(fiches, (f) => f.studio)) {
    if (cartes.length < 2) continue;
    const palier = cartes.length >= 4 ? 2 : 1;
    for (const rang of cartes) bonus[rang].special += palier * 10;
    liens.push({ sorte: 'studio', nom, cartes, palier, effet: `Coup spécial +${palier * 10}`, suite: palier === 1 ? 'À 4 cartes : +20' : '' });
  }
  for (const [nom, cartes] of groupes(fiches, (f) => String(f.annee))) {
    if (cartes.length >= 3) {
      for (const rang of cartes) bonus[rang].pv += 10;
      liens.push({ sorte: 'annee', nom, cartes, palier: 1, effet: '+10 PV', suite: '' });
    } else if (cartes.length === 2) pistes.push({ sorte: 'annee', nom, cartes, palier: 0, effet: '+10 PV', suite: '' });
  }
  for (const [classe, cartes] of groupes(fiches, (f) => f.classe)) {
    if (cartes.length >= 3) {
      for (const rang of cartes) bonus[rang].coup += 10;
      liens.push({ sorte: 'classe', nom: CLASSES[classe].nom, cartes, palier: 1, effet: 'Coup +10', suite: '' });
    } else if (cartes.length === 2) pistes.push({ sorte: 'classe', nom: CLASSES[classe].nom, cartes, palier: 0, effet: 'Coup +10', suite: '' });
  }
  const parType = [[], [], []];
  fiches.forEach((fiche, rang) => { if (fiche.sorte === 'jeu') parType[fiche.type].push(rang); });
  if (parType.every((liste) => liste.length >= 2)) {
    const cartes = parType.flat().sort((a, b) => a - b);
    for (const rang of cartes) bonus[rang].pv += 10;
    liens.push({ sorte: 'types', nom: 'Trois types', cartes, palier: 1, effet: '+10 PV pour toutes', suite: '' });
  }
  return { liens, bonus, pistes };
}

// ---------- Le hasard ----------

/** Un générateur à graine, en nombres entiers (toujours sous 2 puissance 53 : le même partout). */
const suivant = (etat) => { etat.graine = (etat.graine * 48271) % 2147483647; return etat.graine; };
const tirer = (etat, n) => suivant(etat) % n;
const melanger = (etat, liste) => {
  for (let i = liste.length - 1; i > 0; i -= 1) {
    const j = tirer(etat, i + 1);
    const garde = liste[i];
    liste[i] = liste[j];
    liste[j] = garde;
  }
};

// ---------- L'état d'un combat ----------

const total = (energies) => energies[0] + energies[1] + energies[2];
const combattantA = (camp, place) => (place === 0 ? camp.front : camp.banc[place - 1]) || null;
const placer = (camp, place, c) => { if (place === 0) camp.front = c; else camp.banc[place - 1] = c; };
const enJeu = (camp) => Boolean(camp.front) || camp.banc.some(Boolean);

/** À qui de jouer : pendant la mise en place, l'adversaire d'abord ; puis celui qu'on attend ; puis le camp du tour. */
export function aQui(etat) {
  if (etat.phase === 'mise') return etat.camps[1].pret ? 0 : 1;
  if (etat.attente) return etat.attente.cote;
  return etat.camp;
}

/** Une photo de ce qui change pendant un combat, pour que la page rejoue les évènements un par un. */
export function photoDe(etat) {
  const copie = (c) => (c ? { ...c, energies: c.energies.slice(), sous: c.sous.slice() } : null);
  return {
    tour: etat.tour,
    camp: etat.camp,
    phase: etat.phase,
    premier: etat.premier,
    attente: etat.attente ? { ...etat.attente } : null,
    gagnant: etat.gagnant,
    camps: etat.camps.map((camp) => ({
      front: copie(camp.front),
      banc: camp.banc.map(copie),
      main: camp.main.slice(),
      deck: camp.deck.length,
      defausse: camp.defausse.slice(),
      points: camp.points,
      energie: camp.energie,
      prochaine: camp.prochaine,
      soutien: camp.soutien,
      retraite: camp.retraite,
      bonus: camp.bonus,
      rabais: camp.rabais,
      tours: camp.tours,
      pret: camp.pret,
    })),
  };
}

const noter = (etat, evenement) => { if (!etat.muet) etat.evenements.push({ ...evenement, photo: photoDe(etat) }); };

function creerLeCamp(etat, deck, boss) {
  const { bonus } = liensDuDeck(deck.cartes);
  const fiches = deck.cartes.map((fiche, rang) => {
    if (fiche.sorte !== 'jeu') return { ...fiche };
    const b = bonus[rang];
    const estLeBoss = Boolean(boss) && fiche.id === boss;
    return {
      ...fiche,
      pvMax: fiche.pvMax + b.pv + (estLeBoss ? REGLES.boss : 0),
      // « liens » : ce que les liens du deck ajoutent à l'attaque (déjà compté dans « degats »).
      coup: { ...fiche.coup, degats: fiche.coup.degats + b.degats + b.coup, liens: b.degats + b.coup },
      special: { ...fiche.special, degats: fiche.special.degats + b.degats + b.special, liens: b.degats + b.special },
      talent: { ...fiche.talent },
      boss: estLeBoss,
    };
  });
  const ordre = fiches.map((_, rang) => rang);
  melanger(etat, ordre);
  // La main de départ a toujours une carte de jeu ; et le boss est toujours dans celle de son camp.
  const voulue = boss ? ordre.findIndex((ref) => fiches[ref].boss) : -1;
  if (voulue > 0) { const garde = ordre[0]; ordre[0] = ordre[voulue]; ordre[voulue] = garde; }
  if (!ordre.slice(0, REGLES.main).some((ref) => fiches[ref].sorte === 'jeu')) {
    const premier = ordre.findIndex((ref) => fiches[ref].sorte === 'jeu');
    const garde = ordre[0]; ordre[0] = ordre[premier]; ordre[premier] = garde;
  }
  return {
    fiches,
    energies: deck.energies.slice(),
    deck: ordre.slice(REGLES.main),
    main: ordre.slice(0, REGLES.main),
    defausse: [],
    front: null,
    banc: Array.from({ length: REGLES.banc }, () => null),
    points: 0,
    energie: -1, // l'énergie à attacher ce tour (son type), ou −1
    prochaine: -1, // celle du tour d'après
    soutien: false, // un soutien a été joué ce tour
    retraite: false, // la retraite du tour est faite
    bonus: 0, // dégâts en plus ce tour (le Code de triche)
    rabais: 0, // énergies en moins pour la retraite de ce tour (le Raccourci)
    tours: 0,
    pret: false,
  };
}

/**
 * Commence un combat. « deck » et « adverse » : { cartes, energies } (voir defautDuDeck) ; « boss » : l'id du jeu
 * qui est le boss du deck adverse (il a plus de points de vie, et il est toujours dans sa main de départ).
 * Le camp 0 est la personne qui joue, le camp 1 l'adversaire. Le combat commence par la mise en place : chacun
 * pose sa carte active et, s'il veut, des cartes sur son banc. Celle de l'adversaire est faite ici.
 * « niveaux » : pour chaque camp, 1 (un adversaire simple, qui suit des règles) ou 2 (il essaie ses plans avant de jouer).
 * « suites » : pour chaque camp, s'il a le droit de poser des suites (oui d'office ; sert aux mesures).
 */
export function creerLeDuel({ deck, adverse, graine = 1, boss = '', muet = false, niveaux = [2, 2], suites = [true, true] }) {
  const etat = {
    graine: (Math.abs(Math.trunc(graine)) % 2147483646) + 1,
    tour: 0,
    camp: 0,
    premier: 0,
    phase: 'mise',
    attente: null,
    prochain: -1,
    gagnant: -1,
    raison: '',
    camps: [],
    evenements: [],
    muet: true,
    simule: false,
    niveaux: [niveaux[0] === 1 ? 1 : 2, niveaux[1] === 1 ? 1 : 2], // la façon de jouer d'un camp, quand l'ordinateur le joue
    suites: [suites[0] !== false, suites[1] !== false],
  };
  etat.camps.push(creerLeCamp(etat, deck, ''));
  etat.camps.push(creerLeCamp(etat, adverse, boss));
  etat.premier = tirer(etat, 2);
  for (const camp of etat.camps) camp.prochaine = camp.energies[tirer(etat, camp.energies.length)];
  while (!etat.camps[1].pret) jouer(etat, gesteDeLOrdi(etat));
  etat.muet = muet;
  return etat;
}

// ---------- Les gestes ----------

function piocher(etat, cote, combien) {
  const camp = etat.camps[cote];
  const refs = [];
  for (let n = 0; n < combien; n += 1) {
    if (camp.deck.length === 0 || camp.main.length >= REGLES.mainMax) break;
    const ref = camp.deck.shift();
    camp.main.push(ref);
    refs.push(ref);
  }
  if (refs.length > 0) noter(etat, { sorte: 'pioche', camp: cote, refs });
  return refs.length;
}

function arriverAuFront(etat, cote) {
  const camp = etat.camps[cote];
  const c = camp.front;
  if (!c) return;
  const fiche = camp.fiches[c.ref];
  c.esquive = fiche.talent.id === 'esquive';
  if (fiche.talent.id === 'effroi' && etat.phase === 'tour') {
    const victime = etat.camps[1 - cote].front;
    if (victime && victime.pv > 0 && !victime.peur) { victime.peur = true; noter(etat, { sorte: 'etat', camp: 1 - cote, place: 0, etat: 'peur' }); }
  }
}

function mettreEnJeu(etat, cote, rangDansLaMain, place) {
  const camp = etat.camps[cote];
  const ref = camp.main.splice(rangDansLaMain, 1)[0];
  const fiche = camp.fiches[ref];
  // « pvMax » : ses points de vie au plus (ceux de sa fiche, plus ce qu'une suite lui donne) ; « sous » : les cartes
  // qu'elle recouvre, de la plus ancienne à la plus récente ; « arrivee » : le tour où elle est arrivée en jeu.
  const c = { ref, pv: fiche.pvMax, pvMax: fiche.pvMax, energies: [0, 0, 0], virus: false, gel: 0, peur: false, bloque: false, bouclier: 0, exp: 0, coups: 0, aAttaque: false, suite: false, esquive: false, depart: fiche.talent.id === 'depart', sous: [], arrivee: etat.tour };
  if (fiche.talent.id === 'bonus') c.energies[fiche.type] += 1;
  placer(camp, place, c);
  noter(etat, { sorte: 'pose', camp: cote, place, ref });
  if (fiche.talent.id === 'renseignement') piocher(etat, cote, 1);
  if (place === 0) arriverAuFront(etat, cote);
}

// ---------- Les suites ----------

/**
 * Une suite : une carte de jeu de la main, posée sur une de ses cartes en jeu de la même licence et d'une année
 * plus ancienne. Elle prend sa place, garde ses énergies, ses blessures et son bouclier ; ses états s'en vont ; et
 * elle gagne des points de vie (REGLES.suite par carte recouverte, deux au plus). Pas sur une carte arrivée ce
 * tour-ci, ni sur un boss, ni pendant la mise en place.
 * Rend '' si la suite est permise, sinon la raison.
 */
export function refusDUneSuite(etat, cote, rangDansLaMain, place) {
  const camp = etat.camps[cote];
  if (etat.phase !== 'tour' || etat.attente || etat.camp !== cote) return 'pas-ton-tour';
  if (!etat.suites[cote]) return 'sans-suite';
  const fiche = camp.fiches[camp.main[rangDansLaMain]];
  if (!fiche || fiche.sorte !== 'jeu') return 'pas-un-jeu';
  const c = Number.isInteger(place) && place >= 0 && place <= REGLES.banc ? combattantA(camp, place) : null;
  if (!c) return 'pas-de-carte';
  const dessous = camp.fiches[c.ref];
  if (!fiche.licence || fiche.licence !== dessous.licence) return 'autre-licence';
  if (!(fiche.annee > dessous.annee)) return 'pas-plus-recente';
  if (dessous.boss) return 'boss';
  if (c.arrivee >= etat.tour) return 'trop-tot';
  return '';
}

/** Les suites qu'un camp peut poser maintenant : [{ main, place }]. */
export function suitesDe(etat, cote) {
  const camp = etat.camps[cote];
  const suites = [];
  if (etat.phase !== 'tour' || etat.attente || etat.camp !== cote || !etat.suites[cote]) return suites;
  camp.main.forEach((ref, main) => {
    if (camp.fiches[ref].sorte !== 'jeu' || !camp.fiches[ref].licence) return;
    for (let place = 0; place <= REGLES.banc; place += 1) if (refusDUneSuite(etat, cote, main, place) === '') suites.push({ main, place });
  });
  return suites;
}

/** Les suites possibles dans une liste de cartes : [[place de la carte ancienne, place de sa suite]]. Pour l'écran du deck. */
export function suitesDUnDeck(fiches) {
  const paires = [];
  fiches.forEach((suite, b) => {
    if (suite.sorte !== 'jeu' || !suite.licence) return;
    fiches.forEach((base, a) => { if (base.sorte === 'jeu' && base.licence === suite.licence && base.annee < suite.annee) paires.push([a, b]); });
  });
  return paires;
}

/** Ce que vaut une carte en jeu pour l'adversaire : les points de la plus rare de sa pile (elle, et celles qu'elle recouvre). */
export const pointsDe = (fiches, c) => Math.max(fiches[c.ref].points, ...c.sous.map((ref) => fiches[ref].points));

function poserEnSuite(etat, cote, rangDansLaMain, place) {
  const camp = etat.camps[cote];
  const dessous = combattantA(camp, place);
  const ref = camp.main.splice(rangDansLaMain, 1)[0];
  const fiche = camp.fiches[ref];
  const sous = dessous.sous.concat(dessous.ref);
  const pvMax = fiche.pvMax + REGLES.suite * Math.min(2, sous.length);
  const blessures = dessous.pvMax - dessous.pv;
  const c = { ref, pv: Math.max(10, pvMax - blessures), pvMax, energies: dessous.energies.slice(), virus: false, gel: 0, peur: false, bloque: false, bouclier: dessous.bouclier, exp: 0, coups: 0, aAttaque: false, suite: false, esquive: false, depart: fiche.talent.id === 'depart', sous, arrivee: etat.tour };
  if (fiche.talent.id === 'bonus') c.energies[fiche.type] += 1;
  // L'élan d'une suite : une énergie de son type, si le deck en a, sinon la première du deck.
  if (REGLES.suiteEnergie > 0) c.energies[camp.energies.includes(fiche.type) ? fiche.type : camp.energies[0]] += REGLES.suiteEnergie;
  placer(camp, place, c);
  noter(etat, { sorte: 'suite', camp: cote, place, ref, dessous: dessous.ref });
  if (fiche.talent.id === 'renseignement') piocher(etat, cote, 1);
  if (place === 0) arriverAuFront(etat, cote);
}

/** Ce qu'une carte encaisse vraiment d'une attaque : ses fortifications, son esquive, son bouclier. */
function encaisse(c, fiche, degats) {
  let recu = degats;
  const mur = fiche.talent.id === 'fortifications' ? Math.min(10, recu) : 0;
  recu -= mur;
  const esquive = c.esquive && recu > 0;
  const evite = esquive ? Math.min(20, recu) : 0;
  recu -= evite;
  const bouclier = Math.min(c.bouclier, recu);
  return { recu: recu - bouclier, esquive, bouclier, mur, evite };
}

function blesser(etat, cote, place, degats, cause, percant = false) {
  const camp = etat.camps[cote];
  const c = combattantA(camp, place);
  if (!c) return;
  let recu = degats;
  // « pare » : ce que la carte a retenu du coup (ses fortifications, son esquive, son bouclier), pour le montrer.
  const pare = [];
  if (cause === 'attaque' && !percant) {
    const compte = encaisse(c, camp.fiches[c.ref], degats);
    recu = compte.recu;
    if (compte.esquive) c.esquive = false;
    c.bouclier -= compte.bouclier;
    if (!etat.muet) {
      if (compte.mur > 0) pare.push({ nom: 'Fortifications', valeur: -compte.mur });
      if (compte.evite > 0) pare.push({ nom: 'Esquive', valeur: -compte.evite });
      if (compte.bouclier > 0) pare.push({ nom: 'Bouclier', valeur: -compte.bouclier });
    }
  }
  c.pv -= recu;
  noter(etat, { sorte: 'degats', camp: cote, place, degats: recu, cause, pare });
}

function soigner(etat, cote, place, combien) {
  const camp = etat.camps[cote];
  const c = combattantA(camp, place);
  if (!c || c.pv <= 0) return;
  const soin = Math.min(combien, c.pvMax - c.pv);
  if (soin <= 0) return;
  c.pv += soin;
  noter(etat, { sorte: 'soin', camp: cote, place, soin });
}

function finir(etat, gagnant, raison) {
  etat.phase = 'fini';
  etat.attente = null;
  etat.prochain = -1;
  etat.gagnant = gagnant;
  etat.raison = raison;
  noter(etat, { sorte: 'fin', gagnant, raison });
}

/** Retire les cartes mises K.-O., compte les points, et dit si le combat est fini. */
function resoudre(etat) {
  for (const cote of [0, 1]) {
    const camp = etat.camps[cote];
    for (let place = 0; place <= REGLES.banc; place += 1) {
      const c = combattantA(camp, place);
      if (!c || c.pv > 0) continue;
      c.pv = 0;
      const points = pointsDe(camp.fiches, c);
      noter(etat, { sorte: 'ko', camp: cote, place, ref: c.ref, points });
      camp.defausse.push(...c.sous, c.ref);
      placer(camp, place, null);
      etat.camps[1 - cote].points += points;
      if (REGLES.revanche === 'pioche' && place === 0) piocher(etat, cote, 1);
    }
  }
  const [moi, lui] = etat.camps;
  const gagne0 = moi.points >= REGLES.pointsPourGagner || !enJeu(lui);
  const gagne1 = lui.points >= REGLES.pointsPourGagner || !enJeu(moi);
  if (gagne0 && gagne1) finir(etat, moi.points === lui.points ? etat.camp : moi.points > lui.points ? 0 : 1, 'points');
  else if (gagne0) finir(etat, 0, moi.points >= REGLES.pointsPourGagner ? 'points' : 'plus-de-carte');
  else if (gagne1) finir(etat, 1, lui.points >= REGLES.pointsPourGagner ? 'points' : 'plus-de-carte');
}

function commencerLeTour(etat, cote) {
  if (etat.tour >= REGLES.tours) {
    const [moi, lui] = etat.camps;
    finir(etat, moi.points > lui.points ? 0 : 1, 'tours');
    return;
  }
  const camp = etat.camps[cote];
  etat.tour += 1;
  etat.camp = cote;
  camp.tours += 1;
  camp.soutien = false;
  camp.retraite = false;
  camp.bonus = 0;
  camp.rabais = 0;
  // Celui qui commence n'a pas d'énergie à son premier tour.
  if (etat.tour === 1 && REGLES.premierTour === 'sans-energie') camp.energie = -1;
  else { camp.energie = camp.prochaine; camp.prochaine = camp.energies[tirer(etat, camp.energies.length)]; }
  noter(etat, { sorte: 'tour', camp: cote });
  piocher(etat, cote, 1);
}

/** Après un K.-O. : celui qui n'a plus de carte active en fait entrer une ; puis le tour suivant commence. */
function avancer(etat) {
  if (etat.phase === 'fini') return;
  for (const cote of [etat.camp, 1 - etat.camp]) {
    const camp = etat.camps[cote];
    if (!camp.front && camp.banc.some(Boolean)) { etat.attente = { cote, sorte: 'entrer' }; noter(etat, { sorte: 'attente', camp: cote, attente: 'entrer' }); return; }
  }
  etat.attente = null;
  if (etat.prochain !== -1) {
    const cote = etat.prochain;
    etat.prochain = -1;
    commencerLeTour(etat, cote);
  }
}

function finirLeTour(etat) {
  const cote = etat.camp;
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  // Les talents du banc.
  let tir = false;
  for (let place = 1; place <= REGLES.banc; place += 1) {
    const c = camp.banc[place - 1];
    if (!c) continue;
    const talent = camp.fiches[c.ref].talent.id;
    if (talent === 'couverture' && !tir && autre.front && autre.front.pv > 0) { tir = true; blesser(etat, 1 - cote, 0, 10, 'couverture'); }
    if (talent === 'bivouac') soigner(etat, cote, place, 10);
  }
  // Le virus, des deux côtés.
  for (const c of [cote, 1 - cote]) {
    const front = etat.camps[c].front;
    if (front && front.virus && front.pv > 0) blesser(etat, c, 0, REGLES.virus, 'virus');
  }
  // Ce qui passe avec le tour : le gel (un tour, puis un tour à l'abri du gel), la peur, le blocage, le combo.
  for (let place = 0; place <= REGLES.banc; place += 1) {
    const c = combattantA(camp, place);
    if (!c) continue;
    if (c.gel === 1) c.gel = 2; else if (c.gel === 2) c.gel = 0;
    c.peur = false;
    c.bloque = false;
    c.suite = c.aAttaque;
    c.aAttaque = false;
  }
  noter(etat, { sorte: 'fin-du-tour', camp: cote });
  resoudre(etat);
  if (etat.phase === 'fini') return;
  etat.prochain = 1 - cote;
  avancer(etat);
}

/** Note une part des dégâts d'un coup, pour qui veut les montrer une à une ; rend sa valeur. */
const part = (detail, nom, valeur) => { if (detail && valeur !== 0) detail.push({ nom, valeur }); return valeur; };

/**
 * Ce que ferait une attaque : « a » est la carte qui attaque (du camp « cote »), « n » vaut 0 pour le Coup et
 * 1 pour le coup spécial, « d » la carte visée (la carte active adverse, sauf pour une hypothèse).
 * Rend { n, nom, cout, paye, degats (ce que la cible perdrait), brut, fort, effet, hasard, pieces }.
 * « detail » : une liste à remplir, si on veut les parts du coup ([{ nom, valeur }] : l'attaque elle-même, puis
 * ce que chaque lien, talent ou carte d'action lui ajoute ou lui retire). L'adversaire, dans ses essais, s'en passe.
 */
function prevoir(etat, cote, a, n, d = etat.camps[1 - cote].front, detail = null) {
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  const fa = camp.fiches[a.ref];
  const fd = d ? autre.fiches[d.ref] : null;
  const modele = n === 0 ? fa.coup : fa.special;
  const cout = n === 0 && a.depart ? [0, 0] : modele.cout;
  const paye = a.energies[fa.type] >= cout[0] && total(a.energies) >= cout[0] + cout[1];
  const talent = fa.talent.id;
  const nomDuTalent = fa.talent.nom;
  let degats = modele.degats;
  if (detail) { detail.push({ nom: modele.nom, valeur: modele.degats - (modele.liens || 0) }); part(detail, 'Liens du deck', modele.liens || 0); }
  degats += part(detail, 'Code de triche', camp.bonus);
  if (talent === 'experience') degats += part(detail, nomDuTalent, 10 * a.exp);
  if (talent === 'combo' && a.suite) degats += part(detail, nomDuTalent, 20);
  if (talent === 'transformation' && a.pv * 2 <= a.pvMax) degats += part(detail, nomDuTalent, 30);
  if (talent === 'equipe') degats += part(detail, nomDuTalent, 10 * Math.min(2, camp.banc.filter(Boolean).length));
  if (talent === 'tempo' && (a.coups + 1) % 2 === 0) degats += part(detail, nomDuTalent, 30);
  if (modele.effet === 'remontee' && autre.points > camp.points) degats += part(detail, 'Remontée', 30);
  let fort = false;
  if (d) {
    if (talent === 'analyse') degats += part(detail, nomDuTalent, 10 * Math.min(3, total(d.energies)));
    if (talent === 'outsider' && fd.rarete > fa.rarete) degats += part(detail, nomDuTalent, 20);
    if (modele.effet === 'acharnement' && d.pv < d.pvMax) degats += part(detail, 'Carte blessée', 20);
    if (bat(fa.type, fd.type)) { degats += part(detail, 'Coup fort', REGLES.faiblesse); fort = true; }
  }
  if (a.peur) degats += part(detail, 'Peur', Math.max(0, degats - 20) - degats);
  const recu = d && modele.effet !== 'percant' ? encaisse(d, fd, degats).recu : degats;
  return { n, nom: modele.nom, cout, paye, degats: recu, brut: degats, fort, effet: modele.effet, hasard: talent === 'chance', pieces: talent === 'chance' ? (modele.effet === 'double' ? 2 : 1) : 0 };
}

/** Les deux attaques de la carte active d'un camp, avec ce qu'elles feraient maintenant. */
export function attaquesDe(etat, cote) {
  const camp = etat.camps[cote];
  const a = camp.front;
  if (!a) return [];
  const libre = etat.phase === 'tour' && !etat.attente && etat.camp === cote && Boolean(etat.camps[1 - cote].front) && !(etat.tour === 1 && REGLES.premierTour === 'sans-attaque');
  return [0, 1].map((n) => {
    const prevue = prevoir(etat, cote, a, n);
    return { ...prevue, possible: libre && prevue.paye && a.gel !== 1, gelee: a.gel === 1 };
  });
}

/** Ce que coûte la retraite de la carte active, ce tour. */
export function coutDeLaRetraite(etat, cote) {
  const camp = etat.camps[cote];
  return camp.front ? Math.max(0, camp.fiches[camp.front.ref].retraite - camp.rabais) : 0;
}

export function retraitePossible(etat, cote) {
  const camp = etat.camps[cote];
  if (etat.phase !== 'tour' || etat.attente || etat.camp !== cote || !camp.front || camp.retraite || camp.front.bloque) return false;
  return camp.banc.some(Boolean) && total(camp.front.energies) >= coutDeLaRetraite(etat, cote);
}

/** Une carte quitte la place active pour le banc : ses états s'en vont (pas son bouclier). */
function echanger(etat, cote, place) {
  const camp = etat.camps[cote];
  const sortante = camp.front;
  const entrante = camp.banc[place - 1];
  sortante.virus = false;
  sortante.gel = 0;
  sortante.peur = false;
  sortante.bloque = false;
  sortante.esquive = false;
  camp.front = entrante;
  camp.banc[place - 1] = sortante;
}

/** La dernière carte d'action de la défausse d'un camp (pas une Carte mémoire) : sa place dans la défausse, ou −1. */
function derniereAction(camp) {
  for (let rang = camp.defausse.length - 1; rang >= 0; rang -= 1) {
    const fiche = camp.fiches[camp.defausse[rang]];
    if (fiche.sorte !== 'jeu' && fiche.id !== 'memoire') return rang;
  }
  return -1;
}

/**
 * Peut-on jouer cette carte d'action de la main ? « cible » : la place d'une carte (0 pour l'active, 1 à 3 pour
 * le banc), pour une carte qui en demande une : une des siennes, ou une du banc adverse pour le Projecteur.
 * Rend '' si oui, sinon la raison.
 */
export function refusDUneAction(etat, cote, rangDansLaMain, cible) {
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  if (etat.phase !== 'tour' || etat.attente || etat.camp !== cote) return 'pas-ton-tour';
  const fiche = camp.fiches[camp.main[rangDansLaMain]];
  if (!fiche || fiche.sorte === 'jeu') return 'pas-une-action';
  if (fiche.sorte === 'soutien' && camp.soutien) return 'un-soutien-par-tour';
  const front = camp.front;
  switch (fiche.id) {
    case 'soin': {
      const c = Number.isInteger(cible) ? combattantA(camp, cible) : null;
      return c && c.pv < c.pvMax ? '' : 'pas-de-blesse';
    }
    case 'catalogue': return camp.deck.some((ref) => camp.fiches[ref].sorte === 'jeu') ? '' : 'plus-de-jeu';
    case 'raccourci': return front && camp.rabais === 0 && camp.fiches[front.ref].retraite > 0 && !camp.retraite ? '' : 'inutile';
    case 'patch': return front && (front.virus || front.gel === 1 || front.peur || front.bloque) ? '' : 'inutile';
    case 'transfert': {
      const c = Number.isInteger(cible) && cible >= 1 ? combattantA(camp, cible) : null;
      return front && c && total(c.energies) > 0 ? '' : 'pas-d-energie';
    }
    case 'memoire': return derniereAction(camp) !== -1 ? '' : 'defausse-vide';
    case 'projecteur': {
      const c = Number.isInteger(cible) && cible >= 1 ? combattantA(autre, cible) : null;
      return autre.front && c && c.pv < c.pvMax ? '' : 'pas-de-blessee';
    }
    case 'bug': return autre.main.length > 0 ? '' : 'inutile';
    case 'guide': return camp.deck.length > 0 ? '' : 'deck-vide';
    case 'alarme': return autre.front && autre.banc.some(Boolean) ? '' : 'banc-vide';
    case 'triche': return '';
    default: return 'inconnue';
  }
}

function jouerUneAction(etat, cote, rangDansLaMain, cible) {
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  const ref = camp.main.splice(rangDansLaMain, 1)[0];
  const fiche = camp.fiches[ref];
  camp.defausse.push(ref);
  if (fiche.sorte === 'soutien') camp.soutien = true;
  noter(etat, { sorte: 'action', camp: cote, ref, id: fiche.id, cible: Number.isInteger(cible) ? cible : -1 });
  const front = camp.front;
  if (fiche.id === 'soin') soigner(etat, cote, cible, 20);
  if (fiche.id === 'catalogue') {
    const jeux = camp.deck.map((r, rang) => rang).filter((rang) => camp.fiches[camp.deck[rang]].sorte === 'jeu');
    const rang = jeux[tirer(etat, jeux.length)];
    const pris = camp.deck.splice(rang, 1)[0];
    camp.main.push(pris);
    noter(etat, { sorte: 'pioche', camp: cote, refs: [pris] });
  }
  if (fiche.id === 'raccourci') camp.rabais = 1;
  if (fiche.id === 'patch') { front.virus = false; front.gel = 0; front.peur = false; front.bloque = false; noter(etat, { sorte: 'etat', camp: cote, place: 0, etat: 'gueri' }); }
  if (fiche.id === 'transfert') {
    // L'énergie qui passe : une du type de la carte active si la donneuse en a, sinon celle qu'elle a le plus.
    const donneuse = combattantA(camp, cible);
    const voulu = camp.fiches[front.ref].type;
    let type = voulu;
    if (donneuse.energies[voulu] === 0) type = [0, 1, 2].reduce((mieux, autreType) => (donneuse.energies[autreType] > donneuse.energies[mieux] ? autreType : mieux), 0);
    donneuse.energies[type] -= 1;
    front.energies[type] += 1;
    noter(etat, { sorte: 'energie', camp: cote, place: 0, type, depuis: cible });
  }
  if (fiche.id === 'memoire') {
    const reprise = camp.defausse.splice(derniereAction(camp), 1)[0];
    camp.main.push(reprise);
    noter(etat, { sorte: 'pioche', camp: cote, refs: [reprise], source: 'defausse' });
  }
  if (fiche.id === 'projecteur') {
    echanger(etat, 1 - cote, cible);
    noter(etat, { sorte: 'change', camp: 1 - cote, place: cible });
    arriverAuFront(etat, 1 - cote);
  }
  if (fiche.id === 'bug') {
    autre.deck.push(...autre.main);
    autre.main = [];
    melanger(etat, autre.deck);
    noter(etat, { sorte: 'melange', camp: 1 - cote });
    piocher(etat, 1 - cote, 3);
  }
  if (fiche.id === 'guide') piocher(etat, cote, 2);
  if (fiche.id === 'alarme') { etat.attente = { cote: 1 - cote, sorte: 'changer' }; noter(etat, { sorte: 'attente', camp: 1 - cote, attente: 'changer' }); }
  if (fiche.id === 'triche') camp.bonus += 10;
}

function attaquer(etat, n) {
  const cote = etat.camp;
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  const a = camp.front;
  const fa = camp.fiches[a.ref];
  // Les parts du coup, pour l'écran : seulement quand le combat se raconte (pas dans les essais de l'adversaire).
  const detail = etat.muet ? null : [];
  const prevue = prevoir(etat, cote, a, n, undefined, detail);
  let degats = prevue.brut;
  const effet = prevue.effet;
  // Les pièces du Chanceux (deux pour son coup spécial) : +30 par face. Dans un essai de l'adversaire, on ne les
  // lance pas : il ne doit pas connaître le résultat d'avance.
  let faces = 0;
  if (!etat.simule) for (let piece = 0; piece < prevue.pieces; piece += 1) if (tirer(etat, 2) === 1) faces += 1;
  degats += 30 * faces;
  if (detail && faces > 0) detail.push({ nom: fa.talent.nom, valeur: 30 * faces });
  noter(etat, { sorte: 'attaque', camp: cote, n, nom: prevue.nom, fort: prevue.fort, effet, hasard: prevue.hasard, face: faces > 0, faces, pieces: prevue.pieces, detail: detail || [], brut: degats });
  blesser(etat, 1 - cote, 0, degats, 'attaque', effet === 'percant');
  const d = autre.front;
  if (effet === 'gel' && d.pv > 0 && d.gel === 0) { d.gel = 1; noter(etat, { sorte: 'etat', camp: 1 - cote, place: 0, etat: 'gel' }); }
  if (effet === 'virus' && d.pv > 0 && !d.virus) { d.virus = true; noter(etat, { sorte: 'etat', camp: 1 - cote, place: 0, etat: 'virus' }); }
  if (effet === 'soin') soigner(etat, cote, 0, 20);
  if (effet === 'bouclier') { a.bouclier = Math.min(40, a.bouclier + 20); noter(etat, { sorte: 'etat', camp: cote, place: 0, etat: 'bouclier' }); }
  if (effet === 'banc') for (let place = 1; place <= REGLES.banc; place += 1) if (autre.banc[place - 1]) blesser(etat, 1 - cote, place, 10, 'banc');
  if (effet === 'pioche') piocher(etat, cote, 1);
  if (effet === 'tir') {
    // Le Sort touche aussi la carte du banc adverse la plus mal en point.
    let place = -1;
    let moins = Infinity;
    autre.banc.forEach((c, rang) => { if (c && c.pv < moins) { moins = c.pv; place = rang + 1; } });
    if (place !== -1) blesser(etat, 1 - cote, place, 20, 'banc');
  }
  if (effet === 'repos') for (let place = 0; place <= REGLES.banc; place += 1) soigner(etat, cote, place, 10);
  if (effet === 'esquive' && !a.esquive) { a.esquive = true; noter(etat, { sorte: 'etat', camp: cote, place: 0, etat: 'esquive' }); }
  if (effet === 'bloque' && d.pv > 0 && !d.bloque) { d.bloque = true; noter(etat, { sorte: 'etat', camp: 1 - cote, place: 0, etat: 'bloque' }); }
  if (effet === 'relance') {
    // Le Final donne une énergie à la carte du banc qui en a le moins : de son type, si le deck en a.
    let place = -1;
    let moins = Infinity;
    camp.banc.forEach((c, rang) => { if (c && total(c.energies) < moins) { moins = total(c.energies); place = rang + 1; } });
    if (place !== -1) {
      const recoit = camp.banc[place - 1];
      const sien = camp.fiches[recoit.ref].type;
      const type = camp.energies.includes(sien) ? sien : camp.energies[0];
      recoit.energies[type] += 1;
      noter(etat, { sorte: 'energie', camp: cote, place, type, depuis: 0 });
    }
  }
  if (effet === 'defausse' && autre.main.length > 0) {
    const ref = autre.main.splice(tirer(etat, autre.main.length), 1)[0];
    autre.defausse.push(ref);
    noter(etat, { sorte: 'defausse', camp: 1 - cote, ref });
  }
  if (fa.talent.id === 'experience') a.exp = Math.min(REGLES.experience, a.exp + 1);
  a.coups += 1;
  a.aAttaque = true;
  if (n === 0) a.depart = false;
  finirLeTour(etat);
}

/**
 * Joue un geste de celui dont c'est le moment (voir aQui). Rend vrai si le geste est permis ; sinon rien ne change.
 * Les gestes :
 * - { a: 'poser', main, place } : une carte de jeu de la main va en jeu (place 0 : active, seulement pendant la
 *   mise en place ; 1 à 3 : le banc) ;
 * - { a: 'suite', main, place } : une carte de jeu de la main se pose sur une de ses cartes en jeu, plus ancienne
 *   et de la même licence (voir refusDUneSuite) ;
 * - { a: 'commencer' } : la mise en place est finie ;
 * - { a: 'energie', place } : l'énergie du tour va sur une de ses cartes ;
 * - { a: 'action', main, cible } : une carte d'action de la main ;
 * - { a: 'retraite', place } : la carte active échange sa place avec une carte du banc ;
 * - { a: 'attaque', n } : 0 pour le Coup, 1 pour le coup spécial ; le tour finit ;
 * - { a: 'fin' } : le tour finit sans attaque ;
 * - { a: 'entrer', place } : après un K.-O., une carte du banc devient active ;
 * - { a: 'changer', place } : après une Alarme adverse, une carte du banc prend la place de la carte active.
 */
export function jouer(etat, geste) {
  if (!geste || etat.phase === 'fini') return false;
  const cote = aQui(etat);
  const camp = etat.camps[cote];
  const place = geste.place;
  const placeDuBanc = Number.isInteger(place) && place >= 1 && place <= REGLES.banc;
  if (geste.a === 'poser') {
    const fiche = camp.fiches[camp.main[geste.main]];
    if (!fiche || fiche.sorte !== 'jeu' || etat.attente) return false;
    if (!(placeDuBanc || (place === 0 && etat.phase === 'mise')) || combattantA(camp, place)) return false;
    mettreEnJeu(etat, cote, geste.main, place);
    return true;
  }
  if (etat.phase === 'mise') {
    if (geste.a !== 'commencer' || !camp.front) return false;
    camp.pret = true;
    if (etat.camps[0].pret && etat.camps[1].pret) {
      etat.phase = 'tour';
      noter(etat, { sorte: 'pile', premier: etat.premier });
      commencerLeTour(etat, etat.premier);
    }
    return true;
  }
  if (etat.attente) {
    if (!placeDuBanc || !camp.banc[place - 1]) return false;
    if (geste.a === 'entrer' && etat.attente.sorte === 'entrer') {
      camp.front = camp.banc[place - 1];
      camp.banc[place - 1] = null;
      noter(etat, { sorte: 'entree', camp: cote, place });
      if (REGLES.revanche === 'energie' || (REGLES.revanche === 'retard' && camp.points < etat.camps[1 - cote].points)) {
        // La revanche : la carte qui entre reçoit une énergie, de son type si le deck en a.
        const sien = camp.fiches[camp.front.ref].type;
        const type = camp.energies.includes(sien) ? sien : camp.energies[0];
        camp.front.energies[type] += 1;
        noter(etat, { sorte: 'energie', camp: cote, place: 0, type, depuis: -1, revanche: true });
      }
      arriverAuFront(etat, cote);
      avancer(etat);
      return true;
    }
    if (geste.a === 'changer' && etat.attente.sorte === 'changer') {
      echanger(etat, cote, place);
      etat.attente = null;
      noter(etat, { sorte: 'change', camp: cote, place });
      arriverAuFront(etat, cote);
      return true;
    }
    return false;
  }
  switch (geste.a) {
    case 'energie': {
      const c = Number.isInteger(place) ? combattantA(camp, place) : null;
      if (camp.energie === -1 || !c) return false;
      const type = camp.energie;
      c.energies[type] += 1;
      camp.energie = -1;
      noter(etat, { sorte: 'energie', camp: cote, place, type });
      return true;
    }
    case 'suite':
      if (refusDUneSuite(etat, cote, geste.main, place) !== '') return false;
      poserEnSuite(etat, cote, geste.main, place);
      return true;
    case 'action':
      if (refusDUneAction(etat, cote, geste.main, geste.cible) !== '') return false;
      jouerUneAction(etat, cote, geste.main, geste.cible);
      return true;
    case 'retraite': {
      if (!placeDuBanc || !camp.banc[place - 1] || !retraitePossible(etat, cote)) return false;
      // Les énergies laissées : celles qui ne sont pas de son type d'abord.
      const front = camp.front;
      const sienne = camp.fiches[front.ref].type;
      let reste = coutDeLaRetraite(etat, cote);
      for (const type of [0, 1, 2].filter((t) => t !== sienne).concat(sienne)) {
        const laisse = Math.min(reste, front.energies[type]);
        front.energies[type] -= laisse;
        reste -= laisse;
      }
      echanger(etat, cote, place);
      camp.retraite = true;
      noter(etat, { sorte: 'retraite', camp: cote, place });
      arriverAuFront(etat, cote);
      return true;
    }
    case 'attaque': {
      const n = geste.n === 1 ? 1 : 0;
      const attaques = attaquesDe(etat, cote);
      if (!attaques[n] || !attaques[n].possible) return false;
      attaquer(etat, n);
      return true;
    }
    case 'fin':
      finirLeTour(etat);
      return true;
    default:
      return false;
  }
}

// ---------- L'adversaire ----------

/** Combien d'énergies il manque à une carte pour payer un coût, en supposant qu'elle reçoive les bonnes. */
function manque(fiche, c, cout) {
  const propres = Math.max(0, cout[0] - c.energies[fiche.type]);
  return propres + Math.max(0, cout[0] + cout[1] - total(c.energies) - propres);
}
/** Une énergie de ce type rapproche-t-elle cette carte de ce coût ? */
function aide(fiche, c, cout, type) {
  const propres = Math.max(0, cout[0] - c.energies[fiche.type]);
  const libres = Math.max(0, cout[0] + cout[1] - total(c.energies) - propres);
  return type === fiche.type ? propres + libres > 0 : libres > 0;
}

/** La meilleure attaque que la carte « a » pourrait lancer maintenant sur « d » : { n, degats, tue }, ou rien. */
function meilleureAttaque(etat, cote, a, d) {
  if (!a || !d || a.gel === 1) return null;
  let mieux = null;
  for (const n of [0, 1]) {
    const prevue = prevoir(etat, cote, a, n, d);
    if (!prevue.paye) continue;
    const tue = prevue.degats >= d.pv;
    if (!mieux || (tue && !mieux.tue) || (tue === mieux.tue && prevue.degats >= mieux.degats)) mieux = { n, degats: prevue.degats, tue };
  }
  return mieux;
}

/** Ce que la carte active adverse pourrait faire à « cible » à son prochain tour, avec une énergie de plus. */
function menace(etat, cote, cible) {
  const autre = etat.camps[1 - cote];
  if (!cible) return 0;
  let pire = 0;
  for (const d of autre.front ? [autre.front] : autre.banc.filter(Boolean)) {
    if (d.gel === 1) continue;
    const fiche = autre.fiches[d.ref];
    const copie = { ...d, energies: d.energies.slice() };
    copie.energies[autre.energies.includes(fiche.type) ? fiche.type : autre.energies[0]] += 1;
    const mieux = meilleureAttaque(etat, 1 - cote, copie, cible);
    if (mieux && mieux.degats > pire) pire = mieux.degats;
  }
  return pire;
}

/**
 * Le geste de l'adversaire simple (niveau 1), un seul à la fois : il pose ses jeux, se soigne, attache son énergie
 * là où elle sert, joue un soutien, se met à l'abri quand il est menacé, puis attaque. Il suit des règles, sans
 * rien essayer d'avance.
 */
function gesteSimple(etat) {
  const cote = aQui(etat);
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  const F = camp.fiches;
  const jeux = camp.main.map((ref, rang) => rang).filter((rang) => F[camp.main[rang]].sorte === 'jeu');
  const libre = camp.banc.indexOf(null);
  if (etat.phase === 'mise') {
    if (!camp.front) {
      // La carte active du départ : celle qui a le plus de vie. Un boss, lui, attend sur le banc qu'on vienne le chercher.
      const sansBoss = jeux.filter((rang) => !F[camp.main[rang]].boss);
      const choix = sansBoss.length > 0 ? sansBoss : jeux;
      let choisie = choix[0];
      for (const rang of choix) if (F[camp.main[rang]].pvMax > F[camp.main[choisie]].pvMax) choisie = rang;
      return { a: 'poser', main: choisie, place: 0 };
    }
    if (libre !== -1 && jeux.length > 0) return { a: 'poser', main: jeux[0], place: libre + 1 };
    return { a: 'commencer' };
  }
  const front = camp.front;
  const cible = autre.front;
  if (etat.attente) {
    // La carte qui entre : celle qui frappe le plus fort tout de suite ; à défaut, celle qui a le plus de vie.
    let choisie = -1;
    let note = -1;
    for (let place = 1; place <= REGLES.banc; place += 1) {
      const c = camp.banc[place - 1];
      if (!c) continue;
      const mieux = etat.attente.sorte === 'entrer' ? meilleureAttaque(etat, cote, c, cible) : null;
      const valeur = (mieux ? 1000 + mieux.degats * 10 : 0) + c.pv / 10;
      if (valeur > note) { note = valeur; choisie = place; }
    }
    return { a: etat.attente.sorte, place: choisie };
  }
  if (libre !== -1 && jeux.length > 0) return { a: 'poser', main: jeux[0], place: libre + 1 };
  // Une suite, quand le banc est plein : seulement si elle est au moins aussi rare que la carte qu'elle recouvre.
  for (const suite of suitesDe(etat, cote)) {
    if (F[camp.main[suite.main]].rarete >= F[combattantA(camp, suite.place).ref].rarete) return { a: 'suite', main: suite.main, place: suite.place };
  }
  const enMain = (id) => camp.main.findIndex((ref) => F[ref].sorte !== 'jeu' && F[ref].id === id);
  const jouable = (id, cibleDeLAction) => { const rang = enMain(id); return rang !== -1 && refusDUneAction(etat, cote, rang, cibleDeLAction) === '' ? rang : -1; };
  // Les objets.
  let rang = jouable('patch');
  if (rang !== -1 && (front.virus || front.gel === 1 || front.bloque)) return { a: 'action', main: rang };
  if (enMain('soin') !== -1) {
    let blessee = -1;
    let perdu = 19;
    for (let place = 0; place <= REGLES.banc; place += 1) {
      const c = combattantA(camp, place);
      if (c && c.pvMax - c.pv > perdu) { perdu = c.pvMax - c.pv; blessee = place; }
    }
    if (blessee !== -1) return { a: 'action', main: enMain('soin'), cible: blessee };
  }
  rang = jouable('catalogue');
  if (rang !== -1 && libre !== -1) return { a: 'action', main: rang };
  rang = jouable('bug');
  if (rang !== -1 && autre.main.length >= 6) return { a: 'action', main: rang };
  // L'énergie : à la carte active tant qu'elle en a besoin, sinon à la carte du banc la plus près de son coup spécial.
  if (camp.energie !== -1) {
    const type = camp.energie;
    let place = -1;
    if (front) {
      const f = F[front.ref];
      if (aide(f, front, front.depart ? [0, 0] : f.coup.cout, type) || aide(f, front, f.special.cout, type)) place = 0;
    }
    if (place === -1) {
      let moins = 99;
      for (let p = 1; p <= REGLES.banc; p += 1) {
        const c = camp.banc[p - 1];
        if (!c || !aide(F[c.ref], c, F[c.ref].special.cout, type)) continue;
        const reste = manque(F[c.ref], c, F[c.ref].special.cout);
        if (reste < moins) { moins = reste; place = p; }
      }
    }
    if (place === -1) place = front ? 0 : camp.banc.findIndex(Boolean) + 1;
    return { a: 'energie', place };
  }
  const mieux = meilleureAttaque(etat, cote, front, cible);
  const danger = front ? menace(etat, cote, front) : 0;
  // Les soutiens : le Code de triche s'il donne le K.-O., l'Alarme quand la carte active va tomber, sinon piocher.
  if (!camp.soutien) {
    rang = jouable('triche');
    if (rang !== -1 && mieux && !mieux.tue && mieux.degats + 10 >= cible.pv) return { a: 'action', main: rang };
    rang = jouable('alarme');
    if (rang !== -1 && front && danger >= front.pv && !(mieux && mieux.tue)) return { a: 'action', main: rang };
    rang = jouable('guide');
    if (rang !== -1 && camp.main.length <= REGLES.mainMax - 2) return { a: 'action', main: rang };
  }
  // La retraite : quand la carte active ne peut pas attaquer, ou qu'elle va tomber sans pouvoir mettre K.-O.
  if (front && !camp.retraite && camp.banc.some(Boolean)) {
    let voulue = -1;
    let note = 0;
    for (let place = 1; place <= REGLES.banc; place += 1) {
      const c = camp.banc[place - 1];
      if (!c) continue;
      const sienne = meilleureAttaque(etat, cote, c, cible);
      let valeur = 0;
      if (!mieux) valeur = sienne ? 1 + sienne.degats : 0;
      else if (!mieux.tue && danger >= front.pv) {
        const reste = c.pv - menace(etat, cote, c);
        valeur = reste > 0 ? reste + (sienne ? 100 : 0) : 0;
      }
      if (valeur > note) { note = valeur; voulue = place; }
    }
    if (voulue !== -1) {
      if (retraitePossible(etat, cote)) return { a: 'retraite', place: voulue };
      rang = jouable('raccourci');
      if (rang !== -1 && total(front.energies) >= F[front.ref].retraite - 1) return { a: 'action', main: rang };
    }
  }
  if (mieux && cible && attaquesDe(etat, cote)[mieux.n].possible) return { a: 'attaque', n: mieux.n };
  return { a: 'fin' };
}

// ---------- Un adversaire qui réfléchit ----------

/** Une copie d'un combat, pour essayer un plan sans rien changer au vrai. */
function copieDe(etat) {
  const copie = (c) => (c ? { ...c, energies: c.energies.slice(), sous: c.sous.slice() } : null);
  return {
    ...etat,
    attente: etat.attente ? { ...etat.attente } : null,
    evenements: [],
    muet: true,
    simule: true,
    camps: etat.camps.map((camp) => ({ ...camp, deck: camp.deck.slice(), main: camp.main.slice(), defausse: camp.defausse.slice(), front: copie(camp.front), banc: camp.banc.map(copie) })),
  };
}

function placeDe(camp, ref) {
  if (camp.front && camp.front.ref === ref) return 0;
  const rang = camp.banc.findIndex((c) => c && c.ref === ref);
  return rang === -1 ? -1 : rang + 1;
}
const rangEnMain = (camp, id) => camp.main.findIndex((ref) => camp.fiches[ref].sorte !== 'jeu' && camp.fiches[ref].id === id);

/** Ce que vaut une carte en jeu : les points qu'elle donnerait, sa vie, et les énergies qui lui servent. */
function valeurEnJeu(camp, c) {
  const fiche = camp.fiches[c.ref];
  return 260 * pointsDe(camp.fiches, c) + 2 * c.pv + 45 * Math.min(total(c.energies), fiche.special.cout[0] + fiche.special.cout[1]) + c.bouclier;
}

/**
 * Une note pour un combat, vu d'un camp, juste après son tour : les points marqués, les cartes en jeu, ce que
 * l'adversaire peut lui faire à son tour, et ce qu'il pourra faire ensuite.
 */
function noteDe(etat, cote) {
  if (etat.phase === 'fini') return etat.gagnant === cote ? 1000000 : -1000000;
  const moi = etat.camps[cote];
  const lui = etat.camps[1 - cote];
  let note = 4000 * (moi.points - lui.points) + 25 * (moi.main.length - lui.main.length);
  for (let place = 0; place <= REGLES.banc; place += 1) {
    const mienne = combattantA(moi, place);
    const sienne = combattantA(lui, place);
    if (mienne) note += valeurEnJeu(moi, mienne) + (place > 0 ? 60 : 0);
    if (sienne) note -= valeurEnJeu(lui, sienne) + (place > 0 ? 60 : 0);
  }
  const mien = moi.front;
  const sien = lui.front;
  if (mien) {
    const points = pointsDe(moi.fiches, mien);
    const danger = menace(etat, cote, mien);
    if (danger >= mien.pv) {
      note -= 2600 * points;
      if (lui.points + points >= REGLES.pointsPourGagner || !moi.banc.some(Boolean)) note -= 200000;
    } else note -= 3 * danger;
    if (mien.gel === 1) note -= 400;
    if (mien.virus) note -= 150;
    if (mien.bloque) note -= 120;
  }
  if (sien) {
    if (mien && mien.gel !== 1) {
      const fiche = moi.fiches[mien.ref];
      const copie = { ...mien, energies: mien.energies.slice() };
      copie.energies[moi.energies.includes(fiche.type) ? fiche.type : moi.energies[0]] += 1;
      const mieux = meilleureAttaque(etat, cote, copie, sien);
      if (mieux) note += mieux.tue ? 1200 * pointsDe(lui.fiches, sien) : 2 * mieux.degats;
    }
    if (sien.gel === 1) note += 500;
    if (sien.virus) note += 200;
    if (sien.peur) note += 120;
    if (sien.bloque) note += 150;
  }
  return note;
}

/**
 * Les plans d'un tour, une fois les cartes posées : à qui va l'énergie, qui prend la place active, un Transfert
 * ou non, quel soutien (le Code de triche, l'Alarme, ou le Projecteur sur une carte blessée du banc d'en face), et
 * quelle attaque. Un plan désigne ses propres cartes par leur numéro dans le deck.
 */
function plansDe(etat, cote) {
  const camp = etat.camps[cote];
  const enJeuIci = [camp.front].concat(camp.banc).filter(Boolean).map((c) => c.ref);
  const energies = camp.energie !== -1 && enJeuIci.length > 0 ? enJeuIci : [-1];
  const retraites = [-1].concat(camp.retraite || !camp.front ? [] : camp.banc.filter(Boolean).map((c) => c.ref));
  const soutiens = [{ id: '', cible: -1 }];
  if (!camp.soutien) {
    for (const id of ['triche', 'alarme']) if (rangEnMain(camp, id) !== -1) soutiens.push({ id, cible: -1 });
    const rang = rangEnMain(camp, 'projecteur');
    if (rang !== -1) for (let place = 1; place <= REGLES.banc; place += 1) if (refusDUneAction(etat, cote, rang, place) === '') soutiens.push({ id: 'projecteur', cible: place });
  }
  // Le Transfert : depuis la carte du banc qui a le plus d'énergies, ou pas du tout.
  const transferts = [-1];
  if (rangEnMain(camp, 'transfert') !== -1 && camp.front) {
    let donneuse = -1;
    let plus = 0;
    for (const c of camp.banc) if (c && total(c.energies) > plus) { plus = total(c.energies); donneuse = c.ref; }
    if (donneuse !== -1) transferts.push(donneuse);
  }
  const plans = [];
  for (const energie of energies) for (const retraite of retraites) for (const soutien of soutiens) for (const transfert of transferts) for (const attaque of [1, 0, -1]) plans.push({ energie, retraite, soutien: soutien.id, cible: soutien.cible, transfert, attaque });
  return plans;
}

/** Joue un plan jusqu'à la fin du tour (sur une copie). Rend faux si un de ses gestes n'est pas permis. */
function jouerUnPlan(etat, plan) {
  const cote = etat.camp;
  const camp = etat.camps[cote];
  if (camp.energie !== -1 && plan.energie !== -1 && !jouer(etat, { a: 'energie', place: placeDe(camp, plan.energie) })) return false;
  if (plan.retraite !== -1) {
    if (!retraitePossible(etat, cote) && !jouer(etat, { a: 'action', main: rangEnMain(camp, 'raccourci') })) return false;
    if (!jouer(etat, { a: 'retraite', place: placeDe(camp, plan.retraite) })) return false;
  }
  if (plan.transfert !== -1) {
    const place = placeDe(camp, plan.transfert);
    if (place < 1 || !jouer(etat, { a: 'action', main: rangEnMain(camp, 'transfert'), cible: place })) return false;
  }
  if (plan.soutien) {
    if (!jouer(etat, plan.cible === -1 ? { a: 'action', main: rangEnMain(camp, plan.soutien) } : { a: 'action', main: rangEnMain(camp, plan.soutien), cible: plan.cible })) return false;
    if (etat.attente && etat.attente.sorte === 'changer') {
      // L'adversaire choisira sa remplaçante : on suppose la plus solide.
      let place = -1;
      let vie = -1;
      etat.camps[1 - cote].banc.forEach((c, rang) => { if (c && c.pv > vie) { vie = c.pv; place = rang + 1; } });
      if (!jouer(etat, { a: 'changer', place })) return false;
    }
  }
  return jouer(etat, plan.attaque === -1 ? { a: 'fin' } : { a: 'attaque', n: plan.attaque });
}

/** Le premier geste d'un plan, dans l'ordre où jouerUnPlan le déroule. */
function premierGeste(etat, plan) {
  const cote = etat.camp;
  const camp = etat.camps[cote];
  if (camp.energie !== -1 && plan.energie !== -1) return { a: 'energie', place: placeDe(camp, plan.energie) };
  if (plan.retraite !== -1) return retraitePossible(etat, cote) ? { a: 'retraite', place: placeDe(camp, plan.retraite) } : { a: 'action', main: rangEnMain(camp, 'raccourci') };
  if (plan.transfert !== -1) return { a: 'action', main: rangEnMain(camp, 'transfert'), cible: placeDe(camp, plan.transfert) };
  if (plan.soutien) return plan.cible === -1 ? { a: 'action', main: rangEnMain(camp, plan.soutien) } : { a: 'action', main: rangEnMain(camp, plan.soutien), cible: plan.cible };
  return plan.attaque === -1 ? { a: 'fin' } : { a: 'attaque', n: plan.attaque };
}

/** Le meilleur plan du tour : { plan, note }, et le meilleur de ceux qui se passent de soutien. */
function meilleurPlan(etat, cote) {
  let mieux = null;
  let sansSoutien = null;
  for (const plan of plansDe(etat, cote)) {
    const essai = copieDe(etat);
    if (!jouerUnPlan(essai, plan)) continue;
    const note = noteDe(essai, cote);
    if (!mieux || note > mieux.note) mieux = { plan, note };
    if (plan.soutien === '' && (!sansSoutien || note > sansSoutien.note)) sansSoutien = { plan, note };
  }
  return { mieux, sansSoutien };
}

/** Pose les jeux de la main sur les places libres du banc, comme l'adversaire le ferait (sur une copie). */
function remplirLeBanc(etat, cote) {
  const camp = etat.camps[cote];
  for (let garde = 0; garde < REGLES.banc; garde += 1) {
    const libre = camp.banc.indexOf(null);
    if (libre === -1) return;
    let choisi = -1;
    camp.main.forEach((ref, rang) => {
      const fiche = camp.fiches[ref];
      if (fiche.sorte === 'jeu' && (choisi === -1 || fiche.special.degats > camp.fiches[camp.main[choisi]].special.degats)) choisi = rang;
    });
    if (choisi === -1 || !jouer(etat, { a: 'poser', main: choisi, place: libre + 1 })) return;
  }
}

/** Le seuil : une suite ne se pose pas pour presque rien. */
const GAIN_D_UNE_SUITE = 60;

/**
 * La meilleure suite à poser maintenant, ou rien. Pour chacune, on compare le tour avec elle au tour sans elle
 * (la carte posée sur le banc s'il reste une place, sinon gardée en main), le banc rempli dans les deux cas.
 */
function meilleureSuite(etat, cote) {
  const possibles = suitesDe(etat, cote);
  if (possibles.length === 0) return null;
  const apres = (essai) => {
    remplirLeBanc(essai, cote);
    const suite = essai.phase === 'tour' && !essai.attente && essai.camp === cote ? meilleurPlan(essai, cote).mieux : null;
    return suite ? suite.note : noteDe(essai, cote);
  };
  const sans = apres(copieDe(etat));
  let mieux = null;
  for (const geste of possibles) {
    const essai = copieDe(etat);
    if (!jouer(essai, { a: 'suite', main: geste.main, place: geste.place })) continue;
    const gain = apres(essai) - sans;
    if (gain > GAIN_D_UNE_SUITE && (!mieux || gain > mieux.gain)) mieux = { main: geste.main, place: geste.place, gain };
  }
  return mieux ? { a: 'suite', main: mieux.main, place: mieux.place } : null;
}

/**
 * Le geste de l'adversaire qui réfléchit (niveau 2), un seul à la fois. Il pose ses jeux et pioche d'abord ; puis
 * il essaie tous ses plans du tour sur une copie du combat et joue le premier geste du meilleur. Il ne regarde ni
 * l'ordre de son deck ni la main d'en face (seulement combien de cartes elle a).
 */
function gesteReflechi(etat) {
  const cote = aQui(etat);
  const camp = etat.camps[cote];
  const autre = etat.camps[1 - cote];
  const F = camp.fiches;
  const jeux = camp.main.map((ref, rang) => rang).filter((rang) => F[camp.main[rang]].sorte === 'jeu');
  const libre = camp.banc.indexOf(null);
  // Le jeu à poser d'abord : celui qui frappera le plus fort.
  const aPoser = () => {
    let choisi = jeux[0];
    for (const rang of jeux) if (F[camp.main[rang]].special.degats > F[camp.main[choisi]].special.degats) choisi = rang;
    return choisi;
  };
  if (etat.phase === 'mise') {
    if (!camp.front) {
      // La carte active du départ : solide, pas trop précieuse, et pas faible face aux énergies d'en face.
      let choisie = jeux[0];
      let mieux = -Infinity;
      for (const rang of jeux) {
        const fiche = F[camp.main[rang]];
        let note = fiche.pvMax - 70 * (fiche.points - 1) - (fiche.boss ? 1000 : 0);
        if (autre.energies.some((type) => bat(type, fiche.type))) note -= 30;
        if (['depart', 'bonus', 'effroi', 'esquive', 'fortifications'].includes(fiche.talent.id)) note += 20;
        if (!camp.energies.includes(fiche.type)) note -= 60;
        if (note > mieux) { mieux = note; choisie = rang; }
      }
      return { a: 'poser', main: choisie, place: 0 };
    }
    if (libre !== -1 && jeux.length > 0) return { a: 'poser', main: aPoser(), place: libre + 1 };
    return { a: 'commencer' };
  }
  if (etat.attente) {
    // La carte qui entre : on essaie chacune, et on regarde ce que donnerait le meilleur plan ensuite.
    let choisie = -1;
    let mieux = -Infinity;
    for (let place = 1; place <= REGLES.banc; place += 1) {
      if (!camp.banc[place - 1]) continue;
      const essai = copieDe(etat);
      if (!jouer(essai, { a: etat.attente.sorte, place })) continue;
      let note = noteDe(essai, cote);
      if (essai.phase === 'tour' && !essai.attente && essai.camp === cote) {
        const suite = meilleurPlan(essai, cote).mieux;
        if (suite) note = suite.note;
      }
      if (note > mieux) { mieux = note; choisie = place; }
    }
    return { a: etat.attente.sorte, place: choisie };
  }
  // Une suite d'abord, quand elle vaut mieux que de poser la carte sur le banc ou de la garder.
  const suite = meilleureSuite(etat, cote);
  if (suite) return suite;
  if (libre !== -1 && jeux.length > 0) return { a: 'poser', main: aPoser(), place: libre + 1 };
  const front = camp.front;
  const jouable = (id, cible) => { const rang = rangEnMain(camp, id); return rang !== -1 && refusDUneAction(etat, cote, rang, cible) === '' ? rang : -1; };
  let rang = jouable('patch');
  if (rang !== -1 && (front.virus || front.gel === 1 || front.bloque)) return { a: 'action', main: rang };
  if (rangEnMain(camp, 'soin') !== -1) {
    // La Trousse de soin : d'abord là où elle évite un K.-O., sinon sur la carte la plus abîmée.
    const danger = front ? menace(etat, cote, front) : 0;
    let blessee = -1;
    if (front && front.pvMax - front.pv >= 10 && danger >= front.pv && danger < front.pv + 20) blessee = 0;
    else {
      let perdu = 19;
      for (let place = 0; place <= REGLES.banc; place += 1) {
        const c = combattantA(camp, place);
        if (c && c.pvMax - c.pv > perdu) { perdu = c.pvMax - c.pv; blessee = place; }
      }
    }
    if (blessee !== -1) return { a: 'action', main: rangEnMain(camp, 'soin'), cible: blessee };
  }
  rang = jouable('catalogue');
  if (rang !== -1 && libre !== -1) return { a: 'action', main: rang };
  rang = jouable('memoire');
  if (rang !== -1) return { a: 'action', main: rang };
  rang = jouable('bug');
  if (rang !== -1 && autre.main.length >= 6) return { a: 'action', main: rang };
  const { mieux, sansSoutien } = meilleurPlan(etat, cote);
  if (!mieux) return { a: 'fin' };
  // Le Guide de jeu, tant que le Code de triche ou l'Alarme ne changent pas vraiment le tour.
  rang = jouable('guide');
  if (rang !== -1 && camp.main.length <= REGLES.mainMax - 2 && (mieux.plan.soutien === '' || !sansSoutien || mieux.note - sansSoutien.note < 800)) return { a: 'action', main: rang };
  // Un soutien ne se dépense pas pour presque rien.
  const choisi = mieux.plan.soutien !== '' && sansSoutien && mieux.note - sansSoutien.note < 300 ? sansSoutien : mieux;
  return premierGeste(etat, choisi.plan);
}

/**
 * Le geste de l'adversaire (ou d'un joueur automatique), un seul à la fois, selon le niveau de son camp.
 */
export function gesteDeLOrdi(etat) {
  return etat.niveaux[aQui(etat)] === 1 ? gesteSimple(etat) : gesteReflechi(etat);
}

// ---------- Rejouer un combat d'après ses gestes ----------

/**
 * Rejoue un combat d'après les gestes de la personne (ceux de l'adversaire se recalculent). C'est ce que fera le
 * service des comptes avant de compter une victoire. Rend { fini, gagne, refus, tours, points, concedes, gestes }.
 */
export function rejouerLeDuel(depart, gestes) {
  const etat = creerLeDuel({ ...depart, muet: true });
  let lus = 0;
  let garde = 0;
  while (etat.phase !== 'fini' && garde < 4000) {
    garde += 1;
    if (aQui(etat) === 1) { jouer(etat, gesteDeLOrdi(etat)); continue; }
    if (lus >= gestes.length) break;
    if (!jouer(etat, gestes[lus])) return { fini: false, gagne: false, refus: lus, tours: etat.camps[0].tours, points: etat.camps[0].points, concedes: etat.camps[1].points, gestes: lus };
    lus += 1;
  }
  return { fini: etat.phase === 'fini', gagne: etat.gagnant === 0, refus: -1, tours: etat.camps[0].tours, points: etat.camps[0].points, concedes: etat.camps[1].points, gestes: lus };
}
