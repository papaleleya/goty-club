// GOTY Club : le menu du site (hors maquette).
// Le site a deux mondes. « GOTY Club » : le profil, la liste de GOTY et le tournoi du GOAT.
// « Goaty Games » : les cartes à collectionner (les boosters, la collection). Chaque monde a son habit
// (« Nuit bleue », « Rouge et noir ») et ses rubriques.
// Sur téléphone et sur un écran moyen, un bouton ouvre un tiroir qui glisse depuis la gauche, avec les deux
// mondes l'un sous l'autre. Sur un grand écran, les rubriques du monde où l'on est s'alignent dans l'en-tête,
// suivies d'une « porte » vers l'autre monde. Le logo ramène à l'accueil du monde où l'on est.
// Les textes et les dessins du menu sont dans index.html ; ses formes dans css/styles.css (« Le menu »).

/** Les deux mondes : l'écran où mène leur logo, et leur porte. */
export const MONDES = {
  goty: { accueil: 'accueil' },
  goaty: { accueil: 'cartes' },
};

/**
 * La largeur de fenêtre à partir de laquelle les rubriques tiennent dans l'en-tête : en dessous, c'est le
 * tiroir. À garder d'accord avec « @media (min-width: 1120px) » dans css/styles.css (un test les compare).
 * C'était 1 040 jusqu'au 5 décembre 2026 : avec « Communauté », la quatrième rubrique de GOTY Club, le nom « GOTY
 * Club » passait sur deux lignes en dessous d'environ 1 095 px.
 */
export const LARGEUR_DU_GRAND_MENU = 1120;

/**
 * Goaty Games est-il ouvert à tout le monde ? Oui, depuis le 5 décembre 2026. Avec « false », les cartes ne se
 * verraient que là où le site est fabriqué (http://localhost:8000), et sur les appareils qui ont suivi le lien
 * de l'essai (voir MOT_DE_L_ESSAI, plus bas) : en ligne, le menu ne les proposerait pas et leurs adresses
 * ramèneraient à l'accueil. Pour les refermer : écrire « false » ici, puis mettre en ligne.
 */
export const GOATY_GAMES_EN_LIGNE = true;

/** Les adresses où le site est chez lui, en cours de fabrication. */
const CHEZ_SOI = ['localhost', '127.0.0.1', '[::1]', ''];

/** Vrai si le site est chez lui à cette adresse (« hote » : location.hostname), et non en ligne. */
export function chezSoi(hote) {
  return CHEZ_SOI.includes(hote);
}

/**
 * L'essai de Goaty Games, avant son ouverture au public : un lien caché. Qui ouvre le site à l'adresse
 * « #essai- » suivie de ce mot voit les cartes sur son appareil, et sur celui-là seulement : son navigateur le
 * retient (voir CLE_DE_L_ESSAI). Les autres visiteurs ne voient toujours rien.
 * Ce lien cache les cartes, il ne les protège pas : toute personne qui l'a les voit, et ce fichier est public.
 * Pour fermer l'essai à ceux qui ont le lien : changer ce mot (l'ancien lien ne marche plus, et les appareils
 * qui l'avaient suivi ne voient plus les cartes), ou le vider (plus de lien du tout), puis mettre en ligne.
 * Vide depuis le 5 décembre 2026 : les cartes sont ouvertes à tout le monde, le lien ne sert plus.
 */
export const MOT_DE_L_ESSAI = '';

/** Où le navigateur retient qu'il a suivi le lien de l'essai : il y garde le mot du lien. */
export const CLE_DE_L_ESSAI = 'goty-club.essai';

/**
 * L'essai des LR : un second lien caché, pour voir sortir des LR sans attendre des semaines. Qui ouvre le site à
 * l'adresse « #essai- » suivie de ce mot entre dans l'essai, et tant qu'il y reste ainsi, chacun de ses boosters
 * est gratuit et contient une LR (voir pretPourUneLR dans js/cartes.js). Le lien ordinaire de l'essai ramène à
 * l'essai ordinaire ; « #essai-fin » fait tout quitter. Ce lien-là ne se donne pas à tout le monde : les cartes
 * qu'il fait gagner ne disent rien des chances d'un vrai booster. Vide : pas de lien. (Vide depuis le
 * 5 décembre 2026, avec l'ouverture des cartes à tout le monde.)
 */
export const MOT_DES_LR = '';

/** Où le navigateur retient qu'il a suivi le lien de l'essai des LR : il y garde le mot du lien. */
export const CLE_DE_L_ESSAI_DES_LR = 'goty-club.essai-lr';

