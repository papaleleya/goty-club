// GOTY Club : les amis (hors maquette). La logique pure : elle ne touche ni à la page, ni au réseau.
//
// Depuis le 5 décembre 2026, un joueur peut en demander un autre en ami ; l'autre accepte ou refuse, et les amis de
// chacun se lisent sur son profil (js/ecran-joueur.js). C'est le service des comptes qui garde les amitiés (le point
// 14 de outils/comptes.sql) : ce fichier relit ses réponses sans leur faire confiance, et dit ce que l'écran écrit.

import { erreurDuPseudo, pseudoNet } from './comptes.js';
import { cleDImage } from './presentation.js';

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/** Les bornes du service (voir ajouter_un_ami dans outils/comptes.sql) : un test les compare à ce fichier SQL. */
export const AMIS_MAX = 500;
export const DEMANDES_MAX = 50;

/** Le nombre d'amis qu'un profil montre d'abord ; un bouton montre les autres. */
export const AMIS_MONTRES = 12;

/** Ce qu'il peut y avoir entre la personne connectée et un joueur, vu de son côté. */
export const RELATIONS = ['amis', 'envoyee', 'recue', 'aucune'];

/** Pourquoi le service n'a rien changé (voir ajouter_un_ami dans outils/comptes.sql). */
export const REFUS_DES_AMIS = ['introuvable', 'soi-meme', 'attendre', 'trop-de-demandes', 'trop-d-amis', 'complet'];

/** Ce qu'on dit quand le service refuse une demande d'ami. */
export const MESSAGES_DES_AMIS = {
  introuvable: 'Ce joueur est introuvable.',
  'soi-meme': 'C\'est ton propre profil.',
  attendre: 'Tu ne peux pas lui renvoyer de demande pour l\'instant.',
  'trop-de-demandes': `Tu as déjà ${DEMANDES_MAX} demandes qui attendent leur réponse. Annules-en une, ou attends qu'on te réponde.`,
  'trop-d-amis': `Tu as déjà ${AMIS_MAX} amis : retires-en un d'abord.`,
  complet: `Ce joueur a déjà ${AMIS_MAX} amis.`,
};

/**
 * Une liste de joueurs relue : chacun une fois, son pseudo bien formé, la clé de sa photo, si son profil se voit
 * (« profil »), et son instant (lu dans la rubrique « cle », en millisecondes ; 0 s'il manque).
 */
function joueursLus(lignes, cle) {
  const vus = new Set();
  const joueurs = [];
  for (const ligne of Array.isArray(lignes) ? lignes : []) {
    const pseudo = estUnObjet(ligne) ? pseudoNet(ligne.pseudo) : '';
    if (erreurDuPseudo(pseudo) !== '' || vus.has(pseudo.toLowerCase())) continue;
    vus.add(pseudo.toLowerCase());
    const instant = Number(ligne[cle]);
    joueurs.push({ pseudo, photo: cleDImage(ligne.photo), profil: ligne.profil !== false, instant: Number.isFinite(instant) && instant > 0 ? instant : 0 });
    if (joueurs.length >= AMIS_MAX) break;
  }
  return joueurs;
}

/**
 * Relit ce que mes_amis rend : { amis, recues, envoyees }, trois listes de { pseudo, photo, profil, instant } :
 * ses amis, dans l'ordre alphabétique ; les demandes qu'on lui a envoyées, et les siennes, les plus récentes
 * d'abord. Une réponse illisible donne trois listes vides.
 */
export function mesAmisLus(donnees) {
  const lu = estUnObjet(donnees) ? donnees : {};
  return { amis: joueursLus(lu.amis, 'depuis'), recues: joueursLus(lu.recues, 'quand'), envoyees: joueursLus(lu.envoyees, 'quand') };
}

