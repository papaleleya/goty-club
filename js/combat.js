// Goaty Games : les combats (hors maquette). La logique pure : elle ne touche ni à la page, ni au réseau.
//
// Depuis le 6 décembre 2026, on joue avec ses cartes contre l'ordinateur, au tour par tour : trois de ses cartes
// contre trois cartes adverses. À son tour, chaque carte attaque, se protège, ou lâche son coup spécial, qui se
// charge d'un cran à chaque action ; puis les cartes adverses répondent. Chaque carte a un type, tiré du genre de
// son jeu (Force, Vitesse, Esprit), et les types se battent en rond. Des cartes de la même année ou du même
// studio se donnent un bonus quand elles sont dans la même équipe : ce sont les « liens ».
//
// L'aventure : un chapitre par année du site, cinq combats par chapitre, et le jeu de l'année pour boss.
//
// C'est le navigateur qui joue le combat. À la victoire, il envoie au service des comptes son équipe et la suite
// de ses actions, et le service rejoue le combat pour vérifier avant de rien donner (le point 18 de
// outils/comptes.sql). Ce fichier et la base doivent donc compter pareil, au point près : tout est en nombres
// entiers, et rien n'est laissé au hasard. Si une règle change ici, elle change aussi là-bas.

// ---------- Les types ----------

export const FORCE = 0;
export const VITESSE = 1;
export const ESPRIT = 2;

/**
 * Les trois types, dans l'ordre de leur numéro. « genres » : les catégories du site qui donnent ce type (voir
 * js/categories.js). « special » : le nom de son coup spécial ; « effet » : ce qu'il fait, en une phrase.
 * La Vitesse bat la Force, la Force bat l'Esprit, l'Esprit bat la Vitesse.
 */
export const TYPES = [
  { id: 'force', nom: 'Force', genres: ['fps', 'combat', 'action-aventure', 'horreur'], special: 'Frappe lourde', effet: 'Un très gros coup sur une carte.' },
  { id: 'vitesse', nom: 'Vitesse', genres: ['plateforme', 'course', 'sport', 'musique'], special: 'Rafale', effet: 'Un coup sur toutes les cartes adverses.' },
  { id: 'esprit', nom: 'Esprit', genres: ['rpg', 'strategie', 'reflexion', 'simulation'], special: 'Court-circuit', effet: 'Un gros coup, qui vide le coup spécial de la carte touchée.' },
];

/** Quand un jeu a autant de genres d'un type que d'un autre : le type le moins répandu d'abord. */
const DEPARTAGE = [VITESSE, FORCE, ESPRIT];

/**
 * Le type d'un jeu, d'après ses catégories (une liste d'identifiants, voir data/categories.json) : celui qui a le
 * plus de ses genres. Un jeu sans genre a quand même un type : Esprit pour un jeu indé (ce sont surtout des
 * récits), Force pour un jeu tiré d'un anime ou un monde ouvert, Vitesse pour les autres (des jeux de fête et de
 * petits jeux d'arcade).
 */
export function typeDUnJeu(categoriesDuJeu) {
  const liste = Array.isArray(categoriesDuJeu) ? categoriesDuJeu : [];
  const voix = TYPES.map((type) => liste.filter((categorie) => type.genres.includes(categorie)).length);
  const plus = Math.max(...voix);
  if (plus > 0) return DEPARTAGE.find((type) => voix[type] === plus);
  if (liste.includes('inde')) return ESPRIT;
  if (liste.includes('anime') || liste.includes('monde-ouvert')) return FORCE;
  return VITESSE;
}

/** Ce que vaut un coup d'un type sur un autre, en pour cent : 150 s'il le bat, 70 s'il est battu par lui, 100 sinon. */
export function avantage(attaquant, defenseur, regles = REGLES_DU_COMBAT) {
  if ((attaquant - defenseur + 3) % 3 === 1) return regles.fort;
  if ((defenseur - attaquant + 3) % 3 === 1) return regles.faible;
  return 100;
}

// ---------- Les règles ----------

/**
 * Tous les nombres d'un combat. Le service des comptes reçoit les mêmes (voir reglesDesCombats) :
 * - vie, attaque : d'après la rareté de la carte, de R à LR ;
 * - fort, faible : ce que vaut un coup selon les types, en pour cent ; garde : ce qu'une carte protégée reçoit ;
 * - jauge : le nombre de crans du coup spécial ; speciaux : ce que vaut le coup spécial de chaque type, en pour cent ;
 * - lienDAnnee : le bonus d'attaque, en pour cent, d'une carte selon le nombre de cartes de son année dans l'équipe
 *   (elle comprise) ; lienDeStudio : le bonus de vie, de la même façon, pour le studio ;
 * - boss : la vie d'un boss, en pour cent de celle de sa rareté ;
 * - toursMax : au-delà, le combat est perdu ; tours, toursDuBoss : pour l'objectif « vite ».
 */
export const REGLES_DU_COMBAT = {
  vie: [600, 700, 850, 1000, 1200, 1500],
  attaque: [110, 130, 160, 190, 230, 290],
  fort: 150,
  faible: 70,
  garde: 50,
  jauge: 3,
  speciaux: [250, 110, 150],
  lienDAnnee: [0, 0, 10, 20],
  lienDeStudio: [0, 0, 10, 20],
  boss: 220,
  toursMax: 30,
  tours: 6,
  toursDuBoss: 9,
};

/** Le nombre de cartes d'une équipe. Le moteur, l'écran et le service comptent tous sur trois. */
export const EQUIPE = 3;

/** Les trois objectifs d'un combat : chacun vaut une étoile. Leur valeur est leur place dans le masque. */
export const OBJECTIF_GAGNER = 1;
export const OBJECTIF_SANS_PERTE = 2;
export const OBJECTIF_VITE = 4;

