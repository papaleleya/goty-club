// GOTY Club : l'écran « Mon profil » (hors maquette).
// Il affiche ce que js/profil.js calcule à partir du palmarès, de l'historique et du carnet des duels : trois
// chiffres, les tournois terminés (un clic rouvre le récap de chacun), les jeux qui gagnent le plus de duels, et
// la roulette, qui propose un jeu d'un genre choisi d'après les goûts de la personne. Rien n'est enregistré ici :
// le profil se recalcule à chaque affichage, et la roulette ne retient ses propositions que tant que la page
// reste ouverte.
// En haut de l'écran, le bloc « Ton compte » : il est écrit par js/ecran-compte.js.
// Pour quelqu'un de connecté, le bloc « Tes avis » : les avis qu'il a donnés sur des jeux, demandés à son compte
// (voir js/avis.js et js/ecran-avis.js). Eux sont publics : chacun se lit dans la fiche de son jeu.
// La roulette s'appuie aussi sur data/traits.json (les séries, les jeux proches, les thèmes, la durée de vie de
// chaque jeu), chargé la première fois qu'on ouvre le profil. Sans lui, elle marche avec ce que le site sait déjà.

import { mesAvisLus, phraseDeMesAvis } from './avis.js';
import { CATEGORIES, nomDeCategorie } from './categories.js';
import { animationsReduites, animer, copierGabarit, ecrire, poserJaquette } from './dom.js';
import { jeuDuCatalogue } from './fiche.js';
import { compter, gotyDe, numero } from './logique.js';
import {
  candidatsDeLaRoulette,
  classementDesJeux,
  dureeEnClair,
  genresPreferes,
  goutsDe,
  jourEnClair,
  libelleDUnJeu,
  lireLesTraits,
  nombreAProposer,
  nombreDeDuels,
  preferencesDe,
  raisonEnClair,
  resumeDesTournois,
  tirerALaRoulette,
  tournoisDuProfil,
} from './profil.js';
import { carnetComplet, historiqueDe, nomDuTournoi } from './tournoi.js';

const INSECABLE = String.fromCharCode(160);

/** « 1 284 » : un nombre écrit à la française. */
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, INSECABLE);

/** « RPG, Horreur et Plateforme ». */
function enumeration(noms) {
  if (noms.length <= 1) return noms.join('');
  return `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`;
}

/** Le nombre de titres qui défilent pendant que la roulette tourne, avant qu'elle s'arrête sur le jeu sorti. */
const TITRES_QUI_DEFILENT = 9;

/**
 * Si data/traits.json n'est pas encore arrivé quand on lance la roulette, elle l'attend un peu, pas plus : passé
 * ce délai (en millisecondes), elle tourne avec ce que le site sait déjà.
 */
const ATTENTE_DES_TRAITS = 1500;

/** L'historique ne montre d'abord que ses tournois les plus récents : les autres attendent le bouton. */
const TOURNOIS_MONTRES = 6;

