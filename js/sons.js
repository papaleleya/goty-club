// GOTY Club : les petits sons du site.
// Presque aucun fichier son : chaque son est une courte suite de notes que le navigateur fabrique lui-même.
// Seule exception : les cartes à collectionner, dont l'ouverture d'un booster joue quelques sons enregistrés
// (voir jouerFichiers, plus bas, et SONS_ENREGISTRES dans js/sons-cartes.js).
// Le bouton de l'en-tête les coupe ou les remet, et ce choix est gardé d'une visite à l'autre.

/** Sous quel nom le réglage du son est gardé dans le navigateur. */
export const CLE_DU_SON = 'goty-club.son';

/** Le volume général, de 0 à 1. Les sons sont pensés pour rester discrets : baisse ce nombre s'ils gênent. */
const VOLUME = 1;

// Les notes utilisées, en hertz. Elles viennent toutes de la même gamme (do, mi, sol, la) :
// deux sons qui se chevauchent sonnent toujours juste ensemble.
const SOL3 = 196;
const DO4 = 261.63;
const MI4 = 329.63;
const DO5 = 523.25;
const MI5 = 659.25;
const SOL5 = 783.99;
const LA5 = 880;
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

/**
 * Les partitions, une par son. Une note s'écrit :
 * { f: sa hauteur en hertz, t: son départ en secondes, d: sa durée en secondes, v: son volume de 0 à 1,
 *   onde: son timbre ('sine' est rond, 'triangle' un peu plus boisé), vers: la hauteur où elle glisse, s'il y en a une }.
 */
export const PARTITIONS = {
  // Un bouton ordinaire : un petit « toc ».
  clic: [{ f: 740, vers: 520, t: 0, d: 0.06, v: 0.09, onde: 'triangle' }],

  // On passe à l'année suivante : deux notes qui montent. À l'année précédente : les mêmes, qui descendent.
  suivant: [
    { f: MI5, t: 0, d: 0.1, v: 0.08, onde: 'triangle' },
    { f: LA5, t: 0.07, d: 0.16, v: 0.08, onde: 'triangle' },
  ],
  precedent: [
    { f: LA5, t: 0, d: 0.1, v: 0.08, onde: 'triangle' },
    { f: MI5, t: 0.07, d: 0.16, v: 0.08, onde: 'triangle' },
  ],

  // « Et le gagnant est… » : un coup sourd, puis quatre clochettes qui montent, la dernière qui résonne.
  election: [
    { f: SOL3, vers: 98, t: 0, d: 0.16, v: 0.14, onde: 'sine' },
    ...clochette(DO6, 0, 0.3, 0.1),
    ...clochette(MI6, 0.07, 0.3, 0.1),
    ...clochette(SOL6, 0.14, 0.3, 0.1),
    ...clochette(DO7, 0.21, 0.7, 0.11),
  ],

  // Tournoi du GOAT, un duel est tranché : deux clochettes rapides.
  duel: [...clochette(MI6, 0, 0.12, 0.08), ...clochette(SOL6, 0.07, 0.3, 0.08)],

  // Tournoi du GOAT, un nouveau tour commence : trois notes qui montent.
  tour: [
    { f: DO5, t: 0, d: 0.12, v: 0.08, onde: 'triangle' },
    { f: MI5, t: 0.09, d: 0.12, v: 0.08, onde: 'triangle' },
    { f: SOL5, t: 0.18, d: 0.3, v: 0.08, onde: 'triangle' },
  ],

  // La liste est complète, ou le GOAT est sacré : une petite fanfare, un accord tenu, quelques étincelles tout en haut.
  complet: [
    { f: SOL3, vers: 98, t: 0, d: 0.16, v: 0.14, onde: 'sine' },
    ...clochette(DO5, 0, 0.22, 0.1),
    ...clochette(MI5, 0.12, 0.22, 0.1),
    ...clochette(SOL5, 0.24, 0.22, 0.1),
    ...clochette(DO6, 0.38, 1.1, 0.1),
    ...clochette(MI6, 0.38, 1.1, 0.08),
    ...clochette(SOL6, 0.38, 1.1, 0.08),
    { f: DO7, t: 0.8, d: 0.3, v: 0.04, onde: 'sine' },
    { f: MI7, t: 0.9, d: 0.3, v: 0.035, onde: 'sine' },
    { f: SOL7, t: 1, d: 0.5, v: 0.03, onde: 'sine' },
  ],

  // Le nom du jeu manque dans le formulaire : deux notes graves qui descendent, sans agressivité.
  erreur: [
    { f: MI4, t: 0, d: 0.12, v: 0.09, onde: 'triangle' },
    { f: DO4, t: 0.1, d: 0.2, v: 0.09, onde: 'triangle' },
  ],

  // La liste est copiée : deux clochettes rapides.
  copie: [...clochette(SOL5, 0, 0.12, 0.09), ...clochette(DO6, 0.08, 0.35, 0.09)],

  // On vient de remettre le son : deux notes pour l'entendre tout de suite.
  son: [...clochette(MI5, 0, 0.12, 0.08), ...clochette(DO6, 0.09, 0.3, 0.08)],
};