const entierEntre = (valeur, min, max) => {
  const nombre = Math.floor(Number(valeur));
  return Number.isFinite(nombre) ? Math.min(Math.max(nombre, min), max) : min;
};
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const estUneCarte = (id) => typeof id === 'string' && /^(?:19|20)[0-9]{2}-[1-9][0-9]{0,2}$/.test(id);

// ---------- Les deux camps ----------

/**
 * Les liens d'une équipe : ce que ses cartes ont en commun. « cartes » : [{ id, rarete, type, annee, studio }], où
 * « studio » est un numéro (0 : un studio qu'aucune autre carte du site ne partage). Rend une liste de liens,
 * { sorte: 'annee' | 'studio', valeur, rangs, bonus } : « valeur » est l'année ou le numéro du studio, « rangs »
 * les places des cartes liées dans l'équipe, « bonus » ce qu'elles y gagnent, en pour cent (de l'attaque pour une
 * année, de la vie pour un studio).
 */
export function liensDe(cartes, regles = REGLES_DU_COMBAT) {
  const liens = [];
  for (const [sorte, bonus] of [['annee', regles.lienDAnnee], ['studio', regles.lienDeStudio]]) {
    const vus = new Set();
    cartes.forEach((carte) => {
      const valeur = carte[sorte];
      if (!valeur || vus.has(valeur)) return;
      vus.add(valeur);
      const rangs = cartes.map((autre, rang) => (autre[sorte] === valeur ? rang : -1)).filter((rang) => rang >= 0);
      const gain = bonus[Math.min(rangs.length, bonus.length - 1)] || 0;
      if (gain > 0) liens.push({ sorte, valeur, rangs, bonus: gain });
    });
  }
  return liens;
}

/** Le bonus d'une carte de l'équipe pour une sorte de lien, en pour cent (0 sans lien). */
function bonusDe(liens, sorte, rang) {
  const lien = liens.find((un) => un.sorte === sorte && un.rangs.includes(rang));
  return lien ? lien.bonus : 0;
}

/**
 * L'équipe de la personne, prête à combattre : [{ id, type, vieMax, attaque, depart, boss }], avec ses liens
 * comptés. « depart » : où en est son coup spécial au début (0).
 */
export function equipeAuCombat(cartes, regles = REGLES_DU_COMBAT) {
  const liens = liensDe(cartes, regles);
  return cartes.map((carte, rang) => ({
    id: carte.id,
    type: carte.type,
    vieMax: Math.floor((regles.vie[carte.rarete] * (100 + bonusDe(liens, 'studio', rang))) / 100),
    attaque: Math.floor((regles.attaque[carte.rarete] * (100 + bonusDe(liens, 'annee', rang))) / 100),
    depart: 0,
    boss: false,
  }));
}

/**
 * Les cartes adverses d'un combat, prêtes à combattre. « combat » : { ennemis, force, boss } (voir aventureDe) ;
 * « force » : leur vie et leur attaque, en pour cent de celles de leur rareté ; « boss » : la première carte est
 * un boss, qui a bien plus de vie. Leur coup spécial ne part pas du même cran : il n'arrive pas pour toutes au
 * même tour. Elles n'ont pas de liens.
 */
export function ennemisAuCombat(combat, connaitre, regles = REGLES_DU_COMBAT) {
  return combat.ennemis.map((id, rang) => {
    const carte = connaitre(id);
    const boss = combat.boss === true && rang === 0;
    const vie = Math.floor((regles.vie[carte.rarete] * combat.force) / 100);
    return {
      id,
      type: carte.type,
      vieMax: boss ? Math.floor((vie * regles.boss) / 100) : vie,
      attaque: Math.floor((regles.attaque[carte.rarete] * combat.force) / 100),
      depart: boss ? 0 : rang % regles.jauge,
      boss,
    };
  });
}

// ---------- Le combat ----------

const vivant = (qui) => qui.vie > 0;
const prochainVivant = (camp, apres) => camp.findIndex((qui, rang) => rang > apres && vivant(qui));

/**
 * Le début d'un combat : l'état que « jouer » fait avancer. « siens », « autres » : les deux camps (voir
 * equipeAuCombat et ennemisAuCombat). L'état : { tour, actif, siens, autres, issue, actions }, où « actif » est la
 * place de la carte qui doit jouer, « issue » vaut '' (le combat continue), 'gagne' ou 'perdu', et « actions » est
 * la suite des actions jouées, telle que le service la relit : deux signes par action, sa sorte (« a » : attaquer,
 * « p » : se protéger, « s » : coup spécial) et la place de sa cible.
 */
export function debutDuCombat(siens, autres) {
  const camp = (cartes) => cartes.map((carte) => ({ id: carte.id, type: carte.type, vieMax: carte.vieMax, vie: carte.vieMax, attaque: carte.attaque, jauge: carte.depart || 0, garde: false, boss: carte.boss === true }));
  return { tour: 1, actif: 0, siens: camp(siens), autres: camp(autres), issue: '', actions: '' };
}

/**
 * La carte que vise une carte adverse : celle sur qui son coup vaut le plus, d'après les types ; entre deux, celle
 * qui a le moins de vie ; entre deux encore, la plus à gauche. -1 s'il n'y a plus personne à viser.
 */
export function cibleDUnAdversaire(etat, rang, regles = REGLES_DU_COMBAT) {
  const adversaire = etat.autres[rang];
  let choisie = -1;
  let meilleur = 0;
  etat.siens.forEach((carte, place) => {
    if (!vivant(carte)) return;
    const coup = avantage(adversaire.type, carte.type, regles);
    if (choisie < 0 || coup > meilleur || (coup === meilleur && carte.vie < etat.siens[choisie].vie)) {
      choisie = place;
      meilleur = coup;
    }
  });
  return choisie;
}

