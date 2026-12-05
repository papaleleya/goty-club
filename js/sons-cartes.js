// GOTY Club : les sons des cartes à collectionner.
// Deux familles. Les sons enregistrés (SONS_ENREGISTRES, plus bas) : ce qu'on entend quand un booster s'ouvre,
// quelques bruitages doux, peu nombreux. Et les sons fabriqués (SONS_DES_CARTES, AMBIANCES) : des suites de
// notes et de souffles que le navigateur fabrique lui-même, comme les autres sons du site (js/sons.js) ; ils ne
// servent plus qu'en secours, et pour l'ambiance d'une ouverture spéciale.
// Rien n'est repris d'un jeu : ni voix, ni bruitage, ni mélodie.
// Une note s'écrit comme dans js/sons.js, avec en plus les réglages décrits au-dessus de jouerPartition
// (onde 'bruit' ou 'sawtooth', filtre, attaque, relache).

const SOL2 = 98;
const RE3 = 146.83;
const LA3 = 220;
const DO4 = 261.63;
const MI4 = 329.63;
const SOL4 = 392;
const DO5 = 523.25;
const MI5 = 659.25;
const SOL5 = 783.99;
const DO6 = 1046.5;
const MI6 = 1318.51;
const SOL6 = 1567.98;
const DO7 = 2093;
const MI7 = 2637.02;
const SOL7 = 3135.96;

/** Une note de clochette : la note, plus la même une octave au-dessus, en sourdine, pour le brillant. */
function clochette(f, t, d, v) {
  return [
    { f, t, d, v, onde: 'sine' },
    { f: f * 2, t, d: d * 0.6, v: v * 0.25, onde: 'sine' },
  ];
}

/** Une note de cuivre : deux voix à peine désaccordées, adoucies par un filtre qui s'ouvre. */
function cuivre(f, t, d, v) {
  const filtre = { type: 'lowpass', f: f * 2.5, vers: f * 5, q: 0.8 };
  return [
    { f, t, d, v, onde: 'sawtooth', attaque: 0.04, relache: Math.min(0.25, d / 2), filtre },
    { f: f * 1.004, t, d, v: v * 0.7, onde: 'sawtooth', attaque: 0.04, relache: Math.min(0.25, d / 2), filtre },
  ];
}

/** Un coup sourd : une note grave qui tombe, et un souffle bref par-dessus. */
function coup(t, v, d = 0.34) {
  return [
    { f: 96, vers: 42, t, d, v, onde: 'sine' },
    { t, d: d * 0.7, v: v * 0.55, onde: 'bruit', filtre: { type: 'lowpass', f: 1300, vers: 260, q: 0.7 } },
  ];
}

