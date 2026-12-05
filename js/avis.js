// GOTY Club : les avis (hors maquette). La logique pure : elle ne touche ni à la page, ni au réseau.
//
// Un avis, c'est la note qu'un joueur donne à un jeu, de 1 à 5 étoiles, avec un texte s'il veut. Il en a un
// seul par jeu, qu'il peut changer ou effacer. Un avis est public : tout le monde peut le lire dans la fiche du
// jeu, avec le pseudo de son auteur ; et sur le profil du joueur, s'il le montre.
// Les avis sont gardés par le service des comptes (voir le point 9 de outils/comptes.sql). Ce fichier dit ce
// qu'est un bon avis, relit ce que le service rend sans lui faire confiance, et prépare ce que l'écran affiche
// (js/ecran-avis.js).

import { erreurDuPseudo, pseudoNet } from './comptes.js';
import { dateEnFrancais, jeuDuCatalogue } from './fiche.js';
import { FAVORIS_MAX, cleDImage } from './presentation.js';

const INSECABLE = String.fromCharCode(160);
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const enMilliers = (nombre) => String(nombre).replace(/\B(?=(\d{3})+$)/g, INSECABLE);

/** La meilleure note : cinq étoiles. La plus basse est une étoile. */
export const NOTE_MAX = 5;

/** La longueur d'un avis, au plus. La même que dans outils/comptes.sql (avis_texte_taille) et dans la page. */
export const TEXTE_MAX = 1000;

/** Le nombre de critiques que le service rend pour un jeu, au plus : les plus récentes. */
export const CRITIQUES_MAX = 50;

/** Le nombre d'avis que le service rend pour un joueur, au plus : les plus récents. */
export const AVIS_D_UN_JOUEUR_MAX = 100;

/** Dans une liste d'avis (un profil), un texte plus long que ça n'est montré qu'en partie, avec « Lire la suite ». */
export const LONGUEUR_D_UN_EXTRAIT = 280;

/** Et pas plus de lignes que ça. */
const LIGNES_D_UN_EXTRAIT = 5;

/** Le plus grand nombre d'avis qu'on accepte d'afficher pour un jeu : au-delà, la réponse n'est pas sérieuse. */
const NOMBRE_MAX = 100000000;

// ---------- Ce qu'est un avis ----------

/** Vrai si « note » est une note : un nombre entier d'étoiles, de 1 à 5. */
export function estUneNote(note) {
  return Number.isInteger(note) && note >= 1 && note <= NOTE_MAX;
}

/**
 * Le texte d'un avis, mis au propre : sans blancs autour, sans signes invisibles, sans blancs en fin de ligne,
 * et jamais plus d'une ligne vide de suite. Ce n'est pas du HTML, et ce n'en sera jamais : le site l'écrit
 * comme un texte.
 */
