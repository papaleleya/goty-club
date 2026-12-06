// Goaty Games : l'écran « L'aventure » (hors maquette), à l'adresse « #aventure ».
// On joue avec ses cartes contre l'ordinateur, au tour par tour : trois cartes contre trois. Deux vues, une seule
// affichée à la fois :
// - le hall : où on en est (ses étoiles, son prochain combat), son équipe de trois cartes (qu'on change dans une
//   fenêtre), les chapitres (un par année, cinq combats chacun, le jeu de l'année pour boss), et les règles ;
// - le combat (« #aventure-2007-3 ») : les cartes adverses en haut, les siennes en bas. On touche sa cible, puis on
//   choisit une action pour la carte dont c'est le tour ; quand ses trois cartes ont joué, les cartes adverses
//   répondent. À la victoire, l'équipe et la suite des actions partent au service des comptes, qui rejoue le
//   combat avant de compter la victoire (voir js/aventure.js et le point 18 de outils/comptes.sql).
// Les règles sont dans js/combat.js : cet écran ne compte rien lui-même, il montre ce que « jouer » lui rend.

import { RARETES, exemplairesDe } from './cartes.js';
import { creerCarteJeu } from './carte-jeu.js';
import {
  COMBATS_PAR_CHAPITRE,
  EQUIPE,
  OBJECTIF_GAGNER,
  REGLES_DE_L_AVENTURE,
  REGLES_DU_COMBAT,
  TYPES,
  VITESSE,
  actionsPossibles,
  avantage,
  debutDuCombat,
  degatsDe,
  ennemisAuCombat,
  equipeAuCombat,
  equipeConseillee,
  etatDeLAventure,
  intentionsDe,
  jouer,
  liensDe,
  messageDUnRefus,
  objectifsAtteints,
  objectifsDUnCombat,
  phraseDUnLien,
  phraseDUnType,
  trouverLeCombat,
} from './combat.js';
import { messageDErreur } from './comptes.js';
import { animationsReduites, animer, creer, ecrire } from './dom.js';
import { normaliser } from './logique.js';
import { jouerUnSonDesCartes } from './sons-cartes.js';

const PANNE = "Les comptes ne répondent pas pour l'instant. Réessaie dans un moment.";
const PAGE_TROP_VIEILLE = 'Le site a changé depuis que cette page est ouverte. Recharge la page.';
const INSECABLE = String.fromCharCode(160);

/** Le temps laissé à chaque coup pour se voir, en millisecondes : les siens, puis ceux des cartes adverses. */
const PAUSE_D_UN_COUP = 380;
const PAUSE_D_UNE_REPONSE = 520;
const PAUSE_COURTE = 240;
/** Le nombre de lignes gardées dans le récit du combat. */
const LIGNES_DU_RECIT = 4;
/** Les cartes montrées d'abord dans la fenêtre où l'on choisit une carte, puis à chaque « Afficher plus ». */
const CARTES_PAR_PAGE = 60;
/** La largeur d'une carte, dite au navigateur pour qu'il charge la bonne taille de jaquette. */
const PLACE_D_UNE_CARTE = '132px';
const PLACE_D_UNE_PETITE_CARTE = '64px';

/** Le dessin de chaque type, dans l'ordre de TYPES : une lame, un éclair, une étoile. Des dessins à nous. */
const DESSINS_DES_TYPES = [
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.5 2 21 3l1 6.5-9.2 9.2-2.1-2.1L8 19.3l1.2 1.2-1.5 1.5-2.4-2.4L3.5 21.4 2.6 20.5l1.8-1.8L2 16.3l1.5-1.5 1.2 1.2 2.7-2.7-2.1-2.1z"></path></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 1.5 4 13.5h6L8.5 22.5 20 9.5h-6.5z"></path></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.6 6.6L21.5 9l-5.3 4.4L18 20.5 12 16.6 6 20.5l1.8-7.1L2.5 9l6.9-.4z"></path></svg>',
];
const ETOILE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"></path></svg>';
const CADENAS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"></rect><path d="M8 10.5V7.5a4 4 0 018 0v3"></path></svg>';
const GEMME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3h11L22 9 12 21 2 9z" fill="currentColor"></path></svg>';

const nombre = (valeur) => Math.max(0, Math.round(valeur)).toLocaleString('fr-FR');
const attendre = (duree) => new Promise((suite) => setTimeout(suite, duree));