/** Les sons de l'ouverture d'un booster, dans l'ordre où on les entend. */
export const SONS_DES_CARTES = {
  // Le booster tremble avant de s'ouvrir : un grondement et un souffle qui montent.
  charge: [
    { f: 70, vers: 150, t: 0, d: 0.55, v: 0.12, onde: 'sine', attaque: 0.3, relache: 0.1 },
    { t: 0, d: 0.55, v: 0.04, onde: 'bruit', attaque: 0.45, relache: 0.05, filtre: { type: 'bandpass', f: 500, vers: 3000, q: 1.2 } },
  ],

  // Le sachet se déchire : un froissement sec, deux craquements, un petit choc.
  dechirure: [
    { t: 0, d: 0.28, v: 0.09, onde: 'bruit', attaque: 0.02, filtre: { type: 'bandpass', f: 1400, vers: 3800, q: 0.8 } },
    { t: 0.05, d: 0.05, v: 0.05, onde: 'bruit', attaque: 0.012, filtre: { type: 'highpass', f: 3000 } },
    { t: 0.14, d: 0.05, v: 0.045, onde: 'bruit', attaque: 0.012, filtre: { type: 'highpass', f: 3500 } },
    { f: 180, vers: 70, t: 0, d: 0.2, v: 0.1, onde: 'sine' },
  ],

  // Les cartes sortent du sachet : cinq petits souffles, de plus en plus aigus.
  sortie: [0, 1, 2, 3, 4].map((rang) => ({
    t: rang * 0.08,
    d: 0.09,
    v: 0.14,
    onde: 'bruit',
    attaque: 0.02,
    filtre: { type: 'bandpass', f: 1800 + rang * 300, vers: 3200 + rang * 300, q: 1.5 },
  })),

  // Une carte se retourne : un souffle court.
  retourne: [{ t: 0, d: 0.14, v: 0.2, onde: 'bruit', attaque: 0.05, filtre: { type: 'bandpass', f: 700, vers: 2600, q: 1.2 } }],

  // Ce qu'on entend quand une carte se découvre, d'après sa rareté : de plus en plus de notes, de plus en plus haut.
  r: [{ f: SOL5, t: 0, d: 0.14, v: 0.07, onde: 'triangle' }],
  rr: [
    { f: SOL5, t: 0, d: 0.12, v: 0.07, onde: 'triangle' },
    { f: DO6, t: 0.07, d: 0.18, v: 0.07, onde: 'triangle' },
  ],
  sr: [...clochette(DO6, 0, 0.16, 0.08), ...clochette(MI6, 0.08, 0.32, 0.08)],
  ssr: [...clochette(DO6, 0, 0.2, 0.09), ...clochette(MI6, 0.07, 0.2, 0.09), ...clochette(SOL6, 0.14, 0.2, 0.09), ...clochette(DO7, 0.21, 0.6, 0.1)],
  ur: [
    ...coup(0, 0.15),
    { f: DO5, t: 0, d: 1, v: 0.06, onde: 'triangle', attaque: 0.02, relache: 0.6 },
    { f: MI5, t: 0, d: 1, v: 0.05, onde: 'triangle', attaque: 0.02, relache: 0.6 },
    { f: SOL5, t: 0, d: 1, v: 0.05, onde: 'triangle', attaque: 0.02, relache: 0.6 },
    ...clochette(DO6, 0.08, 0.25, 0.08),
    ...clochette(MI6, 0.16, 0.25, 0.08),
    ...clochette(SOL6, 0.24, 0.25, 0.08),
    ...clochette(DO7, 0.32, 0.8, 0.09),
    { f: MI7, t: 0.6, d: 0.4, v: 0.03, onde: 'sine' },
  ],

  // Avant qu'une belle carte se retourne, la lueur monte d'une couleur à la suivante : une note par palier, de
  // plus en plus haute (voir monterEnCouleur dans js/ouverture.js).
  palier1: clochette(SOL5, 0, 0.12, 0.05),
  palier2: clochette(DO6, 0, 0.12, 0.055),
  palier3: clochette(MI6, 0, 0.14, 0.06),
  palier4: clochette(SOL6, 0, 0.16, 0.065),

  // Une UR s'envole et fait le tour de l'écran : un sifflement qui monte, et un souffle à chacun de ses passages.
  envol: [
    { f: 196, vers: 784, t: 0, d: 1.35, v: 0.05, onde: 'triangle', attaque: 0.3, relache: 0.15 },
    ...[0, 0.34, 0.68, 1.02].map((t, rang) => ({
      t,
      d: 0.32,
      v: 0.07,
      onde: 'bruit',
      attaque: 0.12,
      relache: 0.16,
      filtre: { type: 'bandpass', f: 600 + rang * 250, vers: 2600 + rang * 500, q: 1.4 },
    })),
  ],

  // Une LR, avant qu'elle se retourne : un grondement, un souffle qui monte, des coups qui se rapprochent.
  montee: [
    { f: 55, t: 0, d: 1.35, v: 0.13, onde: 'sine', attaque: 0.9, relache: 0.1 },
    { t: 0, d: 1.35, v: 0.07, onde: 'bruit', attaque: 1.2, relache: 0.05, filtre: { type: 'bandpass', f: 300, vers: 5000, q: 2 } },
    ...[0, 0.38, 0.68, 0.9, 1.06, 1.18, 1.27].flatMap((t, rang) => [{ f: 110, vers: 60, t, d: 0.12, v: 0.06 + rang * 0.012, onde: 'sine' }]),
  ],

  // Une LR, quand elle se retourne : un grand coup, une fanfare de cuivres, des clochettes par-dessus.
  lr: [
    ...coup(0, 0.2, 0.5),
    ...cuivre(DO4, 0, 0.2, 0.05),
    ...cuivre(DO4, 0.2, 0.12, 0.05),
    ...cuivre(SOL4, 0.34, 0.26, 0.05),
    ...cuivre(DO5, 0.62, 1.3, 0.05),
    ...cuivre(MI4, 0.62, 1.3, 0.035),
    ...cuivre(SOL4, 0.62, 1.3, 0.035),
    ...clochette(DO6, 0.62, 0.3, 0.07),
    ...clochette(MI6, 0.72, 0.3, 0.07),
    ...clochette(SOL6, 0.82, 0.3, 0.07),
    ...clochette(DO7, 0.92, 1.1, 0.08),
    { f: MI7, t: 1.3, d: 0.3, v: 0.03, onde: 'sine' },
    { f: SOL7, t: 1.42, d: 0.5, v: 0.025, onde: 'sine' },
  ],

  // Les doublons sont revendus : des gemmes qui tintent.
  gemmes: [...clochette(MI6, 0, 0.1, 0.07), ...clochette(SOL6, 0.06, 0.1, 0.07), ...clochette(DO7, 0.12, 0.1, 0.07), ...clochette(MI7, 0.18, 0.4, 0.06)],
};

