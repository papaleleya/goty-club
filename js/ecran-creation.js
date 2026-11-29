// GOTY Club : l'écran de création. Une année à la fois : la frise, les nommés,
// la recherche, « Jeu absent ? Rajoute le tien », et la barre du bas.

import {
  TITRE_MAX,
  ajouterJeu,
  compter,
  elire,
  filtrer,
  gotyDe,
  jeuxDe,
  libelleElus,
  normaliser,
  numero,
  trouverJeu,
  voisines,
} from './logique.js';
import { animationsReduites, animer, annoncer, attribut, copierGabarit, creer, ecrire, poserJaquette, reglerJauge } from './dom.js';

/**
 * La largeur d'une jaquette à l'écran, dite au navigateur pour qu'il charge la bonne taille d'image :
 * un peu moins du tiers de l'écran sur téléphone (trois jaquettes par ligne), un quart sur une tablette
 * tenue debout, et au plus 290 px sur un grand écran.
 */
const LARGEUR_DES_JAQUETTES = '(max-width: 600px) 31vw, (max-width: 900px) 24vw, 290px';

/** Le temps laissé pour lire « Et le gagnant est… » avant de passer à l'année suivante, en millisecondes. */
const DELAI_AVANT_LA_SUITE = 900;

/** Une arrivée avec un petit rebond à la fin : la même courbe que « --ressort » dans css/styles.css. */
const REBOND = 'cubic-bezier(0.2, 0.9, 0.3, 1.3)';

