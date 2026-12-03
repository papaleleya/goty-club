// GOTY Club : l'écran du profil d'un joueur (hors maquette), à l'adresse « #joueur-SonPseudo ».
// C'est ce qu'un joueur montre aux autres, s'il l'a décidé dans « Mon profil public » : sa carte (son pseudo, ses
// trois chiffres, son GOAT, ses jeux préférés), ses jeux préférés en détail, les vainqueurs de ses tournois, ses
// avis sur des jeux, et sa liste de GOTY rangée par époque. Sous la carte, la personne qui regarde lit ce que sa propre liste a en
// commun avec celle du joueur : ce calcul se fait ici, dans son navigateur, et rien n'en est envoyé.
// Le profil est demandé au service des comptes à chaque visite (voir lireUnProfil dans js/nuage.js), puis relu
// sans lui faire confiance (voir profilLu dans js/joueur.js). Ses avis sont demandés en même temps, à part (voir
// lireLesAvisDUnJoueur) : s'ils n'arrivent pas, le profil s'affiche sans eux. Tout ce qui vient du joueur (son pseudo, les titres
// de ses jeux) est écrit comme un texte, jamais comme du HTML.

import { avisDUnJoueurLus, phraseDesAvisDUnJoueur } from './avis.js';
import { copierGabarit, creer, ecrire, poserJaquette } from './dom.js';
import { jeuDuCatalogue } from './fiche.js';
import {
  PREFERES_SUR_LA_CARTE,
  adresseDuJoueur,
  anneesEnCommun,
  chiffresDuJoueur,
  deQui,
  goatDuJoueur,
  gotyParDecennie,
  jeuxPreferes,
  memeJoueur,
  phraseEnCommun,
  profilLu,
  vainqueursDuJoueur,
} from './joueur.js';
import { compter, numero, premiereAnneeLibre } from './logique.js';
import { libelleDUnJeu, resumeDesTournois, tournoisDuProfil } from './profil.js';

const INSECABLE = String.fromCharCode(160);

/** « 1 284 » : un nombre écrit à la française. */
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, INSECABLE);

/** Le titre de l'onglet tant qu'aucun profil n'est affiché. */
const TITRE_DE_L_ONGLET = 'GOTY Club · Profil d\'un joueur';

/** La largeur d'une jaquette à l'écran, dite au navigateur pour qu'il choisisse la bonne image. */
const PLACE_DU_GOAT = '(min-width: 600px) 168px, 112px';
const PLACE_D_UN_GOTY = '(min-width: 600px) 160px, 30vw';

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
  const zoneDesBlocs = element('joueur-blocs');
  const blocDesJeux = element('joueur-jeux');
  const blocDesGoats = element('joueur-goats');
  const blocDesAvis = element('joueur-avis');
  const listeDesAvis = app.avis.liste({ liste: element('joueur-avis-liste'), suite: element('joueur-avis-suite'), bouton: element('joueur-avis-plus') });
  const blocDeLaListe = element('joueur-liste');
  const vide = element('joueur-vide');

  let profil = null; // le dernier profil reçu (voir profilLu dans js/joueur.js)
  let avis = null; // les avis de ce joueur (voir avisDUnJoueurLus dans js/avis.js), ou null s'il n'y en a pas à montrer
  let avisAffiches = null; // ceux qui sont à l'écran, pour ne pas les redessiner sans raison
  let joueurDesAvis = ''; // et le joueur qui les a donnés
  let frais = false; // vrai tant qu'on n'a pas quitté l'écran depuis qu'il est arrivé
  let demande = 0; // change à chaque demande : une réponse arrivée trop tard est jetée
  let agir = null; // ce que fait le bouton principal de l'état affiché
  let quitter = () => app.aller('accueil'); // et son second bouton
  let geste = null; // ce que fait le bouton posé sous la carte

  /** Vrai si la personne connectée ici est ce joueur : c'est son propre profil qu'elle regarde. */
  function estLeMien(pseudo) {
    const etat = app.compte.etat();
    return etat.connecte && memeJoueur(etat.pseudo, pseudo);
  }

  const reglerMonProfil = () => app.ecranDuCompte.ouvrir('vitrine');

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

    // Ses jeux préférés, en petit : les premiers de son classement.
    const preferes = jeuxPreferes(profil, PREFERES_SUR_LA_CARTE);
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
    let [titre, detail, libelle, enCommun] = ['', '', '', []];
    geste = null;
    if (estLeMien(profil.pseudo)) {
      titre = 'C\'est ton profil, tel que les autres le voient.';
      libelle = 'Régler mon profil public';
      geste = reglerMonProfil;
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
    return new Set(enCommun);
  }

  function dessiner() {
    // Le focus était sur le titre de l'attente, qui va disparaître : celui de la carte le reprend.
    const avaitLeFocus = zoneDeLEtat.contains(document.activeElement);
    const { pseudo } = profil;
    const elus = compter(app.nommes, profil.liste);
    document.title = `GOTY Club · Profil ${deQui(pseudo)}`;

    dessinerLaCarte();
    const enCommun = dessinerLeCommun(elus);

    // Ses jeux préférés : ceux qui gagnent le plus de duels dans ses tournois.
    const classement = jeuxPreferes(profil);
    blocDesJeux.hidden = classement.length === 0;
    ecrire(element('gc-joueur-jeux'), `Les jeux préférés ${deQui(pseudo)}`);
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
    zoneDesBlocs.hidden = blocDesJeux.hidden && blocDesGoats.hidden && blocDesAvis.hidden;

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

    const rien = elus === 0 && classement.length === 0 && vainqueurs.length === 0 && !aDesAvis;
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
      montrerLEtat('attente', pseudo);
    }
    // Son profil et ses avis sont deux demandes, envoyées ensemble.
    const [reponse, reponseDesAvis] = await Promise.all([app.compte.lireUnProfil(pseudo), app.compte.lireLesAvisDUnJoueur(pseudo)]);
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
      frais = false;
      montrerLEtat(estLeMien(pseudo) ? 'cache' : 'introuvable', pseudo);
      return;
    }
    profil = lu;
    frais = true;
    // Ses avis : si le service ne les a pas rendus cette fois, on garde ceux qu'on montrait déjà.
    if (reponseDesAvis.ok) avis = avisDUnJoueurLus(app.catalogue, reponseDesAvis.avis);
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

  // La fenêtre du compte se referme. Si le bouton qui l'avait ouverte a disparu entre-temps (le profil a été
  // caché, ou montré, derrière elle), le focus n'a plus où revenir : le titre qui se voit le reprend.
  element('compte').addEventListener('close', () => {
    if (app.ecran !== 'joueur' || (document.activeElement && document.activeElement !== document.body)) return;
    (zoneDuProfil.hidden ? titreDeLEtat : titreDeLaCarte).focus({ preventScroll: true });
  });

  // La personne se connecte, se déconnecte, ou règle son profil public pendant que l'écran est affiché : ce
  // qu'il montre a pu changer (c'est peut-être son profil). Les autres nouvelles du compte ne changent rien ici.
  const cleDuCompte = () => {
    const etat = app.compte.etat();
    return `${etat.connecte}|${etat.pseudo}|${etat.visible}`;
  };
  let compteVu = cleDuCompte();
  app.compte.ecouter(() => {
    const cle = cleDuCompte();
    if (cle === compteVu) return;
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
  }

  return { afficher, reinitialiser };
}
