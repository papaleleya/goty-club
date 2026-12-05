// GOTY Club : l'écran du compte (hors maquette) : le bloc « Ton compte » de la vue privée du profil, et sa fenêtre.
// Le bloc propose de créer un compte ou de se connecter, puis dit qui est connecté (avec sa photo) et si tout
// est bien enregistré. Son bouton « Personnaliser mon profil » ouvre une autre fenêtre (js/ecran-presentation.js).
// La fenêtre a trois visages : le formulaire (créer un compte, se connecter), le choix entre deux sauvegardes
// (quand le compte et l'appareil n'ont pas la même), et « Mon compte » (l'adresse e-mail facultative, le mot de
// passe à changer, ce que le site garde, la suppression). Depuis le 5 décembre 2026, tous les profils sont
// publics : plus de « Mon profil public » ; le bouton « Voir mon profil » mène au sien, tel que les autres le
// voient. Ce qui se passe derrière est dans js/compte.js ; le profil d'un joueur s'affiche dans js/ecran-joueur.js.

import {
  contactNet,
  erreurDuChangement,
  erreurDuContact,
  erreurDuMotDePasse,
  erreurDuPseudo,
  messageDErreur,
  resumeEnClair,
} from './comptes.js';
import { ecrire, poserAvatar } from './dom.js';
import { initialeDe } from './presentation.js';

const TITRES = { inscription: 'Créer un compte', connexion: 'Se connecter', conflit: 'Deux sauvegardes', gestion: 'Mon compte' };
const VALIDER = { inscription: 'Créer mon compte', connexion: 'Me connecter' };
const BASCULES = { inscription: 'J\'ai déjà un compte', connexion: 'Je n\'ai pas encore de compte' };
const CHANGER = 'Changer mon mot de passe';

/** Ce qu'on rappelle, dans le bloc, à quelqu'un qui s'est connecté avec un mot de passe provisoire, tant qu'il le garde. */
const RAPPEL_DU_PROVISOIRE = 'Ton mot de passe est provisoire : change-le dans « Mon compte ».';

/** Ce qu'on dit, dans le bloc, quand le compte d'une personne connectée n'a pas pu être joint. */
function phraseDePanne(code) {
  if (code === 'panne' || code === 'trop-d-essais') return 'Les comptes ne répondent pas pour l\'instant. Tes choix restent sur cet appareil : ils partiront dès que possible.';
  if (code === 'appareil') return 'Cet appareil refuse d\'enregistrer ce que ton compte lui envoie.';
  return messageDErreur(code);
}

