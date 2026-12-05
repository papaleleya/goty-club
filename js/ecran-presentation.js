// GOTY Club : la fenêtre « Personnaliser mon profil » (hors maquette).
// La personne connectée y choisit ce qu'elle met sur son profil : une photo, une bannière, un statut, une
// biographie, une couleur, et cinq jeux préférés au plus. Sa photo est publique (elle s'affiche à côté de son
// pseudo dans ses avis) ; le reste se voit sur son profil, que tout le monde peut voir. Rien n'est envoyé avant
// « Enregistrer » : tout part alors en une fois, et ce que le compte a gardé revient par js/compte.js.
// Une image qu'on vient de choisir se cadre ici, dans le navigateur, qui la réduit et en fait un JPEG : le
// fichier d'origine ne quitte jamais l'appareil. Ce qu'est une bonne présentation est dans js/presentation.js.

import { mesAvisLus, noteEnClair } from './avis.js';
import { messageDErreur } from './comptes.js';
import { annoncer, copierGabarit, creer, ecrire, poserAvatar, poserImage, poserJaquette } from './dom.js';
import { jeuDuCatalogue } from './fiche.js';
import {
  BIO_MAX,
  FAVORIS_MAX,
  IMAGES,
  STATUT_MAX,
  TEINTES,
  bioNette,
  cadrageDeplace,
  cadreDUneImage,
  chercherDesJeux,
  compteDeSignes,
  erreurDeLaPresentation,
  indexDesJeux,
  initialeDe,
  phraseDesFavoris,
  statutNet,
} from './presentation.js';

const INSECABLE = String.fromCharCode(160);

const TITRES = { formulaire: 'Personnaliser mon profil', photo: 'Cadrer ma photo', banniere: 'Cadrer ma bannière' };
const CHOISIR = { photo: ['Choisir une photo', 'Changer de photo'], banniere: ['Choisir une image', 'Changer d\'image'] };

/** Le nombre de jeux que la recherche propose. */
const JEUX_PROPOSES = 6;

/** Le temps qu'on attend après la dernière lettre avant de chercher, en millisecondes. */
const ATTENTE_DE_LA_RECHERCHE = 120;

/** Le poids d'un fichier qu'on accepte de lire, en octets : au-delà, le navigateur d'un téléphone peine. */
const POIDS_D_UN_FICHIER = 30000000;

/** Une image plus grande que ça (en points, sur son plus grand côté) est réduite avant d'être cadrée. */
const COTE_DE_TRAVAIL = 2400;

/** Les qualités essayées, de la meilleure à la plus légère, jusqu'à ce que le fichier passe sous le poids permis. */
const QUALITES = [0.86, 0.78, 0.7, 0.6, 0.5];

/** Le chemin que fait l'image quand on appuie sur une flèche du clavier, en points d'écran. */
const PAS_DU_CLAVIER = 24;

/** Le fond d'une image qui a des parties transparentes : la nuit du site. */
const FOND = '#0B1033';

