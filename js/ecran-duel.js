// GOTY Club : l'écran du tournoi du GOAT. Un duel après l'autre : deux jeux côte à côte, on en garde un,
// l'autre est éliminé. Quand il n'en reste qu'un, c'est le sacre.
// Chaque choix est enregistré tout de suite : on peut quitter le tournoi et le reprendre plus tard.

import { nomDeCategorie } from './categories.js';
import { editionsDe, etatDuTournoi, jouer, nomDeLEdition, nomDuTournoi, revenir, tableauDuTournoi } from './tournoi.js';
import { animer, copierGabarit, creer, ecrire, poserJaquette, prechargerJaquette, reglerJauge } from './dom.js';

/** La largeur d'une jaquette à l'écran, dite au navigateur pour qu'il charge la bonne taille d'image. */
const LARGEUR_DES_JAQUETTES = '(max-width: 700px) 46vw, 315px';
const LARGEUR_DU_SACRE = '(max-width: 600px) 200px, (max-width: 700px) 80vw, 292px';

/** Le temps laissé pour voir le jeu qualifié avant le duel suivant, en millisecondes. Plus long après la finale. */
const DELAI_APRES_UN_CHOIX = 520;
const DELAI_APRES_LA_FINALE = 1200;

/** Les mêmes courbes que « --glisse » et « --ressort » dans css/styles.css. */
const GLISSE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
const REBOND = 'cubic-bezier(0.2, 0.9, 0.3, 1.3)';

const pluriel = (nombre, mot) => `${nombre} ${mot}${nombre > 1 ? 's' : ''}`;