/**
 * Ce que chaque carte adverse fera à son tour, tant que rien ne change : [{ rang, special, cible }], pour celles
 * qui sont encore debout. « cible » vaut -1 quand le coup touche toute l'équipe (la Rafale).
 */
export function intentionsDe(etat, regles = REGLES_DU_COMBAT) {
  const intentions = [];
  etat.autres.forEach((adversaire, rang) => {
    if (!vivant(adversaire)) return;
    const special = adversaire.jauge >= regles.jauge;
    intentions.push({ rang, special, cible: special && adversaire.type === VITESSE ? -1 : cibleDUnAdversaire(etat, rang, regles) });
  });
  return intentions;
}

/** Ce qu'un coup enlève : au moins un point. « coef » : ce que vaut le coup, en pour cent (100 pour une attaque). */
export function degatsDe(attaquant, cible, coef, regles = REGLES_DU_COMBAT) {
  const brut = Math.floor((attaquant.attaque * avantage(attaquant.type, cible.type, regles) * coef * (cible.garde ? regles.garde : 100)) / 1000000);
  return Math.max(1, brut);
}

/**
 * Ce que la carte qui doit jouer peut faire : { attaquer, proteger, special, viser }. « attaquer » : les places des
 * cartes adverses qu'elle peut frapper ; « special » : vrai si son coup spécial est prêt ; « viser » : vrai s'il
 * lui faut une cible (la Rafale n'en a pas). Null si le combat est fini.
 */
export function actionsPossibles(etat, regles = REGLES_DU_COMBAT) {
  if (etat.issue !== '') return null;
  const moi = etat.siens[etat.actif];
  return {
    attaquer: etat.autres.map((qui, rang) => (vivant(qui) ? rang : -1)).filter((rang) => rang >= 0),
    proteger: true,
    special: moi.jauge >= regles.jauge,
    viser: moi.type !== VITESSE,
  };
}

/**
 * Joue l'action de la carte dont c'est le tour, puis, quand toutes ses cartes ont joué, la réponse des cartes
 * adverses. « sorte » : 'a' (attaquer la carte adverse à la place « cible »), 'p' (se protéger : elle recevra
 * deux fois moins jusqu'à son prochain tour), 's' (son coup spécial, s'il est prêt, sur « cible » s'il en vise une).
 * Rend { etat, faits } : le nouvel état, et ce qui s'est passé, dans l'ordre, pour que l'écran le montre :
 * - { sorte: 'coup', camp, de, vers, degats, effet, garde, ko, special } : une carte du camp « camp » ('siens' ou
 *   'autres') à la place « de » frappe la carte d'en face à la place « vers » ; « effet » vaut 1 (coup fort),
 *   -1 (peu efficace) ou 0 ;
 * - { sorte: 'garde', de } : une de ses cartes se protège ;
 * - { sorte: 'vide', camp, vers } : le coup spécial de la carte touchée est vidé ;
 * - { sorte: 'tour', numero } : un nouveau tour commence ; { sorte: 'fin', issue } : le combat est fini.
 * Rend null si l'action n'est pas permise : l'état n'a pas changé.
 */
export function jouer(etat, sorte, cible = 0, regles = REGLES_DU_COMBAT) {
  if (etat.issue !== '' || !['a', 'p', 's'].includes(sorte)) return null;
  const place = entierEntre(cible, 0, EQUIPE - 1);
  if (place !== Number(cible)) return null;
  const apres = { ...etat, siens: etat.siens.map((carte) => ({ ...carte })), autres: etat.autres.map((carte) => ({ ...carte })) };
  const moi = apres.siens[apres.actif];
  const faits = [];
  const pret = moi.jauge >= regles.jauge;
  const vise = sorte === 'a' || (sorte === 's' && moi.type !== VITESSE);
  if (sorte === 's' && !pret) return null;
  if (vise && !vivant(apres.autres[place])) return null;

  /** Un coup d'une carte sur une carte d'en face. */
  const frapper = (camp, de, vers, coef, special) => {
    const attaquant = camp === 'siens' ? apres.siens[de] : apres.autres[de];
    const touchee = camp === 'siens' ? apres.autres[vers] : apres.siens[vers];
    const degats = degatsDe(attaquant, touchee, coef, regles);
    const coup = avantage(attaquant.type, touchee.type, regles);
    touchee.vie = Math.max(0, touchee.vie - degats);
    faits.push({ sorte: 'coup', camp, de, vers, degats, effet: coup > 100 ? 1 : coup < 100 ? -1 : 0, garde: touchee.garde, ko: touchee.vie === 0, special });
    return touchee;
  };
  /** Le coup spécial d'une carte, selon son type. « vers » : sa cible, s'il en vise une. */
  const lacher = (camp, de, vers) => {
    const lanceur = camp === 'siens' ? apres.siens[de] : apres.autres[de];
    const enFace = camp === 'siens' ? apres.autres : apres.siens;
    const coef = regles.speciaux[lanceur.type];
    if (lanceur.type === VITESSE) {
      enFace.forEach((qui, rang) => {
        if (vivant(qui)) frapper(camp, de, rang, coef, true);
      });
    } else {
      const touchee = frapper(camp, de, vers, coef, true);
      // Le Court-circuit vide le coup spécial de la carte touchée, sauf si elle se protège.
      if (lanceur.type === ESPRIT && vivant(touchee) && !touchee.garde && touchee.jauge > 0) {
        touchee.jauge = 0;
        faits.push({ sorte: 'vide', camp, vers });
      }
    }
    lanceur.jauge = 0;
  };

  if (sorte === 'p') {
    moi.garde = true;
    moi.jauge = Math.min(regles.jauge, moi.jauge + 1);
    faits.push({ sorte: 'garde', de: apres.actif });
  } else if (sorte === 's') {
    lacher('siens', apres.actif, place);
  } else {
    frapper('siens', apres.actif, place, 100, false);
    moi.jauge = Math.min(regles.jauge, moi.jauge + 1);
  }
  apres.actions = etat.actions + sorte + (vise ? place : 0);

  if (!apres.autres.some(vivant)) {
    apres.issue = 'gagne';
    faits.push({ sorte: 'fin', issue: 'gagne' });
    return { etat: apres, faits };
  }
  const suivant = prochainVivant(apres.siens, apres.actif);
  if (suivant >= 0) {
    apres.actif = suivant;
    return { etat: apres, faits };
  }

  // Toutes ses cartes ont joué : les cartes adverses répondent, de gauche à droite.
  for (let rang = 0; rang < apres.autres.length && apres.issue === ''; rang += 1) {
    const adversaire = apres.autres[rang];
    if (!vivant(adversaire)) continue;
    const visee = cibleDUnAdversaire(apres, rang, regles);
    if (adversaire.jauge >= regles.jauge) lacher('autres', rang, visee);
    else {
      frapper('autres', rang, visee, 100, false);
      adversaire.jauge = Math.min(regles.jauge, adversaire.jauge + 1);
    }
    if (!apres.siens.some(vivant)) apres.issue = 'perdu';
  }
  for (const carte of apres.siens) carte.garde = false;
  if (apres.issue === '') {
    apres.tour += 1;
    if (apres.tour > regles.toursMax) apres.issue = 'perdu';
  }
  if (apres.issue !== '') {
    faits.push({ sorte: 'fin', issue: apres.issue });
    return { etat: apres, faits };
  }
  apres.actif = apres.siens.findIndex(vivant);
  faits.push({ sorte: 'tour', numero: apres.tour });
  return { etat: apres, faits };
}