export function creerProfil(app) {
  const element = (id) => document.getElementById(id);
  const compte = app.ecranDuCompte; // le bloc « Ton compte », en haut du profil, et sa fenêtre (voir js/ecran-compte.js)
  // La vue privée s'affiche à deux adresses : « #profil-prive » (« Éditer le profil »), et « #profil » pour quelqu'un
  // qui n'est pas connecté (connecté, « #profil » montre son profil tel que les autres le voient : js/ecran-joueur.js).
  const ecran = element('ecran-profil');
  const surLEcran = () => !ecran.hidden;
  const vide = element('profil-vide');
  const blocDesTournois = element('profil-tournois');
  const listeDesTournois = element('profil-tournois-liste');
  const suiteDesTournois = element('profil-tournois-suite');
  const plusDeTournois = element('profil-tournois-plus');
  const noteDesTournois = element('profil-tournois-note');
  const blocDesJeux = element('profil-jeux');
  const listeDesJeux = element('profil-jeux-liste');
  const blocDesAvis = element('profil-avis');
  const listeDesAvis = app.avis.liste({ liste: element('profil-avis-liste'), suite: element('profil-avis-suite'), bouton: element('profil-avis-plus') });
  const blocDeLaRoulette = element('profil-roulette');
  const phraseDesGouts = element('profil-roulette-gouts');
  const choixDesGenres = element('profil-genres');
  const zone = element('profil-roulette-zone');
  const cadreDeLaJaquette = element('profil-roulette-jaquette');
  const boutonResume = element('profil-roulette-resume');
  const boutonLancer = element('profil-roulette-lancer');
  const texteDuBouton = element('profil-roulette-lancer-texte');
  const note = element('profil-roulette-note');

  let toutLHistorique = false; // vrai une fois qu'on a demandé à voir tous les tournois
  let mesAvis = null; // les avis de la personne connectée (voir mesAvisLus dans js/avis.js), ou null tant qu'on ne les a pas
  let avisFrais = false; // vrai une fois qu'ils ont été demandés pour cette visite de l'écran
  let demandeDAvis = 0; // change à chaque demande : une réponse arrivée trop tard est jetée

  // ---------- Les genres de la roulette, créés une fois pour toutes ----------

  const genres = new Map(); // identifiant → { bouton, nombre }
  let genreChoisi = '';
  let proposition = null; // le jeu que la roulette vient de proposer
  const dejaProposes = new Set(); // les jeux déjà sortis depuis que la page est ouverte
  let attente = 0; // le minuteur de la roulette qui tourne
  let tour = 0; // change à chaque lancer et quand on quitte l'écran : un lancer périmé ne montre rien
  let traits = null; // ce que data/traits.json dit de chaque jeu, une fois arrivé (voir lireLesTraits)
  let demandeDesTraits = null; // la promesse de ce fichier, demandé une seule fois

  const aDesCategories = Object.keys(app.categories).length > 0;
  if (aDesCategories) {
    for (const categorie of CATEGORIES) {
      const bouton = copierGabarit('gabarit-categorie');
      bouton.dataset.categorie = categorie.id;
      bouton.querySelector('.categorie__nom').textContent = categorie.nom;
      bouton.addEventListener('click', () => choisirLeGenre(categorie.id));
      genres.set(categorie.id, { bouton, nombre: bouton.querySelector('.categorie__nombre') });
      choixDesGenres.append(bouton);
    }
  }

  /**
   * Ce que la roulette sait de la personne : ses duels, ses GOTY, et ses GOAT (les vainqueurs de tous ses
   * tournois terminés, une fois par tournoi gagné).
   */
  function ceQuElleAime() {
    const goty = [];
    for (const annee of app.annees) {
      const jeu = gotyDe(app.nommes, app.liste, annee);
      if (jeu) goty.push({ id: jeu.id, annee, title: jeu.title, studio: jeu.studio });
    }
    const { sacres } = app.goat;
    const goats = [...sacres.nommes, ...sacres.liste, ...Object.values(sacres.categories).flat()];
    return { carnet: carnetComplet(app.goat), goty, goats };
  }

  /**
   * Va chercher data/traits.json, une seule fois. Si le fichier n'arrive pas, la roulette s'en passe, et il sera
   * redemandé au prochain affichage du profil. À son arrivée, les nombres écrits sous les genres sont recomptés
   * (un jeu et ses rééditions ne comptent plus que pour un).
   */
  function chargerLesTraits() {
    if (!demandeDesTraits) {
      demandeDesTraits = fetch('data/traits.json')
        .then((reponse) => (reponse.ok ? reponse.json() : null))
        .then((donnees) => {
          traits = lireLesTraits(donnees);
          if (!traits) demandeDesTraits = null;
          else if (surLEcran()) afficherLaRoulette();
          return traits;
        })
        .catch(() => {
          demandeDesTraits = null;
          return null;
        });
    }
    return demandeDesTraits;
  }

  function candidatsDe(categorie, preferences) {
    return candidatsDeLaRoulette({ catalogue: app.catalogue, categoriesDesJeux: app.categories, notoriete: app.notoriete, categorie, traits, ...preferences });
  }

  // ---------- Les listes ----------

  /** Le titre d'un jeu tel que le site l'écrit aujourd'hui, s'il y est encore ; sinon celui qui a été noté. */
  function titreDe(jeu) {
    const trouve = jeuDuCatalogue(app.catalogue, jeu.id);
    return trouve ? trouve.jeu.title : jeu.title;
  }

  /** Remplit une ligne : une petite jaquette et trois lignes de texte. */
  function remplir(bloc, jeu, enTete, details) {
    bloc.querySelector('.edition__numero').textContent = enTete;
    bloc.querySelector('.edition__titre').textContent = titreDe(jeu);
    bloc.querySelector('.edition__details').textContent = details;
    poserJaquette(bloc.querySelector('.jaquette'), app.jaquettes, jeu.id, '54px');
    return bloc;
  }

  /**
   * Un tournoi de l'historique : sa sorte, son GOAT, puis sa taille et le jour où il s'est terminé (« 32 jeux ·
   * 24 novembre 2026 » ; sans le jour pour un tournoi d'avant l'historique). Un clic rouvre son récap. Sur un
   * téléphone, la ligne est étroite : si elle doit se couper, c'est au point, jamais au milieu de la date.
   */
  function ligneDeLHistorique(entree) {
    const { tournoi, vainqueur } = entree;
    const jour = jourEnClair(entree.fini);
    const jeux = `${tournoi.participants.length} jeux`;
    const details = [jeux, jour].filter(Boolean).map((morceau) => morceau.replaceAll(' ', INSECABLE));
    const bloc = remplir(copierGabarit('gabarit-tournoi-fait'), vainqueur, nomDuTournoi(tournoi), details.join(' · '));
    const bouton = bloc.querySelector('.edition__bouton');
    bouton.setAttribute(
      'aria-label',
      `Revoir le tournoi${INSECABLE}: ${nomDuTournoi(tournoi)}, ${jeux}${jour ? `, le ${jour}` : ''}. GOAT${INSECABLE}: ${titreDe(vainqueur)}.`,
    );
    bouton.addEventListener('click', () => app.aller('revoir', entree.numero));
    return bloc;
  }

  function afficherLesTournois(tournois) {
    const historique = historiqueDe(app.goat);
    blocDesTournois.hidden = tournois.total === 0;
    ecrire(element('profil-tournois-resume'), resumeDesTournois(tournois));
    element('profil-tournois-aide').hidden = historique.length === 0;

    const montres = toutLHistorique ? historique : historique.slice(0, TOURNOIS_MONTRES);
    listeDesTournois.replaceChildren(...montres.map(ligneDeLHistorique));
    const caches = historique.length - montres.length;
    suiteDesTournois.hidden = caches === 0;
    if (caches > 0) ecrire(plusDeTournois, caches > 1 ? `Voir les ${caches} autres tournois` : "Voir l'autre tournoi");

    // Les tournois terminés avant que le site ne garde leur détail (ou sortis de l'historique, qui a une limite).
    const sansDetail = tournois.total - historique.length;
    noteDesTournois.hidden = sansDetail <= 0;
    if (sansDetail > 0) {
      ecrire(
        noteDesTournois,
        sansDetail > 1
          ? `${sansDetail} tournois plus anciens n'ont pas gardé leur détail. Leurs GOAT sont dans « Tes GOAT », sur la page du tournoi.`
          : "1 tournoi plus ancien n'a pas gardé son détail. Son GOAT est dans « Tes GOAT », sur la page du tournoi.",
      );
    }
  }

  function afficherLeClassement(carnet) {
    const classement = classementDesJeux(carnet);
    blocDesJeux.hidden = classement.length === 0;
    listeDesJeux.replaceChildren(
      ...classement.map((jeu, rang) =>
        remplir(copierGabarit('gabarit-edition'), jeu, numero(rang + 1), `${libelleDUnJeu(jeu)} · ${jeu.studio ? `${jeu.annee} · ${jeu.studio}` : jeu.annee}`),
      ),
    );
  }

  // ---------- « Tes avis » ----------

  function dessinerMesAvis() {
    blocDesAvis.hidden = !mesAvis;
    if (!mesAvis) return;
    ecrire(element('profil-avis-aide'), phraseDeMesAvis(mesAvis.nombre));
    listeDesAvis.remplir(mesAvis.liste, { garder: true });
  }

  /** Demande ses avis au compte de la personne. Sans réponse, on garde ceux qu'on montrait déjà. */
  async function chargerMesAvis() {
    demandeDAvis += 1;
    const numeroDeLaDemande = demandeDAvis;
    const reponse = await app.compte.lireMesAvis();
    if (numeroDeLaDemande !== demandeDAvis || !reponse.ok) return;
    mesAvis = mesAvisLus(app.catalogue, reponse.avis);
    dessinerMesAvis();
  }

  /** Le bloc n'existe que pour quelqu'un de connecté. Ses avis sont demandés une fois par visite de l'écran. */
  function afficherMesAvis() {
    if (!app.compte.etat().connecte) {
      demandeDAvis += 1;
      mesAvis = null;
      avisFrais = false;
      dessinerMesAvis();
      return;
    }
    dessinerMesAvis();
    if (avisFrais) return;
    avisFrais = true;
    chargerMesAvis();
  }

  // La personne se connecte, se déconnecte ou change de compte : ce ne sont plus les mêmes avis. Les autres
  // nouvelles du compte (un envoi, une panne) ne changent rien ici.
  const cleDuCompte = () => {
    const etat = app.compte.etat();
    return `${etat.connecte}|${etat.pseudo}`;
  };
  let compteVu = cleDuCompte();
  app.compte.ecouter(() => {
    const cle = cleDuCompte();
    if (cle === compteVu) return;
    compteVu = cle;
    demandeDAvis += 1;
    mesAvis = null;
    avisFrais = false;
    if (surLEcran()) afficherMesAvis();
    else dessinerMesAvis();
  });
  // Elle vient de publier, de changer ou d'effacer un avis, depuis la fiche d'un jeu : la liste suit.
  app.avis.ecouter(() => {
    avisFrais = false;
    if (surLEcran()) afficherMesAvis();
  });

  // ---------- La roulette ----------

  function choisirLeGenre(id) {
    if (!genres.has(id)) return;
    genreChoisi = id;
    for (const [autre, { bouton }] of genres) bouton.setAttribute('aria-pressed', autre === id ? 'true' : 'false');
    ecrire(texteDuBouton, 'Lancer la roulette');
    note.hidden = true;
  }

  /** La roulette telle qu'elle est quand on arrive : les genres à jour, celui que la personne préfère choisi d'avance. */
  function afficherLaRoulette() {
    blocDeLaRoulette.hidden = !aDesCategories;
    if (!aDesCategories) return;
    const preferences = ceQuElleAime();
    const nombres = nombreAProposer({ catalogue: app.catalogue, categoriesDesJeux: app.categories, traits, ...preferences });
    let premierGenreFourni = '';
    for (const [id, { bouton, nombre }] of genres) {
      const candidats = nombres.get(id) || 0;
      ecrire(nombre, candidats > 0 ? `${enMilliers(candidats)} jeux` : 'Plus rien à proposer');
      bouton.disabled = candidats === 0;
      if (candidats > 0 && !premierGenreFourni) premierGenreFourni = id;
    }
    const gouts = goutsDe(preferencesDe(preferences.carnet, preferences.goty, preferences.goats), app.categories);
    const preferes = genresPreferes(gouts);
    phraseDesGouts.hidden = preferes.length === 0;
    if (preferes.length > 0) ecrire(phraseDesGouts, `D'après tes choix, tu gardes surtout${INSECABLE}: ${enumeration(preferes)}.`);

    // Le genre choisi d'avance : celui que la personne garde le plus, sinon le premier qui a des jeux à proposer.
    if (!genreChoisi || genres.get(genreChoisi).bouton.disabled) {
      const prefere = Array.from(gouts.categories.entries())
        .filter(([id, genre]) => genre.gout > 0 && genres.has(id) && !genres.get(id).bouton.disabled)
        .sort((a, b) => b[1].gout - a[1].gout || b[1].joues - a[1].joues)[0];
      choisirLeGenre(prefere ? prefere[0] : premierGenreFourni);
    }
    boutonLancer.disabled = !genreChoisi;
  }

  /** Écrit le jeu proposé : sa jaquette, son titre, et pourquoi lui. */
  function montrer(jeu) {
    proposition = jeu;
    zone.classList.remove('roulette--tourne');
    const jaquette = copierGabarit('gabarit-jaquette');
    poserJaquette(jaquette, app.jaquettes, jeu.id, '120px');
    cadreDeLaJaquette.replaceChildren(jaquette);
    ecrire(element('profil-roulette-genre'), nomDeCategorie(genreChoisi));
    ecrire(element('profil-roulette-titre'), jeu.title);
    ecrire(element('profil-roulette-details'), jeu.studio ? `${jeu.annee} · ${jeu.studio}` : jeu.annee);
    // Sa durée de vie, sur sa ligne, quand on la connaît : « Durée de vie : environ 35 heures ».
    const duree = dureeEnClair(jeu.duree);
    element('profil-roulette-duree').hidden = !duree;
    ecrire(element('profil-roulette-duree'), duree ? `Durée de vie${INSECABLE}: ${duree}` : '');
    ecrire(element('profil-roulette-raison'), raisonEnClair(jeu.raison, jeu.ecarte));
    boutonResume.hidden = !jeuDuCatalogue(app.catalogue, jeu.id);
    boutonResume.setAttribute('aria-label', `Résumé de ${jeu.title}`);
    ecrire(texteDuBouton, 'Relancer la roulette');
    boutonLancer.disabled = false;
    app.sons.jouer('duel');
    animer(zone, [{ scale: 0.97 }, { scale: 1.02, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
  }

  async function lancerLaRoulette() {
    if (!genreChoisi) return;
    window.clearTimeout(attente);
    tour += 1;
    const ceTour = tour;
    if (!traits) {
      // Le fichier des traits n'est pas encore là : on l'attend un instant, bouton éteint, puis on fait sans.
      boutonLancer.disabled = true;
      await Promise.race([chargerLesTraits(), new Promise((resolve) => window.setTimeout(resolve, ATTENTE_DES_TRAITS))]);
      if (ceTour !== tour) return; // on a quitté l'écran, ou relancé, entre-temps
      boutonLancer.disabled = false;
    }
    const candidats = candidatsDe(genreChoisi, ceQuElleAime());
    const sorti = tirerALaRoulette(candidats, Math.random, dejaProposes);
    note.hidden = Boolean(sorti);
    if (!sorti) {
      ecrire(note, "La roulette n'a plus rien à te proposer dans ce genre. Essaie un autre genre.");
      return;
    }
    dejaProposes.add(sorti.id);
    zone.hidden = false;
    if (animationsReduites()) {
      montrer(sorti);
      return;
    }

    // La roulette tourne : quelques titres du genre défilent, de moins en moins vite, puis elle s'arrête.
    const autres = candidats.filter((candidat) => candidat.id !== sorti.id).slice(0, 60);
    const defile = [];
    while (defile.length < TITRES_QUI_DEFILENT && autres.length > 0) {
      defile.push(autres.splice(Math.floor(Math.random() * autres.length), 1)[0].title);
    }
    boutonLancer.disabled = true;
    proposition = null;
    zone.classList.add('roulette--tourne');
    cadreDeLaJaquette.replaceChildren(copierGabarit('gabarit-jaquette'));
    ecrire(element('profil-roulette-genre'), nomDeCategorie(genreChoisi));
    app.sons.jouer('tour');
    let pas = 0;
    const tourner = () => {
      if (pas >= defile.length) {
        montrer(sorti);
        return;
      }
      ecrire(element('profil-roulette-titre'), defile[pas]);
      pas += 1;
      attente = window.setTimeout(tourner, 70 + pas * 18);
    };
    tourner();
  }

  boutonLancer.addEventListener('click', lancerLaRoulette);
  boutonResume.addEventListener('click', () => {
    if (proposition) app.fiche.ouvrir(proposition.id);
  });
  element('profil-vide-lancer').addEventListener('click', () => app.aller('goat'));
  plusDeTournois.addEventListener('click', () => {
    toutLHistorique = true;
    afficherLesTournois(tournoisDuProfil(app.goat));
    // Les tournois qui viennent d'apparaître suivent celui qu'on voyait en dernier : le focus y va.
    const lignes = listeDesTournois.querySelectorAll('.edition__bouton');
    if (lignes[TOURNOIS_MONTRES]) lignes[TOURNOIS_MONTRES].focus({ preventScroll: true });
  });

  // ---------- L'écran ----------

  function afficher() {
    const carnet = carnetComplet(app.goat);
    const tournois = tournoisDuProfil(app.goat);
    const duels = nombreDeDuels(carnet);
    const elus = compter(app.nommes, app.liste);

    ecrire(element('profil-tournois-nombre'), enMilliers(tournois.total));
    ecrire(element('profil-tournois-nom'), tournois.total > 1 ? 'tournois terminés' : 'tournoi terminé');
    ecrire(element('profil-duels-nombre'), enMilliers(duels));
    ecrire(element('profil-duels-nom'), duels > 1 ? 'duels joués' : 'duel joué');
    ecrire(element('profil-goty-nombre'), elus);
    ecrire(element('profil-goty-nom'), `GOTY ${elus > 1 ? 'élus' : 'élu'} sur ${app.annees.length}`);

    compte.afficher();
    vide.hidden = duels > 0 || tournois.total > 0;
    afficherLesTournois(tournois);
    afficherLeClassement(carnet);
    afficherMesAvis();
    afficherLaRoulette();
    if (aDesCategories) chargerLesTraits();
  }

  /** On quitte l'écran : la roulette s'arrête, et sa proposition s'efface. */
  function reinitialiser() {
    compte.reinitialiser();
    // Ses avis seront redemandés à la prochaine visite ; en attendant, la liste se replie.
    avisFrais = false;
    demandeDAvis += 1;
    listeDesAvis.replier();
    window.clearTimeout(attente);
    tour += 1;
    zone.hidden = true;
    zone.classList.remove('roulette--tourne');
    proposition = null;
    note.hidden = true;
    boutonLancer.disabled = !genreChoisi;
    ecrire(texteDuBouton, 'Lancer la roulette');
  }

  return { afficher, reinitialiser };
}
