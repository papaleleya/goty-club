// GOTY Club : les échanges de cartes (hors maquette). La logique pure : elle ne touche ni à la page, ni au réseau.
//
// Depuis le 5 décembre 2026, deux joueurs peuvent échanger des cartes, une contre une, de la même rareté, avec leurs
// doubles. Le site cherche les échanges « tout prêts » (un de tes doubles qui lui manque, contre un de ses doubles
// qui te manque), on propose, l'autre accepte ou refuse, et c'est le service des comptes qui fait l'échange (le
// point 17 de outils/comptes.sql). Ce fichier relit ce que le service rend sans lui faire confiance, et dit ce que
// l'écran écrit (js/ecran-echanges.js).

import { erreurDuPseudo, pseudoNet } from './comptes.js';
import { cleDImage } from './presentation.js';

/** Trois échanges par joueur en 24 heures, au plus (le même nombre que la base). */
export const ECHANGES_PAR_JOUR = 3;

/** Dix propositions envoyées qui attendent leur réponse, au plus (le même nombre que la base). */
export const PROPOSITIONS_MAX = 10;

/** Vingt échanges possibles, au plus : un par joueur (le même nombre que la base). */
export const POSSIBLES_MAX = 20;

const INSECABLE = String.fromCharCode(160);
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);
const estUneCarte = (id) => typeof id === 'string' && /^\d{4}-\d{1,4}$/.test(id);
const EN_LETTRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const enLettres = (nombre) => EN_LETTRES[nombre] || String(nombre);

/**
 * Un échange relu : { pseudo, photo, profil, ami, donne, recoit } (« donne » : ce que la personne donne ;
 * « recoit » : ce qu'elle reçoit ; « profil » : faux si le profil de l'autre joueur ne se voit plus), ou null. « connues » : les cartes du site (voir creerLaSerie dans js/cartes.js), pour oublier
 * une carte qu'il ne connaît pas, ou deux cartes de raretés différentes.
 */
function echangeLu(ligne, connues) {
  if (!estUnObjet(ligne)) return null;
  const pseudo = pseudoNet(ligne.pseudo);
  if (erreurDuPseudo(pseudo) !== '' || !estUneCarte(ligne.donne) || !estUneCarte(ligne.recoit) || ligne.donne === ligne.recoit) return null;
  if (connues) {
    const donnee = connues.get(ligne.donne);
    const recue = connues.get(ligne.recoit);
    if (!donnee || !recue || donnee.rarete !== recue.rarete) return null;
  }
  return { pseudo, photo: cleDImage(ligne.photo), profil: ligne.profil !== false, ami: ligne.ami === true, donne: ligne.donne, recoit: ligne.recoit };
}

/** Relit ce que rend echanges_possibles : un échange par joueur, vingt au plus. Une réponse illisible : une liste vide. */
export function echangesPossiblesLus(donnees, connues = null) {
  const vus = new Set();
  const lus = [];
  for (const ligne of Array.isArray(donnees) ? donnees : []) {
    const lu = echangeLu(ligne, connues);
    if (!lu || vus.has(lu.pseudo.toLowerCase())) continue;
    vus.add(lu.pseudo.toLowerCase());
    lus.push(lu);
    if (lus.length >= POSSIBLES_MAX) break;
  }
  return lus;
}

/**
 * Relit ce que rend mes_echanges : { recues, envoyees, faits, limite }. Chaque proposition a son numéro (« id »)
 * et son instant (« quand », en millisecondes) en plus. Null si la réponse est illisible.
 */
export function mesEchangesLus(donnees, connues = null) {
  if (!estUnObjet(donnees)) return null;
  const liste = (valeur) => {
    const numeros = new Set();
    const lus = [];
    for (const ligne of Array.isArray(valeur) ? valeur : []) {
      const lu = echangeLu(ligne, connues);
      if (!lu || !Number.isSafeInteger(ligne.id) || ligne.id <= 0 || numeros.has(ligne.id)) continue;
      numeros.add(ligne.id);
      lus.push({ id: ligne.id, ...lu, quand: Number.isSafeInteger(ligne.quand) && ligne.quand > 0 ? ligne.quand : 0 });
    }
    return lus;
  };
  return {
    recues: liste(donnees.recues),
    envoyees: liste(donnees.envoyees),
    faits: Number.isSafeInteger(donnees.faits) && donnees.faits >= 0 ? donnees.faits : 0,
    limite: Number.isSafeInteger(donnees.limite) && donnees.limite > 0 ? donnees.limite : ECHANGES_PAR_JOUR,
  };
}

const ETATS = ['envoyee', 'faite', 'refusee', 'aucune'];
const REFUS = ['introuvable', 'soi-meme', 'cartes', 'deja', 'trop-de-propositions', 'perimee', 'limite', 'limite-autre'];