/**
 * Les objectifs atteints par un combat gagné, en un masque (voir OBJECTIF_GAGNER) : gagner ; gagner sans qu'une
 * de ses cartes soit hors combat ; gagner en peu de tours (« boss » : c'était un combat de boss, qui en laisse plus).
 */
export function objectifsAtteints(etat, boss = false, regles = REGLES_DU_COMBAT) {
  if (etat.issue !== 'gagne') return 0;
  let masque = OBJECTIF_GAGNER;
  if (etat.siens.every(vivant)) masque |= OBJECTIF_SANS_PERTE;
  if (etat.tour <= (boss ? regles.toursDuBoss : regles.tours)) masque |= OBJECTIF_VITE;
  return masque;
}

/** Le nombre d'étoiles d'un masque d'objectifs : une par objectif atteint. */
export function etoilesDe(masque) {
  const m = entierEntre(masque, 0, 7);
  return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
}

/** La forme d'une suite d'actions : deux signes par action, quatre-vingt-dix actions au plus (trente tours). */
const FORME_DES_ACTIONS = /^(?:[aps][0-2]){1,90}$/;

/**
 * Rejoue un combat d'après la suite de ses actions, comme le fait le service des comptes : { issue, tours,
 * objectifs }. « issue » : 'gagne', 'perdu', 'inacheve' (la suite s'arrête avant la fin du combat) ou 'invalide'
 * (elle n'a pas la bonne forme, une action n'est pas permise, ou il reste des actions après la fin).
 */
export function rejouerLeCombat(siens, autres, actions, boss = false, regles = REGLES_DU_COMBAT) {
  const rate = { issue: 'invalide', tours: 0, objectifs: 0 };
  if (typeof actions !== 'string' || !FORME_DES_ACTIONS.test(actions) || actions.length > 2 * EQUIPE * regles.toursMax) return rate;
  let etat = debutDuCombat(siens, autres);
  for (let rang = 0; rang < actions.length; rang += 2) {
    if (etat.issue !== '') return rate;
    const suite = jouer(etat, actions[rang], Number(actions[rang + 1]), regles);
    if (!suite) return rate;
    etat = suite.etat;
  }
  if (etat.issue === '') return { issue: 'inacheve', tours: etat.tour, objectifs: 0 };
  return { issue: etat.issue, tours: etat.tour, objectifs: objectifsAtteints(etat, boss, regles) };
}

// ---------- Ce que le site sait de chaque carte pour le combat ----------

const nomDeStudio = (studio) => String(studio || '').trim().toLowerCase();

/**
 * Pour chaque carte de la série (voir creerLaSerie dans js/cartes.js), ce qu'il faut pour combattre : une Map
 * id → { id, rarete, type, annee, studio }. « categories » : le contenu de data/categories.json. « studio » est
 * un numéro : le même pour deux cartes du même studio, 0 pour un studio qu'aucune autre carte ne partage. Les
 * studios sont numérotés du plus fourni au moins fourni, puis par leur nom : la numérotation ne dépend que des
 * cartes du site.
 */
export function traitsDeCombat(serie, categories = null) {
  const nombre = new Map();
  for (const carte of serie.cartes) {
    const nom = nomDeStudio(carte.studio);
    if (nom !== '') nombre.set(nom, (nombre.get(nom) || 0) + 1);
  }
  const partages = Array.from(nombre.entries())
    .filter(([, combien]) => combien >= 2)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const numero = new Map(partages.map(([nom], rang) => [nom, rang + 1]));
  const traits = new Map();
  for (const carte of serie.cartes) {
    traits.set(carte.id, {
      id: carte.id,
      rarete: carte.rarete,
      type: typeDUnJeu(categories ? categories[carte.id] : null),
      annee: Number(carte.annee),
      studio: numero.get(nomDeStudio(carte.studio)) || 0,
    });
  }
  return traits;
}

