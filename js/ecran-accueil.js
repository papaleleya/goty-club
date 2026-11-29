// GOTY Club : l'écran d'accueil (le titre, le grand bouton, le programme des années).

import { compter, gotyDe, premiereAnneeLibre } from './logique.js';
import { attribut, copierGabarit, ecrire } from './dom.js';

export function creerAccueil(app) {
  const surtitre = document.getElementById('accueil-surtitre');
  const depuis = document.getElementById('accueil-depuis');
  const chapo = document.getElementById('accueil-chapo');
  const bouton = document.getElementById('accueil-cta');
  const texteDuBouton = document.getElementById('accueil-cta-texte');
  const voirListe = document.getElementById('accueil-voir-liste');
  const programme = document.getElementById('accueil-programme');
  const ruban = document.getElementById('accueil-ruban');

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

  // Le ruban qui défile sous le titre : quelques mots du site, répétés. Pur décor.
  // Il contient deux fois la même suite de mots, assez longue pour remplir un grand écran :
  // quand la première est sortie, la seconde a pris sa place et le défilement recommence.
  const premiereAnnee = app.annees[0];
  const derniereAnnee = app.annees[app.annees.length - 1];
  const motsDuRuban = [
    'Et le gagnant est…',
    `De ${premiereAnnee} à ${derniereAnnee}`,
    `${app.annees.length} cérémonies`,
    `${app.nommes[premiereAnnee].length} nommés par année`,
    'Le palmarès',
  ];
  const lots = [1, 2].map(() => {
    const lot = document.createElement('div');
    lot.className = 'ruban__lot';
    for (let tour = 0; tour < 4; tour += 1) {
      for (const mot of motsDuRuban) {
        const bloc = document.createElement('span');
        bloc.className = 'ruban__mot';
        bloc.textContent = mot;
        lot.append(bloc);
      }
    }
    return lot;
  });
  ruban.replaceChildren(...lots);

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
    const derniere = app.annees[app.annees.length - 1];
    const fait = compter(app.nommes, app.liste);

    ecrire(surtitre, `De ${premiere} à ${derniere} · ${app.annees.length} cérémonies`);
    ecrire(depuis, `Depuis ${premiere}.`);
    // Le nombre de nommés par année vient du fichier, comme les années : le texte suit si la liste s'allonge.
    ecrire(chapo, `${app.nommes[premiere].length} nommés par année. Tu élis ton préféré, on construit ta liste, tu la partages.`);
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