/**
 * Les sons enregistrés d'un tirage : pour chaque son de la scène, les fichiers à jouer à la place du son fabriqué.
 * Une liste vide veut dire que ce moment se passe de son.
 *
 * La règle : peu de sons, doux, pas d'aigus, parce qu'on ouvre beaucoup de boosters à la suite. On n'entend donc
 * que le sachet qui s'ouvre, la carte qui se retourne (tout bas), un son à partir d'une SSR (un koto, puis un
 * gong pour une UR, un « ta-daa » pour une LR), et les gemmes. Tout le reste se tait.
 *
 * Une piste : { fichier, volume, duree, coupe, varie } (voir jouerEnregistrement dans js/sons.js). Les volumes sont
 * réglés sur la force perçue de chaque son, au niveau des autres sons du site ou en dessous : ne les monte pas
 * au jugé. « coupe » adoucit un son qui gardait de l'aigu ; « varie » change un peu la hauteur d'un son qui
 * revient souvent, pour qu'il ne sonne pas comme une machine.
 *
 * Les fichiers sont dans le dossier « sons ». Ce sont des bruitages de 効果音ラボ (soundeffect-lab.info), dont
 * les conditions permettent de s'en servir dans un jeu. Ils ne sont pas à reprendre ici : va les chercher là-bas.
 */
export const SONS_ENREGISTRES = {
  charge: [],
  dechirure: [{ fichier: 'sons/takarabako.mp3', volume: 0.44, coupe: 1800, varie: 0.03 }],
  sortie: [],
  retourne: [{ fichier: 'sons/peta.mp3', volume: 0.14, varie: 0.05 }],
  r: [],
  rr: [],
  sr: [],
  ssr: [{ fichier: 'sons/koto.mp3', volume: 0.22, duree: 1.4 }],
  ur: [{ fichier: 'sons/tera-kane.mp3', volume: 0.39 }],
  palier1: [],
  palier2: [],
  palier3: [],
  palier4: [],
  envol: [],
  montee: [],
  lr: [{ fichier: 'sons/jajaan.mp3', volume: 0.71, coupe: 2200 }],
  gemmes: [{ fichier: 'sons/papa.mp3', volume: 0.15 }],
};

