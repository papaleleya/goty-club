// GOTY Club : la fiche d'un jeu (hors maquette). Elle s'ouvre avec le bouton « Résumé » posé sur une jaquette :
// un panneau à droite de l'écran (en bas sur un téléphone) avec le résumé du jeu, ses catégories, son studio,
// son éditeur, sa date de sortie et ses plateformes. En haut, ses captures d'écran défilent doucement en fond,
// et un bouton « Voir une vidéo » ouvre sa bande-annonce sur YouTube. En bas, les avis des joueurs : ce bloc-là
// est écrit par js/ecran-avis.js, que la fiche prévient quand elle s'ouvre et quand elle se ferme.
// Ouvrir une fiche ne choisit rien : ni GOTY, ni duel.
//
// Le titre, le studio, la jaquette et les catégories sont déjà connus du site. Le reste est lu dans un fichier
// par année (data/fiches/2007.json, écrit par « npm run fiches »), demandé seulement quand on ouvre une fiche
// de cette année-là. Sans ce fichier, la fiche s'affiche quand même, avec ce qu'on sait.

import { nomDeCategorie } from './categories.js';
import { animationsReduites, copierGabarit, ecrire, poserJaquette } from './dom.js';
import { adresseJaquette } from './logique.js';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Une date écrite « 2007-08-21 » devient « 21 août 2007 » (et « 1er mars 2010 »). Renvoie '' si ce n'est pas une date. */
export function dateEnFrancais(date) {
  const trouve = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
  if (!trouve) return '';
  const [annee, mois, jour] = trouve.slice(1).map(Number);
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return '';
  return `${jour === 1 ? '1er' : jour} ${MOIS[mois - 1]} ${annee}`;
}

/**
 * Retrouve un jeu du catalogue d'après son id : { jeu, annee }, ou null s'il n'y est pas
 * (un jeu ajouté à la main par la personne n'a pas de fiche). L'année est le début de l'id : « 2007-12 ».
 */
export function jeuDuCatalogue(catalogue, id) {
  const annee = Number(String(id || '').split('-')[0]);
  const jeux = catalogue && Array.isArray(catalogue[annee]) ? catalogue[annee] : [];
  const jeu = jeux.find((candidat) => candidat.id === id);
  return jeu ? { jeu, annee } : null;
}

/**
 * L'adresse d'une capture d'écran chez IGDB, d'après son code (« sc882z »), à la taille qui convient au fond
 * de la fiche (889 px de large). Renvoie '' si ce n'est pas un code d'image.
 */
export function adresseDeCapture(code) {
  return typeof code === 'string' && /^[a-z0-9_]+$/i.test(code) ? `https://images.igdb.com/igdb/image/upload/t_screenshot_big/${code}.jpg` : '';
}

/**
 * L'adresse d'une vidéo sur YouTube, d'après son code (onze caractères). Renvoie '' si ce n'est pas un code de vidéo.
 */
export function adresseDeVideo(code) {
  return typeof code === 'string' && /^[A-Za-z0-9_-]{11}$/.test(code) ? `https://www.youtube.com/watch?v=${code}` : '';
}

/**
 * Ce que la fiche affiche d'un jeu, une fois le fichier de son année arrivé :
 * { sortie, editeur, plateformes, resume }, des textes prêts à écrire ('' quand on ne sait pas),
 * { captures }, les adresses des images qui défilent en fond, et { video }, l'adresse de sa vidéo ('' s'il n'en a pas).
 * Sans date précise, la sortie est simplement l'année du jeu.
 */
export function contenuDeLaFiche(jeu, annee, fiche) {
  const connue = fiche && typeof fiche === 'object' ? fiche : {};
  return {
    sortie: dateEnFrancais(connue.sortie) || String(annee),
    editeur: typeof connue.editeur === 'string' ? connue.editeur.trim() : '',
    plateformes: Array.isArray(connue.plateformes) ? connue.plateformes.filter((nom) => typeof nom === 'string' && nom).join(', ') : '',
    resume: typeof connue.resume === 'string' ? connue.resume.trim() : '',
    captures: Array.isArray(connue.captures) ? connue.captures.map(adresseDeCapture).filter(Boolean) : [],
    video: adresseDeVideo(connue.video),
  };
}

