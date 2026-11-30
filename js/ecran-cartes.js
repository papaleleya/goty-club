// GOTY Club : l'écran des boosters, la rubrique « Cartes » (hors maquette).
// On y voit ce qu'on a (ses boosters, ses gemmes, ses cartes) et on y ouvre ses boosters : la scène est celle de
// js/ouverture.js. Les règles du jeu (le tirage, le stock, les gemmes) sont dans js/cartes.js ; ici, on affiche,
// et on enregistre le classeur dès qu'un booster est ouvert : les cartes sont gagnées avant même d'être retournées.

import {
  CARTES_PAR_BOOSTER,
  CHANCES,
  CHANCES_DE_LA_DERNIERE,
  PRIX_DU_BOOSTER,
  RARETES,
  STOCK_MAX,
  avantLaGarantie,
  bilanDuClasseur,
  etatDuStock,
  moyenDOuvrir,
  ouvrirUnBooster,
} from './cartes.js';
import { enMilliers } from './carte-jeu.js';
import { creerOuverture } from './ouverture.js';
import { SONS_DES_CARTES } from './sons-cartes.js';
import { ecrire } from './dom.js';

/** Le nom du booster de la rubrique : il contient tous les jeux du site. */
const NOM_DU_BOOSTER = 'Tous les jeux';

/** Un temps d'attente écrit simplement : « 12 min 05 s », « 45 s ». */
export function dureeEnClair(millisecondes) {
  const secondes = Math.max(0, Math.ceil((Number(millisecondes) || 0) / 1000));
  const minutes = Math.floor(secondes / 60);
  const reste = secondes % 60;
  if (minutes === 0) return `${reste}\u00a0s`;
  return `${minutes}\u00a0min ${String(reste).padStart(2, '0')}\u00a0s`;
}

/** Un pourcentage écrit à la française : « 60 % », « 2,5 % ». */
const enPourcent = (chance) => `${String(chance).replace('.', ',')}\u00a0%`;

/** Le rang écrit en toutes lettres de la dernière carte d'un booster. */
const RANGS = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];

/**
 * Les chances d'un booster, dites en une phrase : « Dans un booster : R 60 %, SR 27 %… La cinquième carte est
 * au moins une SSR. » Tout vient des réglages de js/cartes.js : si les chances changent, la phrase suit.
 */
export function texteDesChances() {
  const chances = RARETES.map((rarete, rang) => `${rarete.sigle} ${enPourcent(CHANCES[rang])}`).join(', ');
  const plancher = CHANCES_DE_LA_DERNIERE.findIndex((chance) => chance > 0);
  const rang = RANGS[CARTES_PAR_BOOSTER - 1] || 'dernière';
  const derniere = plancher > 0 ? ` La ${rang} carte est au moins une ${RARETES[plancher].sigle}.` : '';
  return `Dans un booster\u00a0: ${chances}.${derniere}`;
}

/** Ce que l'écran dit du nombre de boosters qu'il reste avant la LR garantie. */
export function texteDeLaGarantie(boosters) {
  if (boosters <= 1) return 'Ton prochain booster contient une LR.';
  return `Une LR est garantie dans ${boosters} boosters au plus.`;
}

