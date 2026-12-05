// GOTY Club : l'écran du tournoi du GOAT. Un duel après l'autre : deux jeux côte à côte, on en garde un,
// l'autre est éliminé. Quand il n'en reste qu'un, c'est le sacre.
// Chaque choix est enregistré tout de suite : on peut quitter le tournoi et le reprendre plus tard.
// L'écran sert aussi à revoir un ancien tournoi, depuis l'historique du profil : « app.revu » dit alors lequel
// (voir historiqueDe dans js/tournoi.js). On y retrouve son sacre, son parcours et son tableau ; on ne peut
// plus rien y changer.

import { nomDeCategorie } from './categories.js';
import {
  arbreDuTournoi,
  editionsDe,
  etatDuTournoi,
  jouer,
  nomDeLEdition,
  nomDuTournoi,
  parcoursDuVainqueur,
  revenir,
  tableauDuTournoi,
  texteDuTournoi,
} from './tournoi.js';
import { ADRESSE_DU_SITE, TOURS_DE_L_AFFICHE, dessinerLAfficheDuTournoi } from './affiche.js';
import { jourEnClair } from './profil.js';
import { animer, attribut, copierGabarit, creer, ecrire, poserJaquette, prechargerJaquette, reglerJauge } from './dom.js';

/** La largeur d'une jaquette à l'écran, dite au navigateur pour qu'il charge la bonne taille d'image. */
const LARGEUR_DES_JAQUETTES = '(max-width: 700px) 46vw, 315px';
const LARGEUR_DU_SACRE = '(max-width: 600px) 200px, (max-width: 700px) 80vw, 292px';
const LARGEUR_DES_ETAPES = '54px';
const LARGEUR_DU_TABLEAU = '30px';