/** La durée d'un son, en secondes : la fin de sa dernière note. */
export function dureeDe(notes) {
  return Math.max(...notes.map((note) => note.t + note.d));
}

/** Une seconde de bruit blanc par contexte audio, fabriquée une fois : la matière des souffles et des froissements. */
const bruits = new WeakMap();

function bruitDe(contexte) {
  if (!bruits.has(contexte)) {
    const tampon = contexte.createBuffer(1, contexte.sampleRate, contexte.sampleRate);
    const echantillons = tampon.getChannelData(0);
    for (let i = 0; i < echantillons.length; i += 1) echantillons[i] = Math.random() * 2 - 1;
    bruits.set(contexte, tampon);
  }
  return bruits.get(contexte);
}

/**
 * Joue une partition dans un « contexte audio » du navigateur, à partir de l'instant « depart ».
 * Chaque note démarre presque d'un coup (8 millièmes de seconde) puis s'éteint en douceur, comme une clochette.
 *
 * Les sons des cartes à collectionner (js/sons-cartes.js) se servent de quelques réglages de plus, tous facultatifs :
 * - onde: 'bruit'   un souffle au lieu d'une note (la hauteur « f » ne compte plus) ; 'sawtooth' pour un timbre cuivré ;
 * - filtre          { type, f, vers, q } : ne laisse passer qu'une partie du son ('bandpass' autour de f, 'lowpass'
 *                   en dessous, 'highpass' au-dessus) ; « vers » fait glisser le filtre pendant la note ;
 * - attaque         le temps que la note met à atteindre son volume, en secondes ;
 * - relache         le temps qu'elle met à s'éteindre : avec lui, la note tient son volume puis s'éteint à la fin,
 *                   comme un souffle ou un cor, au lieu de s'éteindre tout de suite comme une clochette.
 */
export function jouerPartition(contexte, sortie, notes, depart) {
  for (const note of notes) {
    const debut = depart + note.t;
    const fin = debut + note.d;
    let source;
    if (note.onde === 'bruit') {
      source = contexte.createBufferSource();
      source.buffer = bruitDe(contexte);
      source.loop = true;
    } else {
      source = contexte.createOscillator();
      source.type = note.onde;
      source.frequency.setValueAtTime(note.f, debut);
      if (note.vers) source.frequency.exponentialRampToValueAtTime(note.vers, fin);
    }

    const volume = contexte.createGain();
    const attaque = Math.min(note.attaque || 0.008, note.d);
    // Le volume est à zéro dès maintenant, pas seulement à partir du début de la note : sinon un souffle peut
    // laisser passer un claquement, le temps d'un échantillon, avant que son volume ne soit réglé.
    volume.gain.value = 0.0001;
    volume.gain.setValueAtTime(0.0001, debut);
    volume.gain.linearRampToValueAtTime(note.v, debut + attaque);
    if (note.relache) volume.gain.setValueAtTime(note.v, Math.max(debut + attaque, fin - note.relache));
    volume.gain.exponentialRampToValueAtTime(0.0001, fin);

    let suite = source;
    if (note.filtre) {
      const filtre = contexte.createBiquadFilter();
      filtre.type = note.filtre.type;
      filtre.frequency.setValueAtTime(note.filtre.f, debut);
      if (note.filtre.vers) filtre.frequency.exponentialRampToValueAtTime(note.filtre.vers, fin);
      filtre.Q.value = note.filtre.q || 1;
      source.connect(filtre);
      suite = filtre;
    }
    suite.connect(volume);
    volume.connect(sortie);
    source.start(debut);
    source.stop(fin + 0.02);
  }
}

