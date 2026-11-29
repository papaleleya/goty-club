// GOTY Club : l'écran d'accueil (le titre, le grand bouton, les années).

import { compter, gotyDe, premiereAnneeLibre } from './logique.js';
import { attribut, copierGabarit, ecrire } from './dom.js';

export function creerAccueil(app) {
  const depuis = document.getElementById('accueil-depuis');
  const chapo = document.getElementById('accueil-chapo');
  const bouton = document.getElementById('accueil-cta');
  const texteDuBouton = document.getElementById('accueil-cta-texte');
  const voirListe = document.getElementById('accueil-voir-liste');
  const programme = document.getElementById('accueil-programme');

  // Une case par année, créée une fois pour toutes.
  const cases = new Map();
  for (const annee of app.annees) {
    const laCase = copierGabarit('gabarit-case-annee');
    laCase.textContent = annee;
    laCase.dataset.annee = annee;
    laCase.style.setProperty('--i', cases.size); // son rang : les cases arrivent en vague (voir css/styles.css)
    cases.set(annee, laCase);
    programme.append(laCase);
  }

  bouton.addEventListener('click', () => {
    app.aller('creation', premiereAnneeLibre(app.nommes, app.liste));
  });
  voirListe.addEventListener('click', () => app.aller('liste'));
  document.getElementById('accueil-goat').addEventListener('click', () => app.aller('goat'));
  programme.addEventListener('click', (evenement) => {
    const laCase = evenement.target.closest('.case-annee');
    if (laCase) app.aller('creation', Number(laCase.dataset.annee));
  });

  function afficher() {
    const premiere = app.annees[0];
    const fait = compter(app.nommes, app.liste);

    ecrire(depuis, `depuis ${premiere}.`);
    // Le nombre de nommés par année vient du fichier, comme les années : le texte suit si la liste s'allonge.
    ecrire(chapo, `GOTY veut dire «\u00a0Game of the Year\u00a0»\u00a0: le jeu de l'année. Pour chaque année, choisis ton préféré parmi ${app.nommes[premiere].length} jeux, puis partage ta liste avec tes amis.`);
    ecrire(texteDuBouton, fait > 0 ? 'Continuer ma liste' : 'Créer ma liste de GOTY');
    voirListe.hidden = fait === 0;

    for (const [annee, laCase] of cases) {
      const faite = Boolean(gotyDe(app.nommes, app.liste, annee));
      laCase.classList.toggle('est-faite', faite);
      attribut(laCase, 'aria-label', `${annee}, ${faite ? 'GOTY choisi' : 'à choisir'}`);
    }
  }

  return { afficher, reinitialiser() {} };
}