// ---------- L'aventure ----------

/** Le nombre de combats d'un chapitre : quatre combats, puis le boss. */
export const COMBATS_PAR_CHAPITRE = 5;

/**
 * Les réglages de l'aventure :
 * - forces : la force des cartes adverses du premier et du dernier chapitre, en pour cent ; elle monte d'un
 *   chapitre à l'autre, et de « pas » à chaque combat d'un chapitre ;
 * - gemmes : ce que rapporte la première victoire de chaque combat d'un chapitre, du premier au boss ;
 * - objectif, objectifDuBoss : ce que rapporte chacune des deux autres étoiles d'un combat, la première fois ;
 * - chapitre : ce que rapportent toutes les étoiles d'un chapitre, une fois.
 */
export const REGLES_DE_L_AVENTURE = {
  forces: [50, 100],
  pas: 3,
  gemmes: [20, 30, 40, 60, 150],
  objectif: 10,
  objectifDuBoss: 25,
  chapitre: 70,
};

/** L'identifiant d'un combat de l'aventure : l'année de son chapitre et sa place, de 1 à 5 (« 2007-5 » : le boss de 2007). */
export const idDuCombat = (annee, place) => `${annee}-${place}`;

/**
 * L'aventure, d'après les cartes du site : un chapitre par année, dans l'ordre, [{ annee, combats }], et pour
 * chaque combat { id, ennemis, force, boss, gemmes }. Les cartes adverses d'un chapitre sont des nommés de son
 * année : le boss est le premier nommé (le jeu de l'année), avec à ses côtés les deux cartes les plus rares ; les
 * quatre autres combats prennent trois cartes de plus en plus rares, de types différents quand c'est possible.
 * Rien n'est tiré au sort : les mêmes cartes donnent la même aventure, ici comme dans le service.
 */
export function aventureDe(serie, traits, reglages = REGLES_DE_L_AVENTURE) {
  const parAnnee = new Map();
  for (const carte of serie.cartes) {
    if (!carte.nomme) continue;
    if (!parAnnee.has(carte.annee)) parAnnee.set(carte.annee, []);
    parAnnee.get(carte.annee).push(carte);
  }
  const annees = Array.from(parAnnee.keys()).sort((a, b) => Number(a) - Number(b));
  // Une année qui n'aurait pas de quoi remplir ses cinq combats n'a pas de chapitre.
  const jouables = annees.filter((annee) => parAnnee.get(annee).filter((carte) => carte.rarete < parAnnee.get(annee)[0].rarete).length >= COMBATS_PAR_CHAPITRE * EQUIPE);
  const [debut, fin] = reglages.forces;
  return jouables.map((annee, rang) => {
    const nommes = parAnnee.get(annee);
    const place = new Map(nommes.map((carte, ordre) => [carte.id, ordre]));
    const [boss, ...autres] = nommes;
    // Du moins rare au plus rare ; à rareté égale, le moins en vue d'abord : les plus belles cartes arrivent à la fin.
    // Les autres cartes de la rareté du boss (une année a parfois plusieurs LR) ne combattent pas ici : d'une année
    // à l'autre, un boss a ainsi toujours deux cartes un peu moins rares que lui à ses côtés.
    const montee = autres.filter((carte) => carte.rarete < boss.rarete).sort((a, b) => a.rarete - b.rarete || place.get(b.id) - place.get(a.id));
    const lieutenants = montee.splice(montee.length - 2, 2).reverse();
    const tranche = Math.floor(montee.length / (COMBATS_PAR_CHAPITRE - 1));
    const base = jouables.length > 1 ? debut + Math.round(((fin - debut) * rang) / (jouables.length - 1)) : debut;
    const combats = [];
    for (let numero = 0; numero < COMBATS_PAR_CHAPITRE - 1; numero += 1) {
      // Les cartes de cette tranche, la plus belle d'abord.
      const lot = montee.slice(numero * tranche, numero === COMBATS_PAR_CHAPITRE - 2 ? montee.length : (numero + 1) * tranche).reverse();
      const choisies = [];
      for (let tour = 0; tour < TYPES.length && choisies.length < EQUIPE; tour += 1) {
        const type = (rang + numero + tour) % TYPES.length;
        const une = lot.find((carte) => traits.get(carte.id).type === type && !choisies.includes(carte));
        if (une) choisies.push(une);
      }
      for (const carte of lot) if (choisies.length < EQUIPE && !choisies.includes(carte)) choisies.push(carte);
      combats.push({ id: idDuCombat(annee, numero + 1), ennemis: choisies.map((carte) => carte.id), force: base + numero * reglages.pas, boss: false, gemmes: reglages.gemmes[numero] });
    }
    combats.push({
      id: idDuCombat(annee, COMBATS_PAR_CHAPITRE),
      ennemis: [boss.id, ...lieutenants.map((carte) => carte.id)],
      force: base + (COMBATS_PAR_CHAPITRE - 1) * reglages.pas,
      boss: true,
      gemmes: reglages.gemmes[COMBATS_PAR_CHAPITRE - 1],
    });
    return { annee: Number(annee), combats };
  });
}

/** Le combat d'avant, dans l'ordre de l'aventure : il faut l'avoir gagné pour ouvrir celui-ci. Null pour le premier. */
export function combatDAvant(aventure, id) {
  let avant = null;
  for (const chapitre of aventure) {
    for (const combat of chapitre.combats) {
      if (combat.id === id) return avant;
      avant = combat;
    }
  }
  return null;
}