/** L'adresse qui fait quitter l'essai : « #essai-fin ». L'appareil revoit alors le site comme tout le monde. */
const FIN_DE_L_ESSAI = 'fin';

/**
 * Ce que demande une adresse du site (sans son dièse), si c'est une adresse de l'essai : « entrer » (le lien
 * caché), « lr » (le lien de l'essai des LR), « sortir » (« essai-fin »), ou « rien » (un mot qui n'est pas le
 * bon : on ne dit rien, on ramène à l'accueil). Rend null pour toute autre adresse.
 */
export function demandeDEssai(adresse, mot = MOT_DE_L_ESSAI, motDesLR = MOT_DES_LR) {
  const trouve = /^essai-([a-z0-9-]{1,40})$/.exec(typeof adresse === 'string' ? adresse : '');
  if (!trouve) return null;
  if (trouve[1] === FIN_DE_L_ESSAI) return 'sortir';
  if (mot && trouve[1] === mot) return 'entrer';
  return motDesLR && trouve[1] === motDesLR ? 'lr' : 'rien';
}

/** Vrai si le navigateur garde ce mot sous cette clé : il a suivi le lien, avec le mot d'aujourd'hui. */
function lireUneMarque(stockage, cle, mot) {
  try {
    return Boolean(mot) && Boolean(stockage) && stockage.getItem(cle) === mot;
  } catch {
    return false;
  }
}

/** Pose le mot sous cette clé, ou le retire. Renvoie false si le navigateur refuse. */
function ecrireUneMarque(stockage, cle, dedans, mot) {
  try {
    if (!stockage) return false;
    if (dedans && mot) stockage.setItem(cle, mot);
    else stockage.removeItem(cle);
    return true;
  } catch {
    return false;
  }
}

/** Vrai si ce navigateur a suivi le lien de l'essai, avec le mot d'aujourd'hui. */
export function lireLEssai(stockage, mot = MOT_DE_L_ESSAI) {
  return lireUneMarque(stockage, CLE_DE_L_ESSAI, mot);
}

/** Retient dans le navigateur qu'il est dans l'essai, ou qu'il n'y est plus. Renvoie false s'il refuse. */
export function ecrireLEssai(stockage, dedans, mot = MOT_DE_L_ESSAI) {
  return ecrireUneMarque(stockage, CLE_DE_L_ESSAI, dedans, mot);
}

/** Vrai si ce navigateur a suivi le lien de l'essai des LR, avec le mot d'aujourd'hui. */
export function lireLEssaiDesLR(stockage, mot = MOT_DES_LR) {
  return lireUneMarque(stockage, CLE_DE_L_ESSAI_DES_LR, mot);
}

/** Retient dans le navigateur qu'il est dans l'essai des LR, ou qu'il n'y est plus. Renvoie false s'il refuse. */
export function ecrireLEssaiDesLR(stockage, dedans, mot = MOT_DES_LR) {
  return ecrireUneMarque(stockage, CLE_DE_L_ESSAI_DES_LR, dedans, mot);
}

/**
 * Vrai si cet appareil est dans l'essai des LR. Il faut être dans l'essai (« enEssai »), que les cartes ne soient
 * pas ouvertes à tout le monde, et avoir suivi le lien des LR : à l'instant (« lien » vaut 'lr'), ou avant
 * (« marque », ce que le navigateur a retenu). Le lien ordinaire de l'essai et « #essai-fin » en font sortir.
 */
export function essaiDesLROuvert(enEssai, lien, marque, enLigne = GOATY_GAMES_EN_LIGNE) {
  if (enEssai !== true || enLigne === true) return false;
  if (lien === 'lr') return true;
  return lien !== 'entrer' && lien !== 'sortir' && marque === true;
}

/**
 * Vrai si ce monde se montre à cette adresse (« hote » : location.hostname). GOTY Club se montre partout ;
 * Goaty Games seulement chez soi, ou sur un appareil qui a suivi le lien de l'essai (« essai »), tant qu'il
 * n'est pas ouvert à tout le monde.
 */
export function mondeOuvert(monde, hote, enLigne = GOATY_GAMES_EN_LIGNE, essai = false) {
  return monde !== 'goaty' || enLigne === true || chezSoi(hote) || essai === true;
}

/** Le voile qui couvre le passage d'un monde à l'autre : le temps qu'il met à se fermer, en millisecondes. */
const FERMETURE_DE_LA_PORTE = 160;
/** Le tiroir sort de la page une fois reparti : 0,32 s dans la feuille de style, et un peu de marge. */
const DEPART_DU_TIROIR = 340;

