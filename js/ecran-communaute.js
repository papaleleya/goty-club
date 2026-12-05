// GOTY Club : l'écran « La communauté » (hors maquette), à l'adresse « #communaute ».
// On y cherche un joueur en tapant le début de son pseudo : à chaque lettre, le service des comptes propose les
// joueurs qui montrent leur profil (huit au plus), et un clic mène à son profil. Et on y lit les derniers avis de
// tout le monde, chacun avec son auteur et son jeu (le titre ouvre la fiche du jeu). La logique est dans
// js/communaute.js, le service dans le point 13 de outils/comptes.sql.

import { derniersAvisLus } from './avis.js';
import { debutDUnPseudo, joueursTrouves, phraseDeLaRecherche } from './communaute.js';
import { copierGabarit, ecrire, poserAvatar } from './dom.js';
import { adresseDuJoueur } from './joueur.js';
import { initialeDe } from './presentation.js';

/** Le temps laissé à la personne pour finir de taper avant de demander, en millisecondes. */
const ATTENTE_DE_LA_RECHERCHE = 220;

/** Les derniers avis : combien on en demande au service, et combien on en montre d'abord. */
const AVIS_DEMANDES = 30;
const AVIS_MONTRES_D_ABORD = 8;

const PANNE = "Les comptes ne répondent pas pour l'instant. Réessaie dans un moment.";

export function creerCommunaute(app) {
  const champ = document.getElementById('communaute-pseudo');
  const etat = document.getElementById('communaute-etat');
  const joueurs = document.getElementById('communaute-joueurs');
  const aide = document.getElementById('communaute-avis-aide');
  const listeDesAvis = app.avis.liste({
    liste: document.getElementById('communaute-avis-liste'),
    suite: document.getElementById('communaute-avis-suite'),
    bouton: document.getElementById('communaute-avis-plus'),
    montres: AVIS_MONTRES_D_ABORD,
  });

  let attente = 0; // le minuteur de la recherche
  let demande = 0; // change à chaque recherche : une réponse arrivée trop tard est jetée
  let demandeDesAvis = 0; // pareil pour les avis
  let trouves = []; // les joueurs proposés à l'écran
  let avisRecus = false; // vrai une fois que des avis ont été montrés

  // ---------- Trouver un joueur ----------

  /** Un joueur proposé : sa photo et son pseudo. Le lien est un vrai lien ; un simple clic passe par le site. */
  function joueur(trouve) {
    const cas = copierGabarit('gabarit-joueur-trouve');
    const lien = cas.querySelector('.joueur-trouve__lien');
    lien.href = adresseDuJoueur(trouve.pseudo);
    lien.addEventListener('click', (evenement) => {
      if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
      evenement.preventDefault();
      app.aller('joueur', trouve.pseudo);
    });
    poserAvatar(cas.querySelector('.joueur-trouve__avatar'), initialeDe(trouve.pseudo), app.compte.adresseDUneImage(trouve.photo));
    cas.querySelector('.joueur-trouve__pseudo').textContent = trouve.pseudo;
    return cas;
  }

  /** Demande au service les joueurs dont le pseudo commence par ce qui est tapé, et les propose. */
  async function chercher() {
    demande += 1;
    const numero = demande;
    const texte = champ.value;
    const debut = debutDUnPseudo(texte);
    if (debut === '') {
      trouves = [];
      joueurs.replaceChildren();
      ecrire(etat, texte.trim() === '' ? '' : "Un pseudo s'écrit avec des lettres sans accent, des chiffres et des tirets, sans espace.");
      return;
    }
    const reponse = await app.compte.chercherDesJoueurs(debut);
    if (numero !== demande || app.ecran !== 'communaute') return; // on a tapé autre chose, ou on est parti
    if (!reponse.ok) {
      ecrire(etat, PANNE);
      return;
    }
    trouves = joueursTrouves(reponse.joueurs);
    joueurs.replaceChildren(...trouves.map(joueur));
    ecrire(etat, phraseDeLaRecherche(debut, trouves.length));
  }

  // On attend que la personne ait fini de taper : on ne demande pas à chaque lettre d'un mot tapé vite.
  champ.addEventListener('input', () => {
    clearTimeout(attente);
    attente = setTimeout(chercher, ATTENTE_DE_LA_RECHERCHE);
  });
  // Entrée : le joueur dont c'est le pseudo exact, sinon le premier proposé.
  champ.addEventListener('keydown', (evenement) => {
    if (evenement.key !== 'Enter') return;
    evenement.preventDefault();
    const debut = debutDUnPseudo(champ.value).toLowerCase();
    const choisi = trouves.find((trouve) => trouve.pseudo.toLowerCase() === debut) || trouves[0];
    if (choisi) app.aller('joueur', choisi.pseudo);
  });

  // ---------- Les derniers avis ----------

  async function lireLesAvis() {
    demandeDesAvis += 1;
    const numero = demandeDesAvis;
    if (!avisRecus) ecrire(aide, 'Un instant…');
    const reponse = await app.compte.lireLesDerniersAvis(AVIS_DEMANDES);
    if (numero !== demandeDesAvis || app.ecran !== 'communaute') return;
    if (!reponse.ok) {
      // Le service ne répond pas : on garde ce qu'on montrait déjà, s'il y avait quelque chose.
      if (!avisRecus) ecrire(aide, PANNE);
      return;
    }
    const avis = derniersAvisLus(app.catalogue, reponse.avis);
    ecrire(aide, avis.length === 0 ? "Personne n'a encore donné d'avis." : 'Ce que les joueurs disent des jeux, du plus récent au plus ancien. Clique sur un jeu pour ouvrir sa fiche.');
    listeDesAvis.remplir(avis, { garder: avisRecus });
    avisRecus = true;
  }

  // La personne vient de publier, de changer ou d'effacer un avis, depuis la fiche d'un jeu : la liste suit.
  app.avis.ecouter(() => {
    if (app.ecran === 'communaute') lireLesAvis();
  });

  // ---------- L'écran ----------

  function afficher() {
    lireLesAvis();
    if (champ.value.trim() !== '') chercher();
  }

  /** On quitte l'écran : une réponse en route sera jetée, et la liste des avis se replie. */
  function reinitialiser() {
    clearTimeout(attente);
    demande += 1;
    demandeDesAvis += 1;
    listeDesAvis.replier();
  }

  return { afficher, reinitialiser };
}
