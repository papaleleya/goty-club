// GOTY Club : l'écran du profil d'un joueur (hors maquette), à l'adresse « #joueur-SonPseudo ».
// C'est ce qu'un joueur montre aux autres, s'il l'a décidé dans « Mon profil public » : sa carte (sa bannière, sa
// photo, son statut, son pseudo, sa biographie, ses trois chiffres, son GOAT, ses jeux préférés), ses jeux
// préférés avec ses avis, les jeux qu'il garde le plus en duel, les vainqueurs de ses tournois, ses avis sur des
// jeux, et sa liste de GOTY rangée par époque. Tout le profil porte la couleur qu'il a choisie. Sous la carte, la personne qui regarde lit ce que sa propre liste a en
// commun avec celle du joueur : ce calcul se fait ici, dans son navigateur, et rien n'en est envoyé.
// Le profil est demandé au service des comptes à chaque visite (voir lireUnProfil dans js/nuage.js), puis relu
// sans lui faire confiance (voir profilLu dans js/joueur.js). Ses avis sont demandés en même temps, à part (voir
// lireLesAvisDUnJoueur) : s'ils n'arrivent pas, le profil s'affiche sans eux. Tout ce qui vient du joueur (son pseudo, les titres
// de ses jeux) est écrit comme un texte, jamais comme du HTML.
// Ses cartes aussi (voir lireLesCartesDUnJoueur), là où les cartes sont ouvertes : cinq cartes en éventail, celles
// qu'il a choisies dans sa collection (sinon ses plus rares), et ce que vaut sa collection.

import { avisDUnJoueurLus, favorisLus, phraseDesAvisDUnJoueur } from './avis.js';
import { creerCarteJeu, faireBrillerLesCartes, pencherLesCartes } from './carte-jeu.js';
import { copierGabarit, creer, ecrire, poserAvatar, poserImage, poserJaquette } from './dom.js';
import { jeuDuCatalogue } from './fiche.js';
import {
  PREFERES_SUR_LA_CARTE,
  adresseDuJoueur,
  aideDesCartes,
  anneesEnCommun,
  cartesDuJoueurLues,
  chiffresDuJoueur,
  deQui,
  goatDuJoueur,
  gotyParDecennie,
  jeuxPreferes,
  memeJoueur,
  phraseEnCommun,
  profilLu,
  raretesHautes,
  vainqueursDuJoueur,
} from './joueur.js';
import { compter, numero, premiereAnneeLibre } from './logique.js';
import { initialeDe, presentationLue } from './presentation.js';
import { libelleDUnJeu, resumeDesTournois, tournoisDuProfil } from './profil.js';

const INSECABLE = String.fromCharCode(160);

/** « 1 284 » : un nombre écrit à la française. */
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, INSECABLE);

/** Le titre de l'onglet tant qu'aucun profil n'est affiché. */
const TITRE_DE_L_ONGLET = 'GOTY Club · Profil d\'un joueur';

/** La largeur d'une jaquette à l'écran, dite au navigateur pour qu'il choisisse la bonne image. */
const PLACE_DU_GOAT = '(min-width: 600px) 150px, 44px';
const PLACE_D_UN_GOTY = '(min-width: 600px) 160px, 30vw';
const PLACE_D_UNE_CARTE = '(min-width: 600px) 158px, 96px';

/**
 * La place de chaque carte dans l'éventail, de la première (au centre) à la cinquième : -2 tout à gauche, 2 tout à
 * droite. Plus une carte est loin du centre, plus elle penche et plus elle descend ; celles de droite passent
 * par-dessus celles de gauche.
 */
const PLACES_DANS_L_EVENTAIL = [0, -1, 1, -2, 2];