/**
 * Où est un écran : son monde, et sa rubrique dans le menu (aucune pour l'accueil).
 * Le choix d'un GOTY fait partie de « Liste GOTY », un duel de « Tournoi du GOAT ». « Profil », c'est le sien : tel
 * que les autres le voient (« profil »), ou sa vue privée (« profil-prive », « Éditer le profil »). Le profil d'un
 * autre joueur (« joueur ») est rangé avec la communauté, où on le trouve.
 */
export function lieuDe(ecran) {
  if (ecran === 'cartes') return { monde: 'goaty', rubrique: 'cartes' };
  if (ecran === 'collection') return { monde: 'goaty', rubrique: 'collection' };
  if (ecran === 'classement') return { monde: 'goaty', rubrique: 'classement' };
  if (ecran === 'echanges') return { monde: 'goaty', rubrique: 'echanges' };
  if (ecran === 'aventure') return { monde: 'goaty', rubrique: 'aventure' };
  if (ecran === 'profil' || ecran === 'profil-prive') return { monde: 'goty', rubrique: 'profil' };
  if (ecran === 'liste' || ecran === 'creation') return { monde: 'goty', rubrique: 'liste' };
  if (ecran === 'goat' || ecran === 'duel') return { monde: 'goty', rubrique: 'goat' };
  // La communauté, et le profil d'un joueur, qu'on y trouve.
  if (ecran === 'communaute' || ecran === 'joueur') return { monde: 'goty', rubrique: 'communaute' };
  return { monde: 'goty', rubrique: null };
}

/** Le monde d'un écran : « goaty » pour les écrans des cartes (les boosters, la collection, le classement, les échanges), « goty » pour tous les autres. */
export function mondeDe(ecran) {
  return lieuDe(ecran).monde;
}

/** Un nombre de choses qui attendent : un entier positif, sinon zéro. */
const compteDe = (nombre) => (Number.isInteger(nombre) && nombre > 0 ? nombre : 0);

/**
 * Ce qui attend la réponse de la personne, en clair, pour un lecteur d'écran : « 2 demandes d'amis, 1 proposition
 * d'échange ». Rien s'il n'y a rien.
 */
export function ceQuiAttend({ profil = 0, echanges = 0 } = {}) {
  const amis = compteDe(profil);
  const propositions = compteDe(echanges);
  const morceaux = [];
  if (amis > 0) morceaux.push(amis > 1 ? `${amis} demandes d'amis` : "1 demande d'ami");
  if (propositions > 0) morceaux.push(propositions > 1 ? `${propositions} propositions d'échange` : "1 proposition d'échange");
  return morceaux.join(', ');
}

/**
 * Branche le menu de la page. « app » est l'état du site (js/app.js) : on y lit l'écran affiché, et « app.aller »
 * change d'écran. Rend de quoi mettre le menu d'accord avec l'écran, et de quoi fermer le tiroir.
 */
