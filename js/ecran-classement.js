// Goaty Games : l'écran « Le classement » (hors maquette), à l'adresse « #classement ».
// Les joueurs dont le profil se voit et qui ont au moins une carte, classés par la valeur de leur collection, leur
// nombre de cartes ou leurs LR : les trois premiers sur un podium, les autres dans un tableau. Un clic sur un
// joueur mène à son profil, d'où l'on voit sa collection. Quelqu'un de connecté peut ne classer que ses amis. La
// logique est dans js/classement.js, le service dans le point 16 de outils/comptes.sql.

import { enMilliers } from './carte-jeu.js';
import { aideDuClassement, classementLu, classer, CRITERES, entreAmis, JOUEURS_MONTRES, mesureDUnJoueur, phraseDeLaSuite, phraseDeMaPlace } from './classement.js';
import { copierGabarit, ecrire, poserAvatar } from './dom.js';
import { adresseDuJoueur } from './joueur.js';
import { initialeDe } from './presentation.js';

const PANNE = "Les comptes ne répondent pas pour l'instant. Réessaie dans un moment.";

/** Le classement est redemandé au service quand l'écran s'affiche, s'il a plus de trente secondes. */
const FRAICHEUR = 30000;

const GEMME =
  '<svg class="gemme" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3h11L22 9 12 21 2 9z" fill="currentColor"></path><path d="M2 9h20M9 3 7 9l5 12 5-12-2-6" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="1.1" stroke-linejoin="round"></path></svg>';
const COURONNE = '<svg class="classement__couronne" viewBox="0 0 30 22" aria-hidden="true"><path d="M2 7l6.5 5L15 2l6.5 10L28 7l-2.5 13h-21z" fill="currentColor"></path></svg>';