export function creerCreation(app) {
  const numeroDeCeremonie = document.getElementById('creation-numero');
  const totalDeCeremonies = document.getElementById('creation-total');
  const elus = document.getElementById('creation-elus');
  const jauge = document.getElementById('creation-jauge');
  const frise = document.getElementById('creation-frise');
  const titreAnnee = document.getElementById('creation-annee');
  const chiffres = document.getElementById('creation-chiffres');
  const champRecherche = document.getElementById('gc-cherche');
  const consigne = document.getElementById('creation-consigne');
  const aucun = document.getElementById('creation-aucun');
  const aucunRecherche = document.getElementById('creation-aucun-recherche');
  const ajouterLaRecherche = document.getElementById('creation-ajouter-recherche');
  const grille = document.getElementById('creation-grille');
  const absent = document.getElementById('creation-absent');
  const formulaire = document.getElementById('creation-ajout');
  const anneeDuFormulaire = document.getElementById('ajout-annee');
  const champTitre = document.getElementById('gc-titre');
  const champStudio = document.getElementById('gc-studio');
  const erreur = document.getElementById('ajout-erreur');
  const annuler = document.getElementById('ajout-annuler');
  const barre = document.getElementById('creation-barre');
  const statutAnnee = document.getElementById('statut-annee');
  const statutLibelle = document.getElementById('statut-libelle');
  const statutTitre = document.getElementById('statut-titre');
  const precedent = document.getElementById('creation-precedent');
  const passer = document.getElementById('creation-passer');
  const suivant = document.getElementById('creation-suivant');
  const texteDeSuivant = document.getElementById('creation-suivant-texte');

  // Ce qui ne dure que le temps d'une année. Tout est remis à zéro à chaque changement d'année ou d'écran.
  const passager = {
    recherche: '',
    ajoutOuvert: false,
    erreur: '',
    flash: '', // l'id du jeu qui vient d'être élu : la barre du bas dit « Et le gagnant est… »
  };
  let minuteurDeLaSuite = null;
  let minuteurDAnnonce = null;

  // Pour les petites animations : ce que l'écran montrait juste avant.
  let etaitAffiche = false; // faux tant qu'on arrive d'un autre écran
  let arrivee = true; // vrai juste après un changement d'année ou d'écran : les plaques arrivent en cascade
  let anneeAffichee = null; // l'année écrite dans le grand titre
  let elusAffiches = null; // le nombre de GOTY écrit dans le compteur

  // Les plaques affichées (id du jeu → bouton) et ce qu'elles montrent, pour ne les reconstruire que si besoin.
  const plaques = new Map();
  let contenuDeLaGrille = '';

  // Une case par année dans la frise, créée une fois pour toutes.
  const anneesDeLaFrise = new Map();
  for (const annee of app.annees) {
    const bouton = copierGabarit('gabarit-frise-annee');
    bouton.dataset.annee = annee;
    bouton.querySelector('span').textContent = annee;
    anneesDeLaFrise.set(annee, bouton);
    frise.append(bouton);
  }

  // ---------- Affichage ----------

  function afficher() {
    const { nommes, liste, annee, annees } = app;
    const fait = compter(nommes, liste);
    const goty = gotyDe(nommes, liste, annee);
    const { precedente, suivante } = voisines(nommes, annee);
    const entree = !etaitAffiche; // on arrive d'un autre écran
    const arrive = arrivee; // on vient de changer d'année ou d'écran
    etaitAffiche = true;
    arrivee = false;

    ecrire(numeroDeCeremonie, annees.indexOf(annee) + 1);
    ecrire(totalDeCeremonies, annees.length);
    ecrire(elus, libelleElus(fait));
    reglerJauge(jauge, fait, annees.length);
    // Le compteur grossit un instant quand un GOTY de plus (ou de moins) vient d'être compté.
    if (!arrive && elusAffiches !== null && fait !== elusAffiches) {
      animer(elus, [{ scale: 1 }, { scale: 1.22, offset: 0.4 }, { scale: 1 }], { duration: 360, easing: 'ease-out' });
    }
    elusAffiches = fait;

    for (const [uneAnnee, bouton] of anneesDeLaFrise) {
      const faite = Boolean(gotyDe(nommes, liste, uneAnnee));
      const affichee = uneAnnee === annee;
      bouton.classList.toggle('est-faite', faite);
      attribut(bouton, 'aria-current', affichee ? 'step' : null);
      attribut(bouton, 'aria-label', `${uneAnnee}${affichee ? ', année affichée' : ''}${faite ? ', GOTY choisi' : ''}`);
    }

    // Deux notes quand on change d'année sans quitter l'écran : elles montent si on avance, descendent sinon.
    if (!entree && anneeAffichee !== null && annee !== anneeAffichee) {
      app.sons.jouer(annee > anneeAffichee ? 'suivant' : 'precedent');
    }
    ecrire(titreAnnee, annee);
    afficherLesChiffres(annee, entree);
    ecrire(anneeDuFormulaire, annee);
    ecrire(
      consigne,
      goty ? "Clique sur un autre nommé pour changer d'avis." : "Clique sur ton jeu de l'année, ou passe à la suivante.",
    );

    afficherLaGrille(arrive);
    afficherLAjout();

    const vientDEtreElu = Boolean(goty) && passager.flash === goty.id;
    ecrire(statutAnnee, annee);
    if (goty) {
      ecrire(statutLibelle, vientDEtreElu ? 'Et le gagnant est…' : 'Ton GOTY\u00a0:');
      ecrire(statutTitre, goty.title + (vientDEtreElu ? '\u00a0!' : ''));
    } else {
      ecrire(statutLibelle, 'Pas encore de GOTY pour cette année.');
      ecrire(statutTitre, '');
    }
    precedent.disabled = precedente === null;
    passer.hidden = Boolean(goty);
    ecrire(texteDeSuivant, suivante === null ? 'Voir ma liste' : 'Année suivante');
    centrerLaFrise(!entree);
  }

  /**
   * Sur un téléphone, la frise est une bande qu'on fait glisser de droite à gauche (voir « Téléphone » dans
   * css/styles.css) : l'année affichée est ramenée au milieu. Sur un grand écran, la frise ne défile pas
   * et il n'y a rien à faire. On ne touche qu'au défilement de la bande, jamais à celui de la page.
   */
  function centrerLaFrise(enDouceur) {
    const bouton = anneesDeLaFrise.get(app.annee);
    if (!bouton || frise.scrollWidth <= frise.clientWidth) return;
    const bande = frise.getBoundingClientRect();
    const cadre = bouton.getBoundingClientRect();
    const cible = frise.scrollLeft + (cadre.left - bande.left) - (bande.width - cadre.width) / 2;
    if (typeof frise.scrollTo !== 'function') frise.scrollLeft = cible;
    else frise.scrollTo({ left: cible, behavior: enDouceur && !animationsReduites() ? 'smooth' : 'auto' });
  }

  /**
   * Écrit le grand chiffre de l'année, un chiffre par fenêtre (voir « .chiffre » dans css/styles.css).
   * En arrivant sur l'écran, tous les chiffres entrent par le bas. En changeant d'année, seuls ceux qui
   * changent roulent, comme sur un compteur : vers le haut si on avance dans le temps, vers le bas sinon.
   */
  function afficherLesChiffres(annee, entree) {
    if (!entree && annee === anneeAffichee) return;
    const avant = entree || anneeAffichee === null ? '' : String(anneeAffichee);
    const apres = String(annee);
    const sens = avant !== '' && annee < anneeAffichee ? 'descend' : 'monte';
    anneeAffichee = annee;

    let rangDeDepart = 0; // les chiffres qui roulent partent l'un après l'autre
    const colonnes = Array.from(apres, (chiffre, rang) => {
      const colonne = document.createElement('span');
      colonne.className = 'chiffre';
      const valeur = document.createElement('span');
      valeur.className = 'chiffre__valeur';
      valeur.textContent = chiffre;
      colonne.append(valeur);

      const ancien = avant.length === apres.length ? avant[rang] : '';
      if (ancien !== chiffre) {
        colonne.classList.add(`chiffre--${sens}`);
        colonne.dataset.avant = ancien;
        colonne.style.setProperty('--rang', rangDeDepart);
        rangDeDepart += 1;
      }
      return colonne;
    });
    chiffres.replaceChildren(...colonnes);
  }

  function afficherLaGrille(arrive = false) {
    const tous = jeuxDe(app.nommes, app.liste, app.annee);
    const montres = filtrer(tous, passager.recherche);
    const idElu = app.liste.choix[app.annee] || '';

    // On ne reconstruit les plaques que si la liste affichée change (autre année, recherche, jeu ajouté).
    // Quand seul le GOTY change, les plaques restent en place et l'animation se voit.
    const contenu = `${app.annee}|${montres.map((jeu) => jeu.id).join(',')}`;
    if (contenu !== contenuDeLaGrille) {
      contenuDeLaGrille = contenu;
      plaques.clear();
      const cases = [];
      for (const jeu of montres) {
        const plaque = copierGabarit('gabarit-plaque');
        plaque.dataset.id = jeu.id;
        plaque.querySelector('.plaque__numero').textContent = numero(tous.indexOf(jeu) + 1);
        plaque.querySelector('.plaque__ajoute').hidden = !jeu.custom;
        plaque.querySelector('.plaque__titre').textContent = jeu.title;
        plaque.querySelector('.plaque__studio').textContent = jeu.studio;
        plaque.querySelector('.plaque__goty').textContent = `Ton GOTY ${app.annee}`;
        poserJaquette(plaque.querySelector('.jaquette'), app.jaquettes, jeu.id, LARGEUR_DES_JAQUETTES);
        plaques.set(jeu.id, plaque);
        // La plaque et son bouton « Résumé » vont ensemble dans une case de la grille : le bouton ouvre la fiche
        // du jeu sans l'élire. Un jeu ajouté à la main n'a pas de fiche : son bouton reste caché.
        const resume = copierGabarit('gabarit-resume');
        app.fiche.reglerLeBouton(resume, jeu.custom ? null : jeu);
        const caseDuJeu = creer('div', 'nomme');
        caseDuJeu.append(plaque, resume);
        cases.push(caseDuJeu);
      }
      grille.replaceChildren(...cases);
    }
    for (const [id, plaque] of plaques) {
      attribut(plaque, 'aria-pressed', id === idElu ? 'true' : 'false');
    }

    // Nouvelle année, ou retour sur l'écran : les plaques arrivent en cascade (voir « .plaque--arrive »).
    // On retire la classe, on laisse le navigateur le constater, puis on la remet : l'animation repart.
    if (arrive) {
      // C'est la case entière qui arrive : la plaque et son bouton « Résumé » ensemble.
      for (const plaque of plaques.values()) plaque.parentElement.classList.remove('plaque--arrive');
      void grille.offsetWidth;
      let rang = 0;
      for (const plaque of plaques.values()) {
        plaque.parentElement.style.setProperty('--i', Math.min(rang, 24));
        plaque.parentElement.classList.add('plaque--arrive');
        rang += 1;
      }
    }

    const aucunResultat = montres.length === 0 && normaliser(passager.recherche) !== '';
    aucun.hidden = !aucunResultat;
    if (aucunResultat) ecrire(aucunRecherche, passager.recherche);
  }

  function afficherLAjout() {
    absent.hidden = passager.ajoutOuvert;
    formulaire.hidden = !passager.ajoutOuvert;
    erreur.hidden = passager.erreur === '';
    ecrire(erreur, passager.erreur);
    attribut(champTitre, 'aria-invalid', passager.erreur ? 'true' : null);
    attribut(champTitre, 'aria-describedby', passager.erreur ? erreur.id : null);
  }

  // ---------- Élire, puis passer à la suite ----------

  function choisir(id) {
    app.relireLaListe(); // au cas où la liste aurait changé dans un autre onglet
    if (!trouverJeu(app.nommes, app.liste, app.annee, id)) return;
    const elusAvant = compter(app.nommes, app.liste);
    app.changerListe(elire(app.nommes, app.liste, app.annee, id));
    passager.flash = id;
    passager.ajoutOuvert = false;
    passager.erreur = '';
    afficher();
    feter(id, elusAvant);
    planifierLaSuite();
  }

  /**
   * La petite fête d'une élection : la plaque sursaute, des confettis en jaillissent, son étiquette
   * « Ton GOTY » tombe comme un coup de tampon, et la barre du bas ménage son suspense
   * (« Et le gagnant est… », puis le titre un instant après).
   * Si ce choix vient de compléter la liste, une pluie de confettis tombe sur tout l'écran.
   */
  function feter(id, elusAvant) {
    const plaque = plaques.get(id);
    if (plaque) {
      const cadre = plaque.getBoundingClientRect();
      const borner = (valeur, min, max) => Math.min(Math.max(valeur, min), max);
      app.fete.gerbe(
        borner(cadre.left + cadre.width / 2, 24, window.innerWidth - 24),
        borner(cadre.top + Math.min(cadre.height / 2, 180), 60, window.innerHeight - 60),
      );
      animer(plaque, [{ scale: 1 }, { scale: 1.06, offset: 0.35 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
      // Un cadre clair part de la plaque et s'efface en s'élargissant, par-dessus l'anneau orange de la carte
      // élue. Cet anneau est relu dans la feuille de style (« --ombre-elue ») : les deux restent d'accord.
      const anneau = getComputedStyle(document.documentElement).getPropertyValue('--ombre-elue').trim();
      const ombre = anneau ? `${anneau}, ` : '';
      animer(
        plaque,
        [
          { boxShadow: `${ombre}0 0 0 0 rgba(243, 245, 255, 0.9)` },
          { boxShadow: `${ombre}0 0 0 20px rgba(243, 245, 255, 0)` },
        ],
        { duration: 520, easing: 'ease-out' },
      );
      animer(
        plaque.querySelector('.etiquette-goty'),
        [
          { opacity: 0, scale: 1.8, rotate: '-10deg' },
          { opacity: 1, scale: 1, rotate: '0deg' },
        ],
        { duration: 300, delay: 100, easing: REBOND, fill: 'backwards' },
      );
    }
    animer(
      statutLibelle,
      [
        { opacity: 0, translate: '0 60%' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 240, easing: 'ease-out' },
    );
    animer(
      statutTitre,
      [
        { opacity: 0, translate: '0 60%' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 320, delay: 240, easing: REBOND, fill: 'backwards' },
    );
    animer(anneesDeLaFrise.get(app.annee), [{ scale: 1 }, { scale: 1.14, offset: 0.4 }, { scale: 1 }], {
      duration: 380,
      easing: 'ease-out',
    });

    // Les clochettes de l'élection. Si ce choix complète la liste : la fanfare et la pluie de confettis.
    const total = app.annees.length;
    if (elusAvant < total && compter(app.nommes, app.liste) === total) {
      app.fete.pluie();
      app.sons.jouer('complet');
    } else {
      app.sons.jouer('election');
    }
  }

  function planifierLaSuite() {
    const anneeDuChoix = app.annee;
    const adresseDuChoix = location.hash;
    arreterLeMinuteur();
    minuteurDeLaSuite = setTimeout(() => {
      minuteurDeLaSuite = null;
      // On ne saute pas si la personne est déjà partie ailleurs (même à l'instant) ou a ouvert le formulaire d'ajout.
      const partie = app.ecran !== 'creation' || app.annee !== anneeDuChoix || location.hash !== adresseDuChoix;
      if (partie || passager.ajoutOuvert) return;
      avancer();
    }, DELAI_AVANT_LA_SUITE);
  }

  function arreterLeMinuteur() {
    if (minuteurDeLaSuite !== null) {
      clearTimeout(minuteurDeLaSuite);
      minuteurDeLaSuite = null;
    }
  }

  /** L'année suivante, ou « Ma liste » après la dernière année. */
  function avancer() {
    const { suivante } = voisines(app.nommes, app.annee);
    if (suivante === null) app.aller('liste');
    else app.aller('creation', suivante);
  }

  // ---------- « Jeu absent ? Rajoute le tien » ----------

  function ouvrirLAjout(avecLaRecherche) {
    // Le nom est pré-rempli avec la recherche. Un brouillon déjà tapé n'est remplacé que par « Ajouter ce jeu ».
    if (avecLaRecherche || champTitre.value === '') {
      champTitre.value = passager.recherche.trim().slice(0, TITRE_MAX);
    }
    passager.ajoutOuvert = true;
    passager.erreur = '';
    afficherLAjout();
    champTitre.focus();
  }

  function fermerLAjout() {
    passager.ajoutOuvert = false;
    passager.erreur = '';
    afficherLAjout();
    absent.focus();
  }

  function ajouter(evenement) {
    evenement.preventDefault();
    app.relireLaListe(); // au cas où la liste aurait changé dans un autre onglet
    const resultat = ajouterJeu(app.nommes, app.liste, app.annee, champTitre.value, champStudio.value);
    if (resultat.erreur) {
      passager.erreur = resultat.erreur;
      afficherLAjout();
      champTitre.focus();
      app.sons.jouer('erreur');
      return;
    }
    if (!resultat.id) return;

    // Le jeu est ajouté (ou le nommé du même nom retrouvé) et élu : on range le formulaire et la recherche.
    const elusAvant = compter(app.nommes, app.liste);
    app.changerListe(resultat.liste);
    champTitre.value = '';
    champStudio.value = '';
    champRecherche.value = '';
    passager.recherche = '';
    passager.flash = resultat.id;
    passager.ajoutOuvert = false;
    passager.erreur = '';
    afficher();
    const plaque = plaques.get(resultat.id);
    if (plaque) plaque.focus();
    feter(resultat.id, elusAvant);
    planifierLaSuite();
  }

  // ---------- Recherche ----------

  function chercher() {
    passager.recherche = champRecherche.value;
    afficherLaGrille();

    // Pour les lecteurs d'écran : dire combien de nommés restent, une fois la frappe terminée.
    clearTimeout(minuteurDAnnonce);
    minuteurDAnnonce = setTimeout(() => {
      const nombre = plaques.size;
      if (nombre === 0 && normaliser(passager.recherche) !== '') {
        annoncer(`Aucun nommé ne correspond à «\u00a0${passager.recherche}\u00a0».`);
      } else {
        annoncer(nombre > 1 ? `${nombre} nommés affichés.` : `${nombre} nommé affiché.`);
      }
    }, 700);
  }

  // ---------- Branchements ----------

  grille.addEventListener('click', (evenement) => {
    const plaque = evenement.target.closest('.plaque');
    if (plaque) choisir(plaque.dataset.id);
  });
  // Un chiffre du grand titre a fini de rouler : il redevient du texte ordinaire.
  chiffres.addEventListener('animationend', (evenement) => {
    if (!evenement.target.classList.contains('chiffre__valeur')) return;
    evenement.target.parentElement.classList.remove('chiffre--monte', 'chiffre--descend');
  });
  frise.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('.frise__annee');
    if (bouton) app.aller('creation', Number(bouton.dataset.annee));
  });
  champRecherche.addEventListener('input', chercher);
  absent.addEventListener('click', () => ouvrirLAjout(false));
  ajouterLaRecherche.addEventListener('click', () => ouvrirLAjout(true));
  annuler.addEventListener('click', fermerLAjout);
  formulaire.addEventListener('submit', ajouter);
  champTitre.addEventListener('input', () => {
    if (passager.erreur) {
      passager.erreur = '';
      afficherLAjout();
    }
  });
  precedent.addEventListener('click', () => {
    const { precedente } = voisines(app.nommes, app.annee);
    if (precedente !== null) app.aller('creation', precedente);
  });
  passer.addEventListener('click', avancer);
  suivant.addEventListener('click', avancer);

  // La hauteur de la barre du bas, pour qu'elle ne cache jamais l'élément qui a le focus au clavier.
  if ('ResizeObserver' in window) new ResizeObserver(() => app.mesurerLaBarre()).observe(barre);
  // Téléphone tourné, fenêtre redimensionnée : l'année affichée revient au milieu de la frise.
  window.addEventListener('resize', () => {
    if (app.ecran === 'creation') centrerLaFrise(false);
  });

  /** Remet l'écran à neuf : appelé à chaque changement d'année ou d'écran. */
  function reinitialiser() {
    arreterLeMinuteur();
    clearTimeout(minuteurDAnnonce);
    arrivee = true;
    if (app.ecran !== 'creation') etaitAffiche = false;
    passager.recherche = '';
    passager.ajoutOuvert = false;
    passager.erreur = '';
    passager.flash = '';
    champRecherche.value = '';
    champTitre.value = '';
    champStudio.value = '';
  }

  return { afficher, reinitialiser };
}