export function creerCartes(app) {
  const stock = document.getElementById('cartes-stock');
  const recharge = document.getElementById('cartes-recharge');
  const gemmes = document.getElementById('cartes-gemmes');
  const compte = document.getElementById('cartes-compte');
  const garantie = document.getElementById('cartes-garantie');
  const facons = document.getElementById('cartes-facons');
  const autre = document.getElementById('cartes-autre');
  const acheter = document.getElementById('cartes-acheter');
  const texteDAchat = document.getElementById('cartes-acheter-texte');
  const tout = document.getElementById('cartes-tout');
  const voir = document.getElementById('cartes-voir');
  const note = document.getElementById('cartes-note');
  const regles = document.getElementById('cartes-regles');
  let facon = 'pile'; // la façon de retourner les cartes : 'pile' (une par une) ou 'rangee' (les cinq posées)
  let horloge = 0; // remet le stock à l'heure, chaque seconde, tant que l'écran est affiché
  let moyenAffiche; // ce que l'écran propose en ce moment : 'stock', 'gemmes' ou null (il faut attendre)

  const ouverture = creerOuverture(document.getElementById('cartes-scene'), {
    sons: app.sons,
    fete: app.fete,
    jaquettes: app.jaquettes,
    cinematiques: app.cinematiques,
    surDemande: () => ouvrir(false),
    surFin(cartes) {
      const nouvelles = cartes.filter((carte) => carte.nouvelle).length;
      ecrire(note, `${nouvelles} ${nouvelles > 1 ? 'nouvelles cartes' : 'nouvelle carte'} sur ${cartes.length}.`);
      tout.hidden = true;
      moyenAffiche = undefined; // les boutons sont à refaire
      montrerLesBoutons();
    },
  });

  /** Les trois cases du haut : les boosters, les gemmes, la collection. */
  function montrerLesAvoirs() {
    const maintenant = Date.now();
    const etat = etatDuStock(app.classeur, maintenant);
    ecrire(stock, `${etat.nombre} sur ${STOCK_MAX}`);
    ecrire(recharge, etat.prochain > 0 ? `Un de plus dans ${dureeEnClair(etat.prochain)}.` : 'Le stock est plein.');
    ecrire(gemmes, enMilliers(app.classeur.gemmes));
  }

  /** Ce qui ne change que lorsqu'on ouvre un booster : le nombre de cartes, la LR garantie. */
  function montrerLaCollection() {
    const bilan = bilanDuClasseur(app.serie, app.classeur);
    ecrire(compte, `${enMilliers(bilan.uniques)} sur ${enMilliers(bilan.total)}`);
    ecrire(garantie, texteDeLaGarantie(avantLaGarantie(app.classeur)));
  }

  /**
   * Les boutons sous la scène, selon ce que la personne peut faire. Tant qu'un booster est en train de s'ouvrir,
   * il n'y a que « Tout retourner ». Sinon : un booster gratuit l'attend sur la scène, ou elle peut en ouvrir un
   * avec ses gemmes, ou elle doit attendre le prochain.
   */
  function montrerLesBoutons() {
    const etat = ouverture.etat();
    const moyen = moyenDOuvrir(app.classeur, Date.now());
    if (etat === 'ouverture' || etat === 'cartes') {
      autre.hidden = true;
      acheter.hidden = true;
      return;
    }
    if (moyen === moyenAffiche && etat !== 'vide') return;
    moyenAffiche = moyen;

    const fini = etat === 'fini';
    autre.hidden = !(fini && moyen === 'stock');
    acheter.hidden = moyen !== 'gemmes';
    ecrire(texteDAchat, `Ouvrir un booster pour ${PRIX_DU_BOOSTER} gemmes`);
    if (fini) return; // les cinq cartes restent à l'écran, avec leur bilan : la note ne change pas
    if (etat === 'vide') ouverture.montrerLeBooster({ nom: NOM_DU_BOOSTER });
    if (moyen === 'stock') ecrire(note, '');
    else if (moyen === 'gemmes') ecrire(note, `Plus de booster gratuit pour l'instant. Tu peux en ouvrir un avec tes gemmes.`);
    else ecrire(note, `Plus de booster pour l'instant. Reviens un peu plus tard, ou vends tes doubles dans ta collection.`);
  }

  /** Ouvre un booster : gratuit s'il en reste, sinon avec des gemmes si la personne l'a demandé. */
  function ouvrir(avecDesGemmes) {
    app.relireLesCartes(); // le classeur a peut-être changé dans un autre onglet
    const etat = ouverture.etat();
    if (etat === 'ouverture' || etat === 'cartes') return;
    const moyen = moyenDOuvrir(app.classeur, Date.now());
    if (!moyen || (moyen === 'gemmes' && !avecDesGemmes)) {
      // Rien à ouvrir : deux notes graves, et l'écran redit pourquoi.
      app.sons.jouer('erreur');
      moyenAffiche = undefined;
      montrerLesAvoirs();
      montrerLesBoutons();
      return;
    }
    const resultat = ouvrirUnBooster(app.classeur, app.pioche, Date.now());
    if (!resultat) return;

    // Les cartes sont à elle dès maintenant : si la page se ferme pendant l'ouverture, rien n'est perdu.
    app.changerCartes(resultat.classeur);
    if (etat !== 'attente') ouverture.montrerLeBooster({ nom: NOM_DU_BOOSTER });
    if (resultat.moyen === 'gemmes') app.sons.jouerNotes(SONS_DES_CARTES.gemmes);
    ecrire(note, '');
    autre.hidden = true;
    acheter.hidden = true;
    tout.hidden = false;
    montrerLesAvoirs();
    montrerLaCollection();
    ouverture.ouvrir(resultat.cartes, { facon });
  }

  autre.addEventListener('click', () => {
    // Un nouveau sachet se pose sur la scène : on clique dessus pour l'ouvrir, comme le premier.
    ecrire(note, '');
    autre.hidden = true;
    moyenAffiche = undefined;
    ouverture.montrerLeBooster({ nom: NOM_DU_BOOSTER });
    montrerLesBoutons();
  });
  acheter.addEventListener('click', () => ouvrir(true));
  tout.addEventListener('click', () => ouverture.toutRetourner());
  voir.addEventListener('click', () => app.aller('collection'));
  facons.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-facon]') : null;
    if (!bouton) return;
    facon = bouton.dataset.facon;
    for (const choix of facons.querySelectorAll('[data-facon]')) choix.setAttribute('aria-pressed', choix === bouton ? 'true' : 'false');
  });

  function afficher() {
    app.relireLesCartes();
    ecrire(regles, texteDesChances());
    montrerLesAvoirs();
    montrerLaCollection();
    montrerLesBoutons();
    clearInterval(horloge);
    horloge = setInterval(() => {
      montrerLesAvoirs();
      montrerLesBoutons(); // un booster vient peut-être d'arriver
    }, 1000);
  }

  /** On quitte l'écran : la scène se vide (un film et sa musique s'éteignent), l'horloge s'arrête. */
  function reinitialiser() {
    clearInterval(horloge);
    horloge = 0;
    ouverture.vider();
    moyenAffiche = undefined;
    autre.hidden = true;
    acheter.hidden = true;
    tout.hidden = true;
    ecrire(note, '');
  }

  return { afficher, reinitialiser };
}