/** Retrouve un combat de l'aventure par son identifiant : { chapitre, combat, place }, ou null. */
export function trouverLeCombat(aventure, id) {
  for (const chapitre of aventure) {
    const place = chapitre.combats.findIndex((combat) => combat.id === id);
    if (place >= 0) return { chapitre, combat: chapitre.combats[place], place };
  }
  return null;
}

/**
 * Où en est la personne dans l'aventure. « victoires » : pour chaque combat gagné, le masque de ses objectifs
 * atteints ({ "1995-1": 7 }). Rend { chapitres, prochain, etoiles, sur } :
 * - chapitres : pour chacun { annee, ouvert, fini, etoiles, sur, combats }, et pour chaque combat { ...combat,
 *   ouvert, gagne, objectifs, etoiles } ;
 * - prochain : le premier combat ouvert qui n'est pas encore gagné (null si tout est gagné) ;
 * - etoiles, sur : ses étoiles, et le nombre d'étoiles de l'aventure.
 * Un combat est ouvert quand celui d'avant est gagné ; le premier l'est toujours.
 */
export function etatDeLAventure(aventure, victoires = {}) {
  let ouvert = true;
  let prochain = null;
  let total = 0;
  const chapitres = aventure.map((chapitre) => {
    const combats = chapitre.combats.map((combat) => {
      const objectifs = entierEntre(estUnObjet(victoires) ? victoires[combat.id] : 0, 0, 7);
      const gagne = (objectifs & OBJECTIF_GAGNER) === OBJECTIF_GAGNER;
      const ligne = { ...combat, ouvert, gagne, objectifs: gagne ? objectifs : 0, etoiles: gagne ? etoilesDe(objectifs) : 0 };
      if (ouvert && !gagne && !prochain) prochain = ligne;
      ouvert = ouvert && gagne;
      return ligne;
    });
    const etoiles = combats.reduce((somme, combat) => somme + combat.etoiles, 0);
    total += etoiles;
    return { annee: chapitre.annee, ouvert: combats[0].ouvert, fini: combats.every((combat) => combat.gagne), etoiles, sur: combats.length * 3, combats };
  });
  return { chapitres, prochain, etoiles: total, sur: aventure.length * COMBATS_PAR_CHAPITRE * 3 };
}

/**
 * Ce qu'une victoire rapporte en gemmes, d'après ce qu'on avait déjà : la première victoire du combat, chacune
 * de ses deux autres étoiles la première fois, et toutes les étoiles de son chapitre, une fois. « avant » : les
 * victoires d'avant ce combat ({ id: masque }) ; « objectifs » : le masque de cette victoire. Rend { gemmes,
 * masque, chapitre } : ce qu'elle rapporte, le masque du combat après elle, et vrai si elle vient de compléter
 * les étoiles du chapitre. C'est le calcul du service (terminer_un_combat).
 */
export function gainDUneVictoire(aventure, avant, id, objectifs, reglages = REGLES_DE_L_AVENTURE) {
  const trouve = trouverLeCombat(aventure, id);
  if (!trouve || (objectifs & OBJECTIF_GAGNER) === 0) return { gemmes: 0, masque: 0, chapitre: false };
  const ancien = entierEntre(avant[id], 0, 7);
  const masque = ancien | entierEntre(objectifs, 0, 7);
  const neufs = masque & ~ancien;
  let gemmes = 0;
  if (neufs & OBJECTIF_GAGNER) gemmes += trouve.combat.gemmes;
  const parEtoile = trouve.combat.boss ? reglages.objectifDuBoss : reglages.objectif;
  if (neufs & OBJECTIF_SANS_PERTE) gemmes += parEtoile;
  if (neufs & OBJECTIF_VITE) gemmes += parEtoile;
  const pleines = (victoires) => trouve.chapitre.combats.every((combat) => entierEntre(victoires[combat.id], 0, 7) === 7);
  const chapitre = !pleines(avant) && pleines({ ...avant, [id]: masque });
  if (chapitre) gemmes += reglages.chapitre;
  return { gemmes, masque, chapitre };
}

// ---------- Pour le service des comptes ----------

/** Change de numéro quand la forme des règles données au service change (voir reglesDesCombats). */
export const VERSION_DES_COMBATS = 1;

const SIGNES_DES_TYPES = 'fve';
const SANS_CARTE = '-';
/** Un studio tient en deux signes, en base 36 : « 00 » pour aucun, 1 295 studios partagés au plus. */
const STUDIOS_MAX = 36 * 36 - 1;

/**
 * Tout ce que le service doit savoir pour rejouer un combat comme le site (voir gestion.regler_les_combats dans
 * outils/comptes.sql) : les nombres d'un combat, ceux de l'aventure, ses combats, et pour chaque carte son type et
 * son studio, une ligne de signes par année comme le catalogue des cartes (voir reglesPourLeService dans
 * js/cartes.js) : un signe par carte pour le type (« f », « v », « e », un tiret pour un numéro sans carte), deux
 * pour le studio (son numéro en base 36). La rareté d'une carte, elle, est dans le catalogue que le service a déjà.
 * C'est « npm run service » qui en fait le texte à installer (outils/combats-du-service.sql).
 */
