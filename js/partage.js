// GOTY Club : la fenêtre de partage (hors maquette).
// Elle montre l'image à partager (dessinée par js/affiche.js) et propose trois gestes : la partager avec le menu
// de l'appareil (téléphone, surtout), l'enregistrer, ou copier le texte. Une seule fenêtre pour tout le site :
// l'écran du sacre l'ouvre pour un tournoi, « Ma liste » pour la liste des GOTY.

import { ecrire } from './dom.js';

/** La qualité de l'image enregistrée (JPEG), de 0 à 1 : assez haute pour que les textes restent nets. */
const QUALITE = 0.92;

/** Transforme une toile en fichier d'image. */
function enImage(toile) {
  return new Promise((resoudre, rejeter) => {
    toile.toBlob((blob) => (blob ? resoudre(blob) : rejeter(new Error('image vide'))), 'image/jpeg', QUALITE);
  });
}

/** Vrai si l'appareil sait partager un fichier avec son propre menu (« Partager » d'un téléphone, par exemple). */
function saitPartager(fichier) {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [fichier] });
  } catch {
    return false;
  }
}

export function creerPartage(app) {
  const fenetre = document.getElementById('partage');
  const titre = document.getElementById('partage-titre');
  const croix = document.getElementById('partage-fermer');
  const attente = document.getElementById('partage-attente');
  const image = document.getElementById('partage-image');
  const note = document.getElementById('partage-note');
  const envoyer = document.getElementById('partage-envoyer');
  const enregistrer = document.getElementById('partage-enregistrer');
  const copier = document.getElementById('partage-copier');
  const message = document.getElementById('partage-message');
  const repli = document.getElementById('partage-repli');
  const texteARecopier = document.getElementById('gc-texte');

  let demande = 0; // le numéro de l'ouverture en cours : une image qui arrive après la fermeture est jetée
  let partage = null; // ce qu'on partage : { titre, fichier, texte, copie, accroche, description, note, dessiner }
  let fichier = null; // l'image, une fois prête
  let adresse = ''; // son adresse provisoire, pour l'afficher et l'enregistrer

  /** Le message sous les boutons (« Le récap est copié… »). Il est lu par les lecteurs d'écran. */
  function dire(texte) {
    ecrire(message, texte);
    message.hidden = texte === '';
  }

  /** Oublie l'image précédente et rend sa mémoire au navigateur. */
  function liberer() {
    if (adresse) URL.revokeObjectURL(adresse);
    adresse = '';
    fichier = null;
    image.hidden = true;
    image.removeAttribute('src');
  }

  /**
   * Ouvre la fenêtre et prépare l'image. « options » :
   * - titre       : le titre de la fenêtre (« Partager mon GOAT ») ;
   * - dessiner    : une fonction qui dessine l'affiche et la renvoie (une toile), tout de suite ou plus tard ;
   * - fichier     : le nom du fichier enregistré, sans son extension ;
   * - description : ce que montre l'image, pour qui ne la voit pas ;
   * - texte       : la version texte, pour « Copier le texte » ;
   * - copie       : le message affiché quand le texte est copié ;
   * - accroche    : la phrase qui accompagne l'image dans le menu de partage de l'appareil ;
   * - note        : une précision écrite sous l'image, s'il y en a une.
   */
  async function ouvrir(options) {
    demande += 1;
    const numero = demande;
    partage = options;
    liberer();
    ecrire(titre, options.titre);
    ecrire(attente, 'Ton image se prépare…');
    attente.hidden = false;
    image.alt = options.description || '';
    ecrire(note, options.note || '');
    note.hidden = !options.note;
    envoyer.hidden = true;
    enregistrer.disabled = true;
    enregistrer.className = 'modifier';
    dire('');
    repli.hidden = true;
    texteARecopier.value = '';
    if (!fenetre.open) {
      if (typeof fenetre.showModal === 'function') fenetre.showModal();
      else fenetre.setAttribute('open', ''); // un vieux navigateur : la fenêtre s'affiche dans la page
    }

    try {
      const blob = await enImage(await options.dessiner());
      if (numero !== demande) return; // la fenêtre a été fermée, ou rouverte pour autre chose
      fichier = new File([blob], `${options.fichier}.jpg`, { type: 'image/jpeg' });
      adresse = URL.createObjectURL(blob);
      image.src = adresse;
      image.hidden = false;
      attente.hidden = true;
      enregistrer.disabled = false;
      // Le bouton principal : « Partager l'image » si l'appareil sait faire, sinon « Enregistrer l'image ».
      envoyer.hidden = !saitPartager(fichier);
      enregistrer.className = envoyer.hidden ? 'bouton-plein' : 'modifier';
    } catch {
      if (numero !== demande) return;
      ecrire(attente, "L'image n'a pas pu être préparée. Tu peux quand même copier le texte.");
    }
  }

  function fermer() {
    if (!fenetre.open) return;
    if (typeof fenetre.close === 'function') fenetre.close();
    else {
      fenetre.removeAttribute('open');
      oublier();
    }
  }

  /** La fenêtre vient de se fermer : on oublie ce qu'elle montrait. */
  function oublier() {
    demande += 1;
    partage = null;
    liberer();
  }

  /** « Partager l'image » : le menu de partage de l'appareil, avec l'image et une phrase d'accroche. */
  async function partagerLImage() {
    if (!fichier || !partage) return;
    try {
      await navigator.share({ files: [fichier], title: 'GOTY Club', text: partage.accroche || '' });
      app.sons.jouer('copie');
    } catch (erreur) {
      if (erreur && erreur.name === 'AbortError') return; // la personne a refermé le menu : rien à dire
      dire("Le partage n'a pas marché ici. Enregistre l'image, puis envoie-la comme une photo.");
    }
  }

  /** « Enregistrer l'image » : elle part dans les téléchargements de l'appareil. */
  function enregistrerLImage() {
    if (!adresse || !partage) return;
    const lien = document.createElement('a');
    lien.href = adresse;
    lien.download = `${partage.fichier}.jpg`;
    lien.hidden = true;
    fenetre.append(lien); // dans la fenêtre : le reste de la page est gelé tant qu'elle est ouverte
    lien.click();
    lien.remove();
    dire("L'image est enregistrée. Regarde dans tes téléchargements.");
    app.sons.jouer('copie');
  }

  /** « Copier le texte ». Si le navigateur refuse, on montre le texte à copier à la main. */
  async function copierLeTexte() {
    if (!partage) return;
    const enCours = partage;
    let reussie = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(enCours.texte);
        reussie = true;
      }
    } catch {
      reussie = false;
    }
    if (partage !== enCours) return; // la fenêtre a été fermée entre-temps
    if (reussie) {
      repli.hidden = true;
      dire(enCours.copie);
      app.sons.jouer('copie');
    } else {
      // Le texte est déjà sélectionné : il ne reste qu'à le copier.
      dire('');
      texteARecopier.value = enCours.texte;
      repli.hidden = false;
      texteARecopier.focus();
      texteARecopier.select();
    }
  }

  croix.addEventListener('click', fermer);
  envoyer.addEventListener('click', partagerLImage);
  enregistrer.addEventListener('click', enregistrerLImage);
  copier.addEventListener('click', copierLeTexte);
  fenetre.addEventListener('close', oublier);
  // Un clic à côté de la fenêtre la ferme : c'est alors la fenêtre elle-même qui reçoit le clic, hors de son cadre.
  fenetre.addEventListener('click', (evenement) => {
    if (evenement.target !== fenetre) return;
    const cadre = fenetre.getBoundingClientRect();
    const dedans =
      evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    if (!dedans) fermer();
  });

  return { ouvrir, fermer };
}
