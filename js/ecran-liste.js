// GOTY Club : l'écran « Ma liste » (le palmarès, le compteur, « Partager ma liste », « Modifier ma liste »),
// et le GOAT de la liste : le tournoi qui fait s'affronter ses GOTY.
// « Partager ma liste » ouvre la fenêtre de partage : l'affiche de la liste, et la liste en texte à copier.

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
import { ADRESSE_DU_SITE, dessinerLAfficheDeLaListe } from './affiche.js';
import { attribut, copierGabarit, creer, ecrire, poserJaquette, reglerJauge } from './dom.js';

export function creerListe(app) {
  const compte = document.getElementById('liste-compte');
  const indice = document.getElementById('liste-indice');
  const jauge = document.getElementById('liste-jauge');
  const partager = document.getElementById('liste-partager');
  const modifier = document.getElementById('liste-modifier');
  const palmares = document.getElementById('liste-palmares');
  const blocDuGoat = document.getElementById('liste-goat');
  const placeDuGoat = document.getElementById('liste-goat-jaquette');
  const surtitreDuGoat = document.getElementById('liste-goat-sur');
  const titreDuGoat = document.getElementById('liste-goat-titre');
  const aideDuGoat = document.getElementById('liste-goat-aide');
  const lancerLeGoat = document.getElementById('liste-goat-lancer');
  const texteDuBoutonGoat = document.getElementById('liste-goat-bouton');
  let goatAffiche = ''; // l'id du GOAT dont la jaquette est déjà en place

  function afficher() {
    const total = app.annees.length;
    const fait = compter(app.nommes, app.liste);

    ecrire(compte, libelleCompteur(fait, total));
    ecrire(indice, indiceListe(total - fait));
    reglerJauge(jauge, fait, total);
    afficherLeGoat(fait);

    // Une carte par année : pleine si l'année a son GOTY, en pointillés sinon.
    const cartes = app.annees.map((annee, rang) => {
      const jeu = gotyDe(app.nommes, app.liste, annee);
      const carte = copierGabarit(jeu ? 'gabarit-carte' : 'gabarit-carte-vide');
      carte.dataset.annee = annee;
      // La carte et son bouton « Résumé » vont ensemble dans une case : ils arrivent en cascade (voir css/styles.css).
      const caseDeLAnnee = creer('div', 'palmares__case');
      caseDeLAnnee.style.setProperty('--i', Math.min(rang, 16));
      caseDeLAnnee.append(carte);
      carte.querySelector('.carte__annee').textContent = annee;
      if (jeu) {
        carte.querySelector('.carte__titre').textContent = jeu.title;
        carte.querySelector('.carte__studio').textContent = jeu.studio || 'Ajouté par toi';
        poserJaquette(carte.querySelector('.jaquette'), app.jaquettes, jeu.id, '126px');
        attribut(carte, 'aria-label', `${annee}, ${jeu.title}. Modifier`);
        // Le bouton « Résumé » ouvre la fiche du jeu sans quitter la liste. Un jeu ajouté à la main n'en a pas.
        const resume = copierGabarit('gabarit-resume');
        app.fiche.reglerLeBouton(resume, jeu.custom ? null : jeu);
        caseDeLAnnee.append(resume);
      } else {
        attribut(carte, 'aria-label', `${annee}, pas encore de GOTY. Choisir`);
      }
      return caseDeLAnnee;
    });
    palmares.replaceChildren(...cartes);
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
    ecrire(titreDuGoat, 'Ton jeu de tous les temps');
    if (enCours) {
      const etat = etatDuTournoi(enCours);
      ecrire(aideDuGoat, `Tournoi en cours\u00a0: ${etat.nomDuTour.toLowerCase()}, duel ${etat.duel} sur ${etat.duels}.`);
      ecrire(texteDuBoutonGoat, 'Reprendre le tournoi');
    } else {
      // Un autre tournoi en cours (le grand, ou celui d'une catégorie) serait remplacé : on prévient.
      const autreTournoi = tournoiEnCours(app.goat) ? ' Le tournoi en cours sera remplacé.' : '';
      ecrire(aideDuGoat, `Fais s'affronter tes ${fait} GOTY dans un tournoi\u00a0: le vainqueur devient ton GOAT.${autreTournoi}`);
      ecrire(texteDuBoutonGoat, 'Élire mon GOAT');
    }
  }

  /** « Partager ma liste » : la fenêtre de partage, avec l'affiche de la liste et la liste en texte. */
  function partagerLaListe() {
    app.relireLaListe(); // au cas où la liste aurait changé dans un autre onglet
    app.relireLeGoat();
    const goat = goatDeLaListe(app.nommes, app.liste, app.goat);
    const fait = compter(app.nommes, app.liste);
    app.partage.ouvrir({
      titre: 'Partager ma liste',
      fichier: 'goty-club-ma-liste',
      texte: texteDePartage(app.nommes, app.liste, goat),
      copie: 'Ta liste est copiée. Colle-la où tu veux\u00a0!',
      accroche: `Ma liste de GOTY. Fais la tienne sur GOTY Club\u00a0: ${ADRESSE_DU_SITE}`,
      description: `L'affiche de ta liste\u00a0: ${libelleCompteur(fait, app.annees.length)}.`,
      dessiner: () => dessinerLAfficheDeLaListe({ nommes: app.nommes, liste: app.liste, goat, jaquettes: app.jaquettes }),
    });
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

  /** Rien à remettre à neuf ici : la fenêtre de partage est refermée par le chef d'orchestre. */
  function reinitialiser() {}

  return { afficher, reinitialiser };
}