export function reglesDesCombats(serie, categories, regles = REGLES_DU_COMBAT, reglages = REGLES_DE_L_AVENTURE) {
  const traits = traitsDeCombat(serie, categories);
  const types = new Map();
  const studios = new Map();
  for (const carte of serie.cartes) {
    const trouve = /^((?:19|20)[0-9]{2})-([1-9][0-9]{0,2})$/.exec(carte.id);
    if (!trouve) throw new Error(`La carte « ${carte.id} » n'a pas un identifiant que le service connaît.`);
    const trait = traits.get(carte.id);
    if (trait.studio > STUDIOS_MAX) throw new Error('Trop de studios partagés pour les écrire en deux signes.');
    const place = Number(trouve[2]) - 1;
    if (!types.has(trouve[1])) {
      types.set(trouve[1], []);
      studios.set(trouve[1], []);
    }
    types.get(trouve[1])[place] = SIGNES_DES_TYPES[trait.type];
    studios.get(trouve[1])[place] = trait.studio.toString(36).padStart(2, '0');
  }
  const ligne = (signes, vide) => Array.from(signes, (signe) => signe || vide).join('');
  const parAnnee = (source, vide) => Object.fromEntries(Array.from(source.keys()).sort().map((annee) => [annee, ligne(source.get(annee), vide)]));
  return {
    version: VERSION_DES_COMBATS,
    vie: regles.vie.slice(),
    attaque: regles.attaque.slice(),
    fort: regles.fort,
    faible: regles.faible,
    garde: regles.garde,
    jauge: regles.jauge,
    speciaux: regles.speciaux.slice(),
    lienDAnnee: regles.lienDAnnee.slice(),
    lienDeStudio: regles.lienDeStudio.slice(),
    boss: regles.boss,
    toursMax: regles.toursMax,
    tours: regles.tours,
    toursDuBoss: regles.toursDuBoss,
    objectif: reglages.objectif,
    objectifDuBoss: reglages.objectifDuBoss,
    chapitre: reglages.chapitre,
    types: parAnnee(types, SANS_CARTE),
    studios: parAnnee(studios, '00'),
    combats: aventureDe(serie, traits, reglages).flatMap((chapitre) => chapitre.combats.map((combat) => ({ id: combat.id, ennemis: combat.ennemis.slice(), force: combat.force, boss: combat.boss, gemmes: combat.gemmes }))),
  };
}

/**
 * Relit des règles données au service, pour rejouer comme lui : { regles, traits, aventure }, où « regles » sont
 * les nombres d'un combat, « reglages » ceux de l'aventure, « traits » range par carte son type et son studio
 * ({ type, studio }), et « aventure » ses chapitres. Le faux service des tests passe par ici.
 */
export function combatsDesRegles(donnees) {
  const traits = new Map();
  for (const annee of Object.keys(donnees.types).sort()) {
    Array.from(donnees.types[annee]).forEach((signe, place) => {
      if (signe === SANS_CARTE) return;
      const studio = parseInt(donnees.studios[annee].slice(place * 2, place * 2 + 2), 36);
      traits.set(`${annee}-${place + 1}`, { type: SIGNES_DES_TYPES.indexOf(signe), studio: Number.isFinite(studio) ? studio : 0 });
    });
  }
  const chapitres = new Map();
  for (const combat of donnees.combats) {
    const annee = Number(combat.id.split('-')[0]);
    if (!chapitres.has(annee)) chapitres.set(annee, { annee, combats: [] });
    chapitres.get(annee).combats.push({ id: combat.id, ennemis: combat.ennemis.slice(), force: combat.force, boss: combat.boss === true, gemmes: combat.gemmes });
  }
  const { vie, attaque, fort, faible, garde, jauge, speciaux, lienDAnnee, lienDeStudio, boss, toursMax, tours, toursDuBoss } = donnees;
  return {
    regles: { vie, attaque, fort, faible, garde, jauge, speciaux, lienDAnnee, lienDeStudio, boss, toursMax, tours, toursDuBoss },
    reglages: { objectif: donnees.objectif, objectifDuBoss: donnees.objectifDuBoss, chapitre: donnees.chapitre },
    traits,
    aventure: Array.from(chapitres.values()).sort((a, b) => a.annee - b.annee),
  };
}

/**
 * Relit ce que le service rend de l'aventure d'une personne (voir mon_aventure dans outils/comptes.sql) :
 * { regles, victoires, equipe }, où « regles » est la marque des règles installées, « victoires » le masque des
 * objectifs de chaque combat gagné, et « equipe » les cartes de sa dernière victoire. Null si ce n'en est pas une.
 * On ne fait pas plus confiance à cette réponse qu'à une sauvegarde : ce qui est illisible est oublié.
 */
export function aventureLue(donnees) {
  if (!estUnObjet(donnees) || !estUnObjet(donnees.victoires)) return null;
  const victoires = {};
  for (const [id, masque] of Object.entries(donnees.victoires)) {
    const lu = entierEntre(masque, 0, 7);
    if (/^(?:19|20)[0-9]{2}-[1-5]$/.test(id) && (lu & OBJECTIF_GAGNER) === OBJECTIF_GAGNER) victoires[id] = lu;
  }
  const equipe = [];
  for (const id of Array.isArray(donnees.equipe) ? donnees.equipe : []) if (estUneCarte(id) && !equipe.includes(id) && equipe.length < EQUIPE) equipe.push(id);
  return { regles: typeof donnees.regles === 'string' ? donnees.regles : '', victoires, equipe: equipe.length === EQUIPE ? equipe : [] };
}

/**
 * Relit la réponse du service à une victoire envoyée (voir terminer_un_combat) : { etat, refus, objectifs, gemmes,
 * chapitre, aventure, total }. « etat » : 'gagne' (la victoire est comptée) ou 'refus' ; « refus » : pourquoi
 * ('ferme' : le combat n'est pas ouvert ; 'equipe' : une carte n'est pas à elle ; 'rejoue' : le combat rejoué
 * n'est pas gagné ; 'inconnu' : ce combat n'existe pas) ; « gemmes » : ce que la victoire rapporte ; « total » :
 * ses gemmes après elle ; « chapitre » : vrai si elle complète les étoiles du chapitre.
 */