export function creerJoueur(app) {
  const element = (id) => document.getElementById(id);
  const zoneDeLEtat = element('joueur-etat');
  const titreDeLEtat = zoneDeLEtat.querySelector('[data-titre-ecran]');
  const texteDeLEtat = element('joueur-etat-texte');
  const actionsDeLEtat = element('joueur-etat-actions');
  const boutonAgir = element('joueur-etat-agir');
  const boutonAccueil = element('joueur-etat-accueil');
  const zoneDuProfil = element('joueur-profil');
  const carte = element('joueur-carte');
  const titreDeLaCarte = carte.querySelector('[data-titre-ecran]');
  const zoneDuGoat = element('joueur-goat');
  const zoneDesPreferes = element('joueur-preferes');
  const zoneCommune = element('joueur-commun');
  const boutonCommun = element('joueur-commun-bouton');
  const boutonSecond = element('joueur-commun-second');
  const blocDesCartes = element('joueur-cartes');
  const eventail = element('joueur-eventail');
  const suiteDesCartes = element('joueur-cartes-suite');
  const blocDesFavoris = element('joueur-favoris');
  const zoneDesBlocs = element('joueur-blocs');
  const blocDesJeux = element('joueur-jeux');
  const blocDesGoats = element('joueur-goats');
  const blocDesAvis = element('joueur-avis');
  const listeDesAvis = app.avis.liste({ liste: element('joueur-avis-liste'), suite: element('joueur-avis-suite'), bouton: element('joueur-avis-plus') });
  const blocDeLaListe = element('joueur-liste');
  const vide = element('joueur-vide');

  let profil = null; // le dernier profil reçu (voir profilLu dans js/joueur.js)
  let avis = null; // les avis de ce joueur (voir avisDUnJoueurLus dans js/avis.js), ou null s'il n'y en a pas à montrer
  let cartes = null; // ses cartes (voir cartesDuJoueurLues dans js/joueur.js), ou null s'il n'y en a pas à montrer
  let cartesAffichees = null; // celles qui sont à l'écran, pour ne pas les redessiner sans raison
  let arreterLesClinsDOeil = () => {};
  let avisAffiches = null; // ceux qui sont à l'écran, pour ne pas les redessiner sans raison
  let joueurDesAvis = ''; // et le joueur qui les a donnés
  let frais = false; // vrai tant qu'on n'a pas quitté l'écran depuis qu'il est arrivé
  let demande = 0; // change à chaque demande : une réponse arrivée trop tard est jetée
  let agir = null; // ce que fait le bouton principal de l'état affiché
  let quitter = () => app.aller('accueil'); // et son second bouton
  let geste = null; // ce que fait le bouton posé sous la carte
  let secondGeste = null; // et le second, quand il y en a deux

  /** Vrai si la personne connectée ici est ce joueur : c'est son propre profil qu'elle regarde. */
  function estLeMien(pseudo) {
    const etat = app.compte.etat();
    return etat.connecte && memeJoueur(etat.pseudo, pseudo);
  }

  const reglerMonProfil = () => app.ecranDuCompte.ouvrir('vitrine');
  const personnaliserMonProfil = () => app.presentation.ouvrir();

  /** Le titre d'un jeu tel que le site l'écrit aujourd'hui, s'il y est encore ; sinon celui que le joueur a gardé. */
  function titreDe(jeu) {
    const trouve = jeuDuCatalogue(app.catalogue, jeu.id);
    return trouve ? trouve.jeu.title : jeu.title;
  }

  // ---------- En attendant, ou quand il n'y a rien à montrer ----------

  /**
   * Affiche un état à la place du profil. « sorte » : 'attente' (la réponse arrive), 'introuvable' (aucun profil
   * n'est montré sous ce pseudo), 'cache' (c'est le profil de la personne, et elle ne le montre pas), 'lien'
   * (l'adresse ne porte pas un pseudo) ou 'panne' (le service ne répond pas).
   */
  function montrerLEtat(sorte, pseudo) {
    const avaitLeFocus = zoneDuProfil.contains(document.activeElement);
    let [debut, fin, texte] = ['Profil', 'introuvable', 'Ce lien ne mène à aucun profil. Vérifie qu\'il est recopié en entier.'];
    agir = null;
    quitter = () => app.aller('accueil');
    let libelleDeSortie = 'Aller à l\'accueil';
    let libelleDAction = '';
    if (sorte === 'attente') [debut, fin, texte] = ['Le profil', deQui(pseudo), 'Un instant…'];
    if (sorte === 'panne') {
      [debut, fin, texte] = ['Le profil', deQui(pseudo), 'Les comptes ne répondent pas pour l\'instant. Réessaie dans un moment.'];
      libelleDAction = 'Réessayer';
      agir = () => charger(pseudo);
    }
    if (sorte === 'introuvable') {
      texte = `Aucun profil n'est montré sous le pseudo «${INSECABLE}${pseudo}${INSECABLE}». Le lien est peut-être mal recopié, ou ce joueur garde son profil pour lui.`;
    }
    if (sorte === 'cache') {
      [debut, fin, texte] = ['Ton profil', 'public', 'Ton profil n\'est montré à personne pour l\'instant. Tu peux le montrer quand tu veux, et changer d\'avis ensuite.'];
      libelleDAction = 'Régler mon profil public';
      agir = reglerMonProfil;
      libelleDeSortie = 'Mon profil';
      quitter = () => app.aller('profil');
    }
    ecrire(element('joueur-etat-debut'), debut);
    ecrire(element('joueur-etat-fin'), fin);
    ecrire(texteDeLEtat, texte);
    ecrire(boutonAgir, libelleDAction);
    boutonAgir.hidden = libelleDAction === '';
    ecrire(boutonAccueil, libelleDeSortie);
    actionsDeLEtat.hidden = sorte === 'attente';
    zoneDuProfil.hidden = true;
    zoneDeLEtat.hidden = false;
    document.title = TITRE_DE_L_ONGLET;
    // Le profil vient de disparaître sous le focus (son joueur a cessé de le montrer) : le titre le reprend.
    if (avaitLeFocus) titreDeLEtat.focus({ preventScroll: true });
  }

  // ---------- Le profil ----------

  /** Une ligne d'un bloc : une petite jaquette et trois lignes de texte. */
  function ligne(jeu, enTete, details) {
    const bloc = copierGabarit('gabarit-edition');
    bloc.querySelector('.edition__numero').textContent = enTete;
    bloc.querySelector('.edition__titre').textContent = titreDe(jeu);
    bloc.querySelector('.edition__details').textContent = details;
    poserJaquette(bloc.querySelector('.jaquette'), app.jaquettes, jeu.id, '54px');
    return bloc;
  }

  /** Un GOTY de sa liste : la jaquette, l'année, le titre, et une étoile si la personne qui regarde a élu le même. */
  function caseDuMur(jeu, commun) {
    const cas = copierGabarit('gabarit-goty-du-joueur');
    cas.classList.toggle('mur__case--commun', commun);
    cas.querySelector('.mur__commun').hidden = !commun;
    // Un jeu ajouté à la main n'a pas de jaquette : l'étoile du site reste à sa place.
    if (!jeu.custom) poserJaquette(cas.querySelector('.jaquette'), app.jaquettes, jeu.id, PLACE_D_UN_GOTY);
    cas.querySelector('.mur__annee').textContent = String(jeu.annee);
    cas.querySelector('.mur__titre').textContent = jeu.title;
    return cas;
  }

  function dessinerLaCarte() {
    // Sa présentation : la couleur de son profil, sa bannière, sa photo, son statut, sa biographie.
    const { presentation } = profil;
    zoneDuProfil.dataset.teinte = presentation.teinte;
    const banniere = element('joueur-banniere');
    poserImage(banniere, app.compte.adresseDUneImage(presentation.banniere));
    // Avec une bannière, la bande est plus haute : elle en prend la forme.
    banniere.parentElement.classList.toggle('carte-joueur__bande--image', presentation.banniere !== '');
    poserAvatar(element('joueur-avatar'), initialeDe(profil.pseudo), app.compte.adresseDUneImage(presentation.photo));
    const statut = element('joueur-statut');
    statut.hidden = presentation.statut === '';
    ecrire(statut, presentation.statut);
    const bio = element('joueur-bio');
    bio.hidden = presentation.bio === '';
    ecrire(bio, presentation.bio);

    ecrire(element('joueur-pseudo'), profil.pseudo);
    const depuis = element('joueur-depuis');
    depuis.hidden = profil.depuis === '';
    ecrire(depuis, profil.depuis === '' ? '' : `Sur GOTY Club depuis ${profil.depuis}`);
    element('joueur-chiffres').replaceChildren(
      ...chiffresDuJoueur(app.nommes, profil).map(({ nombre, nom }) => {
        const chiffre = creer('li');
        chiffre.append(creer('strong', '', enMilliers(nombre)), ' ', nom);
        return chiffre;
      }),
    );

    // Son GOAT, en grand. Sans tournoi terminé, la carte n'a que son texte.
    const goat = goatDuJoueur(app.nommes, profil);
    zoneDuGoat.hidden = !goat;
    carte.classList.toggle('carte-joueur--sans-goat', !goat);
    if (goat) {
      const jaquette = copierGabarit('gabarit-jaquette');
      poserJaquette(jaquette, app.jaquettes, goat.id, PLACE_DU_GOAT);
      element('joueur-goat-jaquette').replaceChildren(jaquette);
      ecrire(element('joueur-goat-titre'), titreDe(goat));
    }

    // Ses jeux préférés, en petit : ceux qu'il a choisis ; s'il n'en a pas choisi, les premiers de son classement.
    const preferes = profil.favoris.length > 0 ? profil.favoris.map((favori) => favori.jeu) : jeuxPreferes(profil, PREFERES_SUR_LA_CARTE);
    zoneDesPreferes.hidden = preferes.length === 0;
    element('joueur-preferes-jeux').replaceChildren(
      ...preferes.map((jeu) => {
        const petit = copierGabarit('gabarit-jeu-prefere');
        poserJaquette(petit.querySelector('.jaquette'), app.jaquettes, jeu.id, '52px');
        petit.title = titreDe(jeu);
        petit.querySelector('.visuellement-cache').textContent = titreDe(jeu);
        return petit;
      }),
    );
  }

  /**
   * Sous la carte : ce que la liste du joueur a en commun avec celle de la personne qui regarde. Sans liste,
   * une invitation à faire la sienne ; et si c'est son propre profil, de quoi le régler. Rend les années en
   * commun, pour poser les étoiles.
   */
  function dessinerLeCommun(elus) {
    let [titre, detail, libelle, second, enCommun] = ['', '', '', '', []];
    geste = null;
    secondGeste = null;
    if (estLeMien(profil.pseudo)) {
      titre = 'C\'est ton profil, tel que les autres le voient.';
      libelle = 'Personnaliser mon profil';
      geste = personnaliserMonProfil;
      second = 'Régler mon profil public';
      secondGeste = reglerMonProfil;
    } else if (elus > 0 && compter(app.nommes, app.liste) === 0) {
      titre = `Fais ta liste de GOTY pour la comparer à celle ${deQui(profil.pseudo)}.`;
      libelle = 'Créer ma liste de GOTY';
      geste = () => app.aller('creation', premiereAnneeLibre(app.nommes, app.liste));
    } else if (elus > 0) {
      enCommun = anneesEnCommun(app.nommes, app.liste, profil.liste);
      ({ titre, detail } = phraseEnCommun(profil.pseudo, enCommun));
    }
    zoneCommune.hidden = titre === '';
    ecrire(element('joueur-commun-titre'), titre);
    ecrire(element('joueur-commun-detail'), detail);
    ecrire(boutonCommun, libelle);
    boutonCommun.hidden = libelle === '';
    ecrire(boutonSecond, second);
    boutonSecond.hidden = second === '';
    boutonCommun.parentElement.hidden = libelle === '' && second === '';
    return new Set(enCommun);
  }

  /** Ses cartes : cinq cartes en éventail, et dessous, combien il en a, ce que vaut sa collection, ses raretés hautes. */
  function dessinerLesCartes() {
    arreterLesClinsDOeil();
    eventail.replaceChildren(
      ...cartes.preferees.map((carte, rang) => {
        const place = PLACES_DANS_L_EVENTAIL[rang];
        const emplacement = creer('li', 'eventail__carte');
        emplacement.style.setProperty('--place', String(place));
        emplacement.style.setProperty('--descente', `${place * place * 5 + Math.abs(place) * 4}px`);
        emplacement.style.zIndex = String(10 - Math.abs(place) * 2 + (place > 0 ? 1 : 0));
        emplacement.append(creerCarteJeu(carte, { jaquettes: app.jaquettes, place: PLACE_D_UNE_CARTE }));
        return emplacement;
      }),
    );
    // De temps en temps, l'une de ses cartes rares brille (voir faireBrillerLesCartes).
    arreterLesClinsDOeil = faireBrillerLesCartes(eventail);
    ecrire(element('joueur-cartes-nombre'), enMilliers(cartes.cartes));
    ecrire(element('joueur-cartes-sur'), `${cartes.cartes > 1 ? 'cartes' : 'carte'} sur ${enMilliers(app.serie.cartes.length)}`);
    ecrire(element('joueur-cartes-valeur'), enMilliers(cartes.valeur));
    const hautes = raretesHautes(cartes.raretes);
    const pastilles = element('joueur-cartes-raretes');
    pastilles.hidden = hautes.length === 0;
    pastilles.replaceChildren(
      ...hautes.map(({ rarete, nombre }) => {
        const pastille = creer('li', '', `${enMilliers(nombre)} ${rarete.sigle}`);
        pastille.dataset.rarete = rarete.id;
        return pastille;
      }),
    );
    cartesAffichees = cartes;
  }

  function dessiner() {
    // Le focus était sur le titre de l'attente, qui va disparaître : celui de la carte le reprend.
    const avaitLeFocus = zoneDeLEtat.contains(document.activeElement);
    const { pseudo } = profil;
    const elus = compter(app.nommes, profil.liste);
    document.title = `GOTY Club · Profil ${deQui(pseudo)}`;

    dessinerLaCarte();
    const enCommun = dessinerLeCommun(elus);

    // Ses cartes, en éventail : celles qu'il a choisies dans sa collection, sinon ses plus rares.
    const aDesCartes = Boolean(cartes);
    blocDesCartes.hidden = !aDesCartes;
    if (aDesCartes) {
      const leMien = estLeMien(pseudo);
      ecrire(element('gc-joueur-cartes'), `Les cartes ${deQui(pseudo)}`);
      ecrire(element('joueur-cartes-aide'), aideDesCartes({ choisies: cartes.choisies, leMien }));
      suiteDesCartes.hidden = !leMien;
      if (cartesAffichees !== cartes) dessinerLesCartes();
    } else if (cartesAffichees) {
      arreterLesClinsDOeil();
      eventail.replaceChildren();
      cartesAffichees = null;
    }

    // Ses jeux préférés : ceux qu'il a choisis, chacun avec l'avis qu'il en a donné. Le titre d'un jeu ouvre sa fiche.
    blocDesFavoris.hidden = profil.favoris.length === 0;
    ecrire(element('gc-joueur-favoris'), `Les jeux préférés ${deQui(pseudo)}`);
    element('joueur-favoris-liste').replaceChildren(...profil.favoris.map((favori) => app.avis.ligne(favori)));

    // Les jeux qu'il garde le plus : ceux qui gagnent le plus de duels dans ses tournois.
    const classement = jeuxPreferes(profil);
    blocDesJeux.hidden = classement.length === 0;
    ecrire(element('gc-joueur-jeux'), `Les jeux que ${pseudo} garde le plus`);
    element('joueur-jeux-liste').replaceChildren(
      ...classement.map((jeu, rang) => ligne(jeu, numero(rang + 1), `${libelleDUnJeu(jeu)} · ${jeu.studio ? `${jeu.annee} · ${jeu.studio}` : jeu.annee}`)),
    );

    // Les vainqueurs de ses tournois : le dernier de chaque sorte de tournoi.
    const vainqueurs = vainqueursDuJoueur(profil);
    blocDesGoats.hidden = vainqueurs.length === 0;
    ecrire(element('gc-joueur-goats'), `Les GOAT ${deQui(pseudo)}`);
    ecrire(element('joueur-goats-resume'), resumeDesTournois(tournoisDuProfil(profil.goat), 'ses'));
    element('joueur-goats-liste').replaceChildren(...vainqueurs.map((vainqueur) => ligne(vainqueur.jeu, vainqueur.nom, vainqueur.details)));

    // Ses avis : les jeux qu'il a notés, les plus récents d'abord. Le titre d'un jeu ouvre sa fiche.
    const aDesAvis = Boolean(avis) && avis.liste.length > 0;
    blocDesAvis.hidden = !aDesAvis;
    if (aDesAvis && avisAffiches !== avis) {
      ecrire(element('gc-joueur-avis'), `Les avis ${deQui(pseudo)}`);
      ecrire(element('joueur-avis-aide'), phraseDesAvisDUnJoueur(avis.nombre, avis.liste.length));
      // Les mêmes avis, rafraîchis : si on avait demandé à tous les voir, on les voit toujours tous.
      listeDesAvis.remplir(avis.liste, { garder: memeJoueur(joueurDesAvis, pseudo) });
      avisAffiches = avis;
      joueurDesAvis = pseudo;
    }
    zoneDesBlocs.hidden = blocDesCartes.hidden && blocDesFavoris.hidden && blocDesJeux.hidden && blocDesGoats.hidden && blocDesAvis.hidden;

    // Sa liste de GOTY, par époque.
    const epoques = gotyParDecennie(app.nommes, profil.liste);
    blocDeLaListe.hidden = epoques.length === 0;
    ecrire(element('gc-joueur-liste'), `La liste de GOTY ${deQui(pseudo)}`);
    ecrire(element('joueur-liste-aide'), `${elus} ${elus > 1 ? 'années' : 'année'} sur ${app.annees.length}.`);
    element('joueur-epoques').replaceChildren(
      ...epoques.map((epoque) => {
        const groupe = creer('section', 'epoque');
        const titre = creer('h3', 'epoque__titre', `Années ${epoque.decennie}`);
        titre.append(' ', creer('span', 'epoque__nombre', `${epoque.jeux.length} GOTY`));
        const mur = creer('ul', 'mur');
        mur.append(...epoque.jeux.map((jeu) => caseDuMur(jeu, enCommun.has(jeu.annee))));
        groupe.append(titre, mur);
        return groupe;
      }),
    );

    const rien = elus === 0 && classement.length === 0 && vainqueurs.length === 0 && !aDesAvis && profil.favoris.length === 0 && !aDesCartes;
    vide.hidden = !rien;
    ecrire(vide, rien ? `${pseudo} n'a encore élu aucun GOTY ni terminé de tournoi.` : '');

    zoneDeLEtat.hidden = true;
    zoneDuProfil.hidden = false;
    if (avaitLeFocus) titreDeLaCarte.focus({ preventScroll: true });
  }

  // ---------- La demande ----------

  /** Demande le profil au service des comptes, et l'affiche. En attendant : le dernier reçu, si c'est le même joueur. */
  async function charger(pseudo) {
    demande += 1;
    const numeroDeLaDemande = demande;
    if (profil && memeJoueur(profil.pseudo, pseudo)) dessiner();
    else {
      profil = null;
      avis = null;
      cartes = null;
      montrerLEtat('attente', pseudo);
    }
    // Son profil, ses avis et ses cartes sont trois demandes, envoyées ensemble. Ses cartes, seulement là où les
    // cartes sont ouvertes.
    const [reponse, reponseDesAvis, reponseDesCartes] = await Promise.all([
      app.compte.lireUnProfil(pseudo),
      app.compte.lireLesAvisDUnJoueur(pseudo),
      app.goatyOuvert ? app.compte.lireLesCartesDUnJoueur(pseudo) : Promise.resolve({ ok: true, cartes: null }),
    ]);
    if (numeroDeLaDemande !== demande || app.ecran !== 'joueur') return; // on est passé à autre chose entre-temps
    if (!reponse.ok) {
      // Le service ne répond pas : on garde ce qu'on montrait déjà, s'il y avait quelque chose.
      if (!profil) montrerLEtat('panne', pseudo);
      return;
    }
    const lu = profilLu(app.nommes, reponse.profil);
    if (!lu) {
      profil = null;
      avis = null;
      cartes = null;
      frais = false;
      montrerLEtat(estLeMien(pseudo) ? 'cache' : 'introuvable', pseudo);
      return;
    }
    // Sa présentation et ses jeux préférés viennent dans la même réponse : on les relit de la même façon.
    profil = { ...lu, presentation: presentationLue(reponse.profil), favoris: favorisLus(app.catalogue, reponse.profil.favoris) };
    frais = true;
    // Ses avis : si le service ne les a pas rendus cette fois, on garde ceux qu'on montrait déjà.
    if (reponseDesAvis.ok) avis = avisDUnJoueurLus(app.catalogue, reponseDesAvis.avis);
    // Ses cartes : pareil.
    if (reponseDesCartes.ok) cartes = cartesDuJoueurLues(app.serie, reponseDesCartes.cartes);
    // L'adresse reprend le pseudo tel que le joueur l'écrit (« #joueur-mika » devient « #joueur-Mika »).
    if (app.joueur !== lu.pseudo) {
      app.joueur = lu.pseudo;
      history.replaceState(null, '', adresseDuJoueur(lu.pseudo));
    }
    dessiner();
  }

  boutonAgir.addEventListener('click', () => {
    if (agir) agir();
  });
  boutonAccueil.addEventListener('click', () => quitter());
  boutonCommun.addEventListener('click', () => {
    if (geste) geste();
  });
  boutonSecond.addEventListener('click', () => {
    if (secondGeste) secondGeste();
  });
  // Sur son propre profil : de quoi aller choisir les cartes qu'on y montre.
  element('joueur-cartes-collection').addEventListener('click', () => app.aller('collection'));
  pencherLesCartes(eventail);

  // La fenêtre du compte se referme. Si le bouton qui l'avait ouverte a disparu entre-temps (le profil a été
  // caché, ou montré, derrière elle), le focus n'a plus où revenir : le titre qui se voit le reprend.
  const reprendreLeFocus = () => {
    if (app.ecran !== 'joueur' || (document.activeElement && document.activeElement !== document.body)) return;
    (zoneDuProfil.hidden ? titreDeLEtat : titreDeLaCarte).focus({ preventScroll: true });
  };
  element('compte').addEventListener('close', reprendreLeFocus);
  element('perso').addEventListener('close', reprendreLeFocus);

  // La personne se connecte, se déconnecte, ou règle son profil public pendant que l'écran est affiché : ce
  // qu'il montre a pu changer (c'est peut-être son profil). Les autres nouvelles du compte ne changent rien ici.
  const cleDuCompte = () => {
    const etat = app.compte.etat();
    return `${etat.connecte}|${etat.pseudo}|${etat.visible}`;
  };
  let compteVu = cleDuCompte();
  // Elle vient de personnaliser son profil (sa photo, son statut…) : si c'est le sien qu'elle regarde, il a changé.
  const cleDeLaPresentation = () => JSON.stringify(app.compte.etat().presentation);
  let presentationVue = cleDeLaPresentation();
  app.compte.ecouter(() => {
    const cle = cleDuCompte();
    const presentation = cleDeLaPresentation();
    // La première fois qu'on apprend ce qu'elle avait mis, rien n'a changé pour autant.
    const personnalise = presentation !== presentationVue && presentationVue !== 'null' && presentation !== 'null';
    presentationVue = presentation;
    if (cle === compteVu && !(personnalise && profil && estLeMien(profil.pseudo))) return;
    compteVu = cle;
    if (app.ecran === 'joueur' && app.joueur !== '') charger(app.joueur);
  });

  // La personne vient de publier, de changer ou d'effacer un avis, depuis la fiche d'un jeu. Si c'est son propre
  // profil qu'elle regarde, ses avis ont changé.
  app.avis.ecouter(() => {
    if (app.ecran === 'joueur' && profil && estLeMien(profil.pseudo)) charger(app.joueur);
  });

  // ---------- L'écran ----------

  function afficher() {
    const pseudo = app.joueur;
    if (pseudo === '') {
      demande += 1;
      profil = null;
      montrerLEtat('lien', '');
      return;
    }
    // Le même profil vient d'arriver et on n'a pas quitté l'écran (la liste de la personne a changé dans un
    // autre onglet, par exemple) : on le redessine, sans rien redemander.
    if (frais && profil && memeJoueur(profil.pseudo, pseudo)) dessiner();
    else charger(pseudo);
  }

  /** On quitte l'écran : la prochaine visite redemandera le profil, et une réponse en route sera jetée. */
  function reinitialiser() {
    frais = false;
    demande += 1;
    listeDesAvis.replier();
    // Ses cartes ne brillent plus quand on est ailleurs ; à la prochaine visite, elles seront redessinées.
    arreterLesClinsDOeil();
    arreterLesClinsDOeil = () => {};
    cartesAffichees = null;
  }

  return { afficher, reinitialiser };
}
