// GOTY Club : le profil d'un joueur, tel que les autres le voient (hors maquette). La logique pure : elle ne
// touche ni à la page, ni au réseau.
//
// Un profil n'est montré aux autres que si son joueur l'a décidé, dans « Mon profil public ». Il a alors une adresse,
// « #joueur-Leya », que le joueur donne à qui il veut. Ce qu'un profil montre est préparé par le service qui
// garde les comptes (voir profil_visible dans outils/comptes.sql) : le pseudo, le mois de l'inscription, les
// GOTY élus, les vainqueurs des tournois, les jeux qui gagnent le plus de duels. Rien d'autre n'en sort.
// Ce fichier relit cette réponse comme le site relit une sauvegarde, sans lui faire confiance, et en tire ce
// que l'écran affiche (js/ecran-joueur.js).

import { CARTES_DU_PROFIL, RARETES } from './cartes.js';
import { erreurDuPseudo, pseudoNet } from './comptes.js';
import { anneesDe, compter, depuisSauvegarde, gotyDe, normaliser } from './logique.js';
import { classementDesJeux, nombreDeDuels, tournoisDuProfil } from './profil.js';
import { depuisSauvegardeDuGoat, goatDeLaListe, nomDeLEdition } from './tournoi.js';

const INSECABLE = String.fromCharCode(160);
const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/** Le nombre de jeux préférés montrés en petites jaquettes, sur la carte du joueur. */
export const PREFERES_SUR_LA_CARTE = 4;

/** Le nombre de jeux préférés montrés en lignes, dans leur bloc : un « top 5 », pour que sa liste ne soit pas trop loin. */
export const PREFERES_DU_BLOC = 5;

/** À partir de ce nombre d'années en commun, on ne les écrit plus une par une : on dit combien, et entre quelles années. */
export const ANNEES_DITES_UNE_PAR_UNE = 8;

/** Le plus grand nombre de duels qu'on accepte d'afficher : au-delà, la réponse n'est pas sérieuse. */
const DUELS_MAX = 100000000;

// ---------- L'adresse d'un profil ----------

/** Ce qu'il y a devant le pseudo, dans l'adresse d'un profil : « #joueur-Leya ». */
const DEBUT_DE_L_ADRESSE = 'joueur-';

/** L'adresse du profil d'un joueur dans le site : « #joueur-Leya ». */
export function adresseDuJoueur(pseudo) {
  return `#${DEBUT_DE_L_ADRESSE}${pseudoNet(pseudo)}`;
}

/**
 * Le pseudo qu'on lit dans une adresse du site (« texte » : ce qui suit le dièse). Une chaîne vide si ce n'est
 * pas l'adresse d'un profil, ou si le pseudo n'a pas la forme d'un pseudo.
 */
export function joueurDeLAdresse(texte) {
  if (typeof texte !== 'string' || !texte.startsWith(DEBUT_DE_L_ADRESSE)) return '';
  const pseudo = texte.slice(DEBUT_DE_L_ADRESSE.length);
  return erreurDuPseudo(pseudo) === '' && pseudo === pseudoNet(pseudo) ? pseudo : '';
}

/**
 * Le lien qu'un joueur donne pour montrer son profil. « page » : l'adresse du site sans rien après (l'origine
 * et le chemin, « https://papaleleya.github.io/goty-club/ »).
 */
export function lienDuProfil(page, pseudo) {
  return `${page}${adresseDuJoueur(pseudo)}`;
}

/** Vrai si ces deux pseudos désignent le même joueur : les majuscules ne comptent pas. */
export function memeJoueur(a, b) {
  const [premier, second] = [pseudoNet(a), pseudoNet(b)];
  return premier !== '' && premier.toLowerCase() === second.toLowerCase();
}

/**
 * « de Mika », « d'Alex » : le pseudo d'un joueur, précédé de « de ». L'élision se fait devant a, e, i, o et u
 * seulement : devant un h ou un y, on ne sait pas (« d'Hugo », mais « de Yoshi »), et « de » ne choque jamais.
 */
export function deQui(pseudo) {
  return /^[aeiou]/i.test(pseudo) ? `d'${pseudo}` : `de ${pseudo}`;
}

// ---------- Ce que le service répond, relu ----------

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 2026-12 » → « décembre 2026 ». Une chaîne vide si ce n'est pas un mois. */
export function moisEnClair(texte) {
  const lu = typeof texte === 'string' ? /^(\d{4})-(\d{2})$/.exec(texte) : null;
  if (!lu) return '';
  const mois = Number(lu[2]);
  return mois >= 1 && mois <= 12 ? `${MOIS[mois - 1]} ${lu[1]}` : '';
}

/**
 * Relit ce que le service rend pour un profil (voir profil_visible dans outils/comptes.sql) et le remet d'aplomb
 * avec les nommés d'aujourd'hui. Ne plante jamais : ce qui est illisible est oublié. Rend null si la réponse
 * n'est pas un profil.
 * - pseudo : tel que le joueur l'a écrit ;
 * - depuis : le mois de son inscription, « décembre 2026 », ou une chaîne vide ;
 * - liste  : ses GOTY, comme le site garde une liste (voir js/logique.js) ;
 * - goat   : ses vainqueurs de tournois et le haut de son carnet de duels, comme le site garde un tournoi
 *            (voir js/tournoi.js). Ni tournoi en cours, ni historique : le service ne les donne pas ;
 * - duels  : le nombre de duels qu'il a joués.
 */