/**
 * Joue un son enregistré, déjà décodé (« tampon »), à partir de l'instant « depart ». « piste » :
 * { t: son départ en secondes, volume: sa force (1 : telle qu'elle est dans le fichier),
 *   vitesse: 1 pour sa hauteur d'origine (1,5 : plus haut, et plus court),
 *   debut, duree: pour n'en jouer qu'un morceau, en secondes du fichier,
 *   entree: le temps qu'il met à arriver, pour un morceau pris au milieu d'un son,
 *   coupe: la fréquence, en hertz, au-dessus de laquelle le son est adouci (ses aigus s'effacent),
 *   varie: de combien sa hauteur change au hasard d'une fois à l'autre (0,05 : de 5 % au plus), pour qu'un son
 *          qui revient souvent ne sonne pas comme une machine }.
 * Un morceau coupé avant la fin du fichier s'éteint en fondu, sans claquement.
 */
export function jouerEnregistrement(contexte, sortie, tampon, piste, depart) {
  const source = contexte.createBufferSource();
  source.buffer = tampon;
  const ecart = piste.varie > 0 ? 1 + (Math.random() * 2 - 1) * piste.varie : 1;
  const vitesse = (piste.vitesse > 0 ? piste.vitesse : 1) * ecart;
  source.playbackRate.value = vitesse;
  const force = piste.volume === undefined ? 1 : piste.volume;
  const debut = depart + (piste.t || 0);
  const entree = piste.entree > 0 ? piste.entree : 0;
  const volume = contexte.createGain();
  volume.gain.value = entree > 0 ? 0.0001 : force;
  volume.gain.setValueAtTime(entree > 0 ? 0.0001 : force, debut);
  if (entree > 0) volume.gain.linearRampToValueAtTime(force, debut + entree);
  let suite = source;
  if (piste.coupe > 0) {
    const filtre = contexte.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = piste.coupe;
    // Pour ce filtre, le navigateur compte « Q » en décibels : -3 donne la coupure la plus douce, sans bosse.
    filtre.Q.value = -3;
    source.connect(filtre);
    suite = filtre;
  }
  suite.connect(volume);
  volume.connect(sortie);
  if (piste.duree > 0) {
    const fin = debut + piste.duree / vitesse;
    const fondu = Math.min(0.15, piste.duree / vitesse / 3);
    volume.gain.setValueAtTime(force, Math.max(debut + entree, fin - fondu));
    volume.gain.linearRampToValueAtTime(0.0001, fin);
    source.start(debut, piste.debut || 0, piste.duree + 0.05);
  } else {
    source.start(debut, piste.debut || 0);
  }
}

/** Lit le réglage gardé dans le navigateur. Le son est allumé tant qu'on ne l'a pas coupé. */
export function lireLeReglage(stockage) {
  try {
    return !stockage || stockage.getItem(CLE_DU_SON) !== 'non';
  } catch {
    return true;
  }
}

/** Garde le réglage dans le navigateur. Renvoie false si le navigateur refuse. */
export function ecrireLeReglage(stockage, actif) {
  try {
    if (!stockage) return false;
    stockage.setItem(CLE_DU_SON, actif ? 'oui' : 'non');
    return true;
  } catch {
    return false;
  }
}