export function creerDuel(app) {
  const arene = document.getElementById('duel-arene');
  const tour = document.getElementById('duel-tour');
  const enCourse = document.getElementById('duel-en-course');
  const jauge = document.getElementById('duel-jauge');
  const numero = document.getElementById('duel-numero');
  const nom = document.getElementById('duel-nom');
  const ring = document.getElementById('duel-ring');
  const gauche = document.getElementById('duel-gauche');
  const droite = document.getElementById('duel-droite');
  const versus = document.getElementById('duel-versus');
  const sacre = document.getElementById('duel-sacre');
  const surtitreDuSacre = document.getElementById('sacre-surtitre');
  const placeDuSacre = document.getElementById('sacre-jaquette');
  const titreDuSacre = document.getElementById('sacre-titre');
  const detailsDuSacre = document.getElementById('sacre-details');
  const parmiDuSacre = document.getElementById('sacre-parmi');
  const podiumDuSacre = document.getElementById('sacre-podium');
  const rejouer = document.getElementById('sacre-rejouer');
  const tableau = document.getElementById('duel-tableau');
  const aideDuTableau = document.getElementById('tableau-aide');
  const colonnesDuTableau = document.getElementById('tableau-colonnes');
  const voirLaListe = document.getElementById('sacre-liste');
  const barre = document.getElementById('duel-barre');
  const compte = document.getElementById('duel-statut-compte');
  const libelle = document.getElementById('duel-statut-libelle');
  const titre = document.getElementById('duel-statut-titre');
  const duelPrecedent = document.getElementById('duel-annuler');
  const pause = document.getElementById('duel-pause');

  let minuteur = null;
  let enTransition = false; // un choix vient d'être fait : on montre le qualifié avant de passer à la suite
  let aFeter = false; // la finale vient d'être jouée sous nos yeux : confettis et fanfare à l'arrivée du sacre
  let duelAffiche = ''; // ce que montrent les deux cartes, pour ne les refaire que si le duel change
  let tourAffiche = 0;
  let sacreAffiche = '';

  // ---------- Affichage ----------

  function afficher() {
    const tournoi = app.goat.tournoi;
    if (!tournoi) return; // sans tournoi, le chef d'orchestre ramène au hall du GOAT
    const etat = etatDuTournoi(tournoi);
    arene.hidden = etat.termine;
    sacre.hidden = !etat.termine;
    tableau.hidden = !etat.termine;
    if (etat.termine) afficherLeSacre(tournoi, etat);
    else afficherLeDuel(tournoi, etat);
    afficherLaBarre(etat);
  }

  function afficherLeDuel(tournoi, etat) {
    ecrire(tour, `Tour ${etat.tour} sur ${etat.tours}`);
    ecrire(enCourse, `${etat.enCourse} jeux en course`);
    reglerJauge(jauge, etat.fait, etat.total, `${pluriel(etat.fait, 'duel')} sur ${etat.total}`);
    // Le nom du tournoi d'abord (« Catégorie RPG », « Le grand tournoi », « Tes GOTY ») : on sait toujours lequel on joue.
    ecrire(numero, `${nomDuTournoi(tournoi)} · Duel ${etat.duel} sur ${etat.duels}`);
    ecrire(nom, etat.nomDuTour);
    sacreAffiche = '';

    const cle = `${etat.fait}|${etat.gauche.id}|${etat.droite.id}`;
    if (cle === duelAffiche) return;
    const nouveauTour = tourAffiche !== 0 && etat.tour !== tourAffiche;
    duelAffiche = cle;
    tourAffiche = etat.tour;

    // Un nouveau duel : les deux jeux arrivent chacun de son côté, « VS » se pose entre eux.
    remplir(gauche, etat.gauche);
    remplir(droite, etat.droite);
    const arrivee = { duration: 300, easing: GLISSE };
    animer(gauche, [{ opacity: 0, translate: '-36px 0' }, { opacity: 1, translate: '0 0' }], arrivee);
    animer(droite, [{ opacity: 0, translate: '36px 0' }, { opacity: 1, translate: '0 0' }], arrivee);
    animer(versus, [{ scale: 0.4 }, { scale: 1 }], { duration: 320, delay: 80, easing: REBOND, fill: 'backwards' });
    if (nouveauTour) {
      animer(nom, [{ opacity: 0, translate: '0 40%' }, { opacity: 1, translate: '0 0' }], { duration: 360, easing: GLISSE });
      app.sons.jouer('tour');
    }
    // Les jaquettes du duel suivant sont chargées d'avance : elles seront là au moment de s'afficher.
    for (const jeu of etat.prochains) prechargerJaquette(app.jaquettes, jeu.id, LARGEUR_DES_JAQUETTES);
    // Un titre plus long que le précédent agrandit les deux cartes : sur un petit écran, on redescend
    // juste assez pour les garder entières au-dessus de la barre du bas.
    cadrer();
  }

  /** Écrit un jeu dans l'un des deux boutons du ring. */
  function remplir(bouton, jeu) {
    const contenu = copierGabarit('gabarit-combattant');
    contenu.querySelector('.combattant__annee').textContent = jeu.annee;
    contenu.querySelector('.combattant__titre').textContent = jeu.title;
    contenu.querySelector('.combattant__studio').textContent = jeu.studio || 'Ajouté par toi';
    poserJaquette(contenu.querySelector('.jaquette'), app.jaquettes, jeu.id, LARGEUR_DES_JAQUETTES);
    bouton.classList.remove('combattant--garde', 'combattant--elimine');
    bouton.replaceChildren(contenu);
  }

  function afficherLeSacre(tournoi, etat) {
    duelAffiche = '';
    tourAffiche = 0;
    const jeu = etat.vainqueur;
    const nombre = tournoi.participants.length;
    // Le tournoi qui vient de finir est la dernière édition de son palmarès : son numéro est la longueur du palmarès.
    const edition = editionsDe(app.goat, tournoi).length;
    const cle = `${tournoi.categorie || tournoi.source}|${edition}|${jeu.id}|${nombre}|${tournoi.choix}`;
    if (cle !== sacreAffiche) {
      sacreAffiche = cle;
      ecrire(titreDuSacre, jeu.title);
      ecrire(detailsDuSacre, jeu.studio ? `${jeu.annee} · ${jeu.studio}` : jeu.annee);
      // Un tournoi par catégorie l'annonce comme à une cérémonie : « Catégorie RPG · Et ton GOAT est… ».
      const categorie = tournoi.categorie ? nomDeCategorie(tournoi.categorie) : '';
      ecrire(surtitreDuSacre, categorie ? `Catégorie ${categorie} · Et ton GOAT est…` : 'Et ton GOAT est…');
      const precision = categorie ? ` de la catégorie ${categorie}` : tournoi.auHasard ? ' tirés au sort' : '';
      const parmi = tournoi.source === 'liste' ? `tes ${nombre} GOTY` : `${nombre} jeux${precision}`;
      // « Deuxième édition. Élu parmi 64 jeux, en 63 duels. » Les vainqueurs des éditions d'avant restent au palmarès.
      ecrire(parmiDuSacre, `${edition > 0 ? `${nomDeLEdition(edition)}. ` : ''}Élu parmi ${parmi}, en ${pluriel(etat.total, 'duel')}.`);
      const demis = etat.demiFinalistes.map((perdant) => perdant.title);
      ecrire(
        podiumDuSacre,
        `Finaliste\u00a0: ${etat.finaliste.title}.${demis.length === 2 ? ` Demi-finalistes\u00a0: ${demis[0]} et ${demis[1]}.` : ''}`,
      );
      const jaquette = copierGabarit('gabarit-jaquette');
      poserJaquette(jaquette, app.jaquettes, jeu.id, LARGEUR_DU_SACRE);
      placeDuSacre.replaceChildren(jaquette);
      dessinerLeTableau(tournoi, etat);
    }

    // La finale vient d'être jouée : on remonte en haut de la page, et c'est la fête.
    if (aFeter) {
      aFeter = false;
      window.scrollTo(0, 0);
      titreDuSacre.focus({ preventScroll: true });
      app.fete.pluie();
      app.sons.jouer('complet');
    }
  }

  /**
   * Le tableau du tournoi, sous le sacre : l'organigramme de tous les duels. Une colonne par tour, de gauche
   * à droite, chaque duel relié à celui où son vainqueur est allé, et le GOAT tout au bout.
   * Les places et les traits sont calculés par tableauDuTournoi (js/tournoi.js) ; ici, on ne fait que dessiner.
   */
  function dessinerLeTableau(tournoi, etat) {
    const dessin = tableauDuTournoi(tournoi);
    const rangees = `repeat(${dessin.rangees}, var(--rangee))`;

    const colonnes = dessin.tours.map((tourDessine, rang) => {
      const colonne = creer('div', 'tableau__tour');
      colonne.style.setProperty('--i', rang);
      const liste = creer('ol', 'tableau__duels');
      liste.style.gridTemplateRows = rangees;
      for (const duel of tourDessine.duels) liste.append(caseDuTableau(duel));
      colonne.append(creer('h3', 'tableau__nom', tourDessine.nom), liste);
      return colonne;
    });

    // La dernière colonne : le GOAT, relié à la finale.
    const colonneDuGoat = creer('div', 'tableau__tour');
    colonneDuGoat.style.setProperty('--i', dessin.tours.length);
    const zone = creer('div', 'tableau__duels');
    zone.style.gridTemplateRows = rangees;
    const caseDuGoat = creer('div', 'tableau__duel tableau__duel--relie');
    caseDuGoat.style.gridRow = `1 / span ${dessin.rangees}`;
    caseDuGoat.style.setProperty('--lien-haut', '50%');
    caseDuGoat.style.setProperty('--lien-bas', '50%');
    const plaque = creer('span', 'tableau__plaque tableau__plaque--goat');
    plaque.append(creer('span', 'tableau__etoile'), creer('span', '', dessin.vainqueur.title));
    caseDuGoat.append(plaque);
    zone.append(caseDuGoat);
    colonneDuGoat.append(creer('h3', 'tableau__nom', 'Ton GOAT'), zone);

    colonnesDuTableau.replaceChildren(...colonnes, colonneDuGoat);

    // Le mode d'emploi, avec un mot de plus si le tableau dépasse de l'écran (grand tournoi, ou téléphone).
    const cadreDuTableau = colonnesDuTableau.parentElement;
    const depasse = cadreDuTableau.scrollWidth > cadreDuTableau.clientWidth + 1;
    ecrire(
      aideDuTableau,
      `${pluriel(etat.total, 'duel')}, tour par tour, de gauche à droite. Dans chaque duel, le jeu gardé est sur fond clair.` +
        (depasse ? ' Le tableau est plus large que ton écran\u00a0: fais-le glisser pour voir la suite.' : ''),
    );
  }

  /** Un duel du tableau : une plaque à deux lignes, posée sur ses rangées, avec ses traits. */
  function caseDuTableau(duel) {
    const ligne = creer('li', 'tableau__duel');
    ligne.style.gridRow = `${duel.rangee + 1} / span ${duel.hauteur}`;
    if (duel.liens.length > 0) {
      ligne.classList.add('tableau__duel--relie');
      ligne.style.setProperty('--lien-haut', `${duel.liens[0] * 100}%`);
      ligne.style.setProperty('--lien-bas', `${duel.liens[duel.liens.length - 1] * 100}%`);
    }
    const plaque = creer('span', 'tableau__plaque');
    plaque.append(jeuDuTableau(duel.gauche, duel.choix === 'g'), jeuDuTableau(duel.droite, duel.choix === 'd'));
    ligne.append(plaque);
    return ligne;
  }

  /** Une des deux lignes d'un duel du tableau : le titre du jeu, son année, et s'il a été gardé. */
  function jeuDuTableau(jeu, garde) {
    const ligne = creer('span', `tableau__jeu${garde ? ' tableau__jeu--garde' : ''}`);
    if (!jeu) return ligne; // un duel pas encore joué : la ligne reste vide
    ligne.title = `${jeu.title} (${jeu.annee})`; // le titre entier au survol, s'il est coupé
    // Pour les lecteurs d'écran, une phrase complète : « Fallout (1997), éliminé. » L'année affichée leur est cachée.
    const annee = creer('span', 'tableau__jeu-annee', jeu.annee);
    annee.setAttribute('aria-hidden', 'true');
    ligne.append(
      creer('span', 'tableau__jeu-titre', jeu.title),
      annee,
      creer('span', 'visuellement-cache', ` (${jeu.annee}), ${garde ? 'gardé' : 'éliminé'}. `),
    );
    return ligne;
  }

  function afficherLaBarre(etat) {
    duelPrecedent.disabled = etat.fait === 0;
    pause.hidden = etat.termine;
    if (enTransition) return; // la barre annonce le qualifié : on la laisse
    ecrire(compte, etat.termine ? 'GOAT' : `${etat.duel}/${etat.duels}`);
    ecrire(libelle, etat.termine ? 'Tournoi terminé.' : etat.nomDuTour);
    ecrire(titre, '');
  }

  // ---------- Choisir, puis passer à la suite ----------

  function choisir(cote) {
    if (enTransition || app.ecran !== 'duel') return;
    app.relireLeGoat(); // au cas où le tournoi aurait avancé dans un autre onglet
    const avant = app.goat.tournoi;
    if (!avant || etatDuTournoi(avant).termine) {
      afficher();
      return;
    }
    app.changerGoat(jouer(app.goat, cote));
    const etat = etatDuTournoi(app.goat.tournoi);

    // On montre le jeu gardé un instant : il prend l'allure d'un GOTY élu, l'autre s'efface.
    enTransition = true;
    const garde = cote === 'g' ? gauche : droite;
    const elimine = cote === 'g' ? droite : gauche;
    garde.classList.add('combattant--garde');
    elimine.classList.add('combattant--elimine');
    const etiquette = garde.querySelector('.combattant__qualifie');
    if (etiquette) etiquette.textContent = etat.termine ? 'Ton GOAT' : 'Qualifié';
    animer(garde, [{ scale: 1 }, { scale: 1.05, offset: 0.35 }, { scale: 1 }], { duration: 400, easing: 'ease-out' });
    animer(
      garde.querySelector('.etiquette-goty'),
      [
        { opacity: 0, scale: 1.8, rotate: '-10deg' },
        { opacity: 1, scale: 1, rotate: '0deg' },
      ],
      { duration: 280, delay: 80, easing: REBOND, fill: 'backwards' },
    );
    const cadre = garde.getBoundingClientRect();
    app.fete.gerbe(cadre.left + cadre.width / 2, Math.max(cadre.top + cadre.height / 3, 60), etat.termine ? 44 : 14);

    // La barre du bas annonce le qualifié. Pour la finale, elle ménage son suspense.
    ecrire(libelle, etat.termine ? 'Et ton GOAT est…' : 'Qualifié\u00a0:');
    ecrire(titre, etat.dernier.gagnant.title + (etat.termine ? '\u00a0!' : ''));
    animer(
      titre,
      [
        { opacity: 0, translate: '0 60%' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 280, delay: etat.termine ? 260 : 0, easing: REBOND, fill: 'backwards' },
    );
    duelPrecedent.disabled = false;
    app.sons.jouer(etat.termine ? 'election' : 'duel');
    aFeter = etat.termine;

    minuteur = setTimeout(
      () => {
        minuteur = null;
        enTransition = false;
        afficher();
      },
      etat.termine ? DELAI_APRES_LA_FINALE : DELAI_APRES_UN_CHOIX,
    );
  }

  function arreterLeMinuteur() {
    if (minuteur !== null) {
      clearTimeout(minuteur);
      minuteur = null;
    }
    enTransition = false;
  }

  /** « Duel précédent » : annule le dernier choix, le duel d'avant se rejoue. */
  function annuler() {
    arreterLeMinuteur();
    aFeter = false;
    app.relireLeGoat();
    if (!app.goat.tournoi) return;
    app.changerGoat(revenir(app.goat));
    app.sons.jouer('precedent');
    afficher();
    // Si on est revenu au tout premier duel, le bouton s'éteint : le focus va sur le jeu de gauche.
    if (duelPrecedent.disabled && document.activeElement === duelPrecedent) gauche.focus({ preventScroll: true });
  }

  // ---------- Branchements ----------

  ring.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('.combattant');
    if (bouton) choisir(bouton.dataset.cote);
  });
  duelPrecedent.addEventListener('click', annuler);
  pause.addEventListener('click', () => app.aller('goat'));
  rejouer.addEventListener('click', () => app.aller('goat'));
  voirLaListe.addEventListener('click', () => app.aller('liste'));

  // Au clavier : flèche gauche pour garder le jeu de gauche, flèche droite pour celui de droite.
  document.addEventListener('keydown', (evenement) => {
    if (app.ecran !== 'duel' || arene.hidden) return;
    if (evenement.key !== 'ArrowLeft' && evenement.key !== 'ArrowRight') return;
    if (evenement.altKey || evenement.ctrlKey || evenement.metaKey || evenement.shiftKey) return;
    evenement.preventDefault();
    const bouton = evenement.key === 'ArrowLeft' ? gauche : droite;
    bouton.focus({ preventScroll: true });
    choisir(bouton.dataset.cote);
  });

  // La hauteur de la barre du bas, pour qu'elle ne cache jamais l'élément qui a le focus au clavier.
  if ('ResizeObserver' in window) new ResizeObserver(() => app.mesurerLaBarre()).observe(barre);

  /**
   * Juste après l'arrivée sur l'écran : si les deux jeux ne tiennent pas dans la fenêtre (téléphone, petit écran),
   * on descend juste assez pour les voir en entier, sans dépasser le haut du ring.
   */
  function cadrer() {
    if (arene.hidden) return;
    const cadre = ring.getBoundingClientRect();
    const bas = window.innerHeight - barre.offsetHeight;
    if (cadre.bottom <= bas) return;
    const descente = Math.min(cadre.bottom - bas + 12, cadre.top - 12);
    if (descente > 0) window.scrollBy(0, descente);
  }

  // Quand on ouvre le site directement sur le tournoi, les polices arrivent juste après le premier affichage
  // et la mise en page bouge un peu : on recadre dès qu'elles sont là. Le cadrage ne fait que descendre,
  // et seulement si un des deux jeux est caché : il ne dérange jamais.
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => {
      if (app.ecran === 'duel') cadrer();
    });
  }

  /** Remet l'écran à neuf : appelé à chaque changement d'écran. */
  function reinitialiser() {
    arreterLeMinuteur();
    aFeter = false;
  }

  return { afficher, reinitialiser, cadrer };
}
