// GOTY Club : les avis à l'écran (hors maquette).
// Dans la fiche d'un jeu, sous ses faits, le bloc « Avis des joueurs » : la note moyenne, l'avis de la personne
// (à donner, à changer, à effacer), et les critiques des autres, repliées au départ. Sur les profils, une liste
// d'avis (« Tes avis », « Les avis de Mika »).
// Un avis est public : tout le monde peut le lire, avec le pseudo de son auteur ; il faut un compte pour en
// donner un. Tout ce qui vient d'un joueur (son pseudo, son texte) est écrit comme un texte, jamais comme du HTML.
// La logique pure est dans js/avis.js ; les demandes au service passent par le compte (js/compte.js).

import {
  TEXTE_MAX,
  avisDUnJeuLus,
  erreurDeLAvis,
  estUneNote,
  extraitDe,
  libelleDesCritiques,
  moyenneEnClair,
  nombreDAvis,
  noteEnClair,
  partDesEtoiles,
  texteNet,
} from './avis.js';
import { messageDErreur } from './comptes.js';
import { copierGabarit, creer, ecrire, poserAvatar, poserJaquette } from './dom.js';
import { adresseDuJoueur } from './joueur.js';
import { initialeDe } from './presentation.js';

const INSECABLE = String.fromCharCode(160);

/** « 1 000 » : un nombre écrit à la française. */
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, INSECABLE);

/** Une liste d'avis, sur un profil, ne montre d'abord que les plus récents : les autres attendent le bouton. */
export const AVIS_MONTRES = 4;

const PUBLIER = 'Publier mon avis';

/** Ce qu'on dit quand un avis n'a pas pu partir, ou s'effacer. Un refus des tables, ici, c'est cet avis qu'elles ne prennent pas. */
function phraseDePanne(code, geste) {
  if (code !== 'refus') return messageDErreur(code);
  return geste === 'effacer' ? 'Ton avis n\'a pas pu être effacé. Réessaie dans un moment.' : 'Ton avis n\'a pas pu être publié. Réessaie dans un moment.';
}

