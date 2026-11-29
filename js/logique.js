// GOTY Club : la logique du site, sans aucun affichage.
// Rien ici ne touche à la page, au stockage ni à l'horloge : tout se teste seul (npm test).
//
// Vocabulaire :
// - nommes : le contenu de data/nommes.json, { "2007": [{ id, title, studio }, ...] }.
// - liste  : la liste de quelqu'un, { choix: { 2007: "2007-1" }, ajouts: { 2007: [{ id, title, studio }] } }.
//            choix  = le GOTY élu de chaque année (l'id du jeu).
//            ajouts = les jeux rajoutés à la main, année par année.
// Une fonction qui change la liste en renvoie toujours une nouvelle : elle ne modifie jamais celle qu'on lui donne.

export const TITRE_MAX = 80;
export const STUDIO_MAX = 60;

/**
 * Un texte comparable : sans accents, en minuscules, sans espaces autour.
 * L'apostrophe courbe que tapent les téléphones vaut l'apostrophe droite.
 */
export function normaliser(texte) {
  return String(texte || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .toLowerCase()
    .trim();
}

/** Un texte saisi, remis au propre : une seule espace entre les mots, rien autour. */
export function nettoyer(texte) {
  return String(texte || '').replace(/\s+/g, ' ').trim();
}

/** Les années du site, dans l'ordre. Elles viennent du fichier des nommés, jamais d'un nombre écrit en dur. */
export function anneesDe(nommes) {
  return Object.keys(nommes)
    .map(Number)
    .filter(Number.isInteger)
    .sort((a, b) => a - b);
}

/** L'année d'avant et l'année d'après (null s'il n'y en a pas). */
export function voisines(nommes, annee) {
  const annees = anneesDe(nommes);
  const rang = annees.indexOf(Number(annee));
  return {
    precedente: rang > 0 ? annees[rang - 1] : null,
    suivante: rang >= 0 && rang < annees.length - 1 ? annees[rang + 1] : null,
  };
}

export function listeVide() {
  return { choix: {}, ajouts: {} };
}

/** Tous les jeux d'une année : les nommés du fichier, puis les jeux ajoutés à la main. */
export function jeuxDe(nommes, liste, annee) {
  const officiels = (nommes[annee] || []).map((jeu) => ({
    id: jeu.id,
    title: jeu.title,
    studio: jeu.studio || '',
    custom: false,
  }));
  const ajoutes = (liste.ajouts[annee] || []).map((jeu) => ({
    id: jeu.id,
    title: jeu.title,
    studio: jeu.studio || '',
    custom: true,
  }));
  return officiels.concat(ajoutes);
}

export function trouverJeu(nommes, liste, annee, id) {
  if (!id) return null;
  return jeuxDe(nommes, liste, annee).find((jeu) => jeu.id === id) || null;
}

/** Le GOTY élu d'une année, ou null. */
export function gotyDe(nommes, liste, annee) {
  return trouverJeu(nommes, liste, annee, liste.choix[annee]);
}

/** Élit un jeu : il devient le seul GOTY de l'année. Un id inconnu ne change rien. */
export function elire(nommes, liste, annee, id) {
  if (!trouverJeu(nommes, liste, annee, id)) return liste;
  return { ...liste, choix: { ...liste.choix, [annee]: id } };
}

/**
 * Ajoute un jeu absent des nommés et l'élit.
 * Renvoie { liste, id, erreur, doublon } :
 * - nom vide : la liste ne change pas, erreur contient le message à afficher ;
 * - nom déjà présent dans l'année (accents et majuscules ignorés) : on élit le jeu existant, doublon vaut true ;
 * - sinon : le jeu rejoint les nommés de l'année et devient le GOTY.
 */
export function ajouterJeu(nommes, liste, annee, titreSaisi, studioSaisi) {
  const title = nettoyer(titreSaisi).slice(0, TITRE_MAX).trim();
  const studio = nettoyer(studioSaisi).slice(0, STUDIO_MAX).trim();
  if (!nommes[annee]) return { liste, id: null, erreur: '', doublon: false };
  if (!title) return { liste, id: null, erreur: 'Écris le nom du jeu.', doublon: false };

  const jumeau = jeuxDe(nommes, liste, annee).find((jeu) => normaliser(jeu.title) === normaliser(title));
  if (jumeau) {
    return { liste: elire(nommes, liste, annee, jumeau.id), id: jumeau.id, erreur: '', doublon: true };
  }

  const dejaAjoutes = liste.ajouts[annee] || [];
  let rang = dejaAjoutes.length + 1;
  while (dejaAjoutes.some((jeu) => jeu.id === `custom-${annee}-${rang}`)) rang += 1;
  const id = `custom-${annee}-${rang}`;
  return {
    liste: {
      ...liste,
      ajouts: { ...liste.ajouts, [annee]: dejaAjoutes.concat([{ id, title, studio }]) },
      choix: { ...liste.choix, [annee]: id },
    },
    id,
    erreur: '',
    doublon: false,
  };
}

/** Les jeux qui correspondent à la recherche, dans le titre ou le studio. Recherche vide : tous. */
export function filtrer(jeux, recherche) {
  const cherche = normaliser(recherche);
  if (!cherche) return jeux.slice();
  return jeux.filter((jeu) => normaliser(jeu.title).includes(cherche) || normaliser(jeu.studio).includes(cherche));
}

/** « N°01 », « N°20 », « N°21 » : la position du jeu dans l'année. */
export function numero(position) {
  return 'N°' + String(position).padStart(2, '0');
}

/** Le nombre d'années qui ont un GOTY. */
export function compter(nommes, liste) {
  return anneesDe(nommes).filter((annee) => gotyDe(nommes, liste, annee)).length;
}

/** La part du parcours déjà faite, en pourcentage entier. */
export function pourcentage(fait, total) {
  return total > 0 ? Math.round((fait / total) * 100) : 0;
}

/** La première année sans GOTY. Si tout est élu, la toute première année. */
export function premiereAnneeLibre(nommes, liste) {
  const annees = anneesDe(nommes);
  const libre = annees.find((annee) => !gotyDe(nommes, liste, annee));
  return libre === undefined ? annees[0] : libre;
}

/** « 0 GOTY élu », « 1 GOTY élu », « 2 GOTY élus ». */
export function libelleElus(fait) {
  return `${fait} GOTY ${fait > 1 ? 'élus' : 'élu'}`;
}

/** « 1 année sur 32 », « 12 années sur 32 ». */
export function libelleCompteur(fait, total) {
  return `${fait} ${fait > 1 ? 'années' : 'année'} sur ${total}`;
}

/** Ce qu'il reste à faire, sous le titre de « Ma liste ». */
export function indiceListe(reste) {
  if (reste === 0) return 'liste complète, bravo\u00a0!';
  if (reste === 1) return 'encore 1 année à choisir';
  return `encore ${reste} années à choisir`;
}

/**
 * Le texte copié par « Partager ma liste » : un titre, puis une ligne par année élue.
 * Si la personne a élu son GOAT parmi ses GOTY (voir js/tournoi.js), une dernière ligne le dit.
 */
export function texteDePartage(nommes, liste, goat = null) {
  const lignes = ['Ma liste de GOTY'];
  for (const annee of anneesDe(nommes)) {
    const jeu = gotyDe(nommes, liste, annee);
    if (jeu) lignes.push(`${annee} : ${jeu.title}`);
  }
  if (goat) lignes.push(`Mon GOAT : ${goat.title} (${goat.annee})`);
  return lignes.join('\n');
}

// ---------- Jaquettes ----------

/** Les tailles d'image proposées par IGDB pour une jaquette, avec leur largeur en pixels. */
export const TAILLES_DE_JAQUETTE = { cover_small: 90, cover_small_2x: 180, cover_big: 264, cover_big_2x: 528 };

/**
 * L'adresse de la jaquette d'un jeu, ou null s'il n'en a pas.
 * jaquettes est le contenu de data/jaquettes.json : { "2007-1": { "igdb": 20, "image": "co2mli" } }.
 */
export function adresseJaquette(jaquettes, id, taille = 'cover_big') {
  const fiche = jaquettes ? jaquettes[id] : null;
  const image = fiche && typeof fiche.image === 'string' ? fiche.image : '';
  if (!/^[a-z0-9]+$/i.test(image) || !(taille in TAILLES_DE_JAQUETTE)) return null;
  return `https://images.igdb.com/igdb/image/upload/t_${taille}/${image}.jpg`;
}

/** La liste des tailles disponibles, écrite pour l'attribut srcset : le navigateur prend la plus adaptée à l'écran. */
export function choixDeJaquettes(jaquettes, id) {
  if (!adresseJaquette(jaquettes, id)) return '';
  return Object.entries(TAILLES_DE_JAQUETTE)
    .map(([taille, largeur]) => `${adresseJaquette(jaquettes, id, taille)} ${largeur}w`)
    .join(', ');
}

// ---------- Sauvegarde : ce qu'on écrit dans le navigateur, et comment on le relit ----------

export const VERSION_DE_SAUVEGARDE = 1;

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/**
 * La liste telle qu'on l'enregistre : chaque GOTY garde son titre et son studio en plus de son id.
 * C'est ce qui permet de le retrouver si le fichier des nommés change un jour.
 */
export function pourSauvegarde(nommes, liste) {
  const reste = liste.reste || { choix: {}, ajouts: {} };
  const choix = { ...reste.choix };
  for (const annee of anneesDe(nommes)) {
    const jeu = gotyDe(nommes, liste, annee);
    if (jeu) choix[annee] = { id: jeu.id, title: jeu.title, studio: jeu.studio };
  }
  return { version: VERSION_DE_SAUVEGARDE, choix, ajouts: { ...reste.ajouts, ...liste.ajouts } };
}

/**
 * Relit une sauvegarde et la remet d'aplomb avec les nommés d'aujourd'hui. Rien ne se perd :
 * - un GOTY retrouvé par son id reste tel quel, même si son titre a été corrigé dans le fichier ;
 * - si son id a disparu, ou désigne maintenant un autre jeu alors que le titre enregistré existe
 *   ailleurs dans l'année, c'est le titre qui fait foi ;
 * - s'il a vraiment disparu, il reste dans la liste comme un jeu « Ajouté par toi » ;
 * - un jeu ajouté à la main qui figure maintenant parmi les nommés est remplacé par ce nommé.
 * Une sauvegarde abîmée ne fait jamais planter : au pire, la liste est vide.
 */
export function depuisSauvegarde(nommes, donnees) {
  let liste = listeVide();
  if (!estUnObjet(donnees)) return liste;
  const annees = anneesDe(nommes);
  const ajoutsLus = estUnObjet(donnees.ajouts) ? donnees.ajouts : {};
  const choixLus = estUnObjet(donnees.choix) ? donnees.choix : {};

  // Ce qui concerne une année absente du fichier est mis de côté tel quel, et réécrit à chaque sauvegarde.
  const reste = { choix: {}, ajouts: {} };
  const autreAnnee = (cle) => /^[0-9]+$/.test(cle) && !annees.includes(Number(cle));
  for (const cle of Object.keys(choixLus)) if (autreAnnee(cle)) reste.choix[cle] = choixLus[cle];
  for (const cle of Object.keys(ajoutsLus)) if (autreAnnee(cle)) reste.ajouts[cle] = ajoutsLus[cle];
  if (Object.keys(reste.choix).length > 0 || Object.keys(reste.ajouts).length > 0) liste.reste = reste;

  // 1. Les jeux ajoutés à la main.
  for (const annee of annees) {
    const propres = [];
    for (const jeu of Array.isArray(ajoutsLus[annee]) ? ajoutsLus[annee] : []) {
      if (!estUnObjet(jeu) || typeof jeu.id !== 'string' || jeu.id === '') continue;
      const title = nettoyer(jeu.title).slice(0, TITRE_MAX).trim();
      const studio = nettoyer(jeu.studio).slice(0, STUDIO_MAX).trim();
      if (!title) continue;
      const idDejaPris = propres.some((autre) => autre.id === jeu.id) || nommes[annee].some((nomme) => nomme.id === jeu.id);
      const dejaNomme = nommes[annee].some((nomme) => normaliser(nomme.title) === normaliser(title));
      if (idDejaPris || dejaNomme) continue;
      propres.push({ id: jeu.id, title, studio });
    }
    if (propres.length > 0) liste.ajouts[annee] = propres;
  }

  // 2. Les GOTY.
  for (const annee of annees) {
    const lu = choixLus[annee];
    const id = typeof lu === 'string' ? lu : estUnObjet(lu) && typeof lu.id === 'string' ? lu.id : '';
    const titre = estUnObjet(lu) ? nettoyer(lu.title) : '';
    const parId = id ? trouverJeu(nommes, liste, annee, id) : null;
    const parTitre = titre
      ? jeuxDe(nommes, liste, annee).find((jeu) => normaliser(jeu.title) === normaliser(titre)) || null
      : null;

    if (parId && (!parTitre || parTitre.id === parId.id)) {
      liste = elire(nommes, liste, annee, parId.id);
    } else if (parTitre) {
      // L'id a disparu, ou il désigne maintenant un autre jeu : on suit le titre enregistré.
      liste = elire(nommes, liste, annee, parTitre.id);
    } else if (titre) {
      // Le jeu n'est plus dans le fichier : il reste le GOTY de la personne, comme jeu ajouté.
      liste = ajouterJeu(nommes, liste, annee, titre, lu.studio).liste;
    }
  }
  return liste;
}