/** Relit ce que amis_d_un_joueur rend : [{ pseudo, photo }], ou null si son profil ne se voit pas. */
export function amisDUnJoueurLus(donnees) {
  if (!estUnObjet(donnees)) return null;
  return joueursLus(donnees.amis, 'depuis').map(({ pseudo, photo }) => ({ pseudo, photo }));
}

/** Relit une réponse à une demande (ajouter_un_ami, retirer_un_ami) : { etat, refus } (« refus » : une chaîne vide si rien n'est refusé), ou null. */
export function reponseDAmiLue(donnees) {
  if (!estUnObjet(donnees) || !RELATIONS.includes(donnees.etat)) return null;
  return { etat: donnees.etat, refus: REFUS_DES_AMIS.includes(donnees.refus) ? donnees.refus : '' };
}

/** Ce qu'il y a entre la personne connectée et ce joueur, d'après ses amis relus (voir mesAmisLus). */
export function relationAvec(mesAmis, pseudo) {
  if (!mesAmis) return 'aucune';
  const cherche = String(pseudo || '').toLowerCase();
  const dans = (liste) => liste.some((joueur) => joueur.pseudo.toLowerCase() === cherche);
  if (dans(mesAmis.amis)) return 'amis';
  if (dans(mesAmis.envoyees)) return 'envoyee';
  if (dans(mesAmis.recues)) return 'recue';
  return 'aucune';
}

/** « 12 amis », « 1 ami ». */
export function nombreDAmis(nombre) {
  return nombre > 1 ? `${nombre} amis` : `${nombre} ami`;
}

/**
 * Ce que dit le bloc des amis d'un profil, sous son titre : combien il en a, ou, sur son propre profil sans ami,
 * comment s'en faire.
 */
export function phraseDesAmis(nombre, leMien) {
  if (nombre === 0) return leMien ? 'Tu n\'as pas encore d\'amis. Trouve des joueurs dans la Communauté, puis demande-les en ami depuis leur profil.' : '';
  return leMien ? `Tu as ${nombreDAmis(nombre)}. Clique sur un ami pour voir son profil.` : `${nombreDAmis(nombre)}. Clique sur un ami pour voir son profil.`;
}

/** Ce que dit le bloc des demandes d'amis, sur son propre profil : combien on lui en a envoyé, combien des siennes attendent. */
export function phraseDesDemandes(recues, envoyees) {
  const phrases = [];
  if (recues > 0) phrases.push(recues > 1 ? `${recues} joueurs t'ont demandé en ami.` : 'Un joueur t\'a demandé en ami.');
  if (envoyees > 0) phrases.push(envoyees > 1 ? `${envoyees} demandes que tu as envoyées attendent leur réponse.` : 'Une demande que tu as envoyée attend sa réponse.');
  return phrases.join(' ');
}

/**
 * Ce que dit le bloc « ami » du profil d'un autre joueur, d'après ce qu'il y a entre eux : la phrase, et ses deux
 * boutons (une chaîne vide : pas de bouton). « confirmer » : on vient de demander à retirer un ami, et on attend
 * qu'elle le confirme.
 */
export function gestesDAmi(relation, pseudo, { connecte = true, confirmer = false } = {}) {
  if (!connecte) return { phrase: 'Il faut un compte pour ajouter un ami.', agir: 'Créer un compte', second: 'Se connecter' };
  if (relation === 'amis' && confirmer) return { phrase: `Retirer ${pseudo} de tes amis ?`, agir: 'Oui, retirer', second: 'Non' };
  if (relation === 'amis') return { phrase: `${pseudo} et toi êtes amis.`, agir: '', second: 'Retirer de mes amis' };
  if (relation === 'envoyee') return { phrase: 'Ta demande d\'ami attend sa réponse.', agir: '', second: 'Annuler la demande' };
  if (relation === 'recue') return { phrase: `${pseudo} t'a demandé en ami.`, agir: 'Accepter', second: 'Refuser' };
  return { phrase: '', agir: 'Demander en ami', second: '' };
}