/** Prépare les sons du site. « stockage » est le stockage du navigateur, ou null s'il est indisponible. */
export function creerSons(stockage) {
  let actif = lireLeReglage(stockage);
  let contexte = null; // créé au premier son : les navigateurs n'autorisent le son qu'après un clic
  let sortie = null;
  let unSonPendantCeClic = false;

  function preparer() {
    if (contexte) return true;
    const Fabrique = window.AudioContext || window.webkitAudioContext;
    if (!Fabrique) return false;
    try {
      contexte = new Fabrique();
      sortie = contexte.createGain();
      sortie.gain.value = VOLUME;
      sortie.connect(contexte.destination);
      return true;
    } catch {
      contexte = null;
      return false;
    }
  }

  /** Joue un son par son nom (voir PARTITIONS). Ne fait rien si le son est coupé. */
  function jouer(nom) {
    jouerNotes(PARTITIONS[nom]);
  }

  /** Lance un son tout de suite si le navigateur est prêt à en jouer, sinon dès qu'il se réveille. */
  function quandLeSonEstPret(lancer) {
    if (contexte.state === 'running') {
      lancer();
      return;
    }
    // Le navigateur garde le son en veille jusqu'au premier clic. On le réveille ; s'il met trop de temps
    // (pas de clic, onglet en arrière-plan), on laisse tomber plutôt que de jouer le son en retard.
    const demande = Date.now();
    contexte.resume().then(
      () => {
        if (Date.now() - demande < 400) lancer();
      },
      () => {},
    );
  }

  /** Joue une suite de notes écrite ailleurs que dans PARTITIONS (les sons des cartes, par exemple). */
  function jouerNotes(notes) {
    unSonPendantCeClic = true;
    if (!actif || !Array.isArray(notes) || notes.length === 0 || !preparer()) return;
    quandLeSonEstPret(() => jouerPartition(contexte, sortie, notes, contexte.currentTime + 0.01));
  }

  const fichiers = new Map(); // adresse d'un fichier son → la promesse de son contenu décodé
  const tampons = new Map(); // adresse → son contenu décodé, une fois arrivé
  const demandes = new Set(); // les fichiers demandés d'avance pendant que le son était coupé : ils viendront s'il revient
  let decodeur = null; // de quoi décoder un fichier sans attendre un clic (voir moteurDeDecodage)

  /**
   * Le moteur qui décode les fichiers son. De préférence un moteur « hors ligne », qui ne joue rien : le navigateur
   * le laisse naître avant le premier clic, et les sons sont donc prêts quand on en a besoin. À défaut, le moteur
   * qui joue.
   */
  function moteurDeDecodage() {
    if (decodeur) return decodeur;
    const Fabrique = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (Fabrique) {
      try {
        decodeur = new Fabrique(1, 1, 44100);
        return decodeur;
      } catch {
        // Ce navigateur n'en veut pas : on se rabat sur le moteur qui joue.
      }
    }
    return preparer() ? contexte : null;
  }

  /** Va chercher un fichier son et le décode, une seule fois. Rend la promesse de son contenu, ou de null. */
  function chargerLeFichier(adresse) {
    if (!fichiers.has(adresse)) {
      const moteur = moteurDeDecodage();
      if (!moteur) return Promise.resolve(null);
      fichiers.set(
        adresse,
        fetch(adresse)
          .then((reponse) => (reponse.ok ? reponse.arrayBuffer() : Promise.reject(new Error('son absent'))))
          .then(
            (octets) =>
              new Promise((oui, non) => {
                // Un vieux Safari ne rend pas de promesse ici : on lui donne aussi les deux fonctions.
                const promesse = moteur.decodeAudioData(octets, oui, non);
                if (promesse && typeof promesse.then === 'function') promesse.then(oui, non);
              }),
          )
          .then((tampon) => {
            tampons.set(adresse, tampon);
            return tampon;
          })
          .catch(() => {
            fichiers.delete(adresse);
            return null;
          }),
      );
    }
    return fichiers.get(adresse);
  }

  /**
   * Joue des sons enregistrés, ensemble : [{ fichier: son adresse, t, volume, vitesse, debut, duree, entree,
   * coupe, varie }] (voir jouerEnregistrement). Rend true si c'est fait, ou si le son est coupé. Rend false si
   * l'un des fichiers n'est pas encore arrivé (il part alors se charger) : à celui qui appelle de jouer autre
   * chose en attendant. Une liste vide veut dire « ce moment se passe de son » : rien ne joue, c'est voulu, et
   * le petit « toc » du bouton se tait aussi.
   */
  function jouerFichiers(pistes) {
    if (!Array.isArray(pistes)) return false;
    unSonPendantCeClic = true;
    if (pistes.length === 0 || !actif) return true;
    if (!preparer()) return false;
    const prets = pistes.map((piste) => tampons.get(piste.fichier));
    if (prets.some((tampon) => !tampon)) {
      for (const piste of pistes) chargerLeFichier(piste.fichier);
      return false;
    }
    quandLeSonEstPret(() => {
      const depart = contexte.currentTime + 0.01;
      pistes.forEach((piste, rang) => jouerEnregistrement(contexte, sortie, prets[rang], piste, depart));
    });
    return true;
  }

  return {
    jouer,
    jouerNotes,
    jouerFichiers,
    /**
     * Va chercher d'avance des fichiers son : ils seront prêts quand on voudra les jouer. Si le son est coupé,
     * rien ne vient : les fichiers sont seulement retenus, et viendront si la personne remet le son.
     */
    chargerDesFichiers(adresses) {
      for (const adresse of adresses) {
        if (actif) chargerLeFichier(adresse);
        else demandes.add(adresse);
      }
    },
    estActif: () => actif,

    /** Coupe le son, ou le remet. Renvoie le nouvel état. */
    basculer() {
      actif = !actif;
      ecrireLeReglage(stockage, actif);
      if (actif) {
        jouer('son');
        for (const adresse of demandes) chargerLeFichier(adresse);
        demandes.clear();
      }
      return actif;
    },

    /** À appeler au tout début de chaque clic sur la page. */
    debutDeClic() {
      unSonPendantCeClic = false;
    },

    /** À appeler à la toute fin d'un clic sur un bouton : le petit « toc », sauf si ce clic a déjà son propre son. */
    toc() {
      if (!unSonPendantCeClic) jouer('clic');
    },
  };
}