export function creerPresentation(app) {
  const element = (id) => document.getElementById(id);
  const fenetre = element('perso');
  const titre = element('perso-titre');
  const etat = element('perso-etat');
  const formulaire = element('perso-formulaire');
  const apercu = element('perso-apercu');
  const banniere = element('perso-banniere');
  const avatar = element('perso-avatar');
  const boutons = {
    photo: { choisir: element('perso-photo-choisir'), retirer: element('perso-photo-retirer') },
    banniere: { choisir: element('perso-banniere-choisir'), retirer: element('perso-banniere-retirer') },
  };
  const fichier = element('perso-fichier');
  const champStatut = element('perso-statut');
  const compteDuStatut = element('perso-statut-compte');
  const champBio = element('perso-bio');
  const compteDeLaBio = element('perso-bio-compte');
  const zoneDesTeintes = element('perso-teintes');
  const aideDesFavoris = element('perso-favoris-aide');
  const listeDesFavoris = element('perso-favoris-liste');
  const zoneDeRecherche = element('perso-recherche');
  const champDeRecherche = element('perso-cherche');
  const resultats = element('perso-resultats');
  const rienTrouve = element('perso-recherche-vide');
  const erreur = element('perso-erreur');
  const valider = element('perso-valider');
  const cadrage = element('perso-cadrage');
  const toile = element('perso-toile');
  const zoom = element('perso-zoom');
  const erreurDuCadrage = element('perso-cadrage-erreur');
  const garder = element('perso-cadrage-garder');

  let vue = ''; // ce que la fenêtre montre : 'etat' (on attend le compte), 'formulaire' ou 'cadrage'
  let occupe = false; // vrai pendant qu'une demande est en route : les boutons attendent
  let demande = 0; // change à chaque ouverture et à chaque envoi : une réponse arrivée trop tard est jetée
  let depart = null; // la présentation telle que le compte la garde (voir presentationLue dans js/presentation.js)
  let teinte = '';
  let favoris = []; // les identifiants des jeux préférés, dans l'ordre choisi
  let notes = new Map(); // pour chaque jeu que la personne a noté, sa note
  // Pour chaque image : « cle », celle que le compte garde (ou rien) ; « neuve », le fichier à envoyer, en
  // base64 (ou null) ; « apercu », de quoi montrer ce fichier ; « retiree », vrai si on a demandé à la retirer.
  let images = { photo: imageDeDepart(''), banniere: imageDeDepart('') };
  let sorteDemandee = 'photo'; // l'image pour laquelle on a ouvert le choix d'un fichier
  let enCadrage = null; // { sorte, source, taille, reglage } : l'image qu'on est en train de cadrer
  let glisse = null; // où était le doigt (ou la souris) au dernier mouvement, pendant qu'on fait glisser l'image
  let dessinPrevu = 0;
  let index = null; // l'index de la recherche, préparé à la première recherche
  let recherchePrevue = 0;
  let fermetures = 0; // les fermetures faites par le code, dont l'évènement « close » n'est pas encore arrivé

  function imageDeDepart(cle) {
    return { cle, neuve: null, apercu: '', retiree: false };
  }

  function dire(zone, texte) {
    ecrire(zone, texte);
    zone.hidden = texte === '';
  }

  function occuper(oui) {
    occupe = oui;
    for (const bouton of fenetre.querySelectorAll('button:not(.partage__fermer)')) bouton.disabled = oui;
    ecrire(valider, oui ? 'Un instant…' : 'Enregistrer');
    if (!oui && vue === 'formulaire') dessinerLesFavoris(); // le premier jeu ne peut pas monter : son bouton reste éteint
  }

  function montrerLaVue(nouvelle) {
    vue = nouvelle;
    etat.hidden = vue !== 'etat';
    formulaire.hidden = vue !== 'formulaire';
    cadrage.hidden = vue !== 'cadrage';
    ecrire(titre, vue === 'cadrage' && enCadrage ? TITRES[enCadrage.sorte] : TITRES.formulaire);
  }

  // ---------- L'aperçu, les images ----------

  /** L'adresse de ce qu'on montre pour une image : celle qu'on vient de choisir, sinon celle du compte, sinon rien. */
  function adresseDe(sorte) {
    const image = images[sorte];
    if (image.retiree) return '';
    return image.neuve ? image.apercu : app.compte.adresseDUneImage(image.cle);
  }

  function dessinerLApercu() {
    apercu.dataset.teinte = teinte;
    poserImage(banniere, adresseDe('banniere'));
    banniere.parentElement.classList.toggle('perso__bande--image', adresseDe('banniere') !== '');
    poserAvatar(avatar, initialeDe(app.compte.etat().pseudo), adresseDe('photo'));
    for (const sorte of ['photo', 'banniere']) {
      const presente = adresseDe(sorte) !== '';
      ecrire(boutons[sorte].choisir, CHOISIR[sorte][presente ? 1 : 0]);
      boutons[sorte].retirer.hidden = !presente;
    }
  }

  /** Lit le fichier que la personne vient de choisir, et ouvre son cadrage. */
  async function preparer(sorte, choisi) {
    if (!choisi || occupe) return;
    dire(erreur, '');
    if (choisi.size > POIDS_D_UN_FICHIER) {
      dire(erreur, 'Cette image est trop lourde. Choisis-en une de moins de 30 Mo.');
      return;
    }
    const numero = demande;
    const adresse = URL.createObjectURL(choisi);
    const image = new Image();
    image.src = adresse;
    try {
      await image.decode();
    } catch {
      URL.revokeObjectURL(adresse);
      if (numero === demande) dire(erreur, 'Cette image n\'a pas pu être lue. Choisis une photo en JPEG ou en PNG.');
      return;
    }
    if (numero !== demande || vue !== 'formulaire') {
      URL.revokeObjectURL(adresse);
      return;
    }
    // Une très grande photo est d'abord réduite : la faire glisser resterait lent sur un téléphone.
    const [largeur, hauteur] = [image.naturalWidth, image.naturalHeight];
    const reduction = Math.min(1, COTE_DE_TRAVAIL / Math.max(largeur, hauteur));
    let source = image;
    if (reduction < 1) {
      source = document.createElement('canvas');
      source.width = Math.max(1, Math.round(largeur * reduction));
      source.height = Math.max(1, Math.round(hauteur * reduction));
      source.getContext('2d').drawImage(image, 0, 0, source.width, source.height);
    }
    URL.revokeObjectURL(adresse);
    const taille = { largeur: reduction < 1 ? source.width : largeur, hauteur: reduction < 1 ? source.height : hauteur };
    if (taille.largeur < 8 || taille.hauteur < 8) {
      dire(erreur, 'Cette image est trop petite. Choisis-en une autre.');
      return;
    }
    enCadrage = { sorte, source, taille, reglage: { zoom: 1, cx: 0.5, cy: 0.5 } };
    const cible = IMAGES[sorte];
    // La toile a la forme de l'image qu'on gardera : un carré pour une photo, une bande pour une bannière.
    toile.width = sorte === 'photo' ? cible.largeur * 2 : cible.largeur;
    toile.height = sorte === 'photo' ? cible.hauteur * 2 : cible.hauteur;
    toile.classList.toggle('perso__toile--photo', sorte === 'photo');
    zoom.value = '1';
    dire(erreurDuCadrage, '');
    montrerLaVue('cadrage');
    dessinerLeCadrage();
    toile.focus({ preventScroll: true });
  }

  function dessinerLeCadrage() {
    dessinPrevu = 0;
    if (!enCadrage) return;
    const { source, taille, reglage, sorte } = enCadrage;
    const cadre = cadreDUneImage(taille, IMAGES[sorte], reglage);
    const pinceau = toile.getContext('2d');
    pinceau.fillStyle = FOND;
    pinceau.fillRect(0, 0, toile.width, toile.height);
    pinceau.imageSmoothingQuality = 'high';
    pinceau.drawImage(source, cadre.x, cadre.y, cadre.largeur, cadre.hauteur, 0, 0, toile.width, toile.height);
  }

  /** Redessine le cadrage à la prochaine image de l'écran : plusieurs mouvements de suite ne font qu'un dessin. */
  function prevoirLeDessin() {
    if (dessinPrevu) return;
    dessinPrevu = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(dessinerLeCadrage) : setTimeout(dessinerLeCadrage, 16);
  }

  function deplacer(dx, dy) {
    if (!enCadrage) return;
    const largeurAffichee = toile.getBoundingClientRect().width;
    enCadrage.reglage = cadrageDeplace(enCadrage.taille, IMAGES[enCadrage.sorte], enCadrage.reglage, dx, dy, largeurAffichee);
    prevoirLeDessin();
  }

  /** Fait un fichier JPEG d'une toile, assez léger pour le compte : { base64, apercu }, ou null si rien ne passe. */
  async function enJpeg(dessin, poids) {
    for (const qualite of QUALITES) {
      const fichierJpeg = await new Promise((rendre) => dessin.toBlob(rendre, 'image/jpeg', qualite));
      if (!fichierJpeg || fichierJpeg.type !== 'image/jpeg' || fichierJpeg.size > poids) continue;
      const adresse = await new Promise((rendre) => {
        const lecteur = new FileReader();
        lecteur.onload = () => rendre(typeof lecteur.result === 'string' ? lecteur.result : '');
        lecteur.onerror = () => rendre('');
        lecteur.readAsDataURL(fichierJpeg);
      });
      const debut = 'data:image/jpeg;base64,';
      if (adresse.startsWith(debut)) return { base64: adresse.slice(debut.length), apercu: adresse };
    }
    return null;
  }

  /** « Garder ce cadrage » : l'image est réduite à sa taille, et mise de côté jusqu'à « Enregistrer ». */
  async function garderLeCadrage() {
    if (!enCadrage || occupe) return;
    const { sorte, source, taille, reglage } = enCadrage;
    const cible = IMAGES[sorte];
    const cadre = cadreDUneImage(taille, cible, reglage);
    occuper(true);
    let faite = null;
    // Si le fichier reste trop lourd à la plus basse qualité, on essaie une image un peu plus petite.
    for (const echelle of [1, 0.75]) {
      const dessin = document.createElement('canvas');
      dessin.width = Math.round(cible.largeur * echelle);
      dessin.height = Math.round(cible.hauteur * echelle);
      const pinceau = dessin.getContext('2d');
      pinceau.fillStyle = FOND;
      pinceau.fillRect(0, 0, dessin.width, dessin.height);
      pinceau.imageSmoothingQuality = 'high';
      pinceau.drawImage(source, cadre.x, cadre.y, cadre.largeur, cadre.hauteur, 0, 0, dessin.width, dessin.height);
      faite = await enJpeg(dessin, cible.poids);
      if (faite) break;
    }
    if (vue !== 'cadrage' || !enCadrage) return; // la fenêtre a été fermée entre-temps
    occuper(false);
    if (!faite) {
      dire(erreurDuCadrage, 'Cette image n\'a pas pu être préparée. Essaies-en une autre.');
      app.sons.jouer('erreur');
      return;
    }
    images[sorte] = { ...images[sorte], neuve: faite.base64, apercu: faite.apercu, retiree: false };
    quitterLeCadrage();
    boutons[sorte].choisir.focus({ preventScroll: true });
  }

  function quitterLeCadrage() {
    const sorte = enCadrage ? enCadrage.sorte : 'photo';
    enCadrage = null;
    glisse = null;
    montrerLaVue('formulaire');
    dessinerLApercu();
    dessinerLesFavoris(); // ses boutons ont attendu avec les autres : le premier jeu ne peut toujours pas monter
    return sorte;
  }

  function retirer(sorte) {
    if (occupe) return;
    images[sorte] = { ...images[sorte], neuve: null, apercu: '', retiree: true };
    dessinerLApercu();
    boutons[sorte].choisir.focus({ preventScroll: true });
  }

  // ---------- Le statut, la biographie, la couleur ----------

  function compterLesSignes() {
    ecrire(compteDuStatut, compteDeSignes(statutNet(champStatut.value), STATUT_MAX));
    ecrire(compteDeLaBio, compteDeSignes(bioNette(champBio.value), BIO_MAX));
  }

  /** Les pastilles des couleurs : écrites une fois, d'après la liste de js/presentation.js. */
  function ecrireLesTeintes() {
    zoneDesTeintes.replaceChildren(
      ...TEINTES.map(({ id, nom }) => {
        const pastille = creer('label', 'perso__pastille');
        pastille.dataset.teinte = id;
        pastille.title = nom;
        const choix = creer('input', 'visuellement-cache');
        choix.type = 'radio';
        choix.name = 'teinte';
        choix.value = id;
        choix.addEventListener('change', () => {
          if (!choix.checked) return;
          teinte = id;
          marquerLaTeinte();
          dessinerLApercu();
        });
        pastille.append(choix, creer('span', 'visuellement-cache', nom));
        return pastille;
      }),
    );
  }

  function marquerLaTeinte() {
    for (const pastille of zoneDesTeintes.children) {
      const choisie = pastille.dataset.teinte === teinte;
      pastille.classList.toggle('perso__pastille--choisie', choisie);
      pastille.querySelector('input').checked = choisie;
    }
  }

  // ---------- Les jeux préférés ----------

  const jeuDe = (id) => jeuDuCatalogue(app.catalogue, id);

  /** « 2007 · 2K Boston » */
  function origineDe({ jeu, annee }) {
    return jeu.studio ? `${annee} · ${jeu.studio}` : String(annee);
  }

  function ligneDuFavori(id, rang) {
    const trouve = jeuDe(id);
    const ligne = copierGabarit('gabarit-favori');
    poserJaquette(ligne.querySelector('.jaquette'), app.jaquettes, id, '36px');
    ligne.querySelector('.favori__titre').textContent = trouve.jeu.title;
    const details = ligne.querySelector('.favori__details');
    details.append(creer('span', '', origineDe(trouve)));
    if (notes.has(id)) details.append(creer('span', '', `Ta note${INSECABLE}: ${noteEnClair(notes.get(id))}`));
    const monter = ligne.querySelector('.favori__monter');
    monter.setAttribute('aria-label', `Monter ${trouve.jeu.title} d'un rang`);
    monter.title = 'Monter d\'un rang';
    monter.disabled = occupe || rang === 0;
    monter.addEventListener('click', () => {
      if (occupe || rang === 0) return;
      [favoris[rang - 1], favoris[rang]] = [favoris[rang], favoris[rang - 1]];
      dessinerLesFavoris();
      // Le jeu a monté d'un rang : le focus le suit (ou passe au suivant s'il est arrivé en tête).
      const lignes = listeDesFavoris.querySelectorAll('.favori__monter');
      (lignes[rang - 1] && !lignes[rang - 1].disabled ? lignes[rang - 1] : lignes[rang]).focus({ preventScroll: true });
    });
    const retirerLeJeu = ligne.querySelector('.favori__retirer');
    retirerLeJeu.setAttribute('aria-label', `Retirer ${trouve.jeu.title} de tes jeux préférés`);
    retirerLeJeu.title = 'Retirer';
    retirerLeJeu.disabled = occupe;
    retirerLeJeu.addEventListener('click', () => {
      if (occupe) return;
      favoris = favoris.filter((autre) => autre !== id);
      dessinerLesFavoris();
      chercher();
      champDeRecherche.focus({ preventScroll: true });
    });
    return ligne;
  }

  function dessinerLesFavoris() {
    listeDesFavoris.replaceChildren(...favoris.map(ligneDuFavori));
    ecrire(aideDesFavoris, phraseDesFavoris(favoris.length));
    zoneDeRecherche.hidden = favoris.length >= FAVORIS_MAX;
  }

  function ajouter(id) {
    if (occupe || favoris.includes(id) || favoris.length >= FAVORIS_MAX || !jeuDe(id)) return;
    favoris.push(id);
    champDeRecherche.value = '';
    dessinerLesFavoris();
    chercher();
    annoncer(`${jeuDe(id).jeu.title} est ajouté à tes jeux préférés.`);
    if (zoneDeRecherche.hidden) listeDesFavoris.querySelector('.favori__retirer').focus({ preventScroll: true });
    else champDeRecherche.focus({ preventScroll: true });
  }

  /** Montre les jeux qui correspondent à ce qui est tapé. Rend ces jeux. */
  function chercher() {
    recherchePrevue = 0;
    const tape = champDeRecherche.value;
    if (!index) index = indexDesJeux(app.catalogue);
    const trouves = favoris.length >= FAVORIS_MAX ? [] : chercherDesJeux(index, app.notoriete, tape, { limite: JEUX_PROPOSES, sauf: favoris });
    resultats.replaceChildren(
      ...trouves.map((trouve) => {
        const ligne = copierGabarit('gabarit-jeu-trouve');
        const bouton = ligne.querySelector('.favori');
        poserJaquette(ligne.querySelector('.jaquette'), app.jaquettes, trouve.jeu.id, '36px');
        ligne.querySelector('.favori__titre').textContent = trouve.jeu.title;
        ligne.querySelector('.favori__details').textContent = origineDe(trouve);
        bouton.setAttribute('aria-label', `Ajouter ${trouve.jeu.title} (${trouve.annee}) à tes jeux préférés`);
        bouton.addEventListener('click', () => ajouter(trouve.jeu.id));
        return ligne;
      }),
    );
    resultats.hidden = trouves.length === 0;
    const net = tape.trim();
    dire(rienTrouve, trouves.length === 0 && net.length >= 2 && favoris.length < FAVORIS_MAX ? `Aucun jeu ne correspond à «${INSECABLE}${net}${INSECABLE}».` : '');
    return trouves;
  }

  // ---------- Ouvrir, enregistrer, fermer ----------

  /** Vrai si la personne a changé quelque chose qu'elle n'a pas encore enregistré. */
  function modifie() {
    if (!depart || vue === 'etat') return false;
    return (
      vue === 'cadrage' ||
      statutNet(champStatut.value) !== depart.statut ||
      bioNette(champBio.value) !== depart.bio ||
      teinte !== depart.teinte ||
      favoris.join(',') !== depart.favoris.join(',') ||
      ['photo', 'banniere'].some((sorte) => images[sorte].neuve !== null || (images[sorte].retiree && images[sorte].cle !== ''))
    );
  }

  function remplir(presentation, avis) {
    // Un jeu préféré que le site ne connaît plus est oublié.
    depart = { ...presentation, favoris: presentation.favoris.filter((id) => jeuDe(id)) };
    champStatut.value = depart.statut;
    champBio.value = depart.bio;
    teinte = depart.teinte;
    favoris = depart.favoris.slice();
    notes = new Map(avis.map((un) => [un.jeu.id, un.note]));
    images = { photo: imageDeDepart(depart.photo), banniere: imageDeDepart(depart.banniere) };
    champDeRecherche.value = '';
    dire(erreur, '');
    compterLesSignes();
    marquerLaTeinte();
    dessinerLApercu();
    dessinerLesFavoris();
    chercher();
  }

  /** Ouvre la fenêtre, et demande au compte ce que la personne a déjà mis sur son profil. */
  async function ouvrir() {
    if (!app.compte.etat().connecte || fenetre.open) return;
    demande += 1;
    const numero = demande;
    depart = null;
    occuper(false);
    ecrire(etat, 'Un instant…');
    montrerLaVue('etat');
    if (typeof fenetre.showModal === 'function') fenetre.showModal();
    else fenetre.setAttribute('open', ''); // un vieux navigateur : la fenêtre s'affiche dans la page
    titre.focus({ preventScroll: true });
    // Sa présentation, et ses avis (pour dire, à côté de chaque jeu préféré, la note qu'elle lui a donnée).
    const [reponse, sesAvis] = await Promise.all([app.compte.lireMaPresentation(), app.compte.lireMesAvis()]);
    if (numero !== demande || !fenetre.open) return;
    if (!reponse.ok) {
      ecrire(etat, messageDErreur(reponse.erreur));
      return;
    }
    remplir(reponse.presentation, sesAvis.ok ? mesAvisLus(app.catalogue, sesAvis.avis).liste : []);
    montrerLaVue('formulaire');
  }

  async function enregistrer(evenement) {
    evenement.preventDefault();
    if (occupe || !depart) return;
    const probleme = erreurDeLaPresentation(champStatut.value, champBio.value);
    if (probleme) {
      dire(erreur, probleme.texte);
      (probleme.champ === 'statut' ? champStatut : champBio).focus();
      app.sons.jouer('erreur');
      return;
    }
    dire(erreur, '');
    const valeurs = { statut: statutNet(champStatut.value), bio: bioNette(champBio.value), teinte, favoris: favoris.slice() };
    for (const sorte of ['photo', 'banniere']) {
      if (images[sorte].neuve !== null) valeurs[sorte] = images[sorte].neuve;
      else if (images[sorte].retiree && images[sorte].cle !== '') valeurs[sorte] = '';
    }
    demande += 1;
    const numero = demande;
    occuper(true);
    const reponse = await app.compte.reglerMaPresentation(valeurs);
    if (numero !== demande || !fenetre.open) return; // la fenêtre a été fermée entre-temps
    occuper(false);
    // La connexion a été perdue en chemin : le bloc du profil le dit, la fenêtre n'a plus lieu d'être.
    if (!app.compte.etat().connecte) {
      fermer();
      return;
    }
    if (!reponse.ok) {
      dire(erreur, reponse.erreur === 'refus' ? 'Ton profil n\'a pas pu être enregistré. Réessaie dans un moment.' : messageDErreur(reponse.erreur));
      app.sons.jouer('erreur');
      return;
    }
    app.sons.jouer('copie');
    fermer();
    annoncer('Ton profil est enregistré.');
  }

  function fermer() {
    if (!fenetre.open) return;
    if (typeof fenetre.close === 'function') {
      // L'évènement « close » arrive un peu plus tard (bien plus tard dans un onglet caché) : on range tout de
      // suite, et on ne rangera pas une seconde fois à son arrivée, quand la fenêtre a pu être rouverte.
      fermetures += 1;
      fenetre.close();
    } else fenetre.removeAttribute('open');
    oublier();
  }

  /** La fenêtre vient de se fermer : rien de ce qui a été choisi n'y reste, et une réponse en route sera jetée. */
  function oublier() {
    demande += 1;
    vue = '';
    depart = null;
    enCadrage = null;
    glisse = null;
    images = { photo: imageDeDepart(''), banniere: imageDeDepart('') };
    champStatut.value = '';
    champBio.value = '';
    champDeRecherche.value = '';
    fichier.value = '';
    resultats.replaceChildren();
    occuper(false);
  }

  // ---------- Les gestes ----------

  ecrireLesTeintes();

  for (const sorte of ['photo', 'banniere']) {
    boutons[sorte].choisir.addEventListener('click', () => {
      sorteDemandee = sorte;
      fichier.value = '';
      fichier.click();
    });
    boutons[sorte].retirer.addEventListener('click', () => retirer(sorte));
  }
  fichier.addEventListener('change', () => preparer(sorteDemandee, fichier.files && fichier.files[0]));

  champStatut.addEventListener('input', compterLesSignes);
  champBio.addEventListener('input', compterLesSignes);

  champDeRecherche.addEventListener('input', () => {
    clearTimeout(recherchePrevue);
    recherchePrevue = setTimeout(chercher, ATTENTE_DE_LA_RECHERCHE);
  });
  // La touche Entrée, dans la recherche, ajoute le premier jeu trouvé : elle n'enregistre pas le profil.
  champDeRecherche.addEventListener('keydown', (evenement) => {
    if (evenement.key !== 'Enter') return;
    evenement.preventDefault();
    clearTimeout(recherchePrevue);
    const trouves = chercher();
    if (trouves.length > 0) ajouter(trouves[0].jeu.id);
  });

  // Le cadrage : on fait glisser l'image avec le doigt ou la souris, ou avec les flèches du clavier.
  toile.addEventListener('pointerdown', (evenement) => {
    if (!enCadrage || occupe) return;
    glisse = { x: evenement.clientX, y: evenement.clientY };
    if (toile.setPointerCapture) toile.setPointerCapture(evenement.pointerId);
  });
  toile.addEventListener('pointermove', (evenement) => {
    if (!glisse) return;
    deplacer(evenement.clientX - glisse.x, evenement.clientY - glisse.y);
    glisse = { x: evenement.clientX, y: evenement.clientY };
  });
  const lacherLImage = () => {
    glisse = null;
  };
  toile.addEventListener('pointerup', lacherLImage);
  toile.addEventListener('pointercancel', lacherLImage);
  toile.addEventListener('keydown', (evenement) => {
    const chemins = { ArrowLeft: [-PAS_DU_CLAVIER, 0], ArrowRight: [PAS_DU_CLAVIER, 0], ArrowUp: [0, -PAS_DU_CLAVIER], ArrowDown: [0, PAS_DU_CLAVIER] };
    const chemin = chemins[evenement.key];
    if (!chemin || occupe) return;
    evenement.preventDefault();
    deplacer(chemin[0], chemin[1]);
  });
  zoom.addEventListener('input', () => {
    if (!enCadrage) return;
    enCadrage.reglage = { ...enCadrage.reglage, zoom: Number(zoom.value) || 1 };
    prevoirLeDessin();
  });
  garder.addEventListener('click', garderLeCadrage);
  element('perso-cadrage-annuler').addEventListener('click', () => {
    const sorte = quitterLeCadrage();
    boutons[sorte].choisir.focus({ preventScroll: true });
  });

  formulaire.addEventListener('submit', enregistrer);
  element('perso-annuler').addEventListener('click', fermer);
  element('perso-fermer').addEventListener('click', fermer);
  // Fermée par la touche Échap, c'est le navigateur qui prévient ; fermée par le code, c'est déjà rangé.
  fenetre.addEventListener('close', () => {
    if (fermetures > 0) fermetures -= 1;
    else oublier();
  });
  // La touche Échap : pendant un cadrage, elle ramène au formulaire ; pendant un envoi, elle attend.
  fenetre.addEventListener('cancel', (evenement) => {
    if (occupe) evenement.preventDefault();
    else if (vue === 'cadrage') {
      evenement.preventDefault();
      const sorte = quitterLeCadrage();
      boutons[sorte].choisir.focus({ preventScroll: true });
    }
  });
  // Un clic à côté de la fenêtre la ferme, sauf si la personne a changé quelque chose : on ne perd pas ce
  // qu'on a préparé pour un clic malheureux.
  fenetre.addEventListener('click', (evenement) => {
    if (evenement.target !== fenetre) return;
    const cadre = fenetre.getBoundingClientRect();
    const dedans =
      evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    if (!dedans && !occupe && !modifie()) fermer();
  });

  // La connexion a été perdue pendant que la fenêtre était ouverte : elle n'a plus lieu d'être.
  app.compte.ecouter((nouvelEtat) => {
    if (!nouvelEtat.connecte && fenetre.open && !occupe) fermer();
  });

  return { ouvrir, fermer };
}
