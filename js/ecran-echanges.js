// Goaty Games : l'écran « Les échanges » (hors maquette), à l'adresse « #echanges ».
// Le site cherche pour la personne connectée les échanges « tout prêts » : avec chaque joueur, le plus bel échange
// possible (un de ses doubles qui lui manque, contre un double de l'autre qui lui manque à elle, de la même rareté).
// Elle propose ; l'autre accepte ou refuse ; le service des comptes fait l'échange, les deux cartes changeant de
// main en même temps. Deux blocs : les propositions qu'on lui a faites (« On te propose »), puis « Les échanges
// possibles », où ses propres propositions restent à leur place, avec « Annuler », tant qu'elles attendent leur
// réponse. La logique est dans js/echanges.js, le service dans le point 17 de outils/comptes.sql.

import { RARETES } from './cartes.js';
import { creerCarteJeu } from './carte-jeu.js';
import { messageDErreur } from './comptes.js';
import { copierGabarit, ecrire, poserAvatar } from './dom.js';
import {
  AUCUN_ECHANGE,
  echangesPossiblesLus,
  listeDesEchanges,
  messageDUnGeste,
  messageDUnRefus,
  phraseDesFaits,
  phraseDUneAttente,
} from './echanges.js';
import { adresseDuJoueur } from './joueur.js';
import { initialeDe } from './presentation.js';

const PANNE = "Les comptes ne répondent pas pour l'instant. Réessaie dans un moment.";

/** Les échanges possibles sont redemandés au service quand l'écran s'affiche, s'ils ont plus de quinze secondes. */
const FRAICHEUR = 15000;

const FLECHES =
  '<svg class="echange__fleches" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"></path></svg>';