export function creerEcranAventure(app) {
  const element = (id) => document.getElementById(id);
  const hall = element('aventure-hall');
  const scene = element('aventure-bataille');
  // Le hall.
  const invite = element('aventure-invite');
  const etatDuHall = element('aventure-etat');
  const zoneDuReessai = element('aventure-reessayer-zone');
  const sansCartes = element('aventure-sans-cartes');
  const bilan = element('aventure-bilan');
  const messageDuHall = element('aventure-message');
  const blocDeLaTroupe = element('aventure-troupe-bloc');
  const laTroupe = element('aventure-troupe');
  const lesLiens = element('aventure-liens');
  const blocDesChapitres = element('aventure-chapitres-bloc');
  const frise = element('aventure-chapitres');
  const titreDuChapitre = element('aventure-chapitre-titre');
  const rencontres = element('aventure-rencontres');
  const continuer = element('aventure-continuer');
  // La fenêtre où l'on choisit une carte.
  const choix = element('choix-carte');
  const titreDuChoix = element('choix-carte-titre');
  const aideDuChoix = element('choix-carte-aide');
  const recherche = element('choix-carte-cherche');
  const typesDuChoix = element('choix-carte-types');
  const grilleDuChoix = element('choix-carte-grille');
  const videDuChoix = element('choix-carte-vide');
  const plusDuChoix = element('choix-carte-plus');
  const annonceDuChoix = element('choix-carte-annonce');
  // Le combat.
  const titreDeLaBataille = element('bataille-titre');
  const tourDeLaBataille = element('bataille-tour');
  const rangees = { autres: element('bataille-autres'), siens: element('bataille-siens') };
  const recit = element('bataille-message');
  const actions = element('bataille-actions');
  const boutons = { a: element('bataille-attaquer'), p: element('bataille-proteger'), s: element('bataille-special') };
  const effetDeLAttaque = element('bataille-attaquer-effet');
  const nomDuSpecial = element('bataille-special-nom');
  const effetDuSpecial = element('bataille-special-effet');
  const fin = element('bataille-fin');
  const issue = element('bataille-issue');
  const listeDesObjectifs = element('bataille-objectifs');
  const gain = element('bataille-gain');
  const suivant = element('bataille-suivant');
  const renvoyer = element('bataille-renvoyer');
  const pied = element('bataille-pied');

  let equipe = []; // les cartes de son équipe (leurs identifiants), dans l'ordre où elles jouent
  let equipeDe = ''; // pour quel compte elle a été composée
  let aLaMain = false; // vrai dès qu'elle a changé une carte elle-même : on ne touche plus à son équipe
  let anneeOuverte = 0; // le chapitre dont on montre les combats
  let anneeChoisie = false; // vrai si elle a ouvert ce chapitre elle-même
  let dernier = ''; // ce que le dernier geste a donné, écrit en haut du hall
  let prevu = ''; // le combat qu'elle vient de demander : c'est lui que l'adresse « #aventure-… » lance
  let bataille = null; // le combat en cours (voir commencer)
  let tirage = 0; // change à chaque combat et à chaque sortie : un récit en route s'arrête
  let place = -1; // la place de l'équipe qu'on est en train de changer dans la fenêtre
  let typeMontre = -1; // le type montré dans la fenêtre (-1 : tous)
  let pages = 1;

  const surLEcran = () => app.ecran === 'aventure';
  const trait = (id) => app.aventure.traits().get(id);
  const carteDe = (id) => app.serie.parId.get(id);
  const possede = (id) => exemplairesDe(app.cartes.etat().classeur, id) > 0;
  const lesSiennes = () => app.serie.cartes.filter((carte) => possede(carte.id));
  const numeroDuChapitre = (annee) => app.aventure.chapitres().findIndex((chapitre) => chapitre.annee === annee) + 1;

  /** La pastille d'un type : son dessin sur un rond à sa couleur. */
  function pastilleDeType(type, classe = '') {
    const rond = creer('span', `type-carte type-carte--${TYPES[type].id} ${classe}`.trim());
    rond.innerHTML = DESSINS_DES_TYPES[type];
    rond.title = `Type${INSECABLE}: ${TYPES[type].nom}`;
    return rond;
  }

  /** Trois étoiles, pleines pour les objectifs atteints (« masque », voir js/combat.js). */
  function troisEtoiles(masque, boss) {
    const bloc = creer('span', 'trois-etoiles');
    const atteints = objectifsDUnCombat(boss).filter((objectif) => (masque & objectif.masque) !== 0).length;
    for (const objectif of objectifsDUnCombat(boss)) {
      const etoile = creer('span', (masque & objectif.masque) !== 0 ? 'trois-etoiles__une trois-etoiles__une--pleine' : 'trois-etoiles__une');
      etoile.innerHTML = ETOILE;
      bloc.append(etoile);
    }
    bloc.setAttribute('role', 'img');
    bloc.setAttribute('aria-label', atteints > 1 ? `${atteints} étoiles sur 3` : `${atteints} étoile sur 3`);
    return bloc;
  }

  // ---------- L'équipe ----------

  /** L'équipe conseillée face à un combat (ou sans combat en vue) : trois identifiants, ou moins si elle a moins de cartes. */
  function conseil(combat) {
    const adverses = combat ? combat.ennemis.map(trait).filter(Boolean) : [];
    return equipeConseillee(lesSiennes().map((carte) => trait(carte.id)), adverses).map((une) => une.id);
  }

  /** Le combat qui l'attend : le premier combat ouvert qu'elle n'a pas encore gagné (null si tout est gagné). */
  function prochainCombat() {
    return etatDeLAventure(app.aventure.chapitres(), app.aventure.etat().victoires).prochain;
  }

  /**
   * Tient son équipe en état : celle d'un autre compte est oubliée, une carte qu'elle n'a plus en sort, et tant
   * qu'elle n'a rien choisi elle-même, c'est l'équipe de sa dernière victoire, ou à défaut l'équipe conseillée.
   */
  function tenirLEquipe() {
    const pseudo = app.compte.etat().pseudo || '';
    if (equipeDe !== pseudo) {
      equipe = [];
      aLaMain = false;
      equipeDe = pseudo;
    }
    equipe = equipe.filter(possede);
    if (equipe.length === EQUIPE) return;
    const gardee = app.aventure.etat().equipe;
    if (!aLaMain && gardee.length === EQUIPE && gardee.every(possede)) equipe = gardee.slice();
    else {
      // Les places vides se remplissent avec les cartes conseillées qu'elle n'a pas déjà mises.
      for (const id of conseil(prochainCombat())) if (equipe.length < EQUIPE && !equipe.includes(id)) equipe.push(id);
    }
  }

  const equipePrete = () => equipe.length === EQUIPE && equipe.every(possede);

  function dessinerLEquipe() {
    const pretes = equipePrete() ? equipeAuCombat(equipe.map(trait)) : [];
    laTroupe.replaceChildren(
      ...Array.from({ length: EQUIPE }, (_, rang) => {
        const li = creer('li', 'troupe__place');
        const id = equipe[rang];
        const bouton = creer('button', 'modifier troupe__changer', id ? 'Changer' : 'Choisir');
        bouton.type = 'button';
        bouton.addEventListener('click', () => ouvrirLeChoix(rang));
        if (!id) {
          li.append(creer('span', 'troupe__vide', 'Place libre'), bouton);
          bouton.setAttribute('aria-label', `Choisir la carte de la place ${rang + 1}`);
          return li;
        }
        const carte = carteDe(id);
        const cadre = creer('div', 'troupe__carte');
        cadre.append(pastilleDeType(trait(id).type), creerCarteJeu(carte, { jaquettes: app.jaquettes, place: PLACE_D_UNE_CARTE }));
        li.append(cadre, creer('span', 'troupe__nom', carte.title));
        if (pretes[rang]) li.append(creer('span', 'troupe__chiffres', `${nombre(pretes[rang].vieMax)} de vie · ${nombre(pretes[rang].attaque)} d'attaque`));
        bouton.setAttribute('aria-label', `Changer ${carte.title}, à la place ${rang + 1}`);
        li.append(bouton);
        return li;
      }),
    );
    const liens = equipePrete() ? liensDe(equipe.map(trait)) : [];
    lesLiens.replaceChildren(
      ...(liens.length > 0
        ? liens.map((lien) => creer('li', 'troupe__lien', phraseDUnLien(lien, carteDe(equipe[lien.rangs[0]]).studio)))
        : [creer('li', 'troupe__lien troupe__lien--aucun', 'Pas de lien dans cette équipe. Des cartes de la même année ou du même studio se donnent un bonus.')]),
    );
  }

  // ---------- La fenêtre où l'on choisit une carte ----------

  /** Ce qu'une carte a en commun avec les deux autres de l'équipe : « Même année », « Même studio », ou rien. */
  function lienAvecLesAutres(id) {
    const moi = trait(id);
    const autres = equipe.filter((_, rang) => rang !== place).map(trait);
    const communs = [];
    if (autres.some((autre) => autre.annee === moi.annee)) communs.push('Même année');
    if (moi.studio !== 0 && autres.some((autre) => autre.studio === moi.studio)) communs.push('Même studio');
    return communs.join(' · ');
  }

  function cartesDuChoix() {
    const cherche = normaliser(recherche.value);
    const mots = cherche.split(' ').filter(Boolean);
    return lesSiennes()
      .filter((carte) => typeMontre < 0 || trait(carte.id).type === typeMontre)
      .filter((carte) => {
        if (mots.length === 0) return true;
        const texte = normaliser(`${carte.title} ${carte.studio} ${carte.annee}`);
        return mots.every((mot) => texte.includes(mot));
      })
      .sort((a, b) => b.rarete - a.rarete || a.numero - b.numero);
  }

  function dessinerLeChoix() {
    typesDuChoix.replaceChildren(
      ...[-1, 0, 1, 2].map((type) => {
        const bouton = creer('button', 'classeur__vue');
        bouton.type = 'button';
        bouton.dataset.type = String(type);
        bouton.setAttribute('aria-pressed', String(type === typeMontre));
        if (type >= 0) bouton.append(pastilleDeType(type, 'type-carte--petite'));
        bouton.append(creer('span', '', type < 0 ? 'Tous' : TYPES[type].nom));
        return bouton;
      }),
    );
    const cartes = cartesDuChoix();
    const montrees = cartes.slice(0, pages * CARTES_PAR_PAGE);
    grilleDuChoix.replaceChildren(
      ...montrees.map((carte) => {
        const li = creer('li', 'classeur__case choix-carte__case');
        const bouton = creer('button', 'classeur__ouvrir');
        bouton.type = 'button';
        bouton.dataset.id = carte.id;
        const dansLEquipe = equipe.indexOf(carte.id);
        const precisions = [RARETES[carte.rarete].sigle, `type ${TYPES[trait(carte.id).type].nom}`];
        if (dansLEquipe === place) precisions.push('à cette place');
        else if (dansLEquipe >= 0) precisions.push("déjà dans l'équipe");
        bouton.setAttribute('aria-label', `${carte.title}, ${precisions.join(', ')}. Choisir cette carte.`);
        li.append(pastilleDeType(trait(carte.id).type), creerCarteJeu(carte, { jaquettes: app.jaquettes, place: PLACE_D_UNE_CARTE }));
        if (dansLEquipe >= 0) li.append(creer('span', 'choix-carte__marque', dansLEquipe === place ? 'À cette place' : "Dans l'équipe"));
        li.append(creer('span', 'classeur__titre', carte.title));
        const commun = dansLEquipe === place ? '' : lienAvecLesAutres(carte.id);
        if (commun) li.append(creer('span', 'choix-carte__lien', commun));
        li.append(bouton);
        return li;
      }),
    );
    const reste = cartes.length - montrees.length;
    plusDuChoix.hidden = reste <= 0;
    videDuChoix.hidden = cartes.length > 0;
    if (cartes.length === 0) ecrire(videDuChoix, recherche.value.trim() !== '' ? `Aucune de tes cartes ne correspond à « ${recherche.value.trim()} ».` : "Tu n'as pas de carte de ce type.");
    ecrire(annonceDuChoix, cartes.length > 1 ? `${cartes.length} cartes.` : `${cartes.length} carte.`);
  }

  function ouvrirLeChoix(rang) {
    place = rang;
    typeMontre = -1;
    pages = 1;
    recherche.value = '';
    ecrire(titreDuChoix, `Choisir la carte ${rang + 1}`);
    ecrire(aideDuChoix, `Tes cartes, les plus rares d'abord. Le type d'une carte vient du genre de son jeu${INSECABLE}; deux cartes de la même année ou du même studio se donnent un bonus.`);
    dessinerLeChoix();
    if (!choix.open) {
      if (typeof choix.showModal === 'function') choix.showModal();
      else choix.setAttribute('open', '');
    }
    titreDuChoix.focus({ preventScroll: true });
  }

  function fermerLeChoix() {
    grilleDuChoix.replaceChildren(); // ses cartes ne restent pas dans la page
    place = -1;
    if (!choix.open) return;
    if (typeof choix.close === 'function') choix.close();
    else choix.removeAttribute('open');
  }

  /** La carte choisie prend la place ; si elle était déjà dans l'équipe, les deux cartes échangent leurs places. */
  function choisirUneCarte(id) {
    if (place < 0 || !possede(id)) return;
    const rang = place;
    const ancienne = equipe.indexOf(id);
    const suivante = equipe.slice();
    if (ancienne >= 0 && ancienne !== rang) suivante[ancienne] = suivante[rang];
    suivante[rang] = id;
    equipe = suivante.filter(Boolean);
    aLaMain = true;
    fermerLeChoix();
    dernier = '';
    dessinerLeHall();
    const bouton = laTroupe.querySelectorAll('.troupe__changer')[Math.min(rang, equipe.length - 1)];
    if (bouton) bouton.focus({ preventScroll: true });
  }

  // ---------- Les chapitres ----------

  function dessinerLesChapitres(etat) {
    if (!anneeChoisie || !etat.chapitres.some((chapitre) => chapitre.annee === anneeOuverte)) {
      // Le chapitre où elle en est : celui de son prochain combat, ou le dernier si tout est gagné.
      anneeOuverte = etat.prochain ? Number(etat.prochain.id.split('-')[0]) : etat.chapitres.at(-1).annee;
    }
    frise.replaceChildren(
      ...etat.chapitres.map((chapitre) => {
        const bouton = creer('button', 'chapitres__annee');
        bouton.type = 'button';
        bouton.dataset.annee = String(chapitre.annee);
        bouton.setAttribute('aria-pressed', String(chapitre.annee === anneeOuverte));
        bouton.append(creer('span', 'chapitres__nom', chapitre.annee));
        const sous = creer('span', 'chapitres__etat');
        if (!chapitre.ouvert) {
          sous.innerHTML = CADENAS;
          bouton.classList.add('chapitres__annee--ferme');
          bouton.setAttribute('aria-label', `${chapitre.annee} : pas encore ouvert`);
        } else {
          sous.textContent = `${chapitre.etoiles} / ${chapitre.sur}`;
          if (chapitre.fini) bouton.classList.add('chapitres__annee--fini');
          bouton.setAttribute('aria-label', `${chapitre.annee} : ${chapitre.etoiles} étoiles sur ${chapitre.sur}`);
        }
        bouton.append(sous);
        return bouton;
      }),
    );
    // Le chapitre ouvert vient au milieu de la bande, sans faire défiler la page.
    const actif = frise.querySelector('[aria-pressed="true"]');
    if (actif) frise.scrollLeft = actif.offsetLeft - (frise.clientWidth - actif.offsetWidth) / 2;

    const chapitre = etat.chapitres.find((un) => un.annee === anneeOuverte);
    const boss = carteDe(chapitre.combats.at(-1).ennemis[0]);
    ecrire(titreDuChapitre, `Chapitre ${numeroDuChapitre(chapitre.annee)} · Année ${chapitre.annee} · Boss${INSECABLE}: ${boss.title}`);
    rencontres.replaceChildren(
      ...chapitre.combats.map((combat, rang) => {
        const li = creer('li', 'rencontre');
        if (combat.boss) li.classList.add('rencontre--boss');
        if (!combat.ouvert) li.classList.add('rencontre--fermee');
        const tete = creer('div', 'rencontre__tete');
        tete.append(creer('span', 'rencontre__nom', combat.boss ? 'Le boss' : `Combat ${rang + 1}`), troisEtoiles(combat.objectifs, combat.boss));
        const ennemis = creer('div', 'rencontre__ennemis');
        for (const id of combat.ennemis) {
          const carte = carteDe(id);
          const cadre = creer('div', 'rencontre__ennemi');
          cadre.append(pastilleDeType(trait(id).type, 'type-carte--petite'), creerCarteJeu(carte, { jaquettes: app.jaquettes, place: PLACE_D_UNE_PETITE_CARTE }));
          cadre.title = `${carte.title} (${RARETES[carte.rarete].sigle}, ${TYPES[trait(id).type].nom})`;
          ennemis.append(cadre);
        }
        const droite = creer('div', 'rencontre__suite');
        if (!combat.gagne) {
          const prix = creer('span', 'rencontre__prix');
          prix.innerHTML = GEMME;
          prix.append(creer('span', '', `${combat.gemmes} gemmes`));
          droite.append(prix);
        }
        if (combat.ouvert) {
          const bouton = creer('button', combat.gagne ? 'modifier rencontre__bouton' : 'bouton-orange rencontre__bouton');
          bouton.type = 'button';
          bouton.dataset.combat = combat.id;
          bouton.append(creer('span', '', combat.gagne ? 'Rejouer' : 'Combattre'));
          const quoi = combat.boss ? `le boss de ${chapitre.annee}` : `le combat ${rang + 1} de ${chapitre.annee}`;
          bouton.setAttribute('aria-label', `${combat.gagne ? 'Rejouer' : 'Combattre'} : ${quoi}, contre ${combat.ennemis.map((id) => carteDe(id).title).join(', ')}`);
          droite.append(bouton);
        } else {
          const ferme = creer('span', 'rencontre__ferme');
          ferme.innerHTML = CADENAS;
          ferme.append(creer('span', '', "Gagne le combat d'avant"));
          droite.append(ferme);
        }
        li.append(tete, ennemis, droite);
        return li;
      }),
    );
  }

  // ---------- Le hall ----------

  /** Les règles, écrites une fois : elles lisent leurs nombres dans js/combat.js. */
  function ecrireLesRegles() {
    const bloc = element('aventure-regles');
    const roue = creer('p', 'aventure__roue');
    TYPES.forEach((_, type) => {
      const morceau = creer('span', 'aventure__duo');
      morceau.append(pastilleDeType(type, 'type-carte--petite'), creer('span', '', phraseDUnType(type)));
      roue.append(morceau);
    });
    const r = REGLES_DU_COMBAT;
    const lignes = [
      `Chaque carte a un type, d'après le genre de son jeu. Un coup sur le type qu'on bat fait une fois et demie plus mal${INSECABLE}; sur le type qui nous bat, bien moins.`,
      `À son tour, une carte attaque, se protège (elle reçoit deux fois moins jusqu'à son prochain tour) ou lâche son coup spécial, qui se charge d'un cran à chaque action${INSECABLE}: il en faut ${r.jauge}.`,
      ...TYPES.map((type) => `${type.nom}${INSECABLE}: ${type.special}. ${type.effet}`),
      `Les liens${INSECABLE}: deux cartes de la même année gagnent ${r.lienDAnnee[2]}${INSECABLE}% d'attaque (${r.lienDAnnee[3]}${INSECABLE}% à trois). Deux cartes du même studio gagnent ${r.lienDeStudio[2]}${INSECABLE}% de vie (${r.lienDeStudio[3]}${INSECABLE}% à trois).`,
      `Trois étoiles par combat${INSECABLE}: gagner, gagner sans perdre une carte, et gagner en ${r.tours} tours au plus (${r.toursDuBoss} contre un boss). Chaque étoile rapporte des gemmes, la première fois${INSECABLE}; toutes les étoiles d'une année en rapportent ${REGLES_DE_L_AVENTURE.chapitre} de plus.`,
    ];
    const liste = creer('ul', 'aventure__lignes');
    for (const ligne of lignes) liste.append(creer('li', '', ligne));
    bloc.replaceChildren(roue, liste);
  }

  function dessinerLeHall() {
    const compte = app.compte.etat();
    const connecte = Boolean(compte.connecte);
    const aventure = app.aventure.etat();
    const cartes = app.cartes.etat();
    const pret = connecte && aventure.statut === 'pret' && cartes.statut === 'pret';
    const panne = connecte && !pret && (aventure.statut === 'panne' || cartes.statut === 'panne');
    invite.hidden = connecte;
    let texte = '';
    if (connecte && !pret) texte = panne ? PANNE : 'Un instant…';
    else if (pret && (aventure.decale || cartes.decale)) texte = PAGE_TROP_VIEILLE;
    ecrire(etatDuHall, texte);
    etatDuHall.hidden = texte === '';
    zoneDuReessai.hidden = !panne;
    ecrire(messageDuHall, pret ? dernier : '');

    const assez = pret && lesSiennes().length >= EQUIPE;
    sansCartes.hidden = !(pret && !assez);
    bilan.hidden = !assez;
    blocDeLaTroupe.hidden = !assez;
    blocDesChapitres.hidden = !pret;
    if (!pret) {
      laTroupe.replaceChildren();
      frise.replaceChildren();
      rencontres.replaceChildren();
      return;
    }
    const etat = etatDeLAventure(app.aventure.chapitres(), aventure.victoires);
    if (assez) {
      tenirLEquipe();
      dessinerLEquipe();
      ecrire(element('aventure-etoiles'), nombre(etat.etoiles));
      ecrire(element('aventure-etoiles-sur'), `${etat.etoiles > 1 ? 'étoiles' : 'étoile'} sur ${nombre(etat.sur)}`);
      const faits = etat.chapitres.filter((chapitre) => chapitre.fini).length;
      ecrire(element('aventure-chapitre'), nombre(faits));
      ecrire(element('aventure-chapitre-sur'), `${faits > 1 ? 'chapitres finis' : 'chapitre fini'} sur ${etat.chapitres.length}`);
      const prochain = etat.prochain;
      continuer.hidden = !prochain;
      if (prochain) {
        const [annee, rang] = prochain.id.split('-').map(Number);
        ecrire(element('aventure-prochain'), prochain.boss ? `Ton prochain combat${INSECABLE}: le boss de ${annee}, ${carteDe(prochain.ennemis[0]).title}.` : `Ton prochain combat${INSECABLE}: année ${annee}, combat ${rang} sur ${COMBATS_PAR_CHAPITRE}.`);
      } else ecrire(element('aventure-prochain'), "Tu as gagné tous les combats de l'aventure. Il te reste des étoiles à aller chercher.");
    }
    dessinerLesChapitres(etat);
  }

  /** Elle demande un combat : il part si tout est prêt, sinon le hall dit ce qui manque. */
  function demander(id) {
    const aventure = app.aventure.etat();
    const cartes = app.cartes.etat();
    if (aventure.statut !== 'pret' || cartes.statut !== 'pret') return;
    if (aventure.decale || cartes.decale) {
      dernier = PAGE_TROP_VIEILLE;
      dessinerLeHall();
      return;
    }
    tenirLEquipe();
    const trouve = trouverLeCombat(etatDeLAventure(app.aventure.chapitres(), aventure.victoires).chapitres, id);
    if (!trouve || !trouve.combat.ouvert) return;
    if (!equipePrete()) {
      dernier = 'Il te faut trois cartes dans ton équipe pour combattre.';
      dessinerLeHall();
      messageDuHall.focus({ preventScroll: true });
      return;
    }
    prevu = id;
    dernier = ''; // ce que le hall disait ne vaudra plus au retour du combat
    app.aller('aventure', id);
  }

  // ---------- Le combat ----------

  /** Les titres des cartes d'un camp, pour le récit. */
  const titreDe = (camp, rang) => carteDe(bataille[camp][rang].id).title;

  /**
   * Le dessin d'une carte au combat : sa pastille de type, la carte, son nom, sa vie, son coup spécial. Rend
   * { racine, carte, barre, vie, pv, crans, marque, note }, ce qu'il faut pour la tenir à jour sans la refaire.
   */
  function lutteur(camp, rang) {
    const qui = bataille[camp][rang];
    const carte = carteDe(qui.id);
    const racine = creer(camp === 'autres' ? 'button' : 'div', `lutteur lutteur--${camp === 'autres' ? 'adverse' : 'sien'}`);
    if (camp === 'autres') {
      racine.type = 'button';
      racine.dataset.cible = String(rang);
    }
    if (qui.boss) racine.classList.add('lutteur--boss');
    const cadre = creer('div', 'lutteur__carte');
    cadre.append(pastilleDeType(qui.type), creerCarteJeu(carte, { jaquettes: app.jaquettes, place: PLACE_D_UNE_CARTE }));
    const marque = creer('span', 'lutteur__marque');
    const vie = creer('div', 'lutteur__vie');
    const barre = creer('span', 'lutteur__reste');
    vie.append(barre);
    // Sa vie en chiffres (« 1 650 / 1 650 » ; sur un écran étroit, seulement ce qu'il lui reste) et ses crans.
    const pv = creer('span', 'lutteur__reste-en-chiffres');
    const chiffres = creer('span', 'lutteur__pv');
    chiffres.append(pv, creer('span', 'lutteur__sur', ` / ${nombre(qui.vieMax)}`));
    const jauge = creer('span', 'lutteur__jauge');
    const crans = Array.from({ length: REGLES_DU_COMBAT.jauge }, () => creer('i', 'lutteur__cran'));
    jauge.append(...crans);
    const ligne = creer('span', 'lutteur__ligne');
    ligne.append(chiffres, jauge);
    const note = creer('span', 'lutteur__note');
    racine.append(cadre, marque, creer('span', 'lutteur__nom', carte.title), vie, ligne, note);
    return { racine, carte, barre, vie, pv, crans, marque, note };
  }

  /** La carte adverse que sa carte vise d'office : celle qu'elle achève, sinon celle où son coup vaut le plus. */
  function cibleDOffice() {
    const etat = bataille.etat;
    const moi = etat.siens[etat.actif];
    const debout = actionsPossibles(etat).attaquer;
    if (bataille.voulue >= 0 && debout.includes(bataille.voulue)) return bataille.voulue;
    const coup = (rang) => degatsDe(moi, etat.autres[rang], 100);
    const acheves = debout.filter((rang) => coup(rang) >= etat.autres[rang].vie);
    const parmi = acheves.length > 0 ? acheves : debout;
    return parmi.slice().sort((a, b) => coup(b) - coup(a) || etat.autres[a].vie - etat.autres[b].vie || a - b)[0];
  }

  /** Met à l'écran ce qu'on sait du combat (« bataille.vu » : l'état montré, qui suit le récit coup par coup). */
  function dessinerLaBataille() {
    const { vu, etat, dessins } = bataille;
    const attendue = !bataille.occupe && etat.issue === '';
    const intentions = attendue ? intentionsDe(etat) : [];
    ecrire(tourDeLaBataille, `Tour ${vu.tour}`);
    for (const camp of ['autres', 'siens']) {
      vu[camp].forEach((qui, rang) => {
        const dessin = dessins[camp][rang];
        const part = Math.max(0, Math.min(100, Math.round((qui.vie / qui.vieMax) * 100)));
        dessin.barre.style.width = `${part}%`;
        dessin.vie.classList.toggle('lutteur__vie--basse', part < 35);
        ecrire(dessin.pv, nombre(qui.vie));
        dessin.crans.forEach((cran, numero) => cran.classList.toggle('lutteur__cran--plein', numero < qui.jauge));
        const pret = qui.jauge >= REGLES_DU_COMBAT.jauge && qui.vie > 0;
        dessin.racine.classList.toggle('lutteur--pret', pret);
        dessin.racine.classList.toggle('lutteur--ko', qui.vie <= 0);
        let marque = '';
        let note = '';
        let etiquette = `${dessin.carte.title}, ${RARETES[dessin.carte.rarete].sigle}, type ${TYPES[qui.type].nom}, ${nombre(qui.vie)} de vie sur ${nombre(qui.vieMax)}`;
        if (qui.vie <= 0) {
          note = 'Hors combat';
          etiquette += ', hors combat';
        } else if (camp === 'autres') {
          const visee = attendue && rang === bataille.cible;
          dessin.racine.classList.toggle('lutteur--cible', visee);
          dessin.racine.setAttribute('aria-pressed', String(visee));
          if (visee) marque = 'Ta cible';
          if (pret) note = 'Spécial prêt';
          else if (qui.boss) note = 'Boss';
          if (pret) etiquette += ', son coup spécial est prêt';
        } else {
          const actif = attendue && rang === etat.actif;
          dessin.racine.classList.toggle('lutteur--actif', actif);
          const sur = intentions.filter((intention) => intention.cible === rang || intention.cible === -1);
          const gros = sur.some((intention) => intention.special);
          dessin.racine.classList.toggle('lutteur--menace', gros);
          if (actif) marque = 'Son tour';
          else if (qui.garde && (bataille.occupe || etat.issue === '')) marque = 'Protégée';
          if (gros) note = `Gros coup${INSECABLE}!`;
          else if (sur.length > 1) note = `Visée ×${sur.length}`;
          else if (sur.length === 1) note = 'Visée';
          if (actif) etiquette += ', à elle de jouer';
          if (note) etiquette += `, ${note.toLowerCase()}`;
        }
        if (camp === 'autres') dessin.racine.disabled = !attendue || qui.vie <= 0;
        ecrire(dessin.marque, marque);
        dessin.marque.hidden = marque === '';
        ecrire(dessin.note, note);
        dessin.racine.setAttribute('aria-label', etiquette);
      });
    }

    // Les trois actions de la carte dont c'est le tour.
    const possibles = attendue ? actionsPossibles(etat) : null;
    actions.hidden = etat.issue !== '' && !bataille.occupe;
    pied.hidden = actions.hidden;
    for (const bouton of Object.values(boutons)) bouton.disabled = !possibles;
    if (possibles) {
      const moi = etat.siens[etat.actif];
      const cible = etat.autres[bataille.cible];
      const coup = avantage(moi.type, cible.type);
      const mot = coup > 100 ? ' · coup fort' : coup < 100 ? ' · peu efficace' : '';
      ecrire(effetDeLAttaque, `−${nombre(degatsDe(moi, cible, 100))}${mot}`);
      ecrire(nomDuSpecial, TYPES[moi.type].special);
      boutons.s.disabled = !possibles.special;
      boutons.s.classList.toggle('bataille__action--pret', possibles.special);
      const coef = REGLES_DU_COMBAT.speciaux[moi.type];
      if (!possibles.special) ecrire(effetDuSpecial, `${moi.jauge} cran${moi.jauge > 1 ? 's' : ''} sur ${REGLES_DU_COMBAT.jauge}`);
      else if (moi.type === VITESSE) ecrire(effetDuSpecial, 'Sur toutes les cartes');
      else ecrire(effetDuSpecial, `−${nombre(degatsDe(moi, cible, coef))}${mot}`);
    }
    ecrire(recit, bataille.lignes.join('\n'));
  }

  function raconter(ligne) {
    bataille.lignes.push(ligne);
    bataille.lignes = bataille.lignes.slice(-LIGNES_DU_RECIT);
  }

  /** Un nombre qui s'envole au-dessus d'une carte touchée. */
  function envoler(dessin, texte, classe) {
    const bulle = creer('span', `lutteur__degats ${classe}`.trim(), texte);
    dessin.racine.append(bulle);
    const vol = animer(bulle, [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 -10px', offset: 0.25 }, { opacity: 0, translate: '0 -34px' }], { duration: 900, easing: 'ease-out' });
    if (vol) vol.finished.then(() => bulle.remove(), () => bulle.remove());
    else setTimeout(() => bulle.remove(), 700);
  }

  /**
   * Montre ce qui vient de se passer, fait après fait (voir « jouer » dans js/combat.js) : chaque coup a son
   * mouvement, son nombre et sa ligne dans le récit. S'arrête si on quitte le combat entre-temps.
   */
  async function derouler(faits, numero) {
    const { vu, dessins } = bataille;
    for (const fait of faits) {
      if (numero !== tirage) return false;
      if (fait.sorte === 'garde') {
        vu.siens[fait.de].garde = true;
        vu.siens[fait.de].jauge = Math.min(REGLES_DU_COMBAT.jauge, vu.siens[fait.de].jauge + 1);
        raconter(`${titreDe('siens', fait.de)} se protège.`);
        dessinerLaBataille();
        await attendre(PAUSE_COURTE);
      } else if (fait.sorte === 'coup') {
        const [deQui, surQui] = fait.camp === 'siens' ? ['siens', 'autres'] : ['autres', 'siens'];
        const attaquant = vu[deQui][fait.de];
        const touchee = vu[surQui][fait.vers];
        touchee.vie = Math.max(0, touchee.vie - fait.degats);
        attaquant.jauge = fait.special ? 0 : Math.min(REGLES_DU_COMBAT.jauge, attaquant.jauge + 1);
        const sens = fait.camp === 'siens' ? -1 : 1;
        animer(dessins[deQui][fait.de].racine, [{ translate: '0 0' }, { translate: `0 ${sens * 14}px`, offset: 0.4 }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
        animer(dessins[surQui][fait.vers].racine, [{ translate: '0 0' }, { translate: '-5px 0' }, { translate: '5px 0' }, { translate: '-3px 0' }, { translate: '0 0' }], { duration: 300, delay: 110 });
        envoler(dessins[surQui][fait.vers], `−${nombre(fait.degats)}`, fait.effet > 0 ? 'lutteur__degats--fort' : fait.effet < 0 ? 'lutteur__degats--faible' : '');
        const cible = titreDe(surQui, fait.vers);
        const special = TYPES[bataille[deQui][fait.de].type].special;
        let ligne = fait.special ? `${titreDe(deQui, fait.de)} lâche ${special} sur ${cible}${INSECABLE}: −${nombre(fait.degats)}.` : `${titreDe(deQui, fait.de)} frappe ${cible}${INSECABLE}: −${nombre(fait.degats)}.`;
        if (fait.effet > 0) ligne += ` Coup fort${INSECABLE}!`;
        if (fait.effet < 0) ligne += ' Peu efficace.';
        if (fait.garde) ligne += ' Protégée.';
        if (fait.ko) ligne += ` ${cible} est hors combat.`;
        raconter(ligne);
        dessinerLaBataille();
        await attendre(fait.camp === 'siens' ? PAUSE_D_UN_COUP : PAUSE_D_UNE_REPONSE);
      } else if (fait.sorte === 'vide') {
        const surQui = fait.camp === 'siens' ? 'autres' : 'siens';
        vu[surQui][fait.vers].jauge = 0;
        raconter(`Le coup spécial de ${titreDe(surQui, fait.vers)} est vidé.`);
        dessinerLaBataille();
        await attendre(PAUSE_COURTE);
      } else if (fait.sorte === 'tour') {
        raconter(`Tour ${fait.numero}. À toi de jouer.`);
      }
    }
    return numero === tirage;
  }

  /** Une copie de l'état du combat, pour le montrer sans y toucher. */
  const copieDe = (etat) => ({ ...etat, siens: etat.siens.map((carte) => ({ ...carte })), autres: etat.autres.map((carte) => ({ ...carte })) });

  /** Elle joue : l'action de la carte dont c'est le tour, puis, s'il y a lieu, la réponse des cartes adverses. */
  async function agir(sorte) {
    if (!bataille || bataille.occupe || bataille.etat.issue !== '') return;
    const rendu = jouer(bataille.etat, sorte, bataille.cible);
    if (!rendu) return;
    const numero = tirage;
    bataille.occupe = true;
    bataille.etat = rendu.etat;
    const jusquAuBout = await derouler(rendu.faits, numero);
    if (!jusquAuBout || !bataille) return;
    bataille.vu = copieDe(rendu.etat);
    bataille.occupe = false;
    if (rendu.etat.issue !== '') {
      finir();
      return;
    }
    bataille.cible = cibleDOffice();
    dessinerLaBataille();
  }

  /** Sur un écran étroit, la fin du combat est sous les cartes : on y descend, et on y reste quand elle grandit. */
  function montrerLaFin() {
    if (typeof fin.scrollIntoView === 'function') fin.scrollIntoView({ block: 'nearest', behavior: animationsReduites() ? 'auto' : 'smooth' });
  }

  /** Le combat est fini : les étoiles, puis, s'il est gagné, la victoire part au service. */
  function finir() {
    const { etat, combat } = bataille;
    const gagne = etat.issue === 'gagne';
    dessinerLaBataille();
    fin.hidden = false;
    fin.classList.toggle('bataille__fin--perdue', !gagne);
    montrerLaFin();
    ecrire(issue, gagne ? `Victoire${INSECABLE}!` : 'Défaite.');
    const masque = objectifsAtteints(etat, combat.boss);
    listeDesObjectifs.hidden = !gagne;
    listeDesObjectifs.replaceChildren(
      ...objectifsDUnCombat(combat.boss).map((objectif) => {
        const atteint = (masque & objectif.masque) !== 0;
        const li = creer('li', atteint ? 'bataille__objectif bataille__objectif--atteint' : 'bataille__objectif');
        const etoile = creer('span', 'bataille__etoile');
        etoile.innerHTML = ETOILE;
        li.append(etoile, creer('span', '', objectif.texte), creer('span', 'visuellement-cache', atteint ? ' : atteint' : ' : pas atteint'));
        return li;
      }),
    );
    suivant.hidden = true;
    renvoyer.hidden = true;
    if (!gagne) {
      ecrire(gain, etat.tour > REGLES_DU_COMBAT.toursMax ? `Le combat a duré plus de ${REGLES_DU_COMBAT.toursMax} tours. Change d'équipe, ou attaque davantage.` : "Change d'équipe, ou reviens avec des cartes plus fortes. Regarde les types des cartes adverses avant de choisir les tiennes.");
      issue.focus({ preventScroll: true });
      return;
    }
    issue.focus({ preventScroll: true });
    envoyer();
  }

  /** Le combat d'après, dans l'ordre de l'aventure, s'il est ouvert : { id, boss, chapitre } ou null. */
  function combatDApres() {
    const etat = etatDeLAventure(app.aventure.chapitres(), app.aventure.etat().victoires);
    const tous = etat.chapitres.flatMap((chapitre) => chapitre.combats);
    const rang = tous.findIndex((combat) => combat.id === bataille.id);
    const apres = rang >= 0 ? tous[rang + 1] : null;
    return apres && apres.ouvert ? apres : null;
  }

  /** Envoie la victoire au service, et dit ce qu'il en a fait. Si rien ne revient, on peut la renvoyer. */
  async function envoyer() {
    if (!bataille || bataille.etat.issue !== 'gagne') return;
    const numero = tirage;
    const laBataille = bataille;
    renvoyer.hidden = true;
    ecrire(gain, 'Ta victoire part chez le service des comptes…');
    const reponse = await app.aventure.terminer(laBataille.id, laBataille.equipe, laBataille.etat.actions);
    if (numero !== tirage || bataille !== laBataille) return;
    if (!reponse.ok) {
      ecrire(gain, `${messageDErreur(reponse.erreur)} Ta victoire n'est pas encore comptée.`);
      renvoyer.hidden = false;
      return;
    }
    const victoire = reponse.victoire;
    if (victoire.etat !== 'gagne') {
      ecrire(gain, messageDUnRefus(victoire.refus));
      return;
    }
    let texte;
    if (victoire.gemmes > 0) {
      texte = `Tu gagnes ${nombre(victoire.gemmes)} gemmes.`;
      if (victoire.chapitre) texte += ` Tu as toutes les étoiles de ${laBataille.chapitre.annee}${INSECABLE}: ${REGLES_DE_L_AVENTURE.chapitre} gemmes de plus sont comprises.`;
      jouerUnSonDesCartes(app.sons, 'gemmes');
    } else texte = 'Tu avais déjà gagné tout ce que ce combat rapporte.';
    ecrire(gain, texte);
    const apres = combatDApres();
    suivant.hidden = !apres;
    if (apres) {
      suivant.dataset.combat = apres.id;
      ecrire(suivant.firstElementChild, apres.boss ? 'Affronter le boss' : apres.id.split('-')[1] === '1' ? 'Chapitre suivant' : 'Combat suivant');
    }
    montrerLaFin();
  }

  /** Lance un combat : les deux camps se préparent, et la première carte attend son action. */
  function commencer(id) {
    const trouve = trouverLeCombat(app.aventure.chapitres(), id);
    tirage += 1;
    const siens = equipeAuCombat(equipe.map(trait));
    const autres = ennemisAuCombat(trouve.combat, trait);
    const etat = debutDuCombat(siens, autres);
    bataille = { id, combat: trouve.combat, chapitre: trouve.chapitre, equipe: equipe.slice(), siens, autres, etat, vu: copieDe(etat), cible: 0, voulue: -1, occupe: false, lignes: [], dessins: null };
    bataille.dessins = { autres: autres.map((_, rang) => lutteur('autres', rang)), siens: siens.map((_, rang) => lutteur('siens', rang)) };
    rangees.autres.replaceChildren(...bataille.dessins.autres.map((dessin) => dessin.racine));
    rangees.siens.replaceChildren(...bataille.dessins.siens.map((dessin) => dessin.racine));
    bataille.cible = cibleDOffice();
    const rang = trouve.place + 1;
    ecrire(titreDeLaBataille, trouve.combat.boss ? `Année ${trouve.chapitre.annee} · Le boss` : `Année ${trouve.chapitre.annee} · Combat ${rang} sur ${COMBATS_PAR_CHAPITRE}`);
    raconter('Touche la carte adverse que tu vises, puis choisis une action. Tes cartes jouent de gauche à droite.');
    fin.hidden = true;
    dessinerLaBataille();
  }

  function quitterLaBataille() {
    tirage += 1;
    bataille = null;
    rangees.autres.replaceChildren();
    rangees.siens.replaceChildren();
  }

  // ---------- L'écran ----------

  function montrer(vue) {
    hall.hidden = vue !== 'hall';
    scene.hidden = vue !== 'bataille';
  }

  function afficher() {
    app.cartes.regarder(true); // ses cartes viennent du service des comptes
    app.aventure.regarder(true); // ses victoires aussi
    const demande = app.combat || '';
    if (demande !== '' && bataille && bataille.id === demande) {
      // Le combat en cours, redemandé par son adresse : on le remontre où il en est.
      montrer('bataille');
      dessinerLaBataille();
      return;
    }
    if (demande !== '' && demande === prevu && equipePrete() && trouverLeCombat(app.aventure.chapitres(), demande)) {
      prevu = '';
      montrer('bataille');
      commencer(demande);
      return;
    }
    // Une adresse de combat qu'on n'a pas demandée d'ici (un rechargement, un lien) : le hall, où on le lance.
    prevu = '';
    quitterLaBataille();
    if (demande !== '' && location.hash !== '#aventure') history.replaceState(null, '', '#aventure');
    montrer('hall');
    dessinerLeHall();
  }

  function reinitialiser() {
    fermerLeChoix();
    // On reste sur ce combat : rien à ranger. Sinon il s'arrête là, et ce qu'il montrait quitte la page.
    if (surLEcran() && bataille && app.combat === bataille.id) return;
    quitterLaBataille();
    if (!surLEcran()) {
      app.cartes.regarder(false);
      app.aventure.regarder(false);
      dernier = '';
      anneeChoisie = false;
      laTroupe.replaceChildren();
      rencontres.replaceChildren();
      frise.replaceChildren();
    }
  }

  ecrireLesRegles();
  element('aventure-creer').addEventListener('click', () => app.ecranDuCompte.ouvrir('inscription'));
  element('aventure-connecter').addEventListener('click', () => app.ecranDuCompte.ouvrir('connexion'));
  element('aventure-boosters').addEventListener('click', () => app.aller('cartes'));
  element('aventure-reessayer').addEventListener('click', () => {
    app.cartes.actualiser();
    app.aventure.actualiser();
  });
  element('aventure-conseil').addEventListener('click', () => {
    const conseillee = conseil(prochainCombat());
    if (conseillee.length < EQUIPE) return;
    equipe = conseillee;
    aLaMain = true;
    const prochain = prochainCombat();
    dernier = prochain ? "Voici l'équipe conseillée pour ton prochain combat." : "Voici l'équipe conseillée.";
    dessinerLeHall();
  });
  continuer.addEventListener('click', () => {
    const prochain = prochainCombat();
    if (prochain) demander(prochain.id);
  });
  frise.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-annee]') : null;
    if (!bouton) return;
    anneeOuverte = Number(bouton.dataset.annee);
    anneeChoisie = true;
    dessinerLeHall();
    const pareil = frise.querySelector(`[data-annee="${anneeOuverte}"]`);
    if (pareil) pareil.focus({ preventScroll: true });
  });
  rencontres.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-combat]') : null;
    if (bouton) demander(bouton.dataset.combat);
  });

  // La fenêtre où l'on choisit une carte.
  element('choix-carte-fermer').addEventListener('click', fermerLeChoix);
  recherche.addEventListener('input', () => {
    pages = 1;
    dessinerLeChoix();
  });
  typesDuChoix.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-type]') : null;
    if (!bouton) return;
    typeMontre = Number(bouton.dataset.type);
    pages = 1;
    dessinerLeChoix();
    const pareil = typesDuChoix.querySelector(`[data-type="${typeMontre}"]`);
    if (pareil) pareil.focus({ preventScroll: true });
  });
  grilleDuChoix.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-id]') : null;
    if (bouton) choisirUneCarte(bouton.dataset.id);
  });
  plusDuChoix.addEventListener('click', () => {
    pages += 1;
    dessinerLeChoix();
  });
  // Un clic à côté de la fenêtre la ferme ; la touche Échap aussi (le navigateur s'en charge).
  choix.addEventListener('click', (evenement) => {
    if (evenement.target !== choix) return;
    const cadre = choix.getBoundingClientRect();
    const dedans = evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    if (!dedans) fermerLeChoix();
  });
  choix.addEventListener('close', () => {
    grilleDuChoix.replaceChildren();
    place = -1;
  });

  // Le combat.
  rangees.autres.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-cible]') : null;
    if (!bouton || bouton.disabled || !bataille || bataille.occupe || bataille.etat.issue !== '') return;
    bataille.cible = Number(bouton.dataset.cible);
    bataille.voulue = bataille.cible; // elle garde sa cible d'une carte à l'autre, tant qu'elle est debout
    dessinerLaBataille();
  });
  boutons.a.addEventListener('click', () => agir('a'));
  boutons.p.addEventListener('click', () => agir('p'));
  boutons.s.addEventListener('click', () => agir('s'));
  renvoyer.addEventListener('click', envoyer);
  suivant.addEventListener('click', () => {
    const id = suivant.dataset.combat;
    quitterLaBataille();
    // La même équipe repart, si elle l'a toujours.
    tenirLEquipe();
    if (id && equipePrete()) {
      prevu = id;
      app.aller('aventure', id);
    } else app.aller('aventure');
  });
  element('bataille-rejouer').addEventListener('click', () => {
    if (!bataille) return;
    const id = bataille.id;
    if (!equipePrete()) {
      app.aller('aventure');
      return;
    }
    montrer('bataille');
    commencer(id);
    titreDeLaBataille.focus({ preventScroll: true });
  });
  element('bataille-retour').addEventListener('click', () => app.aller('aventure'));
  element('bataille-abandonner').addEventListener('click', () => app.aller('aventure'));

  // Son compte, ses cartes ou ses victoires changent : le hall suit. Un combat en cours, lui, ne bouge pas, sauf
  // si elle n'est plus connectée : il n'y a alors plus personne pour qui le compter.
  const suivre = () => {
    if (!surLEcran()) return;
    if (bataille) {
      if (!app.compte.etat().connecte) app.aller('aventure');
      return;
    }
    dessinerLeHall();
  };
  app.compte.ecouter(suivre);
  app.cartes.ecouter(suivre);
  app.aventure.ecouter(suivre);

  return { afficher, reinitialiser };
}
