// GOTY Club : l'écran GOAT, le hall du tournoi (« Game of All Time », le jeu de tous les temps).
// On y choisit son tournoi : le grand, tiré de tous les nommés ; celui de ses propres GOTY ; ou un tournoi
// par catégorie (RPG, FPS, plateforme…). On y reprend un tournoi commencé, et on y retrouve son palmarès :
// le vainqueur de chaque tournoi terminé, édition après édition.

import { anneesDe, gotyDe, jeuxDe, premiereAnneeLibre } from './logique.js';
import { CATEGORIES } from './categories.js';
import {
  FAVORIS_PAR_ANNEE,
  MINIMUM,
  admisAuGrandTournoi,
  creerTournoi,
  dansLaCategorie,
  etatDuTournoi,
  lancer,
  nombreDeNommes,
  nomDeLEdition,
  nomDuTournoi,
  participantsAuHasard,
  participantsDeLaListe,
  participantsDesNommes,
  poidsParNotoriete,
  premiersNommes,
  taillesPossibles,
  tournoiEnCours,
} from './tournoi.js';
import { animationsReduites, animer, annoncer, attribut, copierGabarit, creer, ecrire, poserJaquette } from './dom.js';

/** Le nombre de petites jaquettes montrées quand on choisit une catégorie : un aperçu de ses jeux. */
const APERCU = 12;

/** La largeur d'une petite jaquette à l'écran (voir « .vignette » dans css/styles.css). */
const LARGEUR_DES_VIGNETTES = '52px';

/** Un nombre écrit à la française, avec une espace insécable entre les milliers : « 1 920 ». */
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Ce que le grand tournoi dit sous ses tailles, selon la façon dont ses jeux sont choisis. */
const NOTES_DES_TIRAGES = {
  favoris: `Le sort choisit parmi les ${FAVORIS_PAR_ANNEE} jeux les plus populaires de chaque année. Jamais deux fois le même tournoi.`,
  hasard: 'Le sort choisit parmi tous les jeux, autant dans chaque année, avec un peu plus de chances pour les plus connus.',
};