export function victoireLue(donnees) {
  if (!estUnObjet(donnees)) return null;
  const aventure = aventureLue(donnees.aventure);
  if (donnees.etat !== 'gagne') return { etat: 'refus', refus: typeof donnees.refus === 'string' && donnees.refus !== '' ? donnees.refus : 'rejoue', objectifs: 0, gemmes: 0, chapitre: false, aventure, total: null };
  return {
    etat: 'gagne',
    refus: '',
    objectifs: entierEntre(donnees.objectifs, 0, 7),
    gemmes: entierEntre(donnees.gemmes, 0, 1000000),
    chapitre: donnees.chapitre === true,
    aventure,
    total: Number.isFinite(Number(donnees.total)) ? entierEntre(donnees.total, 0, Number.MAX_SAFE_INTEGER) : null,
  };
}

// ---------- L'équipe ----------

/**
 * Ce que vaut une équipe face à un combat, en un nombre : pour la conseiller, pas pour jouer. Chaque carte compte
 * pour sa vie et son attaque (liens compris), pesées par ce que valent ses coups sur les cartes adverses et ce
 * que valent les leurs sur elle.
 */
function valeurDUneEquipe(cartes, adverses, regles) {
  const prete = equipeAuCombat(cartes, regles);
  let total = 0;
  prete.forEach((carte) => {
    let donne = 0;
    let recoit = 0;
    for (const adverse of adverses) {
      donne += avantage(carte.type, adverse.type, regles);
      recoit += avantage(adverse.type, carte.type, regles);
    }
    // Sans carte en face, un coup vaut cent pour cent dans les deux sens.
    const nombre = adverses.length;
    const frappe = nombre > 0 ? donne / nombre : 100;
    const encaisse = nombre > 0 ? recoit / nombre : 100;
    // Une carte a cinq à six fois plus de vie que d'attaque : on les ramène au même poids.
    total += carte.attaque * frappe + (carte.vieMax / 5.5) * (10000 / encaisse);
  });
  return total;
}

/**
 * L'équipe conseillée pour un combat, parmi les cartes qu'on a : trois cartes ([traits]), ou une liste plus courte
 * si on en a moins de trois. « possedees » : les traits de ses cartes (voir traitsDeCombat) ; « adverses » : ceux
 * des cartes d'en face (une liste vide : pas de combat en vue). On essaie toutes les équipes de ses vingt-quatre
 * cartes les plus rares, et on garde celle qui vaut le plus (voir valeurDUneEquipe).
 */
export function equipeConseillee(possedees, adverses = [], regles = REGLES_DU_COMBAT) {
  const ordre = (a, b) => b.rarete - a.rarete || a.annee - b.annee || (a.id < b.id ? -1 : 1);
  const meilleures = possedees.slice().sort(ordre).slice(0, 24);
  if (meilleures.length <= EQUIPE) return meilleures;
  let choisie = meilleures.slice(0, EQUIPE);
  let plus = -1;
  for (let a = 0; a < meilleures.length - 2; a += 1) {
    for (let b = a + 1; b < meilleures.length - 1; b += 1) {
      for (let c = b + 1; c < meilleures.length; c += 1) {
        const equipe = [meilleures[a], meilleures[b], meilleures[c]];
        const valeur = valeurDUneEquipe(equipe, adverses, regles);
        if (valeur > plus) {
          plus = valeur;
          choisie = equipe;
        }
      }
    }
  }
  return choisie;
}

// ---------- Ce que l'écran écrit ----------

const INSECABLE = String.fromCharCode(160);

/** « La Vitesse bat la Force » : la phrase d'un type. */
export function phraseDUnType(type) {
  const battu = TYPES.findIndex((_, autre) => (type - autre + 3) % 3 === 1);
  const article = (rang) => (rang === ESPRIT ? "l'Esprit" : `la ${TYPES[rang].nom}`);
  const phrase = `${article(type)} bat ${article(battu)}`;
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

/**
 * Ce qu'on dit d'un lien : « Génération 2007 : +10 % d'attaque pour 2 cartes. », « Studio Valve : +20 % de vie
 * pour 3 cartes. ». « nomDuStudio » : le nom du studio des cartes liées.
 */
export function phraseDUnLien(lien, nomDuStudio = '') {
  const quoi = lien.sorte === 'annee' ? `Génération ${lien.valeur}` : `Studio ${nomDuStudio}`.trim();
  const gain = lien.sorte === 'annee' ? "d'attaque" : 'de vie';
  return `${quoi}${INSECABLE}: +${lien.bonus}${INSECABLE}% ${gain} pour ${lien.rangs.length} cartes.`;
}

/** Les trois objectifs d'un combat, tels qu'on les écrit : [{ masque, texte }]. « boss » : un combat de boss. */
export function objectifsDUnCombat(boss = false, regles = REGLES_DU_COMBAT) {
  return [
    { masque: OBJECTIF_GAGNER, texte: 'Gagner le combat' },
    { masque: OBJECTIF_SANS_PERTE, texte: 'Sans perdre une carte' },
    { masque: OBJECTIF_VITE, texte: `En ${boss ? regles.toursDuBoss : regles.tours} tours au plus` },
  ];
}

/** Ce qu'on dit quand le service refuse une victoire (voir victoireLue). */
export function messageDUnRefus(refus) {
  if (refus === 'ferme') return "Ce combat n'est pas encore ouvert : gagne d'abord celui d'avant.";
  if (refus === 'equipe') return "Une carte de ton équipe n'est plus dans ta collection. Change d'équipe, puis rejoue ce combat.";
  if (refus === 'inconnu') return "Ce combat n'existe plus. Recharge la page.";
  return "Le service n'a pas retrouvé ta victoire en rejouant ce combat. Recharge la page, puis rejoue-le.";
}