export function texteNet(texte) {
  if (typeof texte !== 'string') return '';
  return texte
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Ce qui manque à un avis avant de le publier : { champ, texte }, « champ » valant 'note' ou 'texte' ; ou null
 * s'il est bon. La note est obligatoire, le texte ne l'est pas.
 */
export function erreurDeLAvis(note, texte) {
  if (!estUneNote(note)) return { champ: 'note', texte: `Choisis ta note, de 1 à ${NOTE_MAX} étoiles.` };
  if (texteNet(texte).length > TEXTE_MAX) return { champ: 'texte', texte: `Ton avis fait ${enMilliers(TEXTE_MAX)} caractères au plus.` };
  return null;
}

// ---------- Ce que le service répond, relu ----------

/** Un nombre entier, de zéro à « max », ou null. */
function entier(valeur, max = NOMBRE_MAX) {
  return Number.isInteger(valeur) && valeur >= 0 && valeur <= max ? valeur : null;
}

/**
 * La note, le texte et le jour d'un avis, relus : { note, texte, date, jour }, ou null si la note n'en est pas
 * une. « jour » est le jour tel que le service l'écrit (« 2026-12-03 »), « date » le même en clair (« 3 décembre
 * 2026 »), ou des chaînes vides. Le service donne le jour sous le nom « date », ou l'instant sous « maj_le ».
 */
function avisLu(ligne) {
  if (!estUnObjet(ligne) || !estUneNote(ligne.note)) return null;
  const instant = typeof ligne.date === 'string' ? ligne.date : typeof ligne.maj_le === 'string' ? ligne.maj_le : '';
  const date = dateEnFrancais(instant.slice(0, 10));
  return { note: ligne.note, texte: texteNet(ligne.texte).slice(0, TEXTE_MAX), date, jour: date === '' ? '' : instant.slice(0, 10) };
}

/**
 * Relit ce que le service rend pour les avis d'un jeu (voir avis_d_un_jeu dans outils/comptes.sql). Ne plante
 * jamais : ce qui est illisible est oublié. « moi » : le pseudo de la personne connectée ici, ou une chaîne vide.
 * - nombre    : combien de joueurs ont noté ce jeu ;
 * - moyenne   : la moyenne de leurs notes, de 1 à 5, ou null si personne ne l'a noté ;
 * - critiques : combien d'avis ont un texte ;
 * - liste     : ces critiques, les plus récentes d'abord ([{ pseudo, profil, photo, aMoi, note, texte, date, jour }] ;
 *               « profil » : son auteur montre son profil ; « photo » : la clé de sa photo, ou une chaîne vide ;
 *               « aMoi » : c'est celle de la personne connectée) ;
 * - leMien    : l'avis de la personne connectée, { note, texte }, ou null.
 */
export function avisDUnJeuLus(reponse, moi = '') {
  const lu = estUnObjet(reponse) ? reponse : {};
  const leMien = avisLu(lu.le_mien);
  const liste = (Array.isArray(lu.avis) ? lu.avis : [])
    .map((ligne) => {
      const avis = avisLu(ligne);
      if (!avis || avis.texte === '') return null;
      const pseudo = pseudoNet(ligne.pseudo);
      if (erreurDuPseudo(pseudo) !== '') return null;
      return { pseudo, profil: ligne.profil === true, photo: cleDImage(ligne.photo), aMoi: moi !== '' && pseudo.toLowerCase() === String(moi).toLowerCase(), ...avis };
    })
    .filter(Boolean)
    .slice(0, CRITIQUES_MAX);
  // Les comptes du service font foi, tant qu'ils ne contredisent pas ce qu'on a sous les yeux.
  const critiques = Math.max(entier(lu.critiques) || 0, liste.length);
  const nombre = Math.max(entier(lu.nombre) || 0, critiques, leMien ? 1 : 0);
  const moyenne = nombre > 0 && typeof lu.moyenne === 'number' && lu.moyenne >= 1 && lu.moyenne <= NOTE_MAX ? lu.moyenne : null;
  return { nombre, moyenne, critiques, liste, leMien: leMien ? { note: leMien.note, texte: leMien.texte } : null };
}

/**
 * Relit une liste d'avis d'un même joueur, et y joint le jeu de chacun, pris dans le catalogue d'aujourd'hui :
 * [{ jeu, annee, note, texte, date, jour }]. Un avis sur un jeu que le site ne connaît pas est oublié, et un jeu
 * n'y est qu'une fois.
 */
function avisDuCatalogue(catalogue, lignes, max) {
  const vus = new Set();
  const liste = [];
  for (const ligne of Array.isArray(lignes) ? lignes : []) {
    const avis = avisLu(ligne);
    const trouve = avis && typeof ligne.jeu === 'string' ? jeuDuCatalogue(catalogue, ligne.jeu) : null;
    if (!trouve || vus.has(trouve.jeu.id)) continue;
    vus.add(trouve.jeu.id);
    liste.push({ jeu: trouve.jeu, annee: trouve.annee, ...avis });
    if (liste.length >= max) break;
  }
  return liste;
}

/**
 * Relit ce que le service rend pour les avis d'un joueur qui montre son profil (voir avis_d_un_joueur dans
 * outils/comptes.sql) : { nombre, liste }, les plus récents d'abord. « nombre » peut dépasser la longueur de
 * la liste : le service ne rend que les cent derniers. Rend null si la réponse n'est pas celle d'un joueur
 * (un pseudo inconnu, ou un joueur qui garde son profil pour lui).
 */
export function avisDUnJoueurLus(catalogue, reponse) {
  if (!estUnObjet(reponse)) return null;
  const liste = avisDuCatalogue(catalogue, reponse.avis, AVIS_D_UN_JOUEUR_MAX);
  // Au-delà de ce que la liste peut porter, c'est le service qui dit combien il y en a.
  const dits = entier(reponse.nombre) || 0;
  return { nombre: dits > AVIS_D_UN_JOUEUR_MAX ? dits : liste.length, liste };
}

/** Le nombre de derniers avis que le service rend, au plus (voir derniers_avis dans outils/comptes.sql). */
export const DERNIERS_AVIS_MAX = 50;

/**
 * Relit les derniers avis de tous les joueurs, tels que le service les rend (voir derniers_avis dans
 * outils/comptes.sql), et y joint le jeu de chacun, pris dans le catalogue d'aujourd'hui : [{ auteur, jeu, annee,
 * note, texte, date, jour }], les plus récents d'abord. « auteur » vaut { pseudo, profil, photo } : « profil » est
 * vrai s'il montre son profil (son pseudo y mène). Un avis sur un jeu que le site ne connaît pas est oublié.
 */
export function derniersAvisLus(catalogue, lignes) {
  const liste = [];
  for (const ligne of Array.isArray(lignes) ? lignes : []) {
    const avis = avisLu(ligne);
    const trouve = avis && typeof ligne.jeu === 'string' ? jeuDuCatalogue(catalogue, ligne.jeu) : null;
    const pseudo = estUnObjet(ligne) ? pseudoNet(ligne.pseudo) : '';
    if (!trouve || erreurDuPseudo(pseudo) !== '') continue;
    liste.push({ auteur: { pseudo, profil: ligne.profil === true, photo: cleDImage(ligne.photo) }, jeu: trouve.jeu, annee: trouve.annee, ...avis });
    if (liste.length >= DERNIERS_AVIS_MAX) break;
  }
  return liste;
}

/**
 * Relit les jeux préférés d'un joueur, tels que son profil les rend ([{ jeu, note, texte, date }], dans l'ordre
 * qu'il a choisi : voir profil_visible dans outils/comptes.sql), et y joint le jeu de chacun, pris dans le
 * catalogue d'aujourd'hui : [{ jeu, annee, note, texte, date, jour }]. Un jeu préféré sur lequel il n'a pas
 * donné d'avis a une note qui vaut null, et des textes vides. Un jeu que le site ne connaît pas est oublié.
 */
export function favorisLus(catalogue, lignes) {
  const vus = new Set();
  const liste = [];
  for (const ligne of Array.isArray(lignes) ? lignes : []) {
    const trouve = estUnObjet(ligne) && typeof ligne.jeu === 'string' ? jeuDuCatalogue(catalogue, ligne.jeu) : null;
    if (!trouve || vus.has(trouve.jeu.id)) continue;
    vus.add(trouve.jeu.id);
    liste.push({ jeu: trouve.jeu, annee: trouve.annee, ...(avisLu(ligne) || { note: null, texte: '', date: '', jour: '' }) });
    if (liste.length >= FAVORIS_MAX) break;
  }
  return liste;
}

/**
 * Relit les avis de la personne connectée, tels que la table les rend ([{ jeu, note, texte, maj_le }], les plus
 * récents d'abord : c'est le site qui le demande ainsi) : { nombre, liste }, dans le même ordre.
 */
export function mesAvisLus(catalogue, lignes) {
  const liste = avisDuCatalogue(catalogue, lignes, Infinity);
  return { nombre: liste.length, liste };
}

// ---------- Ce que l'écran affiche ----------

/** « 4,3 » : une moyenne, avec une décimale et une virgule. */
export function moyenneEnClair(moyenne) {
  return (Math.round(moyenne * 10) / 10).toFixed(1).replace('.', ',');
}

/** « 4,3 sur 5 », pour une moyenne ; « 4 sur 5 », pour une note. */
export function noteEnClair(note) {
  return `${Number.isInteger(note) ? note : moyenneEnClair(note)} sur ${NOTE_MAX}`;
}

/** « 1 étoile », « 4 étoiles ». */
export function etoilesEnClair(note) {
  return `${note} ${note > 1 ? 'étoiles' : 'étoile'}`;
}

/** La part des cinq étoiles qu'une note remplit, en pour cent : 4,3 remplit 86 % de la rangée. */
export function partDesEtoiles(note) {
  const bornee = Math.min(NOTE_MAX, Math.max(0, Number(note) || 0));
  return Math.round((bornee / NOTE_MAX) * 1000) / 10;
}

/** « 12 avis », « 1 avis ». (Le mot ne change pas au pluriel.) */
export function nombreDAvis(nombre) {
  return `${enMilliers(nombre)} avis`;
}

/**
 * Ce que le bouton des critiques dit : « Voir la critique », « Voir les 3 critiques », ou « Masquer les
 * critiques » quand elles sont affichées. Une chaîne vide s'il n'y en a aucune.
 */
export function libelleDesCritiques(nombre, ouvertes = false) {
  if (nombre <= 0) return '';
  if (ouvertes) return nombre > 1 ? 'Masquer les critiques' : 'Masquer la critique';
  return nombre > 1 ? `Voir les ${enMilliers(nombre)} critiques` : 'Voir la critique';
}

/**
 * La phrase posée au-dessus des avis d'un joueur, sur son profil : combien il en a donné. « montres » : combien
 * la liste en porte (le service ne rend que les plus récents).
 */
export function phraseDesAvisDUnJoueur(nombre, montres = nombre) {
  const geste = nombre > 1 ? 'Clique sur un jeu pour ouvrir sa fiche.' : 'Clique sur le jeu pour ouvrir sa fiche.';
  if (nombre > montres) return `Ses ${enMilliers(montres)} avis les plus récents, sur ${enMilliers(nombre)}. ${geste}`;
  return nombre > 1 ? `${enMilliers(nombre)} avis, du plus récent au plus ancien. ${geste}` : `1 avis. ${geste}`;
}

/**
 * La phrase posée au-dessus de ses propres avis, dans « Mon profil ». Elle rappelle qu'un avis est public, même
 * quand le profil ne l'est pas ; sans avis, elle dit où en donner un.
 */
export function phraseDeMesAvis(nombre) {
  if (nombre <= 0) return `Tu n'as pas encore donné d'avis. Pour noter un jeu, ouvre sa fiche avec le bouton «${INSECABLE}Résumé${INSECABLE}», sur sa jaquette.`;
  const debut = `Tu as donné ${enMilliers(nombre)} avis.`;
  return nombre > 1
    ? `${debut} Ils sont publics${INSECABLE}: chacun se lit dans la fiche de son jeu. Clique sur un jeu pour changer ton avis, ou l'effacer.`
    : `${debut} Il est public${INSECABLE}: il se lit dans la fiche du jeu. Clique sur le jeu pour le changer, ou l'effacer.`;
}

/**
 * Le début d'un texte, pour une liste : { texte, coupe }. Un texte court est rendu tel quel. Un texte long est
 * coupé à la fin d'un mot, avant « longueur » signes et cinq lignes, et finit par « … ».
 */
export function extraitDe(texte, longueur = LONGUEUR_D_UN_EXTRAIT) {
  const complet = typeof texte === 'string' ? texte : '';
  const lignes = complet.split('\n');
  if (complet.length <= longueur && lignes.length <= LIGNES_D_UN_EXTRAIT) return { texte: complet, coupe: false };
  let debut = lignes.slice(0, LIGNES_D_UN_EXTRAIT).join('\n');
  if (debut.length > longueur) {
    debut = debut.slice(0, longueur);
    // On revient à la fin du dernier mot entier, sauf si le texte est d'un seul tenant.
    const blanc = Math.max(debut.lastIndexOf(' '), debut.lastIndexOf('\n'));
    if (blanc > longueur / 2) debut = debut.slice(0, blanc);
  }
  return { texte: `${debut.replace(/[\s,;:.!?…«(-]+$/u, '')}…`, coupe: true };
}