/** Les pistes enregistrées d'un son des cartes ; null s'il n'en a pas (on joue alors le son fabriqué). */
export const sonEnregistre = (nom) => SONS_ENREGISTRES[nom] || null;

/** Les adresses des fichiers son, sans doublon : à faire venir d'avance, pour qu'ils soient prêts au premier clic. */
export const FICHIERS_DES_SONS = [...new Set(Object.values(SONS_ENREGISTRES).flatMap((pistes) => pistes.map((piste) => piste.fichier)))];

/**
 * Joue un son des cartes hors de la scène d'ouverture (les gemmes qu'on gagne ou qu'on dépense) : le son
 * enregistré s'il y en a un, et rien s'il n'est pas encore arrivé ; sinon le son fabriqué.
 */
export function jouerUnSonDesCartes(sons, nom) {
  const pistes = sonEnregistre(nom);
  if (pistes && typeof sons.jouerFichiers === 'function') sons.jouerFichiers(pistes);
  else sons.jouerNotes(SONS_DES_CARTES[nom]);
}

/**
 * Les ouvertures spéciales : une ambiance sonore à part pour quelques LR, jouée à la place de la
 * fanfare. Ce sont des ambiances, pas des reprises : rien ne vient du jeu lui-même.
 */
export const AMBIANCES = {
  // Le grand nord : un vent glacé, trois coups de tonnerre, un cor grave qui tient sa note.
  nordique: [
    { t: 0, d: 3.4, v: 0.05, onde: 'bruit', attaque: 0.5, relache: 1.4, filtre: { type: 'bandpass', f: 520, vers: 1100, q: 3 } },
    { t: 0.3, d: 2.8, v: 0.03, onde: 'bruit', attaque: 0.8, relache: 1.2, filtre: { type: 'bandpass', f: 1700, vers: 900, q: 5 } },
    ...coup(0.2, 0.17),
    { f: SOL2, t: 0.2, d: 0.3, v: 0.06, onde: 'sawtooth', attaque: 0.02, relache: 0.2, filtre: { type: 'bandpass', f: 380, q: 5 } },
    ...coup(0.58, 0.17),
    { f: SOL2, t: 0.58, d: 0.3, v: 0.06, onde: 'sawtooth', attaque: 0.02, relache: 0.2, filtre: { type: 'bandpass', f: 520, q: 5 } },
    ...coup(0.96, 0.22, 0.9),
    { f: SOL2, t: 0.96, d: 0.7, v: 0.07, onde: 'sawtooth', attaque: 0.02, relache: 0.5, filtre: { type: 'bandpass', f: 820, vers: 500, q: 4 } },
    { f: 73.42, t: 1.6, d: 1.9, v: 0.1, onde: 'sine', attaque: 0.3, relache: 0.9 },
    { f: RE3, t: 1.6, d: 1.9, v: 0.06, onde: 'sawtooth', attaque: 0.25, relache: 0.9, filtre: { type: 'lowpass', f: 500, vers: 900, q: 1 } },
    { f: LA3, t: 2, d: 1.5, v: 0.045, onde: 'sawtooth', attaque: 0.3, relache: 0.8, filtre: { type: 'lowpass', f: 600, vers: 1000, q: 1 } },
  ],
};

/** Les instants des trois coups de tonnerre de l'ambiance « nordique », en secondes : l'écran tremble avec eux. */
export const COUPS_NORDIQUES = [0.2, 0.58, 0.96];

/** Quelle ambiance pour quelle carte : l'id du jeu, puis le nom de son ambiance dans AMBIANCES. */
export const AMBIANCE_DES_CARTES = {
  '2011-1': 'nordique', // The Elder Scrolls V: Skyrim
};
