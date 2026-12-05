// GOTY Club : la sauvegarde dans le navigateur (localStorage).
// La liste est enregistrée à chaque choix et relue à l'ouverture du site.
// Le tournoi du GOAT aussi, sous un autre nom : on peut le quitter et le reprendre plus tard. Aucune des deux
// sauvegardes ne touche à l'autre.
// Les cartes à collectionner, elles, ne sont plus enregistrées ici depuis le 4 décembre 2026 : c'est le service
// des comptes qui les tire et qui garde la collection (voir js/classeur.js). Ce qu'un navigateur avait enregistré
// avant, sous le nom « goty-club.cartes », y reste : le site n'y touche plus.

import { VERSION_DE_SAUVEGARDE, depuisSauvegarde, listeVide, pourSauvegarde } from './logique.js';
import { depuisSauvegardeDuGoat, goatVide, pourSauvegardeDuGoat } from './tournoi.js';

/** Le nom sous lequel la liste est rangée dans le navigateur. */
export const CLE = 'goty-club.liste';
const CLE_DE_SECOURS = 'goty-club.liste.secours';

/** Le stockage du navigateur, ou null si les réglages de confidentialité l'interdisent. */
export function stockageDuNavigateur() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Le texte enregistré, tel quel. null s'il n'y a rien, ou si le navigateur refuse la lecture. */
export function texteEnregistre(stockage) {
  try {
    return stockage ? stockage.getItem(CLE) : null;
  } catch {
    return null;
  }
}

/** Relit la liste enregistrée. Ne plante jamais : au pire, la liste est vide. */
export function chargerListe(nommes, stockage) {
  const texte = texteEnregistre(stockage);
  if (texte === null) return listeVide();

  let donnees = null;
  try {
    donnees = JSON.parse(texte);
  } catch {
    donnees = null;
  }
  const comprise = Boolean(donnees) && typeof donnees === 'object' && donnees.version === VERSION_DE_SAUVEGARDE;
  if (!comprise) {
    // Sauvegarde abîmée ou écrite par une version plus récente du site : on en garde une copie avant d'y toucher.
    try {
      stockage.setItem(CLE_DE_SECOURS, texte);
    } catch {
      // Tant pis pour la copie : on continue avec ce qu'on arrive à lire.
    }
  }
  return depuisSauvegarde(nommes, donnees);
}

/** Enregistre la liste. Renvoie false si le navigateur refuse (stockage interdit ou plein). */
export function enregistrerListe(nommes, liste, stockage) {
  if (!stockage) return false;
  try {
    stockage.setItem(CLE, JSON.stringify(pourSauvegarde(nommes, liste)));
    return true;
  } catch {
    return false;
  }
}

// ---------- Le tournoi du GOAT ----------

/** Le nom sous lequel le tournoi du GOAT et les sacres sont rangés dans le navigateur. */
export const CLE_DU_GOAT = 'goty-club.goat';

/** Le texte enregistré pour le GOAT, tel quel. null s'il n'y a rien, ou si le navigateur refuse la lecture. */
export function texteDuGoat(stockage) {
  try {
    return stockage ? stockage.getItem(CLE_DU_GOAT) : null;
  } catch {
    return null;
  }
}

/** Relit le tournoi et les sacres enregistrés. Ne plante jamais : au pire, il n'y a ni tournoi ni sacre. */
export function chargerGoat(stockage) {
  const texte = texteDuGoat(stockage);
  if (texte === null) return goatVide();
  try {
    return depuisSauvegardeDuGoat(JSON.parse(texte));
  } catch {
    return goatVide();
  }
}

/** Enregistre le tournoi et les sacres. Renvoie false si le navigateur refuse (stockage interdit ou plein). */
export function enregistrerGoat(goat, stockage) {
  if (!stockage) return false;
  try {
    stockage.setItem(CLE_DU_GOAT, JSON.stringify(pourSauvegardeDuGoat(goat)));
    return true;
  } catch {
    return false;
  }
}
