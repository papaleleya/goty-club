// GOTY Club : la présentation d'un joueur (hors maquette). La logique pure : elle ne touche ni à la page, ni
// au réseau.
//
// La présentation, c'est ce qu'un joueur choisit pour personnaliser son profil : une photo, une bannière, un
// statut (une ligne, tout en haut de son profil), une biographie, une couleur, et cinq jeux préférés au plus.
// Sa photo est publique : elle s'affiche à côté de son pseudo dans ses avis, que son profil soit montré ou
// non. Le reste se voit sur son profil, que tout le monde peut voir.
// Tout est gardé par le service des comptes (voir le point 10 de outils/comptes.sql). Ce fichier dit ce qu'est
// une bonne présentation, relit ce que le service rend sans lui faire confiance, cherche un jeu à ajouter aux
// préférés, et calcule le cadrage d'une image. L'écran est dans js/ecran-presentation.js.

import { normaliser } from './logique.js';

const INSECABLE = String.fromCharCode(160);
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/** La longueur d'un statut, au plus. La même que dans outils/comptes.sql (profils_statut_taille) et dans la page. */
export const STATUT_MAX = 60;

/** La longueur d'une biographie, au plus. La même que dans outils/comptes.sql (profils_bio_taille) et dans la page. */
export const BIO_MAX = 300;

/** Le nombre de jeux préférés, au plus. Le même que dans outils/comptes.sql (profils_favoris_forme). */
export const FAVORIS_MAX = 5;

/**
 * Les couleurs qu'un joueur peut donner à son profil. Leurs valeurs sont dans css/styles.css (« Les couleurs
 * d'un profil ») ; la liste est aussi dans outils/comptes.sql (profils_teinte_connue). Un test compare les trois.
 */
export const TEINTES = [
  { id: 'orange', nom: 'Orange' },
  { id: 'bleu', nom: 'Bleu' },
  { id: 'violet', nom: 'Violet' },
  { id: 'rose', nom: 'Rose' },
  { id: 'rouge', nom: 'Rouge' },
  { id: 'vert', nom: 'Vert' },
  { id: 'turquoise', nom: 'Turquoise' },
  { id: 'or', nom: 'Or' },
];

/** La couleur d'un profil tant que son joueur n'en a pas choisi : celle du site. */
export const TEINTE_DE_DEPART = 'orange';

/**
 * Les deux images d'un profil : la taille à laquelle le site les réduit avant de les envoyer, et le poids
 * qu'elles ne doivent pas dépasser (le même que dans outils/comptes.sql, images_taille). Ce sont des JPEG.
 */
export const IMAGES = {
  photo: { largeur: 256, hauteur: 256, poids: 60000 },
  banniere: { largeur: 1200, hauteur: 400, poids: 200000 },
};

/** Jusqu'où on peut s'approcher d'une image en la cadrant. */
export const ZOOM_MAX = 3;

/** La forme de la clé d'une image, telle que le service la tire au sort : trente-deux signes. */
const FORME_D_UNE_CLE = /^[0-9a-f]{32}$/;

/** La forme de l'identifiant d'un jeu du site : « 2007-1 ». */
const FORME_D_UN_JEU = /^(19|20)[0-9]{2}-[1-9][0-9]{0,2}$/;

// ---------- Ce qu'est une présentation ----------

/** Le nombre de signes d'un texte, comme la base les compte (un émoji compte pour un). */
export function longueurDe(texte) {
  return Array.from(String(texte)).length;
}

const coupe = (texte, max) => Array.from(texte).slice(0, max).join('');
const sansSignesInvisibles = (texte) => texte.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

/** Un statut mis au propre : une seule ligne, sans blancs autour ni signes invisibles. */
export function statutNet(texte) {
  if (typeof texte !== 'string') return '';
  return sansSignesInvisibles(texte).replace(/\s+/g, ' ').trim();
}

/**
 * Une biographie mise au propre : sans blancs autour, sans signes invisibles, sans blancs en fin de ligne, et
 * jamais plus d'une ligne vide de suite. Ce n'est pas du HTML : le site l'écrit comme un texte.
 */
