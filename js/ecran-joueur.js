// GOTY Club : l'écran du profil d'un joueur (hors maquette), à l'adresse « #joueur-SonPseudo ». Depuis le 5 décembre
// 2026, tous les profils sont publics, et « Profil », dans le menu (« #profil »), montre ici le sien, tel que les
// autres le voient, avec « Éditer le profil » (la vue privée : js/ecran-profil.js) et ses demandes d'amis.
// C'est ce qu'un joueur montre aux autres : sa carte (sa bannière, sa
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
// Ses amis aussi (voir lireLesAmisDUnJoueur). Et, à côté de sa carte, ce qu'il y a entre lui et la personne qui
// regarde : le demander en ami, accepter sa demande, ou ne plus être amis (voir js/amis.js).

import { AMIS_MONTRES, MESSAGES_DES_AMIS, amisDUnJoueurLus, gestesDAmi, phraseDesAmis, phraseDesDemandes, relationAvec } from './amis.js';
import { avisDUnJoueurLus, favorisLus, phraseDesAvisDUnJoueur } from './avis.js';
import { creerCarteJeu, faireBrillerLesCartes, pencherLesCartes } from './carte-jeu.js';
import { messageDErreur } from './comptes.js';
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
  lienDuProfil,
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
  // Les amis : le bloc « ami » à côté de la carte, les demandes (sur son propre profil), et ses amis.
  const boiteDAmi = element('joueur-ami');
  const texteDAmi = element('joueur-ami-texte');
  const boutonAmiAgir = element('joueur-ami-agir');
  const boutonAmiSecond = element('joueur-ami-second');
  const erreurDAmi = element('joueur-ami-erreur');
  const blocDesDemandes = element('joueur-demandes');
  const listeDesDemandes = element('joueur-demandes-liste');
  const erreurDesDemandes = element('joueur-demandes-erreur');
  const blocDesAmis = element('joueur-amis');
  const listeDesAmis = element('joueur-amis-liste');
  const suiteDesAmis = element('joueur-amis-suite');
  const plusDAmis = element('joueur-amis-plus');
  const versLaCommunaute = element('joueur-amis-communaute');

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
  let amis = null; // ses amis (voir amisDUnJoueurLus dans js/amis.js), ou null tant qu'on ne les connaît pas
  let tousLesAmis = false; // vrai si on a demandé à voir tous ses amis
  let relationAffichee = 'aucune'; // ce qu'il y a entre lui et la personne qui regarde, tel que le bloc « ami » le dit
  let confirmerLeRetrait = false; // vrai quand elle a demandé à retirer cet ami : on attend qu'elle le confirme
  let occupeAmi = false; // vrai pendant qu'un geste d'ami est en route : les boutons attendent

  /** Vrai si la personne connectée ici est ce joueur : c'est son propre profil qu'elle regarde. */
  function estLeMien(pseudo) {
    const etat = app.compte.etat();
    return etat.connecte && memeJoueur(etat.pseudo, pseudo);
  }

  /** Vrai si l'écran est affiché : le profil d'un joueur, ou le sien (« Profil », pour quelqu'un de connecté). */
  const surCetEcran = () => app.ecran === 'joueur' || (app.ecran === 'profil' && app.joueur !== '');

  /** Écrit un texte dans une zone, et la cache s'il est vide. */
  function dire(zone, texte) {
    ecrire(zone, texte);
    zone.hidden = texte === '';
  }

  /** Le titre d'un jeu tel que le site l'écrit aujourd'hui, s'il y est encore ; sinon celui que le joueur a gardé. */
  function titreDe(jeu) {
    const trouve = jeuDuCatalogue(app.catalogue, jeu.id);
    return trouve ? trouve.jeu.title : jeu.title;
  }

  // ---------- En attendant, ou quand il n'y a rien à montrer ----------

  /**
   * Affiche un état à la place du profil. « sorte » : 'attente' (la réponse arrive), 'introuvable' (personne ne
   * porte ce pseudo, ou son profil a été caché à la main), 'cache' (c'est le profil de la personne, et il ne se voit
   * pas), 'lien' (l'adresse ne porte pas un pseudo) ou 'panne' (le service ne répond pas).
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
      texte = `Aucun profil ne se voit sous le pseudo «${INSECABLE}${pseudo}${INSECABLE}». Le lien est peut-être mal recopié.`;
    }
    if (sorte === 'cache') {
      [debut, fin, texte] = ['Ton', 'profil', 'Ton profil ne se voit pas pour l\'instant.'];
      libelleDAction = 'Éditer le profil';
      agir = () => app.aller('profil-prive');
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
    ecrire(element('joueur-sur'), estLeMien(profil.pseudo) ? 'Mon profil' : 'Profil du joueur');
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
   * une invitation à faire la sienne ; et si c'est son propre profil, « Éditer le profil » (la vue privée) et de
   * quoi copier son lien. Rend les années en commun, pour poser les étoiles.
   */
  function dessinerLeCommun(elus) {
    let [titre, detail, libelle, second, enCommun] = ['', '', '', '', []];
    geste = null;
    secondGeste = null;
    if (estLeMien(profil.pseudo)) {
      titre = 'Ton profil, tel que les autres le voient.';
      detail = 'Tout le monde peut le voir, sauf ton adresse e-mail.';
      libelle = 'Éditer le profil';
      geste = () => app.aller('profil-prive');
      second = 'Copier le lien';
      secondGeste = copierMonLien;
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

  /** Copie le lien de son propre profil. Si le navigateur refuse, le lien s'écrit sous le bouton, à recopier. */
  async function copierMonLien() {
    const lien = lienDuProfil(`${location.origin}${location.pathname}`, profil.pseudo);
    let copie = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(lien);
        copie = true;
      }
    } catch {
      copie = false;
    }
    if (!surCetEcran() || !profil) return;
    ecrire(element('joueur-commun-detail'), copie ? 'Le lien de ton profil est copié. Colle-le où tu veux !' : `Copie automatique impossible ici. Ton lien : ${lien}`);
    if (copie) app.sons.jouer('copie');
  }

  // ---------- Les amis ----------

  /**
   * Le bloc « ami », à côté de la carte d'un autre joueur : ce qu'il y a entre lui et la personne qui regarde, et
   * ses boutons. Pas sur son propre profil. Connecté, on attend de connaître ses amis avant de rien proposer.
   */
  function dessinerLAmi() {
    const etat = app.compte.etat();
    boiteDAmi.hidden = !etat.ouvert || estLeMien(profil.pseudo);
    if (boiteDAmi.hidden) return;
    const attend = etat.connecte && etat.amis === null;
    relationAffichee = relationAvec(etat.amis, profil.pseudo);
    if (relationAffichee !== 'amis') confirmerLeRetrait = false;
    const { phrase, agir: premier, second } = gestesDAmi(relationAffichee, profil.pseudo, { connecte: etat.connecte, confirmer: confirmerLeRetrait });
    dire(texteDAmi, attend || occupeAmi ? 'Un instant…' : phrase);
    ecrire(boutonAmiAgir, premier);
    boutonAmiAgir.hidden = attend || premier === '';
    ecrire(boutonAmiSecond, second);
    boutonAmiSecond.hidden = attend || second === '';
    boutonAmiAgir.disabled = occupeAmi;
    boutonAmiSecond.disabled = occupeAmi;
  }

  /** Une demande d'ami, sur son propre profil : le joueur (un lien vers son profil), ce qu'il en est, et ses boutons. */
  function ligneDeDemande(joueur, recue) {
    const ligne = copierGabarit('gabarit-demande');
    const lien = ligne.querySelector('.demande__joueur');
    if (joueur.profil) {
      lien.href = adresseDuJoueur(joueur.pseudo);
      lien.addEventListener('click', (evenement) => {
        if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
        evenement.preventDefault();
        app.aller('joueur', joueur.pseudo);
      });
    } else lien.removeAttribute('href'); // son profil ne se voit plus : pas de lien
    poserAvatar(ligne.querySelector('.joueur-trouve__avatar'), initialeDe(joueur.pseudo), app.compte.adresseDUneImage(joueur.photo));
    ligne.querySelector('.joueur-trouve__pseudo').textContent = joueur.pseudo;
    ligne.querySelector('.demande__texte').textContent = recue ? 't\'a demandé en ami.' : 'Ta demande attend sa réponse.';
    const premier = ligne.querySelector('.demande__agir');
    const second = ligne.querySelector('.demande__second');
    premier.hidden = !recue;
    premier.textContent = 'Accepter';
    premier.setAttribute('aria-label', `Accepter la demande de ${joueur.pseudo}`);
    second.textContent = recue ? 'Refuser' : 'Annuler';
    second.setAttribute('aria-label', recue ? `Refuser la demande de ${joueur.pseudo}` : `Annuler ta demande à ${joueur.pseudo}`);
    premier.disabled = occupeAmi;
    second.disabled = occupeAmi;
    premier.addEventListener('click', () => gesteDAmi('ajouter', joueur.pseudo, erreurDesDemandes));
    second.addEventListener('click', () => gesteDAmi('retirer', joueur.pseudo, erreurDesDemandes));
    return ligne;
  }

  /** Sur son propre profil : les demandes qu'on lui a envoyées, et les siennes qui attendent leur réponse. */
  function dessinerLesDemandes() {
    const etat = app.compte.etat();
    const leMien = estLeMien(profil.pseudo);
    const recues = leMien && etat.amis ? etat.amis.recues : [];
    const envoyees = leMien && etat.amis ? etat.amis.envoyees : [];
    blocDesDemandes.hidden = recues.length + envoyees.length === 0;
    if (blocDesDemandes.hidden) {
      dire(erreurDesDemandes, '');
      listeDesDemandes.replaceChildren();
      return;
    }
    ecrire(element('joueur-demandes-aide'), phraseDesDemandes(recues.length, envoyees.length));
    listeDesDemandes.replaceChildren(...recues.map((joueur) => ligneDeDemande(joueur, true)), ...envoyees.map((joueur) => ligneDeDemande(joueur, false)));
  }

  /** Un ami, dans la liste de ses amis : sa photo et son pseudo ; le lien mène à son profil. */
  function caseDAmi(ami) {
    const cas = copierGabarit('gabarit-joueur-trouve');
    const lien = cas.querySelector('.joueur-trouve__lien');
    lien.href = adresseDuJoueur(ami.pseudo);
    lien.addEventListener('click', (evenement) => {
      if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
      evenement.preventDefault();
      app.aller('joueur', ami.pseudo);
    });
    poserAvatar(cas.querySelector('.joueur-trouve__avatar'), initialeDe(ami.pseudo), app.compte.adresseDUneImage(ami.photo));
    cas.querySelector('.joueur-trouve__pseudo').textContent = ami.pseudo;
    return cas;
  }

  /** Ses amis : les premiers, puis un bouton pour les autres. Sur son propre profil sans ami, de quoi en trouver. */
  function dessinerLesAmis() {
    const leMien = estLeMien(profil.pseudo);
    const liste = amis || [];
    blocDesAmis.hidden = amis === null || (liste.length === 0 && !leMien);
    if (blocDesAmis.hidden) return;
    ecrire(element('gc-joueur-amis'), leMien ? 'Tes amis' : `Les amis ${deQui(profil.pseudo)}`);
    ecrire(element('joueur-amis-aide'), phraseDesAmis(liste.length, leMien));
    const montres = tousLesAmis ? liste : liste.slice(0, AMIS_MONTRES);
    listeDesAmis.replaceChildren(...montres.map(caseDAmi));
    const reste = liste.length - montres.length;
    plusDAmis.hidden = reste <= 0;
    ecrire(plusDAmis, reste > 1 ? `Voir les ${reste} autres amis` : 'Voir l\'autre ami');
    versLaCommunaute.hidden = !(leMien && liste.length === 0);
    suiteDesAmis.hidden = plusDAmis.hidden && versLaCommunaute.hidden;
  }

  /** Tout ce qui tient aux amis : le bloc « ami », les demandes, ses amis. */
  function dessinerLesLiens() {
    dessinerLAmi();
    dessinerLesDemandes();
    dessinerLesAmis();
  }

  /** Redemande ses amis au service (après un geste, ou quand ceux de la personne connectée changent). */
  async function chargerLesAmis(pseudo) {
    const numeroDeLaDemande = demande;
    const reponse = await app.compte.lireLesAmisDUnJoueur(pseudo);
    if (numeroDeLaDemande !== demande || !profil || !memeJoueur(profil.pseudo, pseudo) || !reponse.ok) return;
    amis = amisDUnJoueurLus(reponse.amis);
    dessinerLesAmis();
  }

  /**
   * Un geste d'ami : « ajouter » (le demander en ami, ou accepter sa demande) ou « retirer » (annuler sa demande,
   * refuser la sienne, ne plus être amis). Ce qui ne va pas s'écrit dans « zone ».
   */
  async function gesteDAmi(leGeste, pseudo, zone) {
    if (occupeAmi) return;
    occupeAmi = true;
    dire(erreurDAmi, '');
    dire(erreurDesDemandes, '');
    dessinerLAmi();
    dessinerLesDemandes();
    const reponse = leGeste === 'ajouter' ? await app.compte.ajouterUnAmi(pseudo) : await app.compte.retirerUnAmi(pseudo);
    occupeAmi = false;
    confirmerLeRetrait = false;
    if (!surCetEcran() || !profil) return;
    if (!reponse.ok) {
      dire(zone, messageDErreur(reponse.erreur));
      app.sons.jouer('erreur');
    } else if (reponse.refus) {
      dire(zone, MESSAGES_DES_AMIS[reponse.refus] || '');
      app.sons.jouer('erreur');
    } else app.sons.jouer('copie');
    dessinerLAmi();
    dessinerLesDemandes();
    chargerLesAmis(profil.pseudo);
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
    document.title = estLeMien(pseudo) ? 'GOTY Club · Mon profil' : `GOTY Club · Profil ${deQui(pseudo)}`;

    dessinerLaCarte();
    const enCommun = dessinerLeCommun(elus);
    dessinerLesLiens();

    // Ses cartes, en éventail : celles qu'il a choisies dans sa collection, sinon ses plus rares.
    const aDesCartes = Boolean(cartes);
    blocDesCartes.hidden = !aDesCartes;
    if (aDesCartes) {
      const leMien = estLeMien(pseudo);
      ecrire(element('gc-joueur-cartes'), `Les cartes ${deQui(pseudo)}`);
      ecrire(element('joueur-cartes-aide'), aideDesCartes({ choisies: cartes.choisies, leMien }));
      // « Ma collection » sur son profil ; « Voir sa collection » sur celui d'un autre joueur.
      suiteDesCartes.hidden = false;
      ecrire(element('joueur-cartes-collection'), leMien ? 'Ma collection' : 'Voir sa collection');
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
    zoneDesBlocs.hidden = blocDesDemandes.hidden && blocDesCartes.hidden && blocDesAmis.hidden && blocDesFavoris.hidden && blocDesJeux.hidden && blocDesGoats.hidden && blocDesAvis.hidden;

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

    const rien = elus === 0 && classement.length === 0 && vainqueurs.length === 0 && !aDesAvis && profil.favoris.length === 0 && !aDesCartes && blocDesAmis.hidden;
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
      amis = null;
      tousLesAmis = false;
      confirmerLeRetrait = false;
      montrerLEtat('attente', pseudo);
    }
    // Son profil, ses avis, ses cartes et ses amis sont quatre demandes, envoyées ensemble. Ses cartes, seulement là
    // où les cartes sont ouvertes. Et, pour quelqu'un de connecté, ses propres amis (ce qu'il y a entre eux), qui
    // reviennent par l'écouteur du compte.
    if (app.compte.etat().connecte) app.compte.rafraichirMesAmis(15000);
    const [reponse, reponseDesAvis, reponseDesCartes, reponseDesAmis] = await Promise.all([
      app.compte.lireUnProfil(pseudo),
      app.compte.lireLesAvisDUnJoueur(pseudo),
      app.goatyOuvert ? app.compte.lireLesCartesDUnJoueur(pseudo) : Promise.resolve({ ok: true, cartes: null }),
      app.compte.lireLesAmisDUnJoueur(pseudo),
    ]);
    if (numeroDeLaDemande !== demande || !surCetEcran()) return; // on est passé à autre chose entre-temps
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
    // Ses cartes, ses amis : pareil.
    if (reponseDesCartes.ok) cartes = cartesDuJoueurLues(app.serie, reponseDesCartes.cartes);
    if (reponseDesAmis.ok) amis = amisDUnJoueurLus(reponseDesAmis.amis);
    // L'adresse reprend le pseudo tel que le joueur l'écrit (« #joueur-mika » devient « #joueur-Mika »). Son propre
    // profil garde l'adresse « #profil ».
    if (app.joueur !== lu.pseudo) {
      app.joueur = lu.pseudo;
      if (app.ecran === 'joueur') history.replaceState(null, '', adresseDuJoueur(lu.pseudo));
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
  // Le bloc « ami ». Sans compte : en créer un, ou se connecter. Pour retirer un ami, deux gestes.
  boutonAmiAgir.addEventListener('click', () => {
    if (!profil) return;
    if (!app.compte.etat().connecte) app.ecranDuCompte.ouvrir('inscription');
    else if (relationAffichee === 'amis' && confirmerLeRetrait) gesteDAmi('retirer', profil.pseudo, erreurDAmi);
    else if (relationAffichee !== 'amis') gesteDAmi('ajouter', profil.pseudo, erreurDAmi);
  });
  boutonAmiSecond.addEventListener('click', () => {
    if (!profil) return;
    if (!app.compte.etat().connecte) {
      app.ecranDuCompte.ouvrir('connexion');
      return;
    }
    if (relationAffichee === 'amis') {
      confirmerLeRetrait = !confirmerLeRetrait;
      dessinerLAmi();
      (confirmerLeRetrait ? boutonAmiAgir : boutonAmiSecond).focus({ preventScroll: true });
      return;
    }
    gesteDAmi('retirer', profil.pseudo, erreurDAmi);
  });
  plusDAmis.addEventListener('click', () => {
    tousLesAmis = true;
    dessinerLesAmis();
  });
  versLaCommunaute.addEventListener('click', () => app.aller('communaute'));
  // Sur son propre profil : de quoi aller choisir les cartes qu'on y montre. Sur celui d'un autre joueur : toute sa
  // collection (« #collection-Mika »).
  element('joueur-cartes-collection').addEventListener('click', () => {
    if (profil && !estLeMien(profil.pseudo)) app.aller('collection', profil.pseudo);
    else app.aller('collection');
  });
  pencherLesCartes(eventail);

  // La fenêtre du compte se referme. Si le bouton qui l'avait ouverte a disparu entre-temps (le profil a été
  // caché, ou montré, derrière elle), le focus n'a plus où revenir : le titre qui se voit le reprend.
  const reprendreLeFocus = () => {
    if (!surCetEcran() || (document.activeElement && document.activeElement !== document.body)) return;
    (zoneDuProfil.hidden ? titreDeLEtat : titreDeLaCarte).focus({ preventScroll: true });
  };
  element('compte').addEventListener('close', reprendreLeFocus);
  element('perso').addEventListener('close', reprendreLeFocus);

  // La personne se connecte ou se déconnecte pendant que l'écran est affiché : ce qu'il montre a pu changer (c'est
  // peut-être son profil). Les autres nouvelles du compte ne changent rien ici, sauf ses amis.
  const cleDuCompte = () => {
    const etat = app.compte.etat();
    return `${etat.connecte}|${etat.pseudo}`;
  };
  let compteVu = cleDuCompte();
  // Elle vient de personnaliser son profil (sa photo, son statut…) : si c'est le sien qu'elle regarde, il a changé.
  const cleDeLaPresentation = () => JSON.stringify(app.compte.etat().presentation);
  let presentationVue = cleDeLaPresentation();
  // Ses amis ont changé (on vient de les apprendre, ou un geste fait ailleurs) : le bloc « ami » et les demandes
  // suivent, et la liste des amis du joueur affiché est redemandée.
  const cleDesAmis = () => JSON.stringify(app.compte.etat().amis);
  let amisVus = cleDesAmis();
  app.compte.ecouter(() => {
    const cle = cleDuCompte();
    const presentation = cleDeLaPresentation();
    // La première fois qu'on apprend ce qu'elle avait mis, rien n'a changé pour autant.
    const personnalise = presentation !== presentationVue && presentationVue !== 'null' && presentation !== 'null';
    presentationVue = presentation;
    const amisChanges = cleDesAmis() !== amisVus;
    amisVus = cleDesAmis();
    if (cle !== compteVu || (personnalise && profil && estLeMien(profil.pseudo))) {
      compteVu = cle;
      if (surCetEcran() && app.joueur !== '') charger(app.joueur);
      return;
    }
    // Pendant un geste d'ami, c'est le geste qui redessine, une fois fini.
    if (amisChanges && surCetEcran() && profil && !occupeAmi) {
      dessinerLesLiens();
      if (estLeMien(profil.pseudo)) chargerLesAmis(profil.pseudo);
    }
  });

  // La personne vient de publier, de changer ou d'effacer un avis, depuis la fiche d'un jeu. Si c'est son propre
  // profil qu'elle regarde, ses avis ont changé.
  app.avis.ecouter(() => {
    if (surCetEcran() && profil && estLeMien(profil.pseudo)) charger(app.joueur);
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
    confirmerLeRetrait = false;
    tousLesAmis = false;
    dire(erreurDAmi, '');
    dire(erreurDesDemandes, '');
    listeDesAvis.replier();
    // Ses cartes ne brillent plus quand on est ailleurs ; à la prochaine visite, elles seront redessinées.
    arreterLesClinsDOeil();
    arreterLesClinsDOeil = () => {};
    cartesAffichees = null;
  }

  return { afficher, reinitialiser };
}