export function creerClassement(app) {
  const element = (id) => document.getElementById(id);
  const choixDuQui = element('classement-qui');
  const choixDuCritere = element('classement-tri');
  const aide = element('classement-aide');
  const place = element('classement-place');
  const invite = element('classement-invite');
  const etat = element('classement-etat');
  const zoneDuReessai = element('classement-reessayer-zone');
  const podium = element('classement-podium');
  const tableau = element('classement-tableau');
  const lignes = element('classement-lignes');
  const zoneDeLaSuite = element('classement-suite-zone');
  const suite = element('classement-suite');

  let critere = 'valeur';
  let qui = 'tous'; // « tous », ou « amis » : la personne connectée et ses amis
  let joueurs = null; // les joueurs relus, tant qu'on les a
  let statut = 'attente'; // 'attente', 'pret' ou 'panne'
  let luLe = 0; // l'instant de la dernière réponse
  let demande = 0; // change à chaque demande : une réponse arrivée trop tard est jetée
  let montres = JOUEURS_MONTRES; // les joueurs du tableau affichés

  const surLEcran = () => app.ecran === 'classement';

  /** Va voir le profil d'un joueur : un vrai lien, et un simple clic passe par le site. */
  function versLeProfil(lien, pseudo) {
    lien.href = adresseDuJoueur(pseudo);
    lien.addEventListener('click', (evenement) => {
      if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
      evenement.preventDefault();
      app.aller('joueur', pseudo);
    });
  }

  function avatar(joueur) {
    const rond = copierGabarit('gabarit-avatar');
    poserAvatar(rond, initialeDe(joueur.pseudo), app.compte.adresseDUneImage(joueur.photo));
    return rond;
  }

  function mesure(joueur, classe) {
    const { texte, gemme } = mesureDUnJoueur(joueur, critere);
    const span = document.createElement('span');
    span.className = classe;
    if (gemme) span.insertAdjacentHTML('beforeend', GEMME);
    span.append(texte);
    return span;
  }

  function etiquetteMoi() {
    const etiquette = document.createElement('span');
    etiquette.className = 'classement__moi';
    etiquette.textContent = 'Toi';
    return etiquette;
  }

  /** Une marche du podium : le joueur (sa photo, son pseudo, son chiffre), puis la marche et son rang. */
  function marche(joueur, moi) {
    const li = document.createElement('li');
    li.className = 'classement__place';
    li.dataset.rang = String(joueur.rang);
    const lien = document.createElement('a');
    lien.className = 'classement__marche';
    versLeProfil(lien, joueur.pseudo);
    if (joueur.rang === 1) lien.insertAdjacentHTML('beforeend', COURONNE);
    const pseudo = document.createElement('span');
    pseudo.className = 'classement__pseudo';
    pseudo.textContent = joueur.pseudo;
    lien.append(avatar(joueur), pseudo);
    if (moi) lien.append(etiquetteMoi());
    lien.append(mesure(joueur, 'classement__mesure'));
    const socle = document.createElement('span');
    socle.className = 'classement__socle';
    socle.setAttribute('aria-hidden', 'true');
    socle.textContent = String(joueur.rang);
    lien.append(socle);
    li.append(lien);
    return li;
  }

  /** Une ligne du tableau : un clic n'importe où mène au profil du joueur. */
  function ligne(joueur, moi) {
    const tr = document.createElement('tr');
    tr.className = moi ? 'classement__ligne classement__ligne--moi' : 'classement__ligne';
    const cellule = (contenu, classe = '') => {
      const td = document.createElement('td');
      if (classe) td.className = classe;
      if (typeof contenu === 'string') td.textContent = contenu;
      else td.append(contenu);
      return td;
    };
    const rang = document.createElement('span');
    rang.className = 'classement__rang';
    rang.textContent = String(joueur.rang);
    const lien = document.createElement('a');
    lien.className = 'classement__joueur';
    versLeProfil(lien, joueur.pseudo);
    const pseudo = document.createElement('span');
    pseudo.className = 'classement__joueur-pseudo';
    pseudo.textContent = joueur.pseudo;
    lien.append(avatar(joueur), pseudo);
    if (moi) lien.append(etiquetteMoi());
    const actif = (quoi) => (quoi === critere ? 'classement__actif' : '');
    tr.append(
      cellule(rang, 'classement__col-rang'),
      cellule(lien, 'classement__col-joueur'),
      cellule(enMilliers(joueur.cartes), actif('cartes')),
      cellule(String(joueur.lr), actif('lr')),
      cellule(String(joueur.ur), 'classement__large'),
      cellule(String(joueur.ssr), 'classement__large'),
      cellule(enMilliers(joueur.valeur), actif('valeur')),
    );
    tr.addEventListener('click', (evenement) => {
      if (evenement.target instanceof Element && evenement.target.closest('a')) return; // le lien s'en charge
      app.aller('joueur', joueur.pseudo);
    });
    return tr;
  }

  /** Les pseudos des amis de la personne connectée, ou null tant qu'on ne les connaît pas. */
  function pseudosDesAmis() {
    const { amis } = app.compte.etat();
    return amis ? amis.amis.map((ami) => ami.pseudo) : null;
  }

  function dessiner() {
    const compte = app.compte.etat();
    const connecte = Boolean(compte.connecte);
    if (!connecte) qui = 'tous';
    choixDuQui.hidden = !connecte;
    for (const bouton of choixDuQui.querySelectorAll('[data-qui]')) bouton.setAttribute('aria-pressed', bouton.dataset.qui === qui ? 'true' : 'false');
    for (const bouton of choixDuCritere.querySelectorAll('[data-critere]')) bouton.setAttribute('aria-pressed', bouton.dataset.critere === critere ? 'true' : 'false');
    for (const th of tableau.querySelectorAll('th[data-critere]')) {
      if (th.dataset.critere === critere) th.setAttribute('aria-sort', 'descending');
      else th.removeAttribute('aria-sort');
    }
    ecrire(aide, aideDuClassement(critere));

    const tous = joueurs || [];
    const retenus = qui === 'amis' ? entreAmis(tous, compte.pseudo, pseudosDesAmis() || []) : tous;
    const classes = classer(retenus, critere);
    const moi = (joueur) => connecte && joueur.pseudo.toLowerCase() === String(compte.pseudo).toLowerCase();

    const pret = statut === 'pret' && joueurs !== null;
    ecrire(place, pret || !connecte ? phraseDeMaPlace({ connecte, moi: compte.pseudo, classes, entreAmis: qui === 'amis' }) : '');
    invite.hidden = connecte;

    let message = '';
    if (joueurs === null && statut === 'attente') message = 'Un instant…';
    else if (joueurs === null && statut === 'panne') message = PANNE;
    else if (classes.length === 0) {
      message = qui === 'amis' ? "Tes amis n'ont pas encore de cartes. Trouve des joueurs dans la Communauté, puis demande-les en ami depuis leur profil." : "Personne n'est encore dans le classement.";
    }
    ecrire(etat, message);
    etat.hidden = message === '';
    zoneDuReessai.hidden = !(joueurs === null && statut === 'panne');

    const premiers = classes.slice(0, 3);
    podium.hidden = premiers.length === 0;
    podium.replaceChildren(...premiers.map((joueur) => marche(joueur, moi(joueur))));

    const autres = classes.slice(3, 3 + montres);
    tableau.hidden = autres.length === 0;
    lignes.replaceChildren(...autres.map((joueur) => ligne(joueur, moi(joueur))));
    const restants = classes.length - 3 - autres.length;
    zoneDeLaSuite.hidden = restants <= 0;
    ecrire(suite, restants > 0 ? phraseDeLaSuite(restants) : '');
  }

  async function charger() {
    demande += 1;
    const numero = demande;
    if (joueurs === null) statut = 'attente';
    dessiner();
    const reponse = await app.compte.lireLeClassement();
    if (numero !== demande) return;
    if (reponse.ok) {
      joueurs = classementLu(reponse.joueurs);
      statut = 'pret';
      luLe = Date.now();
    } else statut = 'panne';
    if (surLEcran()) dessiner();
  }

  function afficher() {
    // Les amis de la personne : pour « Mes amis ». Le compte ne les redemande que s'ils ont plus de quinze secondes.
    if (app.compte.etat().connecte) app.compte.rafraichirMesAmis(15000);
    if (joueurs === null || Date.now() - luLe > FRAICHEUR) charger();
    else dessiner();
  }

  function reinitialiser() {
    montres = JOUEURS_MONTRES;
  }

  choixDuQui.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('[data-qui]') : null;
    if (!bouton) return;
    qui = bouton.dataset.qui;
    montres = JOUEURS_MONTRES;
    dessiner();
  });
  const changerDeCritere = (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('button[data-critere]') : null;
    if (!bouton || !CRITERES.includes(bouton.dataset.critere)) return;
    critere = bouton.dataset.critere;
    montres = JOUEURS_MONTRES;
    dessiner();
  };
  choixDuCritere.addEventListener('click', changerDeCritere);
  tableau.querySelector('thead').addEventListener('click', changerDeCritere);
  suite.addEventListener('click', () => {
    montres += JOUEURS_MONTRES;
    dessiner();
  });
  element('classement-reessayer').addEventListener('click', charger);
  element('classement-creer').addEventListener('click', () => app.ecranDuCompte.ouvrir('inscription'));
  element('classement-connecter').addEventListener('click', () => app.ecranDuCompte.ouvrir('connexion'));
  // Quelqu'un se connecte, se déconnecte, ou ses amis arrivent : l'écran suit.
  app.compte.ecouter(() => {
    if (surLEcran()) dessiner();
  });

  return { afficher, reinitialiser };
}