export function bioNette(texte) {
  if (typeof texte !== 'string') return '';
  return sansSignesInvisibles(texte.replace(/\r\n?/g, '\n'))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Ce qui ne va pas dans un statut et une biographie : { champ, texte }, « champ » valant 'statut' ou 'bio', ou
 * null si tout est bon. Les deux sont facultatifs.
 */
export function erreurDeLaPresentation(statut, bio) {
  if (longueurDe(statutNet(statut)) > STATUT_MAX) return { champ: 'statut', texte: `Ton statut fait ${STATUT_MAX} caractères au plus.` };
  if (longueurDe(bioNette(bio)) > BIO_MAX) return { champ: 'bio', texte: `Ta biographie fait ${BIO_MAX} caractères au plus.` };
  return null;
}

/** « 12 sur 60 caractères. » */
export function compteDeSignes(texte, max) {
  return `${longueurDe(texte)} sur ${max} caractères.`;
}

/** Une couleur de la liste, ou celle du site si « id » n'en est pas une. */
export function teinteConnue(id) {
  return TEINTES.some((teinte) => teinte.id === id) ? id : TEINTE_DE_DEPART;
}

/** La clé d'une image, si « valeur » en a la forme ; sinon une chaîne vide (pas d'image). */
export function cleDImage(valeur) {
  return typeof valeur === 'string' && FORME_D_UNE_CLE.test(valeur) ? valeur : '';
}

/** La première lettre d'un pseudo, en capitale : ce qu'on montre à la place d'une photo. */
export function initialeDe(pseudo) {
  const lettre = /[A-Za-z0-9]/.exec(String(pseudo || ''));
  return lettre ? lettre[0].toUpperCase() : '?';
}

// ---------- Ce que le service répond, relu ----------

/**
 * Relit la présentation d'un joueur, telle que le service la rend : la ligne de son profil pour lui-même, ou
 * ce que profil_visible rend pour les autres (voir outils/comptes.sql). Ne plante jamais : ce qui est
 * illisible est oublié, et une réponse d'avant la personnalisation donne une présentation vide.
 * { statut, bio, teinte, favoris, photo, banniere } : « favoris », les identifiants de ses jeux préférés, dans
 * l'ordre qu'il a choisi ; « photo » et « banniere », la clé de l'image, ou une chaîne vide.
 */
export function presentationLue(ligne) {
  const lu = estUnObjet(ligne) ? ligne : {};
  const favoris = [];
  for (const un of Array.isArray(lu.favoris) ? lu.favoris : []) {
    // Sa propre ligne donne des identifiants ; le profil d'un autre, des objets { jeu, note, texte, date }.
    const id = estUnObjet(un) ? un.jeu : un;
    if (typeof id === 'string' && FORME_D_UN_JEU.test(id) && !favoris.includes(id) && favoris.length < FAVORIS_MAX) favoris.push(id);
  }
  return {
    statut: coupe(statutNet(lu.statut), STATUT_MAX),
    bio: coupe(bioNette(lu.bio), BIO_MAX),
    teinte: teinteConnue(lu.teinte),
    favoris,
    photo: cleDImage(lu.photo),
    banniere: cleDImage(lu.banniere),
  };
}

/** Vrai si deux présentations relues disent la même chose. */
export function memePresentation(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---------- Chercher un jeu à ajouter aux préférés ----------

/**
 * Prépare la recherche dans tout le catalogue (les nommés puis la réserve de chaque année) : pour chaque jeu,
 * son titre et ce qu'on peut taper pour le trouver, sans accents ni majuscules. À faire une fois.
 */
export function indexDesJeux(catalogue) {
  const index = [];
  for (const annee of Object.keys(catalogue || {}).map(Number).filter(Number.isInteger).sort((a, b) => a - b)) {
    for (const jeu of Array.isArray(catalogue[annee]) ? catalogue[annee] : []) {
      const titre = normaliser(jeu.title);
      index.push({ jeu, annee, titre, tout: `${titre} ${normaliser(jeu.studio)} ${annee}`, rang: index.length });
    }
  }
  return index;
}

/**
 * Cherche des jeux : chaque mot tapé doit se trouver dans le titre, le studio ou l'année (« zelda wind »,
 * « valve 2007 »). D'abord le titre exact, puis les titres qui commencent par ce qu'on a tapé, puis ceux qui
 * le contiennent ; à égalité, les jeux les plus connus (« notoriete » : data/notoriete.json), puis l'ordre du
 * site. « sauf » : les identifiants à ne pas proposer (les jeux déjà choisis). Rend [{ jeu, annee }].
 */
export function chercherDesJeux(index, notoriete, texte, { limite = 6, sauf = [] } = {}) {
  const mots = normaliser(texte).split(/\s+/).filter(Boolean);
  // Une seule lettre trouverait presque tout le catalogue.
  if (mots.join('').length < 2) return [];
  const tape = mots.join(' ');
  const niveauDe = (jeu) => (estUnObjet(notoriete) && Number.isFinite(notoriete[jeu.id]) ? notoriete[jeu.id] : 0);
  return index
    .filter((ligne) => !sauf.includes(ligne.jeu.id) && mots.every((mot) => ligne.tout.includes(mot)))
    .map((ligne) => ({
      ligne,
      force: ligne.titre === tape ? 3 : ligne.titre.startsWith(tape) ? 2 : mots.every((mot) => ligne.titre.includes(mot)) ? 1 : 0,
      niveau: niveauDe(ligne.jeu),
    }))
    .sort((a, b) => b.force - a.force || b.niveau - a.niveau || a.ligne.rang - b.ligne.rang)
    .slice(0, limite)
    .map(({ ligne }) => ({ jeu: ligne.jeu, annee: ligne.annee }));
}

/** « Tu peux encore choisir 3 jeux. », « Tu as tes cinq jeux préférés. » */
export function phraseDesFavoris(nombre) {
  const reste = FAVORIS_MAX - nombre;
  if (reste <= 0) return 'Tu as tes cinq jeux préférés. Retires-en un pour en choisir un autre.';
  if (nombre === 0) return `Choisis jusqu'à ${FAVORIS_MAX} jeux.`;
  return reste > 1 ? `Tu peux encore choisir ${reste} jeux.` : 'Tu peux encore choisir 1 jeu.';
}

// ---------- Cadrer une image ----------

const borne = (valeur, mini, maxi) => Math.min(Math.max(valeur, mini), maxi);

/**
 * Le morceau d'une image qu'on garde pour lui donner la forme voulue : { x, y, largeur, hauteur }, en points
 * de l'image d'origine. « source » et « cible » : { largeur, hauteur }. « zoom » : 1 pour garder le plus grand
 * morceau possible, jusqu'à ZOOM_MAX pour s'approcher. « cx », « cy » : où est le morceau dans la place qui
 * reste, de 0 (tout à gauche, tout en haut) à 1 (tout à droite, tout en bas) ; 0,5 : au milieu.
 */
export function cadreDUneImage(source, cible, { zoom = 1, cx = 0.5, cy = 0.5 } = {}) {
  const forme = cible.largeur / cible.hauteur;
  const proche = borne(Number(zoom) || 1, 1, ZOOM_MAX);
  const largeur = Math.min(source.largeur, source.hauteur * forme) / proche;
  const hauteur = largeur / forme;
  const part = (valeur) => borne(Number.isFinite(valeur) ? valeur : 0.5, 0, 1);
  return { x: (source.largeur - largeur) * part(cx), y: (source.hauteur - hauteur) * part(cy), largeur, hauteur };
}

/**
 * Le cadrage après un glissement du doigt ou de la souris : « dx », « dy », le chemin parcouru à l'écran, et
 * « largeurAffichee », la largeur à laquelle le morceau gardé est montré. On tire l'image : elle suit le doigt.
 * Rend le nouveau réglage, { zoom, cx, cy }.
 */
export function cadrageDeplace(source, cible, reglage, dx, dy, largeurAffichee) {
  const cadre = cadreDUneImage(source, cible, reglage);
  const echelle = largeurAffichee > 0 ? cadre.largeur / largeurAffichee : 0; // points de l'image par point d'écran
  const [jeuX, jeuY] = [source.largeur - cadre.largeur, source.hauteur - cadre.hauteur];
  return {
    zoom: borne(Number(reglage.zoom) || 1, 1, ZOOM_MAX),
    cx: jeuX > 0.5 ? borne(cadre.x - dx * echelle, 0, jeuX) / jeuX : 0.5,
    cy: jeuY > 0.5 ? borne(cadre.y - dy * echelle, 0, jeuY) / jeuY : 0.5,
  };
}

/** « 1 200 » : un nombre écrit à la française. */
export const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, INSECABLE);