/** Un tour qui a plus de duels que ça n'est pas affiché d'emblée dans le tableau : il attend le bouton. */
const DUELS_MONTRES_PAR_TOUR = 8;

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
  const partagerLeGoat = document.getElementById('sacre-partager');
  const parcours = document.getElementById('duel-parcours');
  const aideDuParcours = document.getElementById('parcours-aide');
  const etapesDuParcours = document.getElementById('parcours-etapes');
  const tableau = document.getElementById('duel-tableau');
  const aideDuTableau = document.getElementById('tableau-aide');
  const colonnesDuTableau = document.getElementById('tableau-colonnes');
  const plusDuTableau = document.getElementById('tableau-plus');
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
  let tableauEntier = false; // un grand tournoi ne montre d'abord que ses derniers tours

  /** Le tournoi que l'écran montre : celui qu'on revoit depuis le profil, sinon le tournoi en cours. */
  const tournoiMontre = () => (app.revu ? app.revu.tournoi : app.goat.tournoi);

  /**
   * Le numéro de son édition. Le tournoi qui vient de finir est la dernière édition de son palmarès : son numéro
   * est la longueur du palmarès. Un tournoi qu'on revoit connaît le sien.
   */
  const editionMontree = (tournoi) => (app.revu ? app.revu.edition : editionsDe(app.goat, tournoi).length);

  // ---------- Affichage ----------

  function afficher() {
    const tournoi = tournoiMontre();
    if (!tournoi) return; // sans tournoi, le chef d'orchestre ramène au hall du GOAT
    const etat = etatDuTournoi(tournoi);
    arene.hidden = etat.termine;
    sacre.hidden = !etat.termine;
    parcours.hidden = !etat.termine;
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
    // Son bouton « Résumé », posé à côté de lui dans la page : il ouvre la fiche du jeu sans le choisir.
    app.fiche.reglerLeBouton(bouton.parentElement.querySelector('.resume'), jeu);
  }

  function afficherLeSacre(tournoi, etat) {
    duelAffiche = '';
    tourAffiche = 0;
    const jeu = etat.vainqueur;
    const nombre = tournoi.participants.length;
    const edition = editionMontree(tournoi);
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
      tableauEntier = false;
      dessinerLeParcours(tournoi);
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

  /** Le parcours du GOAT, sous le sacre : les jeux qu'il a battus, du premier tour à la finale. */
  function dessinerLeParcours(tournoi) {
    const etapes = parcoursDuVainqueur(tournoi);
    ecrire(
      aideDuParcours,
      etapes.length > 1 ? `Les ${etapes.length} jeux qu'il a battus pour le titre, tour après tour.` : "Le jeu qu'il a battu pour le titre.",
    );
    etapesDuParcours.replaceChildren(
      ...etapes.map((etape, rang) => {
        const ligne = copierGabarit('gabarit-etape');
        ligne.style.setProperty('--i', rang); // les étapes arrivent l'une après l'autre (voir css/styles.css)
        ligne.querySelector('.etape__tour').textContent = etape.tour;
        ligne.querySelector('.etape__titre').textContent = etape.battu.title;
        ligne.querySelector('.etape__annee').textContent = etape.battu.annee;
        poserJaquette(ligne.querySelector('.jaquette'), app.jaquettes, etape.battu.id, LARGEUR_DES_ETAPES);
        return ligne;
      }),
    );
  }

  /**
   * Le tableau du tournoi, sous le parcours : les duels, tour par tour. Sur un grand écran, c'est un organigramme
   * (une colonne par tour, chaque duel relié à celui où son vainqueur est allé, le GOAT tout au bout) ; sur un écran
   * plus étroit, les tours se suivent de haut en bas, la finale d'abord : c'est la feuille de style qui choisit.
   * Un grand tournoi ne montre d'abord que ses derniers tours ; le bouton affiche les autres.
   * Les places et les traits sont calculés par tableauDuTournoi (js/tournoi.js) ; ici, on ne fait que dessiner.
   */
  function dessinerLeTableau(tournoi, etat) {
    const entier = tableauDuTournoi(tournoi);
    // Les tours qui attendent le bouton : tous ceux du début, jusqu'au dernier qui a trop de duels.
    let aReplier = 0;
    entier.tours.forEach((tourDessine, rang) => {
      if (tourDessine.duels.length > DUELS_MONTRES_PAR_TOUR) aReplier = rang + 1;
    });
    const dessin = aReplier > 0 && !tableauEntier ? tableauDuTournoi(tournoi, entier.tours.length - aReplier) : entier;

    const colonnes = dessin.tours.map((tourDessine, rang) => {
      const colonne = creer('div', 'tableau__tour');
      colonne.style.setProperty('--i', rang);
      const liste = creer('ol', 'tableau__duels');
      liste.style.setProperty('--rangees', dessin.rangees);
      for (const duel of tourDessine.duels) liste.append(caseDuTableau(duel));
      colonne.append(creer('h3', 'tableau__nom', tourDessine.nom), liste);
      return colonne;
    });

    // La dernière colonne : le GOAT, relié à la finale. Elle ne sert qu'à l'organigramme.
    const colonneDuGoat = creer('div', 'tableau__tour tableau__tour--goat');
    colonneDuGoat.style.setProperty('--i', dessin.tours.length);
    const zone = creer('div', 'tableau__duels');
    zone.style.setProperty('--rangees', dessin.rangees);
    const caseDuGoat = creer('div', 'tableau__duel tableau__duel--relie');
    caseDuGoat.style.setProperty('--debut', 1);
    caseDuGoat.style.setProperty('--etendue', dessin.rangees);
    caseDuGoat.style.setProperty('--lien-haut', '50%');
    caseDuGoat.style.setProperty('--lien-bas', '50%');
    const plaque = creer('span', 'tableau__plaque tableau__plaque--goat');
    plaque.append(creer('span', 'tableau__etoile'), creer('span', '', dessin.vainqueur.title));
    caseDuGoat.append(plaque);
    zone.append(caseDuGoat);
    colonneDuGoat.append(creer('h3', 'tableau__nom', 'Ton GOAT'), zone);

    colonnesDuTableau.replaceChildren(...colonnes, colonneDuGoat);

    // Le bouton : « Voir les 16 autres duels », puis « Voir seulement les derniers tours ».
    const montres = dessin.tours.reduce((somme, tourDessine) => somme + tourDessine.duels.length, 0);
    plusDuTableau.hidden = aReplier === 0;
    if (aReplier > 0) {
      attribut(plusDuTableau, 'aria-expanded', tableauEntier ? 'true' : 'false');
      ecrire(plusDuTableau, tableauEntier ? 'Voir seulement les derniers tours' : `Voir les ${etat.total - montres} autres duels`);
    }

    // Le mode d'emploi, avec un mot de plus si l'organigramme dépasse de l'écran.
    const cadreDuTableau = colonnesDuTableau.parentElement;
    const depasse = cadreDuTableau.scrollWidth > cadreDuTableau.clientWidth + 1;
    const etendue =
      dessin.coupes > 0
        ? `Les ${montres} derniers duels, des ${dessin.tours[0].nom.toLowerCase()} à la finale.`
        : `${pluriel(etat.total, 'duel')}, tour par tour.`;
    ecrire(
      aideDuTableau,
      `${etendue} Dans chaque duel, le jeu gardé est sur fond clair.` +
        (depasse ? ' Le tableau est plus large que ton écran\u00a0: fais-le glisser pour voir la suite.' : ''),
    );
  }

  /** Un duel du tableau : une plaque à deux lignes, posée sur ses rangées, avec ses traits. */
  function caseDuTableau(duel) {
    const ligne = creer('li', 'tableau__duel');
    ligne.style.setProperty('--debut', duel.rangee + 1);
    ligne.style.setProperty('--etendue', duel.hauteur);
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

  /** Une des deux lignes d'un duel du tableau : la petite jaquette du jeu, son titre, son année, et s'il a été gardé. */
  function jeuDuTableau(jeu, garde) {
    const ligne = copierGabarit('gabarit-jeu-du-tableau');
    if (garde) ligne.classList.add('tableau__jeu--garde');
    if (!jeu) return ligne; // un duel pas encore joué : la ligne reste vide
    ligne.title = `${jeu.title} (${jeu.annee})`; // le titre entier au survol, s'il est coupé
    ligne.querySelector('.tableau__jeu-titre').textContent = jeu.title;
    ligne.querySelector('.tableau__jeu-annee').textContent = jeu.annee;
    // Pour les lecteurs d'écran, une phrase complète : « Fallout (1997), éliminé. » L'année affichée leur est cachée.
    ligne.querySelector('.tableau__jeu-sort').textContent = ` (${jeu.annee}), ${garde ? 'gardé' : 'éliminé'}. `;
    poserJaquette(ligne.querySelector('.jaquette'), app.jaquettes, jeu.id, LARGEUR_DU_TABLEAU);
    return ligne;
  }

  /** « Voir les 16 autres duels » : le tableau montre tout le tournoi, ou revient à ses derniers tours. */
  function deplierLeTableau() {
    const tournoi = tournoiMontre();
    if (!tournoi) return;
    const etat = etatDuTournoi(tournoi);
    if (!etat.termine) return;
    tableauEntier = !tableauEntier;
    dessinerLeTableau(tournoi, etat);
    // Les tours ajoutés ou retirés déplacent le bouton : on le garde sous les yeux.
    plusDuTableau.scrollIntoView({ block: 'nearest' });
  }

  /** « Partager mon GOAT » : la fenêtre de partage, avec l'affiche du tournoi et son récap en texte. */
  function partager() {
    if (!app.revu) app.relireLeGoat(); // au cas où un autre tournoi aurait été joué dans un autre onglet
    const tournoi = tournoiMontre();
    if (!tournoi || !etatDuTournoi(tournoi).termine) return;
    const etat = etatDuTournoi(tournoi);
    const edition = editionMontree(tournoi);
    const arbre = arbreDuTournoi(tournoi, TOURS_DE_L_AFFICHE);
    app.partage.ouvrir({
      titre: 'Partager mon GOAT',
      fichier: 'goty-club-mon-goat',
      texte: texteDuTournoi(tournoi),
      copie: 'Le récap est copié. Colle-le où tu veux\u00a0!',
      accroche: `Mon GOAT\u00a0: ${etat.vainqueur.title} (${etat.vainqueur.annee}). Fais ton tournoi sur GOTY Club\u00a0: ${ADRESSE_DU_SITE}`,
      description: `L'affiche de ton tournoi\u00a0: ${etat.vainqueur.title}, élu parmi ${tournoi.participants.length} jeux.`,
      note: arbre && arbre.coupes > 0 ? `L'image montre les ${arbre.montres} derniers jeux du tournoi.` : '',
      dessiner: () => dessinerLAfficheDuTournoi({ tournoi, edition, jaquettes: app.jaquettes }),
    });
  }

  function afficherLaBarre(etat) {
    duelPrecedent.disabled = etat.fait === 0;
    duelPrecedent.hidden = Boolean(app.revu); // un tournoi qu'on revoit ne se rejoue pas
    // Le bouton de droite : « Pause » pendant un tournoi ; « Mon profil » quand on revoit un ancien tournoi.
    pause.hidden = etat.termine && !app.revu;
    ecrire(pause, app.revu ? 'Mon profil' : 'Pause');
    if (enTransition) return; // la barre annonce le qualifié : on la laisse
    ecrire(compte, etat.termine ? 'GOAT' : `${etat.duel}/${etat.duels}`);
    const jour = app.revu ? jourEnClair(app.revu.fini) : '';
    ecrire(libelle, !etat.termine ? etat.nomDuTour : jour ? `Tournoi du ${jour}.` : 'Tournoi terminé.');
    ecrire(titre, '');
  }

  // ---------- Choisir, puis passer à la suite ----------

  function choisir(cote) {
    if (enTransition || app.ecran !== 'duel' || app.revu) return;
    app.relireLeGoat(); // au cas où le tournoi aurait avancé dans un autre onglet
    const avant = app.goat.tournoi;
    if (!avant || etatDuTournoi(avant).termine) {
      afficher();
      return;
    }
    app.changerGoat(jouer(app.goat, cote, Date.now()));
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
    if (app.revu) return;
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
  // Un ancien tournoi se revoit depuis l'historique, dans la vue privée du profil : on y retourne.
  pause.addEventListener('click', () => app.aller(app.revu ? 'profil-prive' : 'goat'));
  rejouer.addEventListener('click', () => app.aller('goat'));
  partagerLeGoat.addEventListener('click', partager);
  plusDuTableau.addEventListener('click', deplierLeTableau);
  voirLaListe.addEventListener('click', () => app.aller('liste'));

  // Au clavier : flèche gauche pour garder le jeu de gauche, flèche droite pour celui de droite.
  document.addEventListener('keydown', (evenement) => {
    if (app.ecran !== 'duel' || arene.hidden) return;
    // Une fenêtre ouverte par-dessus le duel (la fiche d'un jeu), ou le tiroir du menu : les flèches ne
    // choisissent rien derrière.
    if (document.querySelector('dialog[open], .tiroir.est-ouvert')) return;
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
