// GOTY Club : la communauté (hors maquette). La logique pure : elle ne touche ni à la page, ni au réseau.
//
// La rubrique « Communauté » (js/ecran-communaute.js) : on y cherche un joueur en tapant le début de son pseudo, et
// on y lit les derniers avis de tout le monde. Et l'écran des boosters montre les dernières LR sorties d'un
// booster, avec le joueur qui l'a eue (js/ecran-cartes.js). C'est le service des comptes qui le sait (le point 13
// de outils/comptes.sql) : ce fichier relit ses réponses sans leur faire confiance. Depuis le 5 décembre 2026,
// tous les profils sont publics : on trouve tous les joueurs, sauf un profil caché à la main, et une LR d'un tel
// joueur se montre sans son pseudo.

import { erreurDuPseudo, pseudoNet } from './comptes.js';
import { dateEnFrancais } from './fiche.js';
import { cleDImage } from './presentation.js';

const INSECABLE = String.fromCharCode(160);
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/** Le nombre de joueurs que la recherche propose, au plus. */
export const JOUEURS_TROUVES_MAX = 8;

/** Le nombre de LR que le service rend, au plus. */
export const DERNIERES_LR_MAX = 30;

/**
 * Le début d'un pseudo, tel qu'on le cherche : sans les espaces autour. Une chaîne vide s'il ne peut être le début
 * d'aucun pseudo (une lettre accentuée, une espace au milieu, plus de 20 caractères) : on ne demande alors rien.
 */
export function debutDUnPseudo(texte) {
  const debut = String(texte === undefined || texte === null ? '' : texte).trim();
  return /^[A-Za-z0-9_-]{1,20}$/.test(debut) ? debut : '';
}

/** Relit les joueurs trouvés : [{ pseudo, photo }], huit au plus, chacun une fois. Un pseudo mal formé est oublié. */
export function joueursTrouves(donnees) {
  const vus = new Set();
  const joueurs = [];
  for (const ligne of Array.isArray(donnees) ? donnees : []) {
    const pseudo = estUnObjet(ligne) ? pseudoNet(ligne.pseudo) : '';
    if (erreurDuPseudo(pseudo) !== '' || vus.has(pseudo.toLowerCase())) continue;
    vus.add(pseudo.toLowerCase());
    joueurs.push({ pseudo, photo: cleDImage(ligne.photo) });
    if (joueurs.length >= JOUEURS_TROUVES_MAX) break;
  }
  return joueurs;
}

/** Ce que dit la recherche : combien de joueurs elle a trouvés, ou qu'elle n'en trouve aucun. */
export function phraseDeLaRecherche(debut, nombre) {
  if (debut === '') return '';
  if (nombre === 0) return `Aucun joueur n'a un pseudo qui commence par «${INSECABLE}${debut}${INSECABLE}».`;
  return nombre > 1 ? `${nombre} joueurs trouvés.` : '1 joueur trouvé.';
}

/**
 * Relit les dernières LR sorties d'un booster (voir dernieres_lr dans outils/comptes.sql) : [{ carte, pseudo,
 * photo, quand }], les plus récentes d'abord. « carte » est la carte de la série ; « pseudo » une chaîne vide pour
 * un joueur dont le profil a été caché à la main ; « quand » l'instant de la sortie, ramené à l'horloge de l'appareil
 * (« maintenant », en millisecondes) d'après l'heure que le service donne avec sa réponse. Une carte que cette page
 * ne connaît pas est oubliée.
 */
export function dernieresLRLues(serie, donnees, maintenant = 0) {
  if (!estUnObjet(donnees) || !Array.isArray(donnees.sorties)) return [];
  const heureDuService = Number(donnees.maintenant);
  const decalage = Number.isFinite(heureDuService) && heureDuService > 0 && maintenant > 0 ? maintenant - heureDuService : 0;
  const sorties = [];
  for (const ligne of donnees.sorties) {
    if (!estUnObjet(ligne) || typeof ligne.carte !== 'string') continue;
    const carte = serie.parId.get(ligne.carte);
    const instant = Number(ligne.quand);
    if (!carte || !Number.isFinite(instant) || instant <= 0) continue;
    const pseudo = pseudoNet(ligne.pseudo);
    const montre = pseudo !== '' && erreurDuPseudo(pseudo) === '';
    sorties.push({ carte, pseudo: montre ? pseudo : '', photo: montre ? cleDImage(ligne.photo) : '', quand: instant + decalage });
    if (sorties.length >= DERNIERES_LR_MAX) break;
  }
  return sorties;
}

/**
 * Depuis quand : « à l'instant », « il y a 5 min », « il y a 2 h », « il y a un jour », « il y a 3 jours », puis,
 * au-delà d'une semaine, la date (« le 3 décembre 2026 »). « instant » et « maintenant » en millisecondes.
 */
export function ilYA(instant, maintenant) {
  const minutes = Math.floor(Math.max(0, maintenant - instant) / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes}${INSECABLE}min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures}${INSECABLE}h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return 'il y a un jour';
  if (jours < 7) return `il y a ${jours}${INSECABLE}jours`;
  const date = dateEnFrancais(new Date(instant).toISOString().slice(0, 10));
  return date === '' ? '' : `le ${date}`;
}