export function profilLu(nommes, reponse) {
  if (!estUnObjet(reponse)) return null;
  const pseudo = pseudoNet(reponse.pseudo);
  if (erreurDuPseudo(pseudo) !== '') return null;
  const liste = depuisSauvegarde(nommes, estUnObjet(reponse.liste) ? { choix: reponse.liste.choix } : null);
  const goat = depuisSauvegardeDuGoat({ version: reponse.version, sacres: reponse.sacres, carnet: reponse.carnet });
  // Le carnet reçu n'a que ses premières lignes : le vrai nombre de duels, c'est le service qui le donne.
  const dits = Number.isInteger(reponse.duels) && reponse.duels >= 0 && reponse.duels <= DUELS_MAX ? reponse.duels : 0;
  return { pseudo, depuis: moisEnClair(reponse.depuis), liste, goat, duels: Math.max(dits, nombreDeDuels(goat.carnet)) };
}

// ---------- Ce que l'écran affiche ----------

/** « 1 tournoi », « 7 tournois ». Zéro s'accorde au singulier, comme partout sur le site. */
const accorde = (nombre, un, plusieurs) => (nombre > 1 ? plusieurs : un);

/**
 * Les trois chiffres de la carte du joueur : [{ nombre, nom }], ses GOTY élus, ses tournois terminés, ses
 * duels joués.
 */
export function chiffresDuJoueur(nommes, profil) {
  const goty = compter(nommes, profil.liste);
  const tournois = tournoisDuProfil(profil.goat).total;
  return [
    { nombre: goty, nom: 'GOTY' },
    { nombre: tournois, nom: accorde(tournois, 'tournoi', 'tournois') },
    { nombre: profil.duels, nom: accorde(profil.duels, 'duel', 'duels') },
  ];
}

/**
 * Le jeu montré en grand sur la carte du joueur : son GOAT. D'abord celui de sa liste (le vainqueur du tournoi
 * de ses GOTY, tant qu'il est encore l'un de ses GOTY), sinon celui de son dernier grand tournoi, sinon celui
 * d'un tournoi par catégorie, et à défaut le vainqueur du tournoi de sa liste même s'il n'est plus l'un de ses
 * GOTY (le tournoi a bien eu lieu). null s'il n'a terminé aucun tournoi.
 */
export function goatDuJoueur(nommes, profil) {
  const deSaListe = goatDeLaListe(nommes, profil.liste, profil.goat);
  if (deSaListe) return deSaListe;
  const sortes = tournoisDuProfil(profil.goat).sortes;
  const choisie = sortes.find((sorte) => sorte.sorte === 'nommes') || sortes.find((sorte) => sorte.sorte === 'categorie') || sortes[0];
  return choisie ? choisie.goat : null;
}

/**
 * Ses jeux préférés : ceux qui ont gagné le plus de duels dans ses tournois, les premiers d'abord
 * ([{ id, annee, title, studio, gagnes, perdus }], voir classementDesJeux dans js/profil.js).
 */
export function jeuxPreferes(profil, limite = PREFERES_DU_BLOC) {
  return classementDesJeux(profil.goat.carnet, limite);
}

/**
 * Ses vainqueurs de tournois : une ligne par sorte de tournoi terminé, dans l'ordre du hall (le grand tournoi,
 * celui de ses GOTY, puis les catégories), avec le vainqueur de la dernière édition.
 * [{ nom, jeu, details }] : « Le grand tournoi », le jeu, « Deuxième édition · élu parmi 64 jeux ».
 */
export function vainqueursDuJoueur(profil) {
  return tournoisDuProfil(profil.goat).sortes.map((sorte) => {
    const jeu = sorte.goat;
    const parmi = sorte.sorte === 'liste' ? `élu parmi ses ${jeu.parmi} GOTY` : `élu parmi ${jeu.parmi} jeux${jeu.auHasard ? ' tirés au sort' : ''}`;
    return {
      nom: sorte.sorte === 'liste' ? 'Le tournoi de ses GOTY' : sorte.nom,
      jeu,
      details: `${nomDeLEdition(sorte.editions)} · ${parmi}`,
    };
  });
}

/**
 * Sa liste de GOTY, rangée par époque : [{ decennie, jeux }], la décennie la plus récente d'abord, et dans
 * chacune l'année la plus récente d'abord. Un jeu : { annee, id, title, studio, custom } (« custom » : ajouté à
 * la main, il n'a pas de jaquette). Une décennie sans GOTY n'y est pas.
 */
