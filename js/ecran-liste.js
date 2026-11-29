// GOTY Club : l'écran « Ma liste » (le palmarès, le compteur, « Partager ma liste », « Modifier ma liste »),
// et le GOAT de la liste : le tournoi qui fait s'affronter ses GOTY.

import { compter, gotyDe, indiceListe, libelleCompteur, premiereAnneeLibre, texteDePartage } from './logique.js';
import {
  MINIMUM,
  creerTournoi,
  etatDuTournoi,
  goatDeLaListe,
  lancer,
  participantsDeLaListe,
  tournoiEnCours,
} from './tournoi.js';
import { annoncer, attribut, copierGabarit, ecrire, poserJaquette, reglerJauge } from './dom.js';

export function creerListe(app) {
  const compte = document.getElementById('liste-compte');
  const indice = document.getElementById('liste-indice');
  const jauge = document.getElementById('liste-jauge');
  const partager = document.getElementById('liste-partager');
  const modifier = document.getElementById('liste-modifier');
  const copieReussie = document.getElementById('liste-copie-ok');
  const repli = document.getElementById('liste-repli');
  const texteARecopier = document.getElementById('gc-texte');
  const palmares = document.getElementById('liste-palmares');
  const blocDuGoat = document.getElementById('liste-goat');
  const placeDuGoat = document.getElementById('liste-goat-jaquette');
  const surtitreDuGoat = document.getElementById('liste-goat-sur');
  const titreDuGoat = document.getElementById('liste-goat-titre');
  const aideDuGoat = document.getElementById('liste-goat-aide');
  const lancerLeGoat = document.getElementById('liste-goat-lancer');
  const texteDuBoutonGoat = document.getElementById('liste-goat-bouton');
  let goatAffiche = ''; // l'id du GOAT dont la jaquette est déjà en place

  // Où en est la copie : '' (rien demandé), 'reussie' ou 'refusee'. Remis à zéro quand on quitte l'écran.
  let copie = '';

  function afficher() {
    const total = app.annees.length;
    const fait = compter(app.nommes, app.liste);

    ecrire(compte, libelleCompteur(fait, total));
    ecrire(indice, indiceListe(total - fait));
    reglerJauge(jauge, fait, total);
    afficherLaCopie();
    afficherLeGoat(fait);

    // Une carte par année : pleine si l'année a son GOTY, en pointillés sinon.
    const cartes = app.annees.map((annee, rang) => {
      const jeu = gotyDe(app.nommes, app.liste, annee);
      const carte = copierGabarit(jeu ? 'gabarit-carte' : 'gabarit-carte-vide');
      carte.dataset.annee = annee;
      carte.style.setProperty('--i', Math.min(rang, 16)); // les cartes arrivent en cascade (voir css/styles.css)
      carte.querySelector('.carte__annee').textContent = annee;
      if (jeu) {
        carte.querySelector('.carte__titre').textContent = jeu.title;
        carte.querySelector('.carte__studio').textContent = jeu.studio || 'Ajouté par toi';
        poserJaquette(carte.querySelector('.jaquette'), app.jaquettes, jeu.id, '126px');
        attribut(carte, 'aria-label', `${annee}, ${jeu.title}. Modifier`);
      } else {
        attribut(carte, 'aria-label', `${annee}, pas encore de GOTY. Choisir`);
      }
      return carte;
    });
    palmares.replaceChildren(...cartes);
  }

  function afficherLaCopie() {
    copieReussie.hidden = copie !== 'reussie';
    repli.hidden = copie !== 'refusee';
  }

  /** Le tournoi de la liste, s'il est commencé et pas fini. */
  function tournoiDeLaListe() {
    const enCours = tournoiEnCours(app.goat);
    return enCours && enCours.source === 'liste' ? enCours : null;
  }

  /**
   * Le GOAT de la liste : ses GOTY s'affrontent, il n'en reste qu'un (voir l'écran du tournoi).
   * Trois états : pas encore de GOAT, tournoi en cours, GOAT sacré. Rien du tout avec moins de deux GOTY.
   */
  function afficherLeGoat(fait) {
    const sacre = goatDeLaListe(app.nommes, app.liste, app.goat);
    const enCours = tournoiDeLaListe();
    blocDuGoat.hidden = fait < MINIMUM && !sacre && !enCours;
    placeDuGoat.hidden = !sacre;

    if (sacre) {
      ecrire(surtitreDuGoat, 'Ton GOAT');
      ecrire(titreDuGoat, sacre.title);
      ecrire(aideDuGoat, `${sacre.annee}${sacre.studio ? ` · ${sacre.studio}` : ''} · élu parmi ${sacre.parmi} GOTY.`);
      ecrire(texteDuBoutonGoat, 'Rejouer le tournoi');
      if (goatAffiche !== sacre.id) {
        goatAffiche = sacre.id;
        const jaquette = copierGabarit('gabarit-jaquette');
        poserJaquette(jaquette, app.jaquettes, sacre.id, '96px');
        placeDuGoat.replaceChildren(jaquette);
      }
      return;
    }

    goatAffiche = '';
    ecrire(surtitreDuGoat, 'Le tournoi de tes GOTY');
    ecrire(titreDuGoat, 'Et ton GOAT\u00a0?');
    if (enCours) {
      const etat = etatDuTournoi(enCours);
      ecrire(aideDuGoat, `Ton tournoi t'attend\u00a0: ${etat.nomDuTour.toLowerCase()}, duel ${etat.duel} sur ${etat.duels}.`);
      ecrire(texteDuBoutonGoat, 'Reprendre le tournoi');
    } else {
      // Un autre tournoi en cours (le grand, ou celui d'une catégorie) serait remplacé : on prévient.
      const autreTournoi = tournoiEnCours(app.goat) ? ' Le tournoi en cours sera remplacé.' : '';
      ecrire(aideDuGoat, `Fais s'affronter tes ${fait} GOTY\u00a0: il n'en restera qu'un.${autreTournoi}`);
      ecrire(texteDuBoutonGoat, 'Élire mon GOAT');
    }
  }

  /** Copie la liste en texte. Si le navigateur refuse, on montre le texte à copier à la main. */
  async function partagerLaListe() {
    const texte = texteDePartage(app.nommes, app.liste, goatDeLaListe(app.nommes, app.liste, app.goat));
    let reussie = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texte);
        reussie = true;
      }
    } catch {
      reussie = false;
    }
    if (app.ecran !== 'liste') return; // la personne est déjà partie sur un autre écran

    copie = reussie ? 'reussie' : 'refusee';
    texteARecopier.value = texte;
    afficherLaCopie();
    if (reussie) {
      annoncer(copieReussie.textContent);
      // Deux clochettes, et quelques confettis qui partent du bouton : la liste est prête à être collée.
      app.sons.jouer('copie');
      const cadre = partager.getBoundingClientRect();
      app.fete.gerbe(cadre.left + cadre.width / 2, cadre.top + cadre.height / 2, 16);
    } else {
      // Le texte est déjà sélectionné : il ne reste qu'à le copier.
      texteARecopier.focus();
      texteARecopier.select();
    }
  }

  partager.addEventListener('click', partagerLaListe);
  lancerLeGoat.addEventListener('click', () => {
    app.relireLeGoat(); // au cas où un tournoi aurait été joué dans un autre onglet
    // Un tournoi de la liste déjà commencé se reprend. Sinon, un nouveau tirage au sort.
    if (!tournoiDeLaListe()) {
      const tournoi = creerTournoi('liste', participantsDeLaListe(app.nommes, app.liste));
      if (!tournoi) return;
      app.changerGoat(lancer(app.goat, tournoi));
      app.sons.jouer('tour');
    }
    app.aller('duel');
  });
  modifier.addEventListener('click', () => {
    app.aller('creation', premiereAnneeLibre(app.nommes, app.liste));
  });
  palmares.addEventListener('click', (evenement) => {
    const carte = evenement.target.closest('.carte');
    if (carte) app.aller('creation', Number(carte.dataset.annee));
  });

  /** Efface le message de copie : appelé à chaque changement d'écran. */
  function reinitialiser() {
    copie = '';
    texteARecopier.value = '';
    afficherLaCopie();
  }

  return { afficher, reinitialiser };
}