/** Relit la réponse à un geste (proposer, accepter, refuser, annuler) : { etat, refus }, ou null. */
export function reponseDEchangeLue(donnees) {
  if (!estUnObjet(donnees) || !ETATS.includes(donnees.etat)) return null;
  return { etat: donnees.etat, refus: REFUS.includes(donnees.refus) ? donnees.refus : null };
}

/**
 * Pourquoi un geste n'a rien changé, en clair. « geste » : 'proposer', 'accepter', 'refuser' ou 'annuler' (un
 * joueur introuvable ou une proposition qui n'existe plus ne se disent pas pareil).
 */
export function messageDUnRefus(refus, geste = 'proposer') {
  switch (refus) {
    case 'introuvable':
      return geste === 'proposer' ? 'Ce joueur est introuvable.' : "Cette proposition n'existe plus.";
    case 'soi-meme':
      return 'Tu ne peux pas échanger avec toi-même.';
    case 'cartes':
      return "Cet échange n'est plus possible : vos cartes ont changé.";
    case 'deja':
      return 'Une proposition attend déjà sa réponse entre vous.';
    case 'trop-de-propositions':
      return `Tu as déjà ${enLettres(PROPOSITIONS_MAX)} propositions qui attendent leur réponse. Annules-en une, ou attends qu'on te réponde.`;
    case 'perimee':
      return "Cet échange n'est plus possible : l'un de vous n'a plus sa carte en double, ou a déjà l'autre.";
    case 'limite':
      return `Tu as déjà fait tes ${enLettres(ECHANGES_PAR_JOUR)} échanges de ces dernières 24 heures. Réessaie un peu plus tard.`;
    case 'limite-autre':
      return `Ce joueur a déjà fait ses ${enLettres(ECHANGES_PAR_JOUR)} échanges de ces dernières 24 heures. Réessaie un peu plus tard.`;
    default:
      return '';
  }
}

/** Ce qu'on dit après un geste réussi. « titre » : le titre de la carte reçue, pour un échange fait. */
export function messageDUnGeste(etat, { pseudo = '', titre = '' } = {}) {
  if (etat === 'faite') return titre ? `Échange fait : «${INSECABLE}${titre}${INSECABLE}» est dans ta collection.` : 'Échange fait.';
  if (etat === 'envoyee') return pseudo ? `Proposition envoyée à ${pseudo}.` : 'Proposition envoyée.';
  if (etat === 'refusee') return 'Proposition refusée.';
  return 'Proposition retirée.';
}

/** Les échanges faits ces dernières 24 heures, en clair ; rien tant qu'il n'y en a pas. */
export function phraseDesFaits({ faits, limite }) {
  if (!faits) return '';
  if (faits >= limite) return `Tu as fait tes ${enLettres(limite)} échanges de ces dernières 24 heures : les prochains attendront un peu.`;
  return `Tu as fait ${faits} ${faits > 1 ? 'échanges' : 'échange'} ces dernières 24 heures, sur ${enLettres(limite)} au plus.`;
}

/** Ce qu'on dit d'une proposition envoyée qui attend sa réponse. */
export const phraseDUneAttente = (pseudo) => `Proposé. ${pseudo} doit l'accepter.`;

/**
 * La liste « Les échanges possibles » : les échanges possibles (« sorte » : 'possible') et ses propositions qui
 * attendent leur réponse ('envoyee'), un seul par joueur (sa proposition passe avant), dans l'ordre du service :
 * ses amis d'abord, puis les plus belles raretés, puis les pseudos, signe par signe. Une proposition reste ainsi à
 * sa place quand on la fait, ou qu'on l'annule. « rareteDe » : la rareté d'une carte, d'après son identifiant.
 */
export function listeDesEchanges(possibles, envoyees, rareteDe) {
  const proposes = new Set(envoyees.map((ligne) => ligne.pseudo.toLowerCase()));
  const lignes = [
    ...envoyees.map((ligne) => ({ ...ligne, sorte: 'envoyee' })),
    ...possibles.filter((ligne) => !proposes.has(ligne.pseudo.toLowerCase())).map((ligne) => ({ ...ligne, sorte: 'possible' })),
  ];
  const signes = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return lignes.sort((a, b) => Number(b.ami) - Number(a.ami) || rareteDe(b.recoit) - rareteDe(a.recoit) || signes(a.pseudo, b.pseudo));
}

/** Ce que dit la liste des échanges possibles quand elle est vide. */
export const AUCUN_ECHANGE = "Aucun échange possible pour l'instant. Il en viendra avec tes prochains doubles, et ceux des autres joueurs.";