export function gotyParDecennie(nommes, liste) {
  const groupes = new Map();
  for (const annee of anneesDe(nommes)) {
    const jeu = gotyDe(nommes, liste, annee);
    if (!jeu) continue;
    const decennie = Math.floor(annee / 10) * 10;
    if (!groupes.has(decennie)) groupes.set(decennie, []);
    groupes.get(decennie).unshift({ annee, ...jeu });
  }
  return Array.from(groupes, ([decennie, jeux]) => ({ decennie, jeux })).sort((a, b) => b.decennie - a.decennie);
}

// ---------- « Toi et lui » : ce que deux listes ont en commun ----------

/**
 * Les années où deux listes ont élu le même jeu, dans l'ordre. Deux jeux sont le même s'ils portent le même
 * titre la même année (sans tenir compte des accents ni des majuscules) : un jeu ajouté à la main par l'un
 * et élu parmi les nommés par l'autre comptent pour un.
 */
export function anneesEnCommun(nommes, laMienne, laSienne) {
  return anneesDe(nommes).filter((annee) => {
    const [mien, sien] = [gotyDe(nommes, laMienne, annee), gotyDe(nommes, laSienne, annee)];
    return Boolean(mien && sien) && normaliser(mien.title) === normaliser(sien.title);
  });
}

/** « 1998, 2004 et 2008 ». */
function enumeration(mots) {
  if (mots.length <= 1) return mots.join('');
  return `${mots.slice(0, -1).join(', ')} et ${mots[mots.length - 1]}`;
}

/**
 * Ce qu'on dit à quelqu'un qui regarde le profil d'un autre, d'après les années en commun : { titre, detail }.
 * « Toi et Mika : 7 GOTY en commun. », puis les années, et ce que l'étoile veut dire.
 */
export function phraseEnCommun(pseudo, annees) {
  const nombre = annees.length;
  if (nombre === 0) return { titre: `Toi et ${pseudo}${INSECABLE}: aucun GOTY en commun pour l'instant.`, detail: '' };
  const titre = `Toi et ${pseudo}${INSECABLE}: ${nombre} GOTY en commun.`;
  const etoile = nombre > 1 ? 'Une étoile marque ces jeux.' : 'Une étoile marque ce jeu.';
  if (nombre > ANNEES_DITES_UNE_PAR_UNE) return { titre, detail: `De ${annees[0]} à ${annees[nombre - 1]}. ${etoile}` };
  return { titre, detail: `${enumeration(annees.map(String))}. ${etoile}` };
}

// ---------- Ses cartes (le point 12 de outils/comptes.sql) ----------

/**
 * Relit ce que le service rend des cartes d'un joueur (voir cartes_d_un_joueur) : { cartes, valeur, raretes,
 * choisies, preferees }. « cartes » : le nombre de ses cartes ; « valeur » : ce que vaut sa collection, en gemmes ;
 * « raretes » : combien il en a de chaque rareté, de R à LR ; « choisies » : vrai s'il a choisi les cartes qu'il
 * montre ; « preferees » : ces cartes (celles de la série, cinq au plus, la première au centre de l'éventail).
 * Rend null s'il n'y a rien à montrer. On ne fait pas plus confiance à cette réponse qu'au reste du profil.
 */
export function cartesDuJoueurLues(serie, donnees) {
  if (!estUnObjet(donnees)) return null;
  const nombre = (valeur) => (Number.isSafeInteger(valeur) && valeur >= 0 ? valeur : 0);
  const raretes = RARETES.map((_, rang) => (Array.isArray(donnees.raretes) ? nombre(donnees.raretes[rang]) : 0));
  const preferees = [];
  for (const id of Array.isArray(donnees.preferees) ? donnees.preferees : []) {
    const carte = typeof id === 'string' ? serie.parId.get(id) : undefined;
    if (carte && !preferees.includes(carte) && preferees.length < CARTES_DU_PROFIL) preferees.push(carte);
  }
  const cartes = nombre(donnees.cartes);
  if (cartes === 0 || preferees.length === 0) return null;
  return { cartes, valeur: nombre(donnees.valeur), raretes, choisies: donnees.choisies === true, preferees };
}

/** Ce qu'on lit sous le titre du bloc de ses cartes. « leMien » : c'est son propre profil que la personne regarde. */
export function aideDesCartes({ choisies, leMien }) {
  if (!leMien) return choisies ? 'Ses cartes préférées, et ce que vaut sa collection.' : 'Ses cartes les plus rares, et ce que vaut sa collection.';
  if (choisies) return 'Tes cartes préférées, et ce que vaut ta collection. Pour en changer, ouvre une carte dans ta collection.';
  return `Tes cartes les plus rares, et ce que vaut ta collection. Pour choisir celles que tu montres, ouvre une carte dans ta collection, puis «${INSECABLE}Montrer sur mon profil${INSECABLE}».`;
}

/** Ses raretés hautes, à montrer en pastilles : la LR, l'UR et la SSR, celles qu'il a au moins une fois. */
export function raretesHautes(raretes) {
  return RARETES.map((rarete, rang) => ({ rarete, nombre: raretes[rang] || 0 }))
    .slice(-3)
    .reverse()
    .filter(({ nombre }) => nombre > 0);
}