export function creerAvis(app) {
  const element = (id) => document.getElementById(id);
  const fiche = element('fiche');
  const section = element('fiche-avis');
  const bilan = element('fiche-avis-bilan');
  const moyenne = element('fiche-avis-moyenne');
  const etoilesDuBilan = element('fiche-avis-etoiles');
  const nombre = element('fiche-avis-nombre');
  const vide = element('fiche-avis-vide');
  const mien = element('fiche-avis-mien');
  const etoilesDuMien = element('fiche-avis-mien-etoiles');
  const texteDuMien = element('fiche-avis-mien-texte');
  const boutonModifier = element('fiche-avis-modifier');
  const boutonDonner = element('fiche-avis-donner');
  const invite = element('fiche-avis-invite');
  const boutonCreer = element('fiche-avis-creer');
  const boutonConnecter = element('fiche-avis-connecter');
  const editeur = element('fiche-avis-editeur');
  const notation = element('fiche-avis-notation');
  const noteDite = element('fiche-avis-note-dite');
  const champ = element('fiche-avis-texte');
  const compteur = element('fiche-avis-compteur');
  const erreur = element('fiche-avis-erreur');
  const boutonPublier = element('fiche-avis-publier');
  const boutonAnnuler = element('fiche-avis-annuler');
  const effacement = element('fiche-avis-effacement');
  const boutonEffacer = element('fiche-avis-effacer');
  const boutonEffacerOui = element('fiche-avis-effacer-oui');
  const boutonEffacerNon = element('fiche-avis-effacer-non');
  const message = element('fiche-avis-message');
  const boutonVoir = element('fiche-avis-voir');
  const critiques = element('fiche-avis-critiques');
  const limite = element('fiche-avis-limite');
  const cases = Array.from(notation.querySelectorAll('input[type="radio"]'));

  const ecouteurs = new Set(); // prévenus quand la personne publie, change ou efface un avis
  let jeu = null; // le jeu dont la fiche est ouverte, ou null
  let lus = null; // ce que le service a rendu pour ce jeu (voir avisDUnJeuLus), ou null tant qu'il n'a pas répondu
  let seance = 0; // change à chaque fiche ouverte ou fermée : ce qui arrive pour une autre est jeté
  let demande = 0; // change à chaque lecture des avis : une réponse arrivée trop tard est jetée
  let enEdition = false; // vrai tant que la personne écrit son avis
  let occupe = false; // vrai pendant qu'un avis part ou s'efface : les boutons attendent
  let ouvertes = false; // vrai quand les critiques sont dépliées
  let listeDessinee = null; // les critiques qui sont à l'écran, pour ne pas les redessiner sans raison
  let note = 0; // la note choisie dans l'éditeur, 0 tant qu'il n'y en a pas
  let texteDeDepart = ''; // le texte de l'éditeur à son ouverture : on sait ainsi si la personne a écrit quelque chose
  let compteDemande = false; // vrai tant que la fenêtre du compte, ouverte depuis ce bloc, n'est pas refermée

  // ---------- Les étoiles ----------

  /** Cinq étoiles, remplies en proportion d'une note. « dit » : ce que les lecteurs d'écran en lisent. */
  function etoiles(valeur, dit) {
    const rangee = copierGabarit('gabarit-etoiles');
    rangee.style.setProperty('--part', `${partDesEtoiles(valeur)}%`);
    rangee.setAttribute('aria-label', dit);
    return rangee;
  }

  // ---------- L'éditeur ----------

  function dire(zone, texte) {
    ecrire(zone, texte);
    zone.hidden = texte === '';
  }

  function choisirLaNote(nouvelle) {
    note = estUneNote(nouvelle) ? nouvelle : 0;
    // La feuille de style remplit les étoiles jusqu'à celle-là (voir « .notation » dans css/styles.css).
    notation.dataset.note = String(note);
    for (const cas of cases) cas.checked = Number(cas.value) === note;
    ecrire(noteDite, note ? noteEnClair(note) : '');
  }

  function compterLesSignes() {
    ecrire(compteur, `${enMilliers(champ.value.length)} sur ${enMilliers(TEXTE_MAX)} caractères.`);
  }

  /** Remet « Effacer mon avis » à son premier temps : un seul bouton, pas encore de confirmation. */
  function replierLEffacement() {
    boutonEffacer.hidden = false;
    boutonEffacerOui.hidden = true;
    boutonEffacerNon.hidden = true;
  }

  function occuper(oui) {
    occupe = oui;
    for (const bouton of section.querySelectorAll('button')) bouton.disabled = oui;
    for (const cas of cases) cas.disabled = oui;
    champ.readOnly = oui;
    if (!oui) ecrire(boutonPublier, PUBLIER);
  }

  /** Referme l'éditeur et oublie ce qui y était écrit. */
  function fermerLEditeur() {
    enEdition = false;
    choisirLaNote(0);
    champ.value = '';
    texteDeDepart = '';
    dire(erreur, '');
    replierLEffacement();
  }

  /** L'avis de la personne connectée sur ce jeu, ou null. Déconnectée, elle n'en a pas ici. */
  function leMien() {
    return lus && app.compte.etat().connecte ? lus.leMien : null;
  }

  function ouvrirLEditeur() {
    if (occupe || !jeu || !lus) return;
    const actuel = leMien();
    enEdition = true;
    choisirLaNote(actuel ? actuel.note : 0);
    champ.value = actuel ? actuel.texte : '';
    texteDeDepart = champ.value;
    compterLesSignes();
    dire(erreur, '');
    dire(message, '');
    replierLEffacement();
    dessiner();
    (cases.find((cas) => cas.checked) || cases[0]).focus({ preventScroll: true });
    editeur.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Ce que le bloc affiche ----------

  /** Une critique de la liste : qui l'a écrite, sa note, le jour, son texte. */
  function critique(avis) {
    const bloc = copierGabarit('gabarit-critique');
    const qui = bloc.querySelector('.critique__qui');
    let pseudo;
    if (avis.profil) {
      // Ce joueur montre son profil : son pseudo y mène. Le lien est un vrai lien (on peut l'ouvrir à côté) ;
      // un simple clic passe par le site, qui referme la fiche.
      pseudo = creer('a', 'critique__pseudo', avis.pseudo);
      pseudo.href = adresseDuJoueur(avis.pseudo);
      pseudo.addEventListener('click', (evenement) => {
        if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
        evenement.preventDefault();
        app.aller('joueur', avis.pseudo);
      });
    } else {
      pseudo = creer('span', 'critique__pseudo', avis.pseudo);
    }
    // Devant son pseudo, sa photo ; sans photo, la première lettre de son pseudo.
    poserAvatar(bloc.querySelector('.critique__avatar'), initialeDe(avis.pseudo), app.compte.adresseDUneImage(avis.photo));
    qui.append(pseudo);
    if (avis.aMoi) qui.append(' ', creer('span', 'critique__toi', 'Toi'));
    bloc.querySelector('.critique__note').append(etoiles(avis.note, `Note${INSECABLE}: ${noteEnClair(avis.note)}`));
    const date = bloc.querySelector('.critique__date');
    dire(date, avis.date);
    bloc.querySelector('.critique__texte').textContent = avis.texte;
    return bloc;
  }

  /** Ce qui peut recevoir le focus en premier dans le bloc, tel qu'il est affiché. */
  function foyer() {
    if (enEdition) return cases.find((cas) => cas.checked) || cases[0];
    return [boutonModifier, boutonDonner, boutonCreer, boutonVoir].find((bouton) => !bouton.closest('[hidden]')) || null;
  }

  function dessiner() {
    if (!jeu || !lus) {
      section.hidden = true;
      return;
    }
    // Ce qui avait le focus va peut-être disparaître (« Donner mon avis » laisse la place à « Ton avis ») : on le
    // rendra à ce qui le remplace.
    const actif = section.contains(document.activeElement) ? document.activeElement : null;
    const etat = app.compte.etat();
    const actuel = leMien();

    // La note moyenne : « 4,3 », ses étoiles, « 12 avis ». Sans avis, une phrase.
    const aDesAvis = lus.nombre > 0;
    bilan.hidden = !aDesAvis;
    vide.hidden = aDesAvis;
    if (aDesAvis) {
      const connue = lus.moyenne !== null;
      dire(moyenne, connue ? moyenneEnClair(lus.moyenne) : '');
      etoilesDuBilan.replaceChildren(...(connue ? [etoiles(lus.moyenne, `Note moyenne${INSECABLE}: ${noteEnClair(lus.moyenne)}`)] : []));
      ecrire(nombre, nombreDAvis(lus.nombre));
    }

    // L'avis de la personne : le sien s'il existe, sinon de quoi en donner un ; sans compte, de quoi en créer un.
    mien.hidden = !actuel || enEdition;
    if (actuel) {
      etoilesDuMien.replaceChildren(etoiles(actuel.note, `Ta note${INSECABLE}: ${noteEnClair(actuel.note)}`));
      dire(texteDuMien, actuel.texte);
    }
    boutonDonner.hidden = !etat.connecte || Boolean(actuel) || enEdition;
    invite.hidden = !etat.ouvert || etat.connecte;
    editeur.hidden = !enEdition;
    effacement.hidden = !actuel;

    // Les critiques : repliées au départ, redessinées seulement quand elles changent.
    const combien = lus.liste.length;
    if (combien === 0) ouvertes = false;
    boutonVoir.hidden = combien === 0;
    ecrire(boutonVoir, libelleDesCritiques(Math.max(lus.critiques, combien), ouvertes));
    boutonVoir.setAttribute('aria-expanded', String(ouvertes));
    critiques.hidden = !ouvertes;
    if (!ouvertes) {
      critiques.replaceChildren();
      listeDessinee = null;
    } else if (listeDessinee !== lus.liste) {
      critiques.replaceChildren(...lus.liste.map(critique));
      listeDessinee = lus.liste;
    }
    dire(limite, ouvertes && lus.critiques > combien ? `Seules les ${combien} critiques les plus récentes sont affichées.` : '');

    section.hidden = false;
    if (actif && (!actif.isConnected || actif.closest('[hidden]'))) {
      const suivant = foyer();
      if (suivant) suivant.focus({ preventScroll: true });
    }
  }

  // ---------- Les demandes ----------

  /** Demande les avis du jeu au service, et les affiche. Si le service ne répond pas, le bloc reste comme il est. */
  async function charger() {
    if (!jeu) return;
    demande += 1;
    const numero = demande;
    const reponse = await app.compte.lireLesAvisDUnJeu(jeu.id);
    if (numero !== demande || !jeu) return;
    if (!reponse.ok) return;
    lus = avisDUnJeuLus(reponse.avis, app.compte.etat().pseudo);
    dessiner();
  }

  function prevenir() {
    for (const ecouteur of ecouteurs) ecouteur();
  }

  /**
   * Après un avis publié ou effacé : on redemande les avis du jeu, pour que la moyenne et les critiques suivent.
   * Si le service ne répond pas à cette seconde demande, on garde ce qu'on avait, avec « secours » pour le sien.
   */
  async function rafraichir(cible, secours) {
    const frais = await app.compte.lireLesAvisDUnJeu(cible.id);
    demande += 1; // une lecture plus ancienne, encore en route, ne doit pas revenir par-dessus
    return frais.ok ? avisDUnJeuLus(frais.avis, app.compte.etat().pseudo) : secours;
  }

  async function publier(evenement) {
    evenement.preventDefault();
    if (occupe || !jeu || !lus) return;
    const texte = texteNet(champ.value);
    const probleme = erreurDeLAvis(note, texte);
    if (probleme) {
      dire(erreur, probleme.texte);
      (probleme.champ === 'note' ? cases[0] : champ).focus();
      app.sons.jouer('erreur');
      return;
    }
    dire(erreur, '');
    occuper(true);
    ecrire(boutonPublier, 'Un instant…');
    const [cible, laSeance, laNote] = [jeu, seance, note];
    const reponse = await app.compte.publierUnAvis(cible.id, laNote, texte);
    if (reponse.ok) prevenir();
    if (seance !== laSeance) return; // la fiche a été fermée entre-temps
    if (!reponse.ok) {
      occuper(false);
      dire(erreur, phraseDePanne(reponse.erreur, 'publier'));
      app.sons.jouer('erreur');
      return;
    }
    const suite = await rafraichir(cible, { ...lus, nombre: Math.max(lus.nombre, 1), leMien: { note: laNote, texte } });
    if (seance !== laSeance) return;
    lus = suite;
    occuper(false);
    fermerLEditeur();
    dessiner();
    dire(message, 'Ton avis est enregistré.');
    app.sons.jouer('copie');
    boutonModifier.focus({ preventScroll: true });
  }

  async function effacer() {
    if (occupe || !jeu || !lus) return;
    dire(erreur, '');
    occuper(true);
    const [cible, laSeance] = [jeu, seance];
    const reponse = await app.compte.effacerUnAvis(cible.id);
    if (reponse.ok) prevenir();
    if (seance !== laSeance) return;
    if (!reponse.ok) {
      occuper(false);
      dire(erreur, phraseDePanne(reponse.erreur, 'effacer'));
      app.sons.jouer('erreur');
      return;
    }
    const sansLeMien = lus.liste.filter((avis) => !avis.aMoi);
    const suite = await rafraichir(cible, {
      ...lus,
      nombre: Math.max(0, lus.nombre - 1),
      critiques: Math.max(0, lus.critiques - (lus.liste.length - sansLeMien.length)),
      liste: sansLeMien,
      leMien: null,
    });
    if (seance !== laSeance) return;
    lus = suite;
    occuper(false);
    fermerLEditeur();
    dessiner();
    dire(message, 'Ton avis est effacé.');
    app.sons.jouer('copie');
    boutonDonner.focus({ preventScroll: true });
  }

  // ---------- Les boutons ----------

  boutonDonner.addEventListener('click', ouvrirLEditeur);
  boutonModifier.addEventListener('click', ouvrirLEditeur);
  // Sans compte : la fenêtre du compte s'ouvre par-dessus la fiche, qui reste là où elle en était.
  const ouvrirLeCompte = (visage) => {
    compteDemande = true;
    app.ecranDuCompte.ouvrir(visage);
  };
  boutonCreer.addEventListener('click', () => ouvrirLeCompte('inscription'));
  boutonConnecter.addEventListener('click', () => ouvrirLeCompte('connexion'));
  for (const cas of cases) {
    cas.addEventListener('change', () => {
      if (cas.checked) choisirLaNote(Number(cas.value));
      dire(erreur, '');
    });
  }
  champ.addEventListener('input', compterLesSignes);
  editeur.addEventListener('submit', publier);
  boutonAnnuler.addEventListener('click', () => {
    fermerLEditeur();
    dessiner();
    const suivant = foyer();
    if (suivant) suivant.focus({ preventScroll: true });
  });
  boutonEffacer.addEventListener('click', () => {
    boutonEffacer.hidden = true;
    boutonEffacerOui.hidden = false;
    boutonEffacerNon.hidden = false;
    boutonEffacerNon.focus();
  });
  boutonEffacerNon.addEventListener('click', () => {
    replierLEffacement();
    boutonEffacer.focus();
  });
  boutonEffacerOui.addEventListener('click', effacer);
  boutonVoir.addEventListener('click', () => {
    ouvertes = !ouvertes;
    dessiner();
  });

  // La fenêtre du compte, ouverte depuis ce bloc, se referme. Si le bouton qui l'avait ouverte a disparu
  // entre-temps (la personne s'est connectée), le focus n'a plus où revenir : le bloc le reprend, pour qu'elle
  // retrouve « Donner mon avis » sous ses doigts.
  element('compte').addEventListener('close', () => {
    if (!compteDemande) return;
    compteDemande = false;
    if (!jeu || section.hidden || !fiche.open) return;
    const actif = document.activeElement;
    if (actif && section.contains(actif) && !actif.closest('[hidden]')) return;
    const suivant = foyer();
    if (suivant) suivant.focus({ preventScroll: true });
  });

  // La personne se connecte ou se déconnecte pendant qu'une fiche est ouverte : son avis apparaît ou s'en va.
  // Les autres nouvelles du compte (un envoi, une panne) ne changent rien ici.
  const cleDuCompte = () => {
    const etat = app.compte.etat();
    return `${etat.connecte}|${etat.pseudo}`;
  };
  let compteVu = cleDuCompte();
  app.compte.ecouter(() => {
    const cle = cleDuCompte();
    if (cle === compteVu) return;
    compteVu = cle;
    if (!jeu) return;
    if (lus) dessiner();
    charger();
  });

  // ---------- Ce que la fiche demande ----------

  /** La fiche d'un jeu s'ouvre : le bloc se vide, et ses avis sont demandés. Il s'affichera à leur arrivée. */
  function montrer(nouveau) {
    seance += 1;
    jeu = nouveau;
    lus = null;
    ouvertes = false;
    listeDessinee = null;
    occuper(false);
    fermerLEditeur();
    dire(message, '');
    critiques.replaceChildren();
    section.hidden = true;
    charger();
  }

  /** La fiche se ferme : rien de ce qui était écrit n'y reste, et une réponse en route sera jetée. */
  function ranger() {
    seance += 1;
    demande += 1;
    jeu = null;
    lus = null;
    ouvertes = false;
    listeDessinee = null;
    occuper(false);
    fermerLEditeur();
    dire(message, '');
    critiques.replaceChildren();
    section.hidden = true;
  }

  /** Vrai si la personne est en train d'écrire un avis : un clic à côté de la fiche ne doit pas le lui faire perdre. */
  function enSaisie() {
    return enEdition && (occupe || champ.value !== texteDeDepart);
  }

  // ---------- Une liste d'avis, sur un profil ----------

  /**
   * Un avis d'une liste : le jeu (sa jaquette, son année, son titre), la note, le jour, et le début du texte.
   * Le titre ouvre la fiche du jeu : on y lit les avis des autres, et on y change le sien. Sert aussi pour un
   * jeu préféré sur lequel le joueur n'a pas donné d'avis (« note » vaut null) : la ligne n'a alors que le jeu.
   */
  function ligne(avis) {
    const bloc = copierGabarit('gabarit-avis');
    // Dans la communauté, son auteur vient en premier : sa photo, et son pseudo, qui mène à son profil s'il le montre.
    if (avis.auteur) {
      const auteur = bloc.querySelector('.avis-ligne__auteur');
      poserAvatar(auteur.querySelector('.avis-ligne__avatar'), initialeDe(avis.auteur.pseudo), app.compte.adresseDUneImage(avis.auteur.photo));
      const qui = auteur.querySelector('.avis-ligne__qui');
      if (avis.auteur.profil) {
        const lien = creer('a', 'avis-ligne__pseudo', avis.auteur.pseudo);
        lien.href = adresseDuJoueur(avis.auteur.pseudo);
        lien.addEventListener('click', (evenement) => {
          if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
          evenement.preventDefault();
          app.aller('joueur', avis.auteur.pseudo);
        });
        qui.append(lien);
      } else {
        qui.append(creer('span', 'avis-ligne__pseudo', avis.auteur.pseudo));
      }
      auteur.hidden = false;
    }
    poserJaquette(bloc.querySelector('.jaquette'), app.jaquettes, avis.jeu.id, '54px');
    bloc.querySelector('.avis-ligne__annee').textContent = String(avis.annee);
    bloc.querySelector('.avis-ligne__titre').textContent = avis.jeu.title;
    const bouton = bloc.querySelector('.avis-ligne__jeu');
    bouton.setAttribute('aria-label', `Ouvrir la fiche de ${avis.jeu.title}`);
    bouton.addEventListener('click', () => app.fiche.ouvrir(avis.jeu.id));
    if (estUneNote(avis.note)) bloc.querySelector('.avis-ligne__etoiles').append(etoiles(avis.note, `Note${INSECABLE}: ${noteEnClair(avis.note)}`));
    else bloc.querySelector('.avis-ligne__note').hidden = true;
    dire(bloc.querySelector('.avis-ligne__date'), avis.date);
    // Un long texte n'est montré qu'en partie : « Lire la suite » montre le reste.
    const texte = bloc.querySelector('.avis-ligne__texte');
    const suite = bloc.querySelector('.avis-ligne__suite');
    const extrait = extraitDe(avis.texte);
    dire(texte, extrait.texte);
    suite.hidden = !extrait.coupe;
    suite.addEventListener('click', () => {
      ecrire(texte, avis.texte);
      suite.hidden = true;
      // Le bouton a disparu sous le focus : le titre du jeu le reprend.
      bouton.focus({ preventScroll: true });
    });
    return bloc;
  }

  /**
   * Prépare une liste d'avis (d'un même joueur, ou de la communauté) : « zones » donne la liste, la zone du bouton
   * « Voir les autres » et ce bouton. Rend de quoi la remplir. Elle ne montre d'abord que les premiers avis
   * (« montres » : combien).
   */
  function liste({ liste: zone, suite, bouton, montres: premiers = AVIS_MONTRES }) {
    let avis = [];
    let tout = false;
    function remettre() {
      const montres = tout ? avis : avis.slice(0, premiers);
      zone.replaceChildren(...montres.map(ligne));
      const caches = avis.length - montres.length;
      suite.hidden = caches === 0;
      if (caches > 0) ecrire(bouton, caches > 1 ? `Voir les ${enMilliers(caches)} autres avis` : 'Voir l\'autre avis');
    }
    bouton.addEventListener('click', () => {
      tout = true;
      remettre();
      // Les avis qui viennent d'apparaître suivent celui qu'on voyait en dernier : le focus y va.
      const lignes = zone.querySelectorAll('.avis-ligne__jeu');
      if (lignes[premiers]) lignes[premiers].focus({ preventScroll: true });
    });
    return {
      /** Affiche ces avis. « garder » : si la personne avait demandé à tout voir, elle voit toujours tout. */
      remplir(nouveaux, { garder = false } = {}) {
        avis = Array.isArray(nouveaux) ? nouveaux : [];
        if (!garder) tout = false;
        remettre();
      },
      /** On quitte l'écran : la prochaine fois, la liste ne montrera de nouveau que les premiers. */
      replier() {
        if (!tout) return;
        tout = false;
        remettre();
      },
    };
  }

  return {
    montrer,
    ranger,
    enSaisie,
    liste,
    ligne,
    /** Appelle « ecouteur » quand la personne publie, change ou efface un avis. Rend de quoi arrêter. */
    ecouter(ecouteur) {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
  };
}