export function creerEcranDuCompte(app) {
  const element = (id) => document.getElementById(id);
  const bloc = element('profil-compte');
  const avatarDuBloc = element('profil-compte-avatar');
  const boutonPerso = element('profil-compte-perso');
  const phrase = element('profil-compte-phrase');
  const etatDuBloc = element('profil-compte-etat');
  const finDuChapo = element('profil-chapo-fin');
  const boutonCreer = element('profil-compte-creer');
  const boutonConnecter = element('profil-compte-connecter');
  const boutonChoisir = element('profil-compte-choisir');
  const boutonGerer = element('profil-compte-gerer');
  const boutonQuitter = element('profil-compte-quitter');
  const zoneDuProfil = element('profil-voir');

  const fenetre = element('compte');
  const titre = element('compte-titre');
  const formulaire = element('compte-formulaire');
  const champPseudo = element('compte-pseudo');
  const champMotDePasse = element('compte-mot-de-passe');
  const zoneDuContact = element('compte-champ-contact');
  const champContact = element('compte-contact');
  const aideDuPseudo = element('compte-pseudo-aide');
  const aideDuMotDePasse = element('compte-mot-de-passe-aide');
  const erreur = element('compte-erreur');
  const valider = element('compte-valider');
  const garde = element('compte-garde');
  const oubli = element('compte-oubli');
  const bascule = element('compte-bascule');
  const zoneDuConflit = element('compte-conflit');
  const erreurDuConflit = element('compte-conflit-erreur');
  const garderLeCompte = element('compte-garder-compte');
  const garderLAppareil = element('compte-garder-appareil');
  const gestion = element('compte-gestion');
  const formulaireDuContact = element('compte-contact-formulaire');
  const champContactChange = element('compte-contact-change');
  const validerLeContact = element('compte-contact-valider');
  const messageDeGestion = element('compte-gestion-message');
  const formulaireDuMotDePasse = element('compte-mdp-formulaire');
  const pseudoDuCompte = element('compte-mdp-pseudo');
  const champActuel = element('compte-mdp-actuel');
  const champNouveau = element('compte-mdp-nouveau');
  const erreurDuChangementVue = element('compte-mdp-erreur');
  const validerLeMotDePasse = element('compte-mdp-valider');
  const messageDuMotDePasse = element('compte-mdp-message');
  const erreurDeSuppression = element('compte-suppression-erreur');
  const supprimer = element('compte-supprimer');
  const supprimerOui = element('compte-supprimer-oui');
  const supprimerNon = element('compte-supprimer-non');

  // Les cartes ne se voient pas partout (voir GOATY_GAMES_EN_LIGNE dans js/menu.js) : là où elles sont
  // cachées, on n'en parle pas.
  const avecLesCartes = document.documentElement.hasAttribute('data-goaty-ouvert');
  const ceQuIlGarde = avecLesCartes ? 'ta liste, tes tournois et tes cartes' : 'ta liste et tes tournois';
  const enTete = ceQuIlGarde.charAt(0).toUpperCase() + ceQuIlGarde.slice(1);

  let visage = ''; // le visage de la fenêtre : 'inscription', 'connexion', 'conflit' ou 'gestion'
  let occupe = false; // vrai pendant qu'une demande est en route : les boutons attendent
  let note = ''; // une précision à dire une fois dans le bloc (une adresse e-mail qui n'a pas pu être gardée)
  let demande = 0; // change à chaque ouverture de « Mon compte » : une réponse arrivée trop tard est jetée

  // Ce que montre un profil : il est public dès que le compte est créé, et la personne le lit avant de le créer.
  const ceQuIlMontre = avecLesCartes ? 'ta liste de GOTY, les vainqueurs de tes tournois, tes cartes, tes amis et tes avis' : 'ta liste de GOTY, les vainqueurs de tes tournois, tes amis et tes avis';
  ecrire(
    garde,
    `Ton profil sera public : tout le monde pourra voir ton pseudo, ${ceQuIlMontre}. Le site garde ton pseudo, ton mot de passe sous une forme que personne ne peut relire, ${ceQuIlGarde}, les avis que tu donnes, tes amis, ce que tu mets sur ton profil (ta photo, ton statut, tes jeux préférés…), et ton adresse e-mail si tu la donnes. Rien d'autre.`,
  );
  ecrire(
    element('compte-gestion-garde'),
    `Ton pseudo, ton mot de passe sous une forme que personne ne peut relire, ${ceQuIlGarde}, les avis que tu donnes, tes amis, ce que tu mets sur ton profil (ta photo, ta bannière, ton statut, ta biographie, sa couleur, tes jeux préférés), et ton adresse e-mail si tu la donnes. Rien d'autre : ni publicité, ni mouchard. Ces données sont gardées en France, chez Supabase, le service qui fait marcher les comptes. Ton profil est public : tout le monde peut le voir, sauf ton adresse e-mail.`,
  );
  // Ce qui reste après une suppression : la liste et les tournois, qui sont aussi dans le navigateur. Les cartes,
  // elles, ne sont que dans le compte (voir js/classeur.js) : elles partent avec lui.
  const ceQuiPart = avecLesCartes ? 'tes avis, ta photo, tes amis et tes cartes compris' : 'tes avis, ta photo et tes amis compris';
  ecrire(element('compte-suppression-aide'), `Ton compte est effacé pour de bon, avec tout ce qu'il garde en ligne, ${ceQuiPart}. Ta liste et tes tournois restent sur cet appareil.`);

  // ---------- Le bloc du profil ----------

  function montrer() {
    const etat = app.compte.etat();
    bloc.hidden = !etat.ouvert;
    // Connecté : de quoi revenir à son profil, tel que les autres le voient.
    zoneDuProfil.hidden = !(etat.ouvert && etat.connecte);
    if (!etat.ouvert) return;

    boutonCreer.hidden = etat.connecte;
    boutonConnecter.hidden = etat.connecte;
    boutonGerer.hidden = !etat.connecte;
    boutonPerso.hidden = !etat.connecte;
    // Sa photo, dès qu'on la connaît ; en attendant, ou sans photo, la première lettre de son pseudo.
    avatarDuBloc.hidden = !etat.connecte;
    if (etat.connecte) poserAvatar(avatarDuBloc, initialeDe(etat.pseudo), etat.presentation ? app.compte.adresseDUneImage(etat.presentation.photo) : '');
    boutonQuitter.hidden = !etat.connecte;
    boutonChoisir.hidden = !(etat.connecte && etat.conflit);

    let texte = '';
    if (etat.connecte) {
      // « Connecté : Leya. » Le pseudo est écrit comme un texte, jamais comme du HTML.
      const pseudo = document.createElement('strong');
      pseudo.textContent = etat.pseudo;
      phrase.replaceChildren('Connecté : ', pseudo, '.');
      if (etat.conflit) texte = 'Ton compte et cet appareil n\'ont pas la même sauvegarde.';
      else if (etat.synchro === 'en-cours') texte = 'Enregistrement dans ton compte…';
      else if (etat.synchro === 'panne') texte = phraseDePanne(etat.panne);
      else texte = `${enTete} sont enregistrés dans ton compte.`;
      if (etat.provisoire) texte = `${texte} ${RAPPEL_DU_PROVISOIRE}`;
      if (note) texte = `${texte} ${note}`;
    } else {
      ecrire(phrase, `Avec un compte, tu retrouves ${ceQuIlGarde} sur tous tes appareils.`);
      // La connexion a été perdue (expirée, ou compte supprimé ailleurs) : on le dit, une fois déconnecté.
      if (etat.panne === 'session' || etat.panne === 'disparu') texte = messageDErreur(etat.panne);
    }
    ecrire(etatDuBloc, texte);
    etatDuBloc.hidden = texte === '';
    // Qui voit ce profil : personne d'autre sans compte ; avec un compte, son profil est public.
    ecrire(finDuChapo, etat.connecte ? 'Ici, tu règles ton compte et ce que ton profil montre. Ce que les autres en voient : « Voir mon profil ».' : 'Ton profil reste sur cet appareil, personne d\'autre ne le voit.');
  }

  /**
   * La vue privée du profil s'affiche : le bloc se met à jour, et si on ne sait pas encore ce que la personne
   * connectée a mis sur son profil (sa photo), on le demande à son compte. La réponse revient par l'écouteur, plus bas.
   */
  function afficher() {
    montrer();
    demanderCeQuiManque();
  }

  // Vrai une fois qu'on a demandé au compte ce qui manquait, pour la connexion en cours : l'écouteur du compte
  // ne le redemande pas à chaque nouvelle (une panne en ferait une boucle). L'écran, lui, le redemande à
  // chaque fois qu'il s'affiche.
  let demandeFaite = false;

  function demanderCeQuiManque() {
    const etat = app.compte.etat();
    if (!etat.connecte) return;
    demandeFaite = true;
    if (etat.presentation === null) app.compte.lireMaPresentation();
  }

  // ---------- La fenêtre ----------

  function dire(zone, texte) {
    ecrire(zone, texte);
    zone.hidden = texte === '';
  }

  function occuper(oui) {
    occupe = oui;
    for (const bouton of fenetre.querySelectorAll('button:not(.partage__fermer)')) bouton.disabled = oui;
    if (visage === 'inscription' || visage === 'connexion') ecrire(valider, oui ? 'Un instant…' : VALIDER[visage]);
  }

  /** Remet « Supprimer mon compte » à son premier temps : un seul bouton, pas encore de confirmation. */
  function replierLaSuppression() {
    supprimer.hidden = false;
    supprimerOui.hidden = true;
    supprimerNon.hidden = true;
    dire(erreurDeSuppression, '');
  }

  function ouvrir(nouveau) {
    const etat = app.compte.etat();
    visage = nouveau;
    occuper(false);
    const formulaireVu = visage === 'inscription' || visage === 'connexion';
    ecrire(titre, TITRES[visage]);
    formulaire.hidden = !formulaireVu;
    zoneDuConflit.hidden = visage !== 'conflit';
    gestion.hidden = visage !== 'gestion';
    dire(erreur, '');
    dire(erreurDuConflit, '');
    dire(messageDeGestion, '');
    dire(erreurDuChangementVue, '');
    dire(messageDuMotDePasse, '');
    replierLaSuppression();

    if (formulaireVu) {
      const creation = visage === 'inscription';
      zoneDuContact.hidden = !creation;
      garde.hidden = !creation;
      oubli.hidden = creation;
      // Les aides disent les règles d'un nouveau pseudo et d'un nouveau mot de passe : inutiles pour se connecter.
      aideDuPseudo.hidden = !creation;
      aideDuMotDePasse.hidden = !creation;
      champMotDePasse.autocomplete = creation ? 'new-password' : 'current-password';
      ecrire(valider, VALIDER[visage]);
      ecrire(bascule, BASCULES[visage]);
    }
    if (visage === 'conflit' && etat.conflit) {
      ecrire(element('compte-conflit-compte'), `${resumeEnClair(etat.conflit.compte)}.`);
      ecrire(element('compte-conflit-appareil'), `${resumeEnClair(etat.conflit.appareil)}.`);
    }
    if (visage === 'gestion') {
      ecrire(element('compte-gestion-qui'), `Connecté : ${etat.pseudo}.`);
      // Le navigateur lit là de quel compte on change le mot de passe.
      pseudoDuCompte.value = etat.pseudo;
      champActuel.value = '';
      champNouveau.value = '';
      ecrire(validerLeMotDePasse, CHANGER);
      chargerLeContact();
    }

    if (!fenetre.open) {
      if (typeof fenetre.showModal === 'function') fenetre.showModal();
      else fenetre.setAttribute('open', ''); // un vieux navigateur : la fenêtre s'affiche dans la page
    }
    (formulaireVu ? champPseudo : titre).focus({ preventScroll: true });
  }

  function fermer() {
    if (!fenetre.open) return;
    if (typeof fenetre.close === 'function') fenetre.close();
    else {
      fenetre.removeAttribute('open');
      oublier();
    }
  }

  /** La fenêtre vient de se fermer : rien de ce qui a été tapé n'y reste, surtout pas le mot de passe. */
  function oublier() {
    visage = '';
    demande += 1;
    champMotDePasse.value = '';
    champContact.value = '';
    champContactChange.value = '';
    champActuel.value = '';
    champNouveau.value = '';
    pseudoDuCompte.value = '';
  }

  // ---------- Créer un compte, se connecter ----------

  async function envoyerLeFormulaire(evenement) {
    evenement.preventDefault();
    if (occupe) return;
    const creation = visage === 'inscription';
    // La première chose qui ne va pas, et le champ où elle se trouve.
    const controles = [
      [champPseudo, erreurDuPseudo(champPseudo.value)],
      [champMotDePasse, erreurDuMotDePasse(champMotDePasse.value, { nouveau: creation })],
      [champContact, creation ? erreurDuContact(champContact.value) : ''],
    ];
    const fautif = controles.find(([, probleme]) => probleme !== '');
    if (fautif) {
      dire(erreur, fautif[1]);
      fautif[0].focus();
      app.sons.jouer('erreur');
      return;
    }

    dire(erreur, '');
    occuper(true);
    const voulu = visage;
    const reponse = creation
      ? await app.compte.inscrire(champPseudo.value, champMotDePasse.value, champContact.value)
      : await app.compte.connecter(champPseudo.value, champMotDePasse.value);
    if (visage !== voulu) return; // la fenêtre a été fermée entre-temps : le bloc du profil dit où on en est
    occuper(false);
    if (!reponse.ok) {
      dire(erreur, messageDErreur(reponse.erreur));
      (reponse.erreur === 'identifiants' ? champMotDePasse : champPseudo).focus();
      app.sons.jouer('erreur');
      return;
    }
    note = reponse.contactGarde === false ? 'Ton adresse e-mail n\'a pas pu être enregistrée : tu peux la redonner dans « Mon compte ».' : '';
    champMotDePasse.value = '';
    app.sons.jouer('copie');
    if (app.compte.etat().conflit) ouvrir('conflit');
    else fermer();
    montrer();
    revenirAuProfil();
  }

  /**
   * La personne vient de se connecter (ou de choisir entre deux sauvegardes) depuis « Profil » : la fenêtre fermée,
   * « Profil » montre son profil tel que les autres le voient (voir vueDuProfil, dans js/app.js). Sauf si le bloc a
   * une précision à lui dire (son adresse e-mail n'a pas pu être gardée) : la vue privée reste, avec elle.
   */
  function revenirAuProfil() {
    if (!fenetre.open && note === '' && app.ecran === 'profil') app.aller('profil');
  }

  // ---------- Deux sauvegardes : laquelle garder ----------

  async function trancher(lequel) {
    if (occupe) return;
    dire(erreurDuConflit, '');
    occuper(true);
    await app.compte.resoudre(lequel);
    if (visage !== 'conflit') return;
    occuper(false);
    const etat = app.compte.etat();
    if (etat.conflit) {
      // Le compte n'a pas pu être joint : rien n'a été remplacé, on peut réessayer.
      dire(erreurDuConflit, etat.connecte ? messageDErreur(etat.panne || 'panne') : messageDErreur(etat.panne || 'session'));
      return;
    }
    app.sons.jouer('copie');
    fermer();
    revenirAuProfil();
  }

  // ---------- « Mon compte » ----------

  async function chargerLeContact() {
    demande += 1;
    const numero = demande;
    champContactChange.value = '';
    const reponse = await app.compte.lireLeContact();
    if (numero !== demande || !reponse.ok) return;
    if (champContactChange.value === '') champContactChange.value = reponse.contact;
  }

  async function envoyerLeContact(evenement) {
    evenement.preventDefault();
    if (occupe) return;
    const probleme = erreurDuContact(champContactChange.value);
    if (probleme) {
      dire(messageDeGestion, probleme);
      champContactChange.focus();
      return;
    }
    dire(messageDeGestion, '');
    occuper(true);
    const adresse = contactNet(champContactChange.value);
    const reponse = await app.compte.changerLeContact(adresse);
    if (visage !== 'gestion') return;
    occuper(false);
    // Un refus des tables, ici, c'est une adresse qu'elles ne prennent pas pour une adresse.
    if (!reponse.ok) dire(messageDeGestion, reponse.erreur === 'refus' ? erreurDuContact('?') : messageDErreur(reponse.erreur));
    else dire(messageDeGestion, adresse === '' ? 'Ton adresse est effacée.' : 'Ton adresse est enregistrée.');
  }

  async function envoyerLeMotDePasse(evenement) {
    evenement.preventDefault();
    if (occupe) return;
    dire(messageDuMotDePasse, '');
    const champs = { actuel: champActuel, nouveau: champNouveau };
    const probleme = erreurDuChangement(champActuel.value, champNouveau.value);
    if (probleme) {
      dire(erreurDuChangementVue, probleme.texte);
      champs[probleme.champ].focus();
      app.sons.jouer('erreur');
      return;
    }

    dire(erreurDuChangementVue, '');
    occuper(true);
    ecrire(validerLeMotDePasse, 'Un instant…');
    const reponse = await app.compte.changerLeMotDePasse(champActuel.value, champNouveau.value);
    if (visage !== 'gestion') return; // la fenêtre a été fermée entre-temps : le bloc du profil dit où on en est
    occuper(false);
    ecrire(validerLeMotDePasse, CHANGER);
    // La connexion a été perdue en chemin : le bloc du profil le dit, la fenêtre n'a plus lieu d'être.
    if (!app.compte.etat().connecte) {
      fermer();
      return;
    }
    if (!reponse.ok) {
      // Un refus du service, ici, c'est un mot de passe qu'il ne prend pas.
      dire(erreurDuChangementVue, reponse.erreur === 'refus' ? 'Ton mot de passe n\'a pas pu être changé. Choisis-en un autre.' : messageDErreur(reponse.erreur));
      (reponse.erreur === 'mot-de-passe-actuel' ? champActuel : champNouveau).focus();
      app.sons.jouer('erreur');
      return;
    }
    champActuel.value = '';
    champNouveau.value = '';
    dire(messageDuMotDePasse, 'Ton mot de passe est changé. Sur tes autres appareils, il faudra te reconnecter.');
    app.sons.jouer('copie');
  }

  async function supprimerLeCompte() {
    if (occupe) return;
    dire(erreurDeSuppression, '');
    occuper(true);
    const reponse = await app.compte.supprimer();
    if (visage !== 'gestion') return;
    occuper(false);
    if (!reponse.ok) {
      dire(erreurDeSuppression, messageDErreur(reponse.erreur));
      return;
    }
    fermer();
  }

  // ---------- Les boutons ----------

  boutonCreer.addEventListener('click', () => ouvrir('inscription'));
  boutonConnecter.addEventListener('click', () => ouvrir('connexion'));
  boutonChoisir.addEventListener('click', () => ouvrir('conflit'));
  boutonGerer.addEventListener('click', () => ouvrir('gestion'));
  boutonPerso.addEventListener('click', () => app.presentation.ouvrir());
  element('profil-voir-bouton').addEventListener('click', () => app.aller('profil'));
  boutonQuitter.addEventListener('click', async () => {
    boutonQuitter.disabled = true;
    note = '';
    await app.compte.deconnecter();
    boutonQuitter.disabled = false;
  });

  formulaire.addEventListener('submit', envoyerLeFormulaire);
  bascule.addEventListener('click', () => ouvrir(visage === 'inscription' ? 'connexion' : 'inscription'));
  garderLeCompte.addEventListener('click', () => trancher('compte'));
  garderLAppareil.addEventListener('click', () => trancher('appareil'));
  formulaireDuContact.addEventListener('submit', envoyerLeContact);
  formulaireDuMotDePasse.addEventListener('submit', envoyerLeMotDePasse);
  supprimer.addEventListener('click', () => {
    supprimer.hidden = true;
    supprimerOui.hidden = false;
    supprimerNon.hidden = false;
    supprimerNon.focus();
  });
  supprimerNon.addEventListener('click', () => {
    replierLaSuppression();
    supprimer.focus();
  });
  supprimerOui.addEventListener('click', supprimerLeCompte);

  element('compte-fermer').addEventListener('click', fermer);
  fenetre.addEventListener('close', oublier);
  // Un clic à côté de la fenêtre la ferme, sauf si un formulaire est en train d'être rempli : on ne perd pas
  // ce qu'on a tapé pour un clic malheureux.
  fenetre.addEventListener('click', (evenement) => {
    if (evenement.target !== fenetre) return;
    const cadre = fenetre.getBoundingClientRect();
    const dedans =
      evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    const enCoursDeSaisie =
      ((visage === 'inscription' || visage === 'connexion') && (champPseudo.value !== '' || champMotDePasse.value !== '')) ||
      (visage === 'gestion' && (champActuel.value !== '' || champNouveau.value !== ''));
    if (!dedans && !enCoursDeSaisie && !occupe) fermer();
  });

  // Le compte prévient à chaque changement (connexion, envoi, panne, conflit) : le bloc suit.
  app.compte.ecouter((etat) => {
    montrer();
    // Elle vient de se connecter ici, devant ce bloc : on demande à son compte ce qu'on ne sait pas encore (sa
    // photo), une seule fois.
    if (!etat.connecte) demandeFaite = false;
    else if (!demandeFaite && bloc.offsetParent !== null) demanderCeQuiManque();
    // La connexion a été perdue pendant que « Mon compte » ou le choix étaient ouverts : la fenêtre n'a plus lieu d'être.
    if (!etat.connecte && (visage === 'gestion' || visage === 'conflit') && !occupe) fermer();
  });

  /** On quitte la vue privée du profil : la fenêtre se ferme. */
  function reinitialiser() {
    fermer();
  }

  /** La fenêtre est-elle ouverte ? « Profil » attend qu'elle se ferme pour changer de vue (voir js/app.js). */
  const ouverte = () => fenetre.open;

  return { afficher, fermer, ouvrir, ouverte, reinitialiser };
}