export function creerGoat(app) {
  const reprise = document.getElementById('goat-reprise');
  const detailDeLaReprise = document.getElementById('goat-reprise-detail');
  const reprendre = document.getElementById('goat-reprendre');
  const tirages = document.getElementById('goat-tirages');
  const noteDuTirage = document.getElementById('goat-tirage-note');
  const tailles = document.getElementById('goat-tailles');
  const aideDeLaListe = document.getElementById('goat-liste-aide');
  const jeuxDeLaListe = document.getElementById('goat-liste-jeux');
  const voirLaListe = document.getElementById('goat-liste-voir');
  let jeuxAffiches = ''; // les GOTY dont les petites jaquettes sont déjà en place
  const lancerLaListe = document.getElementById('goat-liste-lancer');
  const creerLaListe = document.getElementById('goat-liste-creer');
  const blocDesCategories = document.getElementById('goat-categories');
  const choixDesCategories = document.getElementById('goat-categories-choix');
  const zoneDeLaCategorie = document.getElementById('goat-categorie-zone');
  const nomDeLaCategorie = document.getElementById('goat-categorie-nom');
  const detailDeLaCategorie = document.getElementById('goat-categorie-detail');
  const jeuxDeLaCategorie = document.getElementById('goat-categorie-jeux');
  const taillesDeLaCategorie = document.getElementById('goat-categorie-tailles');
  const avertissement = document.getElementById('goat-avertissement');
  const sacres = document.getElementById('goat-sacres');
  const grilleDesSacres = document.getElementById('goat-sacres-grille');
  const zoneRevoir = document.getElementById('goat-revoir-zone');

  /** Un bouton de taille : « 64 jeux, 63 duels ». Un tournoi de 64 jeux, c'est 63 duels. */
  function boutonDeTaille(taille) {
    const bouton = copierGabarit('gabarit-taille');
    bouton.dataset.taille = taille;
    bouton.querySelector('.taille__nombre').textContent = taille;
    bouton.querySelector('.taille__duels').textContent = `${taille - 1} duels`;
    return bouton;
  }

  /** Une petite jaquette, avec le nom du jeu au survol et pour les lecteurs d'écran. */
  function vignetteDe(jeu, annee) {
    const vignette = creer('li', 'vignette');
    vignette.title = `${annee}\u00a0: ${jeu.title}`;
    const jaquette = copierGabarit('gabarit-jaquette');
    poserJaquette(jaquette, app.jaquettes, jeu.id, LARGEUR_DES_VIGNETTES);
    vignette.append(jaquette, creer('span', 'visuellement-cache', `${annee}\u00a0: ${jeu.title}`));
    return vignette;
  }

  // Les tailles du grand tournoi, créées une fois pour toutes.
  for (const taille of taillesPossibles(app.nommes)) tailles.append(boutonDeTaille(taille));

  // Les jeux du grand tournoi : « Les favoris » (le sort parmi les vingt premiers nommés de chaque année) ou
  // « Au hasard » (le sort parmi tous les nommés). Dans les deux cas, chaque tournoi réunit d'autres jeux, et
  // les jeux mobiles n'en sont pas : ils ont leurs propres tournois. Le choix tient tant que la page reste ouverte.
  let tirageChoisi = 'favoris';
  const admis = admisAuGrandTournoi(app.categories);
  // Dans tous les tirages, les jeux les plus connus ont un peu plus de chances de sortir (voir js/tournoi.js).
  const poids = poidsParNotoriete(app.notoriete);
  document.getElementById('goat-tirage-hasard').textContent = `Parmi les ${enMilliers(nombreDeNommes(app.nommes, admis))} jeux`;
  function afficherLeTirage() {
    for (const bouton of tirages.querySelectorAll('[data-tirage]')) {
      attribut(bouton, 'aria-pressed', bouton.dataset.tirage === tirageChoisi ? 'true' : 'false');
    }
    ecrire(noteDuTirage, NOTES_DES_TIRAGES[tirageChoisi]);
  }
  tirages.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('[data-tirage]');
    if (!bouton || bouton.dataset.tirage === tirageChoisi) return;
    tirageChoisi = bouton.dataset.tirage;
    afficherLeTirage();
    annoncer(`${bouton.querySelector('.categorie__nom').textContent}. ${NOTES_DES_TIRAGES[tirageChoisi]}`); // pour les lecteurs d'écran
  });

  // Les catégories : un bouton par catégorie qui a assez de jeux pour un tournoi, créé une fois pour toutes.
  // Sans le fichier des catégories, aucune n'a de jeux : le bloc reste caché.
  // Elles puisent dans tout le catalogue : les nommés de chaque année, puis la réserve (les jeux hors GOTY).
  const categories = new Map(); // identifiant → { nom, filtre, nombre, tailles, bouton, etoile }
  for (const categorie of CATEGORIES) {
    const filtre = dansLaCategorie(app.categories, categorie.id);
    const possibles = taillesPossibles(app.catalogue, filtre);
    if (possibles.length === 0) continue;
    const nombre = nombreDeNommes(app.catalogue, filtre);
    const bouton = copierGabarit('gabarit-categorie');
    bouton.dataset.categorie = categorie.id;
    bouton.querySelector('.categorie__nom').textContent = categorie.nom;
    bouton.querySelector('.categorie__nombre').textContent = `${enMilliers(nombre)} jeux`;
    categories.set(categorie.id, {
      nom: categorie.nom,
      filtre,
      nombre,
      tailles: possibles,
      bouton,
      etoile: bouton.querySelector('.categorie__sacre'),
    });
    choixDesCategories.append(bouton);
  }
  blocDesCategories.hidden = categories.size === 0;
  let categorieChoisie = ''; // l'identifiant de la catégorie ouverte, ou '' si aucune
  let categorieAffichee = ''; // celle dont l'aperçu et les tailles sont déjà en place

  /** Lance un tournoi et ouvre l'écran des duels. Il remplace le tournoi en cours, s'il y en a un. */
  function demarrer(tournoi) {
    if (!tournoi) return;
    app.relireLeGoat(); // au cas où un tournoi aurait été joué dans un autre onglet
    app.changerGoat(lancer(app.goat, tournoi));
    app.sons.jouer('tour');
    app.aller('duel');
  }

  tailles.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('.taille');
    if (!bouton) return;
    const taille = Number(bouton.dataset.taille);
    const auHasard = tirageChoisi === 'hasard';
    const profondeur = auHasard ? Infinity : FAVORIS_PAR_ANNEE;
    const participants = participantsAuHasard(app.nommes, taille, Math.random, profondeur, admis, poids);
    demarrer(creerTournoi('nommes', participants, null, auHasard));
  });
  lancerLaListe.addEventListener('click', () => {
    demarrer(creerTournoi('liste', participantsDeLaListe(app.nommes, app.liste)));
  });
  creerLaListe.addEventListener('click', () => {
    app.aller('creation', premiereAnneeLibre(app.nommes, app.liste));
  });
  voirLaListe.addEventListener('click', () => app.aller('liste'));
  reprendre.addEventListener('click', () => app.aller('duel'));
  document.getElementById('goat-revoir').addEventListener('click', () => app.aller('duel'));

  // Un clic sur une catégorie l'ouvre : ses jeux et ses tailles s'affichent dessous. Un second clic la referme.
  choixDesCategories.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('.categorie');
    if (!bouton) return;
    categorieChoisie = categorieChoisie === bouton.dataset.categorie ? '' : bouton.dataset.categorie;
    afficherLesCategories();
    if (!categorieChoisie) return;
    const ouverte = categories.get(categorieChoisie);
    annoncer(`${ouverte.nom}\u00a0: ${enMilliers(ouverte.nombre)} jeux. Choisis combien prennent le départ.`); // pour les lecteurs d'écran
    animer(zoneDeLaCategorie, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], {
      duration: 260,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    });
    // Sur un petit écran, les tailles peuvent être sous le bas de la fenêtre : on descend juste assez pour les voir.
    zoneDeLaCategorie.scrollIntoView({ block: 'nearest', behavior: animationsReduites() ? 'auto' : 'smooth' });
  });
  taillesDeLaCategorie.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('.taille');
    const categorie = categories.get(categorieChoisie);
    if (!bouton || !categorie) return;
    const participants = participantsDesNommes(app.catalogue, Number(bouton.dataset.taille), Math.random, categorie.filtre, poids);
    demarrer(creerTournoi('nommes', participants, categorieChoisie));
  });

  /** Les boutons des catégories, et sous eux la catégorie ouverte : quelques-uns de ses jeux et ses tailles. */
  function afficherLesCategories() {
    for (const [id, categorie] of categories) {
      attribut(categorie.bouton, 'aria-pressed', id === categorieChoisie ? 'true' : 'false');
      categorie.etoile.hidden = (app.goat.sacres.categories[id] || []).length === 0; // une étoile : cette catégorie a déjà son GOAT
    }
    const categorie = categories.get(categorieChoisie);
    zoneDeLaCategorie.hidden = !categorie;
    if (!categorie || categorieAffichee === categorieChoisie) return;
    categorieAffichee = categorieChoisie;
    ecrire(nomDeLaCategorie, categorie.nom);
    ecrire(detailDeLaCategorie, `\u00a0: ${enMilliers(categorie.nombre)} jeux. Choisis combien prennent le départ.`);
    jeuxDeLaCategorie.replaceChildren(
      ...premiersNommes(app.catalogue, APERCU, categorie.filtre).map((jeu) => vignetteDe(jeu, jeu.annee)),
    );
    taillesDeLaCategorie.replaceChildren(...categorie.tailles.map(boutonDeTaille));
  }

  // ---------- Le palmarès : « Tes GOAT » ----------

  /**
   * Le jeu d'un sacre tel que le site l'écrit aujourd'hui : si son titre ou son studio ont été corrigés
   * depuis le tournoi, c'est le nouveau qu'on montre. Un jeu qui n'est plus dans le fichier garde le sien.
   */
  function jeuDuSacre(sacre) {
    const actuel = jeuxDe(app.nommes, app.liste, sacre.annee).find((jeu) => jeu.id === sacre.id);
    return actuel ? { ...sacre, title: actuel.title, studio: actuel.studio } : sacre;
  }

  /** « élu parmi 64 jeux tirés au sort » : les jeux qu'une édition a réunis. « sorte » : 'nommes', 'liste' ou 'categorie'. */
  function parmi(sacre, sorte) {
    if (sorte === 'liste') return `élu parmi ${sacre.parmi} GOTY`;
    if (sorte === 'categorie') return `élu parmi ${sacre.parmi} jeux de cette catégorie`;
    return `élu parmi ${sacre.parmi} jeux${sacre.auHasard ? ' tirés au sort' : ''}`;
  }

  /** La carte d'un GOAT en titre : le vainqueur de la dernière édition d'un tournoi. */
  function carteDuSacre(sacre, etiquette, details) {
    const jeu = jeuDuSacre(sacre);
    const carte = copierGabarit('gabarit-sacre');
    carte.querySelector('.sacre__sorte').textContent = etiquette;
    carte.querySelector('.sacre__titre').textContent = jeu.title;
    carte.querySelector('.sacre__details').textContent = jeu.studio ? `${jeu.annee} · ${jeu.studio}` : jeu.annee;
    carte.querySelector('.sacre__parmi').textContent = details;
    poserJaquette(carte.querySelector('.jaquette'), app.jaquettes, jeu.id, '126px');
    return carte;
  }

  /** Une édition précédente, en petit : « Première édition », le jeu, son année et les jeux qu'elle avait réunis. */
  function ligneDEdition(sacre, numero, sorte) {
    const jeu = jeuDuSacre(sacre);
    const ligne = copierGabarit('gabarit-edition');
    ligne.querySelector('.edition__numero').textContent = nomDeLEdition(numero);
    ligne.querySelector('.edition__titre').textContent = jeu.title;
    ligne.querySelector('.edition__details').textContent = `${jeu.annee} · ${parmi(jeu, sorte)}.`;
    poserJaquette(ligne.querySelector('.jaquette'), app.jaquettes, jeu.id, '54px');
    return ligne;
  }

  /**
   * Le palmarès d'un tournoi : son GOAT en titre (le vainqueur de la dernière édition) en grande carte,
   * et dessous, en petit, les éditions précédentes, de la plus récente à la première.
   */
  function palmaresDe(editions, etiquette, sorte) {
    const groupe = creer('div', 'palmares-goat');
    const derniere = editions.length;
    groupe.append(carteDuSacre(editions[derniere - 1], etiquette, `${nomDeLEdition(derniere)} · ${parmi(editions[derniere - 1], sorte)}.`));
    if (derniere > 1) {
      const precedentes = creer('ol', 'palmares-goat__precedentes');
      precedentes.setAttribute('aria-label', `${etiquette}\u00a0: éditions précédentes`);
      for (let numero = derniere - 1; numero >= 1; numero -= 1) precedentes.append(ligneDEdition(editions[numero - 1], numero, sorte));
      groupe.append(precedentes);
    }
    return groupe;
  }

  function afficher() {
    // Un tournoi commencé et pas fini : on propose de le reprendre, et on prévient qu'un nouveau le remplace.
    const enCours = tournoiEnCours(app.goat);
    reprise.hidden = !enCours;
    avertissement.hidden = !enCours;
    if (enCours) {
      const etat = etatDuTournoi(enCours);
      ecrire(
        detailDeLaReprise,
        `${nomDuTournoi(enCours)}\u00a0: ${etat.nomDuTour.toLowerCase()}, duel ${etat.duel} sur ${etat.duels}.`,
      );
    }

    // Le tournoi de ses GOTY : les jeux qu'on a élus dans « Ma liste » s'affrontent entre eux. Il en faut au moins deux.
    // On les montre en petites jaquettes, pour qu'on voie tout de suite de quels jeux il s'agit.
    const gotys = [];
    for (const annee of anneesDe(app.nommes)) {
      const jeu = gotyDe(app.nommes, app.liste, annee);
      if (jeu) gotys.push({ annee, jeu });
    }
    const assez = gotys.length >= MINIMUM;
    ecrire(
      aideDeLaListe,
      assez
        ? `Les ${gotys.length} jeux que tu as élus dans «\u00a0Ma liste\u00a0» s'affrontent entre eux. Il n'en restera qu'un\u00a0: le GOAT de ta liste.`
        : "Ce tournoi fait s'affronter les jeux de ta liste. Élis d'abord au moins deux GOTY dans «\u00a0Créer ma liste\u00a0».",
    );
    lancerLaListe.hidden = !assez;
    voirLaListe.hidden = !assez;
    creerLaListe.hidden = assez;
    jeuxDeLaListe.hidden = gotys.length === 0;
    const cle = gotys.map(({ jeu }) => jeu.id).join(',');
    if (cle !== jeuxAffiches) {
      jeuxAffiches = cle;
      jeuxDeLaListe.replaceChildren(...gotys.map(({ annee, jeu }) => vignetteDe(jeu, annee)));
    }

    afficherLeTirage();
    afficherLesCategories();

    // Le palmarès : un bloc par tournoi déjà terminé au moins une fois. Le grand tournoi, celui de la liste,
    // puis les catégories. Chaque tournoi terminé y ajoute une édition ; aucune n'est retirée.
    const { nommes: duGrandTournoi, liste: deLaListe, categories: parCategorie } = app.goat.sacres;
    const blocs = [];
    if (duGrandTournoi.length > 0) blocs.push(palmaresDe(duGrandTournoi, 'GOAT du grand tournoi', 'nommes'));
    if (deLaListe.length > 0) blocs.push(palmaresDe(deLaListe, 'GOAT de ta liste', 'liste'));
    for (const categorie of CATEGORIES) {
      const editions = parCategorie[categorie.id] || [];
      if (editions.length > 0) blocs.push(palmaresDe(editions, `GOAT · ${categorie.nom}`, 'categorie'));
    }
    sacres.hidden = blocs.length === 0;
    grilleDesSacres.replaceChildren(...blocs);
    // Le dernier tournoi terminé est encore en mémoire : on peut revoir son sacre et son tableau.
    zoneRevoir.hidden = !app.goat.tournoi || Boolean(enCours);
  }

  return { afficher, reinitialiser() {} };
}