/** La largeur de la jaquette dans la fiche, dite au navigateur pour qu'il charge la bonne taille d'image. */
const LARGEUR_DE_LA_JAQUETTE = '(max-width: 600px) 96px, 124px';

/** Le temps qu'une capture d'écran reste en fond avant de laisser la place à la suivante. */
const DUREE_D_UNE_CAPTURE = 6000;

/** Le temps que la fiche met à s'en aller : le même que dans la feuille de style (« fiche-part »). */
const DUREE_DU_DEPART = 200;

/** Le temps qu'on laisse au fichier de l'année pour arriver avant d'ouvrir la fiche sans lui. */
const ATTENTE_DU_FICHIER = 180;

export function creerFiche(app) {
  const fenetre = document.getElementById('fiche');
  const croix = document.getElementById('fiche-fermer');
  const defile = document.getElementById('fiche-defile');
  const fond = document.getElementById('fiche-fond');
  const video = document.getElementById('fiche-video');
  const placeDeLaJaquette = document.getElementById('fiche-jaquette');
  const anneeAffichee = document.getElementById('fiche-annee');
  const titre = document.getElementById('fiche-titre');
  const categories = document.getElementById('fiche-categories');
  const resume = document.getElementById('fiche-resume');
  const faitStudio = document.getElementById('fiche-fait-studio');
  const studio = document.getElementById('fiche-studio');
  const faitEditeur = document.getElementById('fiche-fait-editeur');
  const editeur = document.getElementById('fiche-editeur');
  const sortie = document.getElementById('fiche-sortie');
  const faitPlateformes = document.getElementById('fiche-fait-plateformes');
  const plateformes = document.getElementById('fiche-plateformes');
  const images = Array.from(fond.querySelectorAll('.fiche__capture'));

  const fichiers = new Map(); // année → la promesse du fichier de cette année, demandé une seule fois
  let demande = 0; // le numéro de l'ouverture en cours : un fichier qui arrive pour une autre fiche est ignoré
  let depart = 0; // la minuterie du départ, tant que la fiche s'en va
  let seance = 0; // le numéro du défilé de captures en cours : une image qui arrive pour un autre est ignorée
  let relais = 0; // la minuterie qui amène la capture suivante

  /** Le fichier des fiches d'une année. S'il n'arrive pas, on fait sans, et on le redemandera la prochaine fois. */
  function fichesDeLAnnee(annee) {
    if (!fichiers.has(annee)) {
      const promesse = fetch(`data/fiches/${annee}.json`)
        .then((reponse) => (reponse.ok ? reponse.json() : Promise.reject(new Error('fichier absent'))))
        .then((contenu) => (contenu && typeof contenu === 'object' && !Array.isArray(contenu) ? contenu : {}))
        .catch(() => {
          fichiers.delete(annee);
          return {};
        });
      fichiers.set(annee, promesse);
    }
    return fichiers.get(annee);
  }

  // --- Le fond : les captures d'écran du jeu, l'une après l'autre ---

  /** Éteint le fond : plus d'image, plus de relais. */
  function eteindreLeFond() {
    seance += 1;
    clearTimeout(relais);
    for (const image of images) {
      image.onload = null;
      image.onerror = null;
      image.classList.remove('est-visible', 'est-floue');
      image.removeAttribute('src');
    }
  }

  /**
   * Fait défiler des images en fond : la première dès qu'elle est chargée, puis la suivante toutes les six
   * secondes, en fondu. Une image ne se charge que lorsque son tour approche. Une image qui n'arrive pas
   * laisse sa place à la suivante. Si la personne a demandé moins d'animations, on en reste à la première.
   * « floue » : c'est la jaquette du jeu, faute de capture ; elle est agrandie et floutée par la feuille de style.
   */
  function allumerLeFond(adresses, floue = false) {
    eteindreLeFond();
    if (adresses.length === 0) return;
    const numero = seance;
    let rang = 0;
    let rates = 0; // les images de suite qui ne sont pas arrivées
    let devant = images[0];
    let derriere = images[1];

    const amener = () => {
      const image = derriere;
      image.classList.toggle('est-floue', floue);
      image.onload = () => {
        if (numero !== seance) return;
        rates = 0;
        image.classList.add('est-visible');
        devant.classList.remove('est-visible');
        [devant, derriere] = [image, devant];
        if (adresses.length > 1 && !animationsReduites()) relais = setTimeout(suivante, DUREE_D_UNE_CAPTURE);
      };
      image.onerror = () => {
        if (numero !== seance) return;
        rates += 1;
        if (rates < adresses.length) suivante();
      };
      image.src = adresses[rang];
    };
    const suivante = () => {
      rang = (rang + 1) % adresses.length;
      amener();
    };
    amener();
  }

  // --- Ce que la fiche écrit ---

  /** Écrit un fait de la fiche, ou cache sa ligne s'il n'y a rien à dire. */
  function ecrireUnFait(ligne, valeur, texte) {
    ecrire(valeur, texte);
    ligne.hidden = texte === '';
  }

  /** Ce que le site sait déjà du jeu : sa jaquette, son année, son titre, ses catégories, son studio. */
  function ecrireLIdentite(jeu, annee) {
    ecrire(anneeAffichee, annee);
    ecrire(titre, jeu.title);
    const jaquette = copierGabarit('gabarit-jaquette');
    poserJaquette(jaquette, app.jaquettes, jeu.id, LARGEUR_DE_LA_JAQUETTE);
    placeDeLaJaquette.replaceChildren(jaquette);
    const noms = (app.categories[jeu.id] || []).map(nomDeCategorie).filter(Boolean);
    categories.replaceChildren(
      ...noms.map((nom) => {
        const puce = document.createElement('li');
        puce.className = 'fiche__categorie';
        puce.textContent = nom;
        return puce;
      }),
    );
    categories.hidden = noms.length === 0;
    ecrireUnFait(faitStudio, studio, jeu.studio || '');
  }

  /** Ce que dit le fichier de l'année : le résumé, l'éditeur, la sortie, les plateformes, la vidéo, et les captures du fond. */
  function ecrireLeReste(jeu, annee, fiche) {
    const contenu = contenuDeLaFiche(jeu, annee, fiche);
    ecrire(sortie, contenu.sortie);
    ecrire(resume, contenu.resume);
    resume.hidden = contenu.resume === '';
    ecrireUnFait(faitEditeur, editeur, contenu.editeur);
    ecrireUnFait(faitPlateformes, plateformes, contenu.plateformes);
    // « Voir une vidéo » : un simple lien vers YouTube, qui s'ouvre à côté. Sans vidéo, pas de bouton.
    video.hidden = contenu.video === '';
    if (contenu.video) {
      video.href = contenu.video;
      video.setAttribute('aria-label', `Voir une vidéo de ${jeu.title} sur YouTube, dans un nouvel onglet`);
      video.title = 'Sur YouTube, dans un nouvel onglet';
    } else {
      video.removeAttribute('href');
    }
    // Sans capture d'écran, la jaquette du jeu fait l'ambiance.
    const jaquette = adresseJaquette(app.jaquettes, jeu.id);
    if (contenu.captures.length > 0) allumerLeFond(contenu.captures);
    else allumerLeFond(jaquette ? [jaquette] : [], true);
  }

  /** Affiche la fenêtre, si elle ne l'est pas déjà. Une fiche qui s'en allait reste. */
  function montrer() {
    clearTimeout(depart);
    fenetre.classList.remove('fiche--part');
    if (!fenetre.open) {
      if (typeof fenetre.showModal === 'function') fenetre.showModal();
      else fenetre.setAttribute('open', ''); // un vieux navigateur : la fiche s'affiche dans la page
    }
    defile.scrollTop = 0;
  }

  /** Ouvre la fiche d'un jeu du catalogue. Ne fait rien pour un jeu qui n'y est pas. */
  async function ouvrir(id) {
    const trouve = jeuDuCatalogue(app.catalogue, id);
    if (!trouve) return;
    const { jeu, annee } = trouve;
    demande += 1;
    const numero = demande;

    // Le fichier de l'année arrive presque toujours tout de suite : on l'attend un court instant, pour que la
    // fiche s'ouvre complète, sans texte qui apparaît après coup. S'il tarde, on ouvre avec ce qu'on sait.
    const enAttente = fichesDeLAnnee(annee);
    const fiches = await Promise.race([enAttente, new Promise((suite) => setTimeout(suite, ATTENTE_DU_FICHIER, null))]);
    if (numero !== demande) return;
    ecrireLIdentite(jeu, annee);
    ecrireLeReste(jeu, annee, fiches ? fiches[jeu.id] : null);
    if (app.avis) app.avis.montrer(jeu); // les avis des joueurs sont demandés au service des comptes, et arrivent ensuite
    montrer();
    if (fiches) return;

    const arrivees = await enAttente;
    if (numero !== demande || !fenetre.open) return;
    ecrireLeReste(jeu, annee, arrivees[jeu.id]);
  }

  /** Ce qui s'arrête avec la fiche : le fichier attendu n'a plus à s'écrire, le fond n'a plus à défiler. */
  function ranger() {
    demande += 1;
    eteindreLeFond();
    if (app.avis) app.avis.ranger();
  }

  /** Ferme la fiche tout de suite, sans animation (un changement d'écran, par exemple). */
  function fermer() {
    clearTimeout(depart);
    fenetre.classList.remove('fiche--part');
    if (!fenetre.open) return;
    if (typeof fenetre.close === 'function') fenetre.close();
    else fenetre.removeAttribute('open');
    ranger();
  }

  /** La personne ferme la fiche (la croix, Échap, un clic à côté) : elle repart en douceur, puis se ferme. */
  function partir() {
    if (!fenetre.open || fenetre.classList.contains('fiche--part')) return;
    if (animationsReduites()) {
      fermer();
      return;
    }
    fenetre.classList.add('fiche--part');
    depart = setTimeout(fermer, DUREE_DU_DEPART);
  }

  croix.addEventListener('click', partir);
  // La touche Échap : le navigateur fermerait la fenêtre d'un coup ; on la fait partir comme avec la croix.
  fenetre.addEventListener('cancel', (evenement) => {
    evenement.preventDefault();
    partir();
  });
  // Le navigateur prévient un instant après la fermeture (y compris quand c'est lui qui a fermé). Si une autre
  // fiche s'est ouverte entre-temps, on ne touche à rien : c'est la sienne qui est à l'écran.
  fenetre.addEventListener('close', () => {
    if (!fenetre.open) ranger();
  });
  // Un clic à côté de la fiche la ferme : c'est alors la fenêtre elle-même qui reçoit le clic, hors de son cadre.
  // Sauf si la personne est en train d'écrire un avis : on ne perd pas ce qu'elle a tapé pour un clic malheureux.
  fenetre.addEventListener('click', (evenement) => {
    if (evenement.target !== fenetre) return;
    const cadre = fenetre.getBoundingClientRect();
    const dedans =
      evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    if (!dedans && !(app.avis && app.avis.enSaisie())) partir();
  });
  // Tous les boutons « Résumé » du site ouvrent la fiche du jeu dont ils portent l'id.
  document.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('.resume[data-id]') : null;
    if (bouton) ouvrir(bouton.dataset.id);
  });

  /**
   * Règle un bouton « Résumé » pour un jeu : il porte son id et son nom. Un jeu qui n'est pas dans le catalogue
   * (ajouté à la main) n'a pas de fiche : son bouton reste caché.
   */
  function reglerLeBouton(bouton, jeu) {
    const aUneFiche = Boolean(jeu) && Boolean(jeuDuCatalogue(app.catalogue, jeu.id));
    bouton.hidden = !aUneFiche;
    if (!aUneFiche) {
      delete bouton.dataset.id;
      return;
    }
    bouton.dataset.id = jeu.id;
    bouton.setAttribute('aria-label', `Résumé de ${jeu.title}`);
    bouton.title = 'Résumé';
  }

  return { ouvrir, fermer, reglerLeBouton };
}