export function creerMenu(app) {
  const bouton = document.getElementById('menu-bouton');
  const tiroir = document.getElementById('tiroir');
  const voile = document.getElementById('tiroir-voile');
  const porte = document.getElementById('porte');
  const rubriques = Array.from(document.querySelectorAll('.mondes__lien[data-ecran], .tiroir__lien[data-ecran]'));
  const portes = Array.from(document.querySelectorAll('.mondes__porte[data-ecran]'));
  const moinsDAnimations = window.matchMedia('(prefers-reduced-motion: reduce)');
  let attenteDuTiroir = 0;
  let attenteDeLaPorte = 0;

  const estOuvert = () => bouton.getAttribute('aria-expanded') === 'true';

  function ouvrir() {
    window.clearTimeout(attenteDuTiroir);
    voile.hidden = false;
    tiroir.hidden = false;
    void tiroir.offsetWidth; // le navigateur prend note de la position de départ : la glissade peut partir
    voile.classList.add('est-ouvert');
    tiroir.classList.add('est-ouvert');
    bouton.setAttribute('aria-expanded', 'true');
    // Tant que le tiroir est ouvert, le reste de la page ne répond plus : ni clic, ni clavier.
    for (const element of document.body.children) {
      if (element !== tiroir && element !== voile && element !== porte) element.inert = true;
    }
    const depart = tiroir.querySelector('[aria-current="page"]') || tiroir.querySelector('.tiroir__lien:not(:disabled)');
    depart.focus({ preventScroll: true });
  }

  function fermer({ rendreLeFocus = false } = {}) {
    if (!estOuvert()) return;
    voile.classList.remove('est-ouvert');
    tiroir.classList.remove('est-ouvert');
    bouton.setAttribute('aria-expanded', 'false');
    for (const element of document.body.children) element.inert = false;
    if (rendreLeFocus) bouton.focus({ preventScroll: true });
    attenteDuTiroir = window.setTimeout(
      () => {
        voile.hidden = true;
        tiroir.hidden = true;
      },
      moinsDAnimations.matches ? 0 : DEPART_DU_TIROIR,
    );
  }

  /**
   * Va à un écran depuis le menu. Si on change de monde, un voile de la couleur du monde d'arrivée couvre la
   * page le temps que l'habit change. (Par le bouton Retour du navigateur, le changement est immédiat.)
   */
  function allerVers(ecran) {
    fermer();
    window.clearTimeout(attenteDeLaPorte);
    const arrivee = mondeDe(ecran);
    if (arrivee === mondeDe(app.ecran) || moinsDAnimations.matches) {
      porte.classList.remove('est-fermee');
      app.aller(ecran);
      return;
    }
    porte.dataset.monde = arrivee;
    porte.classList.add('est-fermee');
    attenteDeLaPorte = window.setTimeout(() => {
      app.aller(ecran);
      attenteDeLaPorte = window.setTimeout(() => porte.classList.remove('est-fermee'), 60);
    }, FERMETURE_DE_LA_PORTE);
  }

  bouton.addEventListener('click', () => {
    if (estOuvert()) fermer({ rendreLeFocus: true });
    else ouvrir();
  });
  document.getElementById('tiroir-fermer').addEventListener('click', () => fermer({ rendreLeFocus: true }));
  voile.addEventListener('click', () => fermer({ rendreLeFocus: true }));
  document.addEventListener('keydown', (evenement) => {
    if (evenement.key !== 'Escape' || !estOuvert()) return;
    evenement.preventDefault();
    fermer({ rendreLeFocus: true });
  });
  for (const lien of [...rubriques, ...portes]) {
    lien.addEventListener('click', () => allerVers(lien.dataset.ecran));
  }
  // Le logo ramène à l'accueil du monde où l'on est : les boosters, dans Goaty Games.
  document.getElementById('logo').addEventListener('click', () => allerVers(MONDES[mondeDe(app.ecran)].accueil));
  // Sur un grand écran, le tiroir n'a plus de bouton : si la fenêtre s'élargit, il se referme.
  window.addEventListener('resize', () => {
    if (window.innerWidth >= LARGEUR_DU_GRAND_MENU) fermer();
  });

  return {
    /** Met le menu d'accord avec l'écran affiché : la rubrique où l'on est passe en clair. */
    afficher(ecran) {
      const { rubrique } = lieuDe(ecran);
      for (const lien of rubriques) {
        if (lien.dataset.ecran === rubrique) lien.setAttribute('aria-current', 'page');
        else lien.removeAttribute('aria-current');
      }
    },
    /**
     * Ce qui attend la réponse de la personne : les demandes d'amis (« profil ») et les propositions d'échange
     * (« echanges »). Un petit nombre sur leur rubrique, et leur somme sur le bouton du menu (qui les cache sur un
     * téléphone). Zéro : rien. Un lecteur d'écran l'entend avec la rubrique (voir ceQuiAttend).
     */
    pastilles({ profil = 0, echanges = 0 } = {}) {
      const nombres = { profil: compteDe(profil), echanges: compteDe(echanges) };
      const poser = (lien, combien, dit) => {
        let pastille = lien.querySelector('.pastille');
        if (!pastille) {
          pastille = document.createElement('span');
          pastille.className = 'pastille';
          pastille.setAttribute('aria-hidden', 'true');
          lien.append(pastille);
        }
        pastille.hidden = combien === 0;
        pastille.textContent = combien > 99 ? '99+' : String(combien);
        // Ce qu'un lecteur d'écran entend : le bouton du menu porte son nom à part ; une rubrique, son texte.
        if (lien === bouton) lien.setAttribute('aria-label', dit === '' ? 'Menu' : `Menu (${dit})`);
        else if (dit === '') lien.removeAttribute('aria-description');
        else lien.setAttribute('aria-description', dit);
      };
      for (const rubrique of ['profil', 'echanges']) {
        for (const lien of rubriques.filter((une) => une.dataset.ecran === rubrique)) poser(lien, nombres[rubrique], ceQuiAttend({ [rubrique]: nombres[rubrique] }));
      }
      poser(bouton, nombres.profil + nombres.echanges, ceQuiAttend(nombres));
    },
    fermer,
  };
}