export function creerEchanges(app) {
  const element = (id) => document.getElementById(id);
  const invite = element('echanges-invite');
  const etat = element('echanges-etat');
  const zoneDuReessai = element('echanges-reessayer-zone');
  const message = element('echanges-message');
  const annonce = element('echanges-annonce');
  const faits = element('echanges-faits');
  const blocRecues = element('echanges-recues-bloc');
  const listeRecues = element('echanges-recues');
  const blocPossibles = element('echanges-possibles-bloc');
  const listePossibles = element('echanges-possibles');
  const aucun = element('echanges-aucun');

  let possibles = null; // les échanges possibles relus, tant qu'on les a
  let pour = ''; // pour quel compte on les a lus
  let statut = 'attente'; // 'attente', 'pret' ou 'panne'
  let luLe = 0; // l'instant de la dernière réponse
  let demande = 0; // change à chaque demande : une réponse arrivée trop tard est jetée
  let occupe = false; // un geste est en route : les boutons attendent
  let enCours = false; // une lecture est en route
  // Le dernier geste : ce qu'on en dit, et sous l'échange de quel joueur (son pseudo). Sans pseudo, ou si son
  // échange n'est plus dans la liste, la phrase s'écrit en haut de l'écran.
  let dernier = { texte: '', pseudo: '' };

  const surLEcran = () => app.ecran === 'echanges';
  const connues = () => (app.serie ? app.serie.parId : null);
  const carteDe = (id) => app.serie.parId.get(id);
  const memeJoueur = (a, b) => a.toLowerCase() === b.toLowerCase();
  /** Une ligne qu'on sait montrer : ses deux cartes sont des cartes du site, de la même rareté. */
  const montrable = (ligne) => {
    const parId = connues();
    if (!parId) return false;
    const donnee = parId.get(ligne.donne);
    const recue = parId.get(ligne.recoit);
    return Boolean(donnee && recue && donnee.rarete === recue.rarete);
  };

  /** Ce qu'un lecteur d'écran entend après un geste (la zone est vidée d'abord : une même phrase se redit). */
  function annoncer(texte) {
    ecrire(annonce, '');
    if (texte) setTimeout(() => ecrire(annonce, texte), 60);
  }

  /** Le joueur : sa photo et son pseudo, un vrai lien vers son profil (un simple clic passe par le site). */
  function joueur(ligne) {
    const lien = document.createElement('a');
    lien.className = 'joueur-trouve__lien echange__joueur';
    if (ligne.profil) {
      lien.href = adresseDuJoueur(ligne.pseudo);
      lien.addEventListener('click', (evenement) => {
        if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
        evenement.preventDefault();
        app.aller('joueur', ligne.pseudo);
      });
    }
    const rond = copierGabarit('gabarit-avatar');
    rond.classList.add('joueur-trouve__avatar');
    poserAvatar(rond, initialeDe(ligne.pseudo), app.compte.adresseDUneImage(ligne.photo));
    const pseudo = document.createElement('span');
    pseudo.className = 'joueur-trouve__pseudo';
    pseudo.textContent = ligne.pseudo;
    lien.append(rond, pseudo);
    return lien;
  }

  /** Un côté de l'échange : « Tu donnes » ou « Tu reçois », la carte, et son titre. */
  function cote(legende, id) {
    const carte = carteDe(id);
    const bloc = document.createElement('div');
    bloc.className = 'echange__cote';
    const titre = document.createElement('span');
    titre.className = 'echange__legende';
    titre.textContent = legende;
    const place = document.createElement('div');
    place.className = 'echange__carte';
    place.append(creerCarteJeu(carte, { jaquettes: app.jaquettes, place: '110px' }));
    const nom = document.createElement('span');
    nom.className = 'echange__nom';
    nom.textContent = carte.title;
    bloc.append(titre, place, nom);
    return bloc;
  }

  function bouton(classe, texte, etiquette, quoi) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = classe;
    b.textContent = texte;
    b.setAttribute('aria-label', etiquette);
    b.disabled = occupe;
    b.addEventListener('click', quoi);
    return b;
  }

  /** Un échange : le joueur, les deux cartes, et ses boutons. « ligne.sorte » : 'possible', 'recue' ou 'envoyee'. */
  function echange(ligne) {
    const li = document.createElement('li');
    li.className = ligne.sorte === 'envoyee' ? 'echange echange--propose' : 'echange';
    li.dataset.pseudo = ligne.pseudo.toLowerCase();
    const tete = document.createElement('div');
    tete.className = 'echange__tete';
    tete.append(joueur(ligne));
    if (ligne.ami) {
      const ami = document.createElement('span');
      ami.className = 'echange__ami';
      ami.textContent = 'Ami';
      tete.append(ami);
    }
    const rarete = document.createElement('span');
    rarete.className = 'echange__rarete';
    rarete.textContent = RARETES[carteDe(ligne.recoit).rarete].sigle;
    tete.append(rarete);
    const cartes = document.createElement('div');
    cartes.className = 'echange__cartes';
    cartes.append(cote('Tu donnes', ligne.donne));
    cartes.insertAdjacentHTML('beforeend', FLECHES);
    cartes.append(cote('Tu reçois', ligne.recoit));
    li.append(tete, cartes);
    if (ligne.sorte === 'envoyee') {
      const attente = document.createElement('p');
      attente.className = 'echange__attente';
      attente.textContent = phraseDUneAttente(ligne.pseudo);
      li.append(attente);
    }
    // Ce que le dernier geste a donné, sous l'échange où il a eu lieu.
    if (ligne.sorte !== 'recue' && dernier.texte !== '' && dernier.pseudo !== '' && memeJoueur(dernier.pseudo, ligne.pseudo)) {
      const dit = document.createElement('p');
      dit.className = 'echange__message';
      dit.textContent = dernier.texte;
      li.append(dit);
    }
    const boutons = document.createElement('div');
    boutons.className = 'echange__boutons';
    const quoi = `${carteDe(ligne.donne).title} contre ${carteDe(ligne.recoit).title}`;
    if (ligne.sorte === 'possible') boutons.append(bouton('bouton-orange', 'Proposer cet échange', `Proposer à ${ligne.pseudo} : ${quoi}`, () => geste('proposer', ligne)));
    if (ligne.sorte === 'recue') {
      boutons.append(
        bouton('bouton-orange', 'Accepter', `Accepter l'échange de ${ligne.pseudo} : ${quoi}`, () => geste('accepter', ligne)),
        bouton('bouton-discret', 'Refuser', `Refuser l'échange de ${ligne.pseudo}`, () => geste('refuser', ligne)),
      );
    }
    if (ligne.sorte === 'envoyee') boutons.append(bouton('bouton-discret', 'Annuler', `Annuler ta proposition à ${ligne.pseudo}`, () => geste('annuler', ligne)));
    li.append(boutons);
    return li;
  }

  function dessiner() {
    const compte = app.compte.etat();
    const connecte = Boolean(compte.connecte);
    invite.hidden = connecte;
    if (!connecte) {
      for (const bloc of [blocRecues, blocPossibles, etat, zoneDuReessai, faits]) bloc.hidden = true;
      ecrire(message, '');
      return;
    }
    const mes = compte.echanges;
    const recues = mes ? mes.recues.filter(montrable).map((ligne) => ({ ...ligne, sorte: 'recue' })) : [];
    const envoyees = mes ? mes.envoyees.filter(montrable) : [];
    const lesPossibles = pour === compte.pseudo && possibles ? possibles : null;
    const liste = lesPossibles === null ? null : listeDesEchanges(lesPossibles, envoyees, (id) => carteDe(id).rarete);

    let texte = '';
    if (lesPossibles === null && statut === 'attente') texte = 'Un instant…';
    else if (lesPossibles === null && statut === 'panne') texte = PANNE;
    ecrire(etat, texte);
    etat.hidden = texte === '';
    zoneDuReessai.hidden = !(lesPossibles === null && statut === 'panne');
    // La phrase du dernier geste : sous son échange s'il est encore dans la liste, sinon ici, en haut.
    const sousSonEchange = dernier.pseudo !== '' && liste !== null && liste.some((ligne) => memeJoueur(ligne.pseudo, dernier.pseudo));
    ecrire(message, sousSonEchange ? '' : dernier.texte);
    const phrase = mes ? phraseDesFaits(mes) : '';
    ecrire(faits, phrase);
    faits.hidden = phrase === '';

    blocRecues.hidden = recues.length === 0;
    listeRecues.replaceChildren(...recues.map(echange));
    blocPossibles.hidden = liste === null;
    listePossibles.replaceChildren(...(liste || []).map(echange));
    const vide = liste !== null && liste.length === 0;
    ecrire(aucun, vide ? AUCUN_ECHANGE : '');
    aucun.hidden = !vide;
  }

  async function chargerLesPossibles() {
    demande += 1;
    const numero = demande;
    const qui = app.compte.etat().pseudo;
    const reponse = await app.compte.lireLesEchangesPossibles();
    if (numero !== demande) return;
    if (reponse.ok) {
      possibles = echangesPossiblesLus(reponse.possibles, connues()).filter(montrable);
      pour = qui;
      statut = 'pret';
      luLe = Date.now();
    } else statut = 'panne';
  }

  async function charger() {
    if (enCours) return;
    enCours = true;
    if (possibles === null || pour !== app.compte.etat().pseudo) statut = 'attente';
    dessiner();
    try {
      await Promise.all([chargerLesPossibles(), app.compte.lireMesEchanges()]);
    } finally {
      enCours = false;
    }
    if (surLEcran()) dessiner();
  }

  /** Après un geste, le clavier revient sur l'échange du joueur s'il est encore là, sinon sur la phrase du haut. */
  function rendreLaMain(pseudo) {
    const sien = pseudo ? listePossibles.querySelector(`[data-pseudo="${CSS.escape(pseudo.toLowerCase())}"] .echange__boutons button`) : null;
    if (sien) sien.focus();
    else if (message.textContent !== '') message.focus();
  }

  /** Un geste : proposer un échange possible, accepter ou refuser une proposition reçue, annuler la sienne. */
  async function geste(quoi, ligne) {
    if (occupe) return;
    occupe = true;
    dernier = { texte: '', pseudo: '' };
    dessiner();
    let reponse;
    if (quoi === 'proposer') reponse = await app.compte.proposerUnEchange(ligne.pseudo, ligne.donne, ligne.recoit);
    else if (quoi === 'annuler') reponse = await app.compte.annulerUnEchange(ligne.id);
    else reponse = await app.compte.repondreAUnEchange(ligne.id, quoi === 'accepter');
    occupe = false;
    let texte;
    if (!reponse.ok) texte = messageDErreur(reponse.erreur);
    else if (reponse.refus) texte = messageDUnRefus(reponse.refus, quoi);
    else texte = messageDUnGeste(reponse.etat, { pseudo: ligne.pseudo, titre: carteDe(ligne.recoit).title });
    // Une proposition envoyée se voit sur son échange (« Proposé. Mika doit l'accepter. ») : on ne le redit pas.
    const envoyee = reponse.ok && reponse.etat === 'envoyee';
    const surLaListe = quoi === 'proposer' || quoi === 'annuler';
    dernier = { texte: envoyee ? '' : texte, pseudo: surLaListe ? ligne.pseudo : '' };
    annoncer(texte);
    // Un échange fait change sa collection : le classeur est redemandé au service.
    if (reponse.ok && reponse.etat === 'faite') app.cartes.actualiser();
    await chargerLesPossibles();
    if (!surLEcran()) return;
    dessiner();
    rendreLaMain(surLaListe ? ligne.pseudo : '');
  }

  function afficher() {
    const compte = app.compte.etat();
    if (!compte.connecte) {
      dessiner();
      return;
    }
    if (possibles === null || pour !== compte.pseudo || Date.now() - luLe > FRAICHEUR) charger();
    else {
      dessiner();
      app.compte.rafraichirMesEchanges(FRAICHEUR);
    }
  }

  function reinitialiser() {
    dernier = { texte: '', pseudo: '' };
  }

  element('echanges-reessayer').addEventListener('click', charger);
  element('echanges-creer').addEventListener('click', () => app.ecranDuCompte.ouvrir('inscription'));
  element('echanges-connecter').addEventListener('click', () => app.ecranDuCompte.ouvrir('connexion'));
  // Quelqu'un se connecte, se déconnecte, change de compte, ou ses propositions changent : l'écran suit.
  app.compte.ecouter((compte) => {
    if (!surLEcran()) return;
    if (compte.connecte && pour !== compte.pseudo && !enCours) charger();
    else dessiner();
  });

  return { afficher, reinitialiser };
}
