// GOTY Club : le nuage (hors maquette). Tout ce que le site demande au service qui garde les comptes.
//
// Ce service est Supabase : une base de données en ligne, avec la connexion des joueurs. Le site lui parle
// directement, avec « fetch », sans bibliothèque. Deux sortes d'adresses : « /auth/v1/… » pour la connexion,
// « /rest/v1/… » pour les tables (c'est outils/comptes.sql qui installe les tables et leurs règles).
//
// La clé écrite ici est la clé publique du projet (« publishable key ») : elle est faite pour être lue par tout
// le monde, comme l'adresse. Ce qui protège les données, ce sont les règles des tables : chacun ne lit et
// n'écrit que ses lignes, et quelqu'un qui n'est pas connecté ne lit rien, sauf le profil d'un joueur qui a
// choisi de le montrer, et les avis, qui sont publics. Les cartes, elles, ne s'écrivent jamais d'ici : c'est le
// service qui les tire et qui les garde. La clé secrète du projet ne doit jamais entrer dans le site.
//
// Chaque demande rend { ok: true, … } ou { ok: false, erreur }, « erreur » étant l'une des pannes que
// js/comptes.js sait dire (voir messageDErreur). Rien ici ne plante : une panne de réseau est une réponse
// comme une autre.

import { SAUVEGARDES, adresseDuPseudo, connexionLue, pseudoNet } from './comptes.js';
import { cleDImage } from './presentation.js';

/** L'adresse du projet qui garde les comptes, et sa clé publique. */
export const ADRESSE_DU_NUAGE = 'https://hauzvpzsnbvjtspjtewo.supabase.co';
export const CLE_PUBLIQUE = 'sb_publishable_PYSJxylzjdwfqRMSXZcHPQ_JE8r3-yk';

/** Le temps qu'on laisse au service pour répondre, en millisecondes. Au-delà, c'est une panne. */
const ATTENTE = 15000;

/** Le temps qu'on lui laisse pour recevoir une présentation avec ses images : elles pèsent jusqu'à 350 Ko. */
const ATTENTE_D_UN_ENVOI = 45000;

/**
 * L'adresse d'une image de profil (une photo, une bannière), d'après sa clé : c'est une balise « img » qui la
 * demande, et le service rend le fichier (voir image() dans outils/comptes.sql). La clé publique du projet est
 * dans l'adresse, puisqu'une balise ne peut pas l'envoyer autrement. Une chaîne vide si « cle » n'est pas une clé.
 */
export function adresseDUneImage(cle, { adresse = ADRESSE_DU_NUAGE, clePublique = CLE_PUBLIQUE } = {}) {
  const nette = cleDImage(cle);
  return nette === '' ? '' : `${adresse}/rest/v1/rpc/image?la_cle=${nette}&apikey=${encodeURIComponent(clePublique)}`;
}

const estUnObjet = (valeur) => Boolean(valeur) && typeof valeur === 'object' && !Array.isArray(valeur);

/** Ce que le service répond quand une connexion n'est plus bonne : il faut se reconnecter. */
const CONNEXION_PERDUE = ['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found', 'user_banned', 'bad_jwt', 'no_authorization'];

/** Le nom de la panne, d'après ce que le service a répondu ({ statut, donnees }). Voir messageDErreur dans js/comptes.js. */
export function nomDeLaPanne({ statut, donnees }) {
  const code = estUnObjet(donnees) ? String(donnees.error_code || donnees.code || '') : '';
  const message = estUnObjet(donnees) ? String(donnees.message || donnees.msg || '') : '';
  if (statut === 429 || code === 'over_request_rate_limit') return 'trop-d-essais';
  if (code === 'user_already_exists' || code === 'email_exists') return 'pseudo-pris';
  if (code === 'invalid_credentials') return 'identifiants';
  if (code === 'weak_password') return 'mot-de-passe-faible';
  if (code === 'same_password') return 'meme-mot-de-passe'; // changer de mot de passe pour le même
  // Un garde-fou des tables. Celui des sauvegardes : elle dépasse la taille permise. Celui des images : ce
  // n'est pas un JPEG, ou il est trop lourd. Un autre (une adresse e-mail qui n'en est pas une) : c'est un refus.
  if (code === '23514') return message.includes('sauvegardes_taille') ? 'trop-gros' : message.includes('"images_') ? 'image' : 'refus';
  if (code === '22023') return 'image'; // une image que le service n'a pas su lire
  if (code === 'P0001') return 'refus'; // refusé par les tables (un compte qui n'a pas la forme attendue)
  if (statut === 401 || CONNEXION_PERDUE.includes(code)) return 'session';
  if (statut >= 400 && statut < 500) return 'refus';
  return 'panne'; // pas de réponse, réponse illisible, ou panne du service
}

/**
 * Prépare de quoi parler au service. Tout peut être remplacé, pour les essais :
 * - adresse, cle : le projet (par défaut, celui du site) ;
 * - demander     : la fonction qui envoie une demande (par défaut, « fetch ») ;
 * - horloge      : l'heure de l'appareil, en millisecondes ;
 * - attente      : le temps laissé à une réponse.
 */
export function creerNuage({ adresse = ADRESSE_DU_NUAGE, cle = CLE_PUBLIQUE, demander = (...reglages) => fetch(...reglages), horloge = () => Date.now(), attente = ATTENTE } = {}) {
  /** Envoie une demande et rend { statut, donnees }. « statut » vaut 0 si rien n'est revenu. */
  async function appel(methode, chemin, { corps, jeton, preference, patience = attente } = {}) {
    const entetes = { apikey: cle };
    if (corps !== undefined) entetes['Content-Type'] = 'application/json';
    // Le jeton de la personne connectée dit aux tables qui demande. La clé publique, elle, ne va jamais là.
    if (jeton) entetes.Authorization = `Bearer ${jeton}`;
    if (preference) entetes.Prefer = preference;
    const coupure = typeof AbortController === 'function' ? new AbortController() : null;
    const minuteur = coupure ? setTimeout(() => coupure.abort(), patience) : 0;
    try {
      const reponse = await demander(adresse + chemin, {
        method: methode,
        headers: entetes,
        body: corps === undefined ? undefined : JSON.stringify(corps),
        signal: coupure ? coupure.signal : undefined,
      });
      let donnees = null;
      try {
        const texte = await reponse.text();
        donnees = texte ? JSON.parse(texte) : null;
      } catch {
        donnees = null;
      }
      return { statut: reponse.status, donnees };
    } catch {
      return { statut: 0, donnees: null };
    } finally {
      clearTimeout(minuteur);
    }
  }

  const reussie = (reponse) => reponse.statut >= 200 && reponse.statut < 300;
  const echec = (reponse) => ({ ok: false, erreur: nomDeLaPanne(reponse) });

  /** Une réponse du service qui ouvre une connexion (inscription, connexion, renouvellement). */
  function connexionDe(reponse) {
    if (!reussie(reponse)) return echec(reponse);
    const connexion = connexionLue(reponse.donnees, horloge());
    // Une réponse sans jeton : le projet attend une confirmation par e-mail, qui ne viendra jamais. Réglage à revoir.
    return connexion ? { ok: true, connexion } : { ok: false, erreur: 'refus' };
  }

  /** La ligne d'une personne dans une table : la seule que les règles lui laissent lire. */
  function ligneDe(reponse) {
    if (!reussie(reponse) || !Array.isArray(reponse.donnees)) return echec(reponse);
    // Pas de ligne : le compte a été supprimé (depuis un autre appareil, par exemple).
    if (reponse.donnees.length === 0 || !estUnObjet(reponse.donnees[0])) return { ok: false, erreur: 'disparu' };
    return { ok: true, ligne: reponse.donnees[0] };
  }

  const dates = SAUVEGARDES.map((nom) => `maj_${nom}`).join(',');

  return {
    // ---------- La connexion ----------

    /** Crée un compte. Rend la connexion : la personne est connectée tout de suite. */
    async inscrire(pseudo, motDePasse) {
      const corps = { email: adresseDuPseudo(pseudo), password: motDePasse, data: { pseudo: pseudoNet(pseudo) } };
      return connexionDe(await appel('POST', '/auth/v1/signup', { corps }));
    },

    /** Connecte quelqu'un qui a déjà son compte. */
    async connecter(pseudo, motDePasse) {
      return connexionDe(await appel('POST', '/auth/v1/token?grant_type=password', { corps: { email: adresseDuPseudo(pseudo), password: motDePasse } }));
    },

    /** Obtient un nouveau jeton avant que l'ancien n'expire. « relance » ne sert qu'une fois : la réponse en donne une autre. */
    async renouveler(relance) {
      return connexionDe(await appel('POST', '/auth/v1/token?grant_type=refresh_token', { corps: { refresh_token: relance } }));
    },

    /** Ferme la connexion de cet appareil. Les autres appareils de la personne restent connectés. */
    async deconnecter(connexion) {
      const reponse = await appel('POST', '/auth/v1/logout?scope=local', { jeton: connexion.jeton });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },

    /**
     * Change le mot de passe de la personne connectée. Le service ferme alors ses autres connexions (ses autres
     * appareils devront se reconnecter) ; celle qui a fait la demande reste ouverte, avec le même jeton.
     */
    async changerLeMotDePasse(connexion, motDePasse) {
      const reponse = await appel('PUT', '/auth/v1/user', { jeton: connexion.jeton, corps: { password: motDePasse } });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },

    // ---------- Les sauvegardes ----------

    /** Les dates des sauvegardes du compte : { maj_liste, maj_goat }, null pour une sauvegarde jamais envoyée. */
    async lireLesDates(connexion) {
      return ligneDe(await appel('GET', `/rest/v1/sauvegardes?select=${dates}`, { jeton: connexion.jeton }));
    },

    /** Les sauvegardes demandées (« noms », pris dans SAUVEGARDES), avec leur date. */
    async lireLesSauvegardes(connexion, noms = SAUVEGARDES) {
      const colonnes = noms.flatMap((nom) => [nom, `maj_${nom}`]).join(',');
      return ligneDe(await appel('GET', `/rest/v1/sauvegardes?select=${colonnes}`, { jeton: connexion.jeton }));
    },

    /** Envoie des sauvegardes ({ liste, goat }, une ou les deux). Rend leurs nouvelles dates. */
    async envoyerLesSauvegardes(connexion, morceaux) {
      const chemin = `/rest/v1/sauvegardes?id=eq.${encodeURIComponent(connexion.id)}&select=${dates}`;
      return ligneDe(await appel('PATCH', chemin, { jeton: connexion.jeton, corps: morceaux, preference: 'return=representation' }));
    },

    // ---------- L'adresse e-mail facultative ----------

    /** L'adresse que la personne a donnée, ou une chaîne vide. */
    async lireLeContact(connexion) {
      const reponse = await appel('GET', '/rest/v1/contacts?select=email', { jeton: connexion.jeton });
      if (!reussie(reponse) || !Array.isArray(reponse.donnees)) return echec(reponse);
      const ligne = reponse.donnees[0];
      return { ok: true, contact: estUnObjet(ligne) && typeof ligne.email === 'string' ? ligne.email : '' };
    },

    /** Enregistre ou remplace l'adresse de la personne. */
    async enregistrerLeContact(connexion, adresseDeContact) {
      const reponse = await appel('POST', '/rest/v1/contacts?on_conflict=id', {
        jeton: connexion.jeton,
        corps: { email: adresseDeContact },
        preference: 'resolution=merge-duplicates,return=minimal',
      });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },

    /** Efface l'adresse de la personne. */
    async retirerLeContact(connexion) {
      const reponse = await appel('DELETE', `/rest/v1/contacts?id=eq.${encodeURIComponent(connexion.id)}`, { jeton: connexion.jeton });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },

    // ---------- Le profil que les autres voient ----------
    // Depuis le 5 décembre 2026, tous les profils sont publics (le point 15 de outils/comptes.sql) : il n'y a plus
    // rien à régler.

    /**
     * Le profil d'un joueur, tel que tout le monde le voit, d'après son pseudo : { ok: true, profil }. « profil »
     * vaut null si personne ne porte ce pseudo, ou si son profil a été caché à la main. Pas besoin d'être connecté.
     */
    async lireUnProfil(pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/profil_visible', { corps: { le_pseudo: pseudoNet(pseudo) } });
      if (!reussie(reponse)) return echec(reponse);
      return { ok: true, profil: estUnObjet(reponse.donnees) ? reponse.donnees : null };
    },

    // ---------- La présentation du profil ----------

    /** L'adresse d'une image de profil dans ce projet, d'après sa clé (voir adresseDUneImage, plus haut). */
    adresseDUneImage(cleDeLImage) {
      return adresseDUneImage(cleDeLImage, { adresse, clePublique: cle });
    },

    /**
     * La présentation que la personne connectée a donnée à son profil : { ok: true, presentation }, la ligne de
     * la table, à relire (voir presentationLue dans js/presentation.js).
     */
    async lireMaPresentation(connexion) {
      const reponse = ligneDe(await appel('GET', '/rest/v1/profils?select=statut,bio,teinte,favoris,photo,banniere', { jeton: connexion.jeton }));
      return reponse.ok ? { ok: true, presentation: reponse.ligne } : reponse;
    },

    /**
     * Règle la présentation du profil de la personne connectée, en une fois : { statut, bio, teinte, favoris },
     * et si on le dit « photo » et « banniere » (une chaîne vide pour retirer l'image ; sinon le fichier JPEG,
     * en base64). Rend la présentation telle que le compte la garde : { ok: true, presentation }.
     */
    async reglerMaPresentation(connexion, { statut, bio, teinte, favoris, photo, banniere }) {
      const corps = { le_statut: String(statut), la_bio: String(bio), la_teinte: String(teinte), les_favoris: Array.isArray(favoris) ? favoris.map(String) : [] };
      if (typeof photo === 'string') corps.la_photo = photo;
      if (typeof banniere === 'string') corps.la_banniere = banniere;
      const reponse = await appel('POST', '/rest/v1/rpc/regler_ma_presentation', { jeton: connexion.jeton, corps, patience: Math.max(attente, ATTENTE_D_UN_ENVOI) });
      if (!reussie(reponse)) return echec(reponse);
      // Sans ligne en retour, le compte n'existe plus (il a été supprimé depuis un autre appareil).
      return estUnObjet(reponse.donnees) ? { ok: true, presentation: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    // ---------- Les avis ----------

    /**
     * Ce que tout le monde peut lire des avis d'un jeu (son identifiant, « 2007-1 ») : { ok: true, avis }, où
     * « avis » est la réponse du service, à relire (voir avisDUnJeuLus dans js/avis.js). Pas besoin d'être
     * connecté ; avec une connexion, la réponse porte en plus l'avis de la personne.
     */
    async lireLesAvisDUnJeu(jeu, connexion = null) {
      const reponse = await appel('POST', '/rest/v1/rpc/avis_d_un_jeu', { corps: { le_jeu: String(jeu) }, jeton: connexion ? connexion.jeton : undefined });
      return reussie(reponse) ? { ok: true, avis: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    /**
     * Les avis d'un joueur, d'après son pseudo : { ok: true, avis }. « avis » vaut null si ce pseudo n'existe pas
     * ou si son profil a été caché à la main (voir avisDUnJoueurLus dans js/avis.js).
     */
    async lireLesAvisDUnJoueur(pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/avis_d_un_joueur', { corps: { le_pseudo: pseudoNet(pseudo) } });
      return reussie(reponse) ? { ok: true, avis: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    /** Les avis de la personne connectée, les plus récents d'abord : { ok: true, avis }, les lignes de la table. */
    async lireMesAvis(connexion) {
      const reponse = await appel('GET', '/rest/v1/avis?select=jeu,note,texte,maj_le&order=maj_le.desc', { jeton: connexion.jeton });
      return reussie(reponse) && Array.isArray(reponse.donnees) ? { ok: true, avis: reponse.donnees } : echec(reponse);
    },

    /**
     * Publie l'avis de la personne connectée sur un jeu, ou remplace celui qu'elle avait donné. Rend l'avis tel
     * que le compte le garde : { ok: true, avis: { jeu, note, texte, date } }.
     */
    async publierUnAvis(connexion, jeu, note, texte) {
      const reponse = await appel('POST', '/rest/v1/rpc/publier_mon_avis', { jeton: connexion.jeton, corps: { le_jeu: String(jeu), la_note: note, le_texte: String(texte) } });
      return reussie(reponse) && estUnObjet(reponse.donnees) ? { ok: true, avis: reponse.donnees } : echec(reponse);
    },

    /** Efface l'avis de la personne connectée sur un jeu. Les deux filtres sont là : sans eux, tous ses avis partiraient. */
    async effacerUnAvis(connexion, jeu) {
      const chemin = `/rest/v1/avis?auteur=eq.${encodeURIComponent(connexion.id)}&jeu=eq.${encodeURIComponent(String(jeu))}`;
      const reponse = await appel('DELETE', chemin, { jeton: connexion.jeton });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },

    // ---------- Les cartes ----------
    //
    // C'est le service qui tire les cartes d'un booster et qui garde la collection (le point 11 de
    // outils/comptes.sql) : le site demande, et relit ce qu'on lui rend (voir classeurLu dans js/cartes.js).
    // Sans objet en retour, le compte n'existe plus (il a été supprimé depuis un autre appareil).

    /** Le classeur de la personne connectée : { ok: true, classeur }. Il est créé à la première demande. */
    async lireMonClasseur(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/mon_classeur', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, classeur: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Ouvre un booster (« booster » : son identifiant, 'tous' ou 'premium') : { ok: true, resultat }, où
     * « resultat » vaut { ouvert, moyen, cartes, classeur }. « ouvert » est faux s'il n'y a ni booster gratuit ni,
     * avec « avecDesGemmes », de quoi en acheter un. « mot » : un mot tiré au sort pour cette demande ; si elle est
     * redite avec le même, le service rend le même booster au lieu d'en ouvrir un second.
     */
    async ouvrirUnBooster(connexion, booster, avecDesGemmes, mot) {
      const corps = { le_booster: String(booster), avec_des_gemmes: avecDesGemmes === true, le_jeton: typeof mot === 'string' ? mot : null };
      const reponse = await appel('POST', '/rest/v1/rpc/ouvrir_un_booster', { jeton: connexion.jeton, corps });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, resultat: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Revend des doubles d'une carte : { ok: true, resultat }, où « resultat » vaut { vendus, gemmes, classeur }. */
    async vendreDesDoubles(connexion, carte, combien = 1) {
      const reponse = await appel('POST', '/rest/v1/rpc/vendre_des_doubles', { jeton: connexion.jeton, corps: { la_carte: String(carte), combien } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, resultat: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Revend d'un coup tous les doubles de la personne : { ok: true, resultat }, comme vendreDesDoubles. */
    async vendreMesDoubles(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/vendre_mes_doubles', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, resultat: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    // ---------- Les cartes d'un joueur sur son profil (le point 12 de outils/comptes.sql) ----------

    /**
     * Ce que le profil d'un joueur montre de ses cartes, d'après son pseudo : { ok: true, cartes }, où
     * « cartes » est la réponse du service, à relire (voir cartesDuJoueurLues dans js/joueur.js), ou null si ce
     * pseudo n'existe pas, si son profil a été caché à la main, ou s'il n'a pas de carte. Pas besoin d'être connecté.
     */
    async lireLesCartesDUnJoueur(pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/cartes_d_un_joueur', { corps: { le_pseudo: pseudoNet(pseudo) } });
      return reussie(reponse) ? { ok: true, cartes: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    /** Les cartes que la personne connectée montre sur son profil, dans l'ordre : { ok: true, preferees }. */
    async lireMesCartesPreferees(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/mes_cartes_preferees', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return Array.isArray(reponse.donnees) ? { ok: true, preferees: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Choisit les cartes que la personne connectée montre sur son profil (cinq au plus, parmi les siennes ; la
     * première au centre de l'éventail). Rend celles que le compte a gardées : { ok: true, preferees }.
     */
    async choisirMesCartesPreferees(connexion, cartes) {
      const corps = { les_cartes: Array.isArray(cartes) ? cartes.map(String) : [] };
      const reponse = await appel('POST', '/rest/v1/rpc/choisir_mes_cartes_preferees', { jeton: connexion.jeton, corps });
      if (!reussie(reponse)) return echec(reponse);
      return Array.isArray(reponse.donnees) ? { ok: true, preferees: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    // ---------- La communauté (le point 13 de outils/comptes.sql) ----------
    // Trois demandes ouvertes à tout le monde, connecté ou non.

    /**
     * Les joueurs dont le pseudo commence par « debut » : { ok: true, joueurs }, la
     * réponse du service, à relire (voir joueursTrouves dans js/communaute.js).
     */
    async chercherDesJoueurs(debut) {
      const reponse = await appel('POST', '/rest/v1/rpc/chercher_des_joueurs', { corps: { le_debut: String(debut) } });
      return reussie(reponse) ? { ok: true, joueurs: Array.isArray(reponse.donnees) ? reponse.donnees : [] } : echec(reponse);
    },

    /** Les derniers avis de tous les joueurs : { ok: true, avis }, à relire (voir derniersAvisLus dans js/avis.js). */
    async lireLesDerniersAvis(combien) {
      const reponse = await appel('POST', '/rest/v1/rpc/derniers_avis', { corps: { combien } });
      return reussie(reponse) ? { ok: true, avis: Array.isArray(reponse.donnees) ? reponse.donnees : [] } : echec(reponse);
    },

    /** Les dernières LR sorties d'un booster : { ok: true, lr }, à relire (voir dernieresLRLues dans js/communaute.js). */
    async lireLesDernieresLR(combien) {
      const reponse = await appel('POST', '/rest/v1/rpc/dernieres_lr', { corps: { combien } });
      return reussie(reponse) ? { ok: true, lr: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    // ---------- Les amis (le point 14 de outils/comptes.sql) ----------

    /**
     * Les amis de la personne connectée, et les demandes qui attendent leur réponse : { ok: true, amis }, la
     * réponse du service, à relire (voir mesAmisLus dans js/amis.js).
     */
    async lireMesAmis(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/mes_amis', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, amis: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Demande ce joueur en ami (ou accepte sa demande, s'il en avait envoyé une) : { ok: true, reponse }, où
     * « reponse » vaut { etat, refus } (voir ajouter_un_ami dans outils/comptes.sql).
     */
    async ajouterUnAmi(connexion, pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/ajouter_un_ami', { jeton: connexion.jeton, corps: { le_pseudo: pseudoNet(pseudo) } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Annule sa demande, refuse celle de ce joueur, ou met fin à une amitié : { ok: true, reponse }. */
    async retirerUnAmi(connexion, pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/retirer_un_ami', { jeton: connexion.jeton, corps: { le_pseudo: pseudoNet(pseudo) } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Les amis d'un joueur, pour son profil : { ok: true, amis } (null si son profil ne se voit pas). Pas besoin d'être connecté. */
    async lireLesAmisDUnJoueur(pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/amis_d_un_joueur', { corps: { le_pseudo: pseudoNet(pseudo) } });
      return reussie(reponse) ? { ok: true, amis: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    // ---------- Les échanges (le point 17 de outils/comptes.sql) ----------

    /**
     * Les échanges « tout prêts » de la personne connectée, un par joueur : { ok: true, possibles }, la réponse du
     * service, à relire (voir echangesPossiblesLus dans js/echanges.js).
     */
    async lireLesEchangesPossibles(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/echanges_possibles', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return Array.isArray(reponse.donnees) ? { ok: true, possibles: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Les propositions d'échange de la personne connectée (reçues et envoyées) : { ok: true, echanges }, à relire
     * (voir mesEchangesLus dans js/echanges.js).
     */
    async lireMesEchanges(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/mes_echanges', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, echanges: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Propose à ce joueur de lui donner « donne » contre « recoit » : { ok: true, reponse }, où « reponse » vaut { etat, refus }. */
    async proposerUnEchange(connexion, pseudo, donne, recoit) {
      const reponse = await appel('POST', '/rest/v1/rpc/proposer_un_echange', { jeton: connexion.jeton, corps: { le_pseudo: pseudoNet(pseudo), la_carte_donnee: donne, la_carte_recue: recoit } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Accepte (« accepter » vrai : l'échange se fait) ou refuse une proposition reçue : { ok: true, reponse }. */
    async repondreAUnEchange(connexion, numero, accepter) {
      const reponse = await appel('POST', '/rest/v1/rpc/repondre_a_un_echange', { jeton: connexion.jeton, corps: { l_echange: numero, accepter: Boolean(accepter) } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /** Retire une proposition qu'on a faite : { ok: true, reponse }. */
    async annulerUnEchange(connexion, numero) {
      const reponse = await appel('POST', '/rest/v1/rpc/annuler_un_echange', { jeton: connexion.jeton, corps: { l_echange: numero } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    // ---------- Les combats de l'aventure (le point 18 de outils/comptes.sql) ----------
    //
    // C'est le navigateur qui joue un combat (voir js/combat.js). À la victoire, il envoie au service son équipe
    // et la suite de ses actions : le service rejoue le combat, et ne compte la victoire que s'il la retrouve.

    /** Où en est la personne connectée dans l'aventure : { ok: true, aventure }, à relire (voir aventureLue dans js/combat.js). */
    async lireMonAventure(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/mon_aventure', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, aventure: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Envoie une victoire au service : le combat (son identifiant, « 2007-3 »), l'équipe (ses trois cartes, dans
     * l'ordre) et la suite des actions jouées. Rend { ok: true, reponse }, où « reponse » est ce que le service en
     * dit, à relire (voir victoireLue dans js/combat.js) : la victoire comptée et ce qu'elle rapporte, ou son refus.
     */
    async terminerUnCombat(connexion, combat, equipe, actions) {
      const corps = { le_combat: String(combat), l_equipe: Array.isArray(equipe) ? equipe.map(String) : [], les_actions: String(actions) };
      const reponse = await appel('POST', '/rest/v1/rpc/terminer_un_combat', { jeton: connexion.jeton, corps });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Les combats que le service connaît, pour qui veut le vérifier sans être connecté : { ok: true, etat }, où
     * « etat » vaut { empreinte, combats }, ou null si rien n'est installé.
     */
    async lireLEtatDesCombats() {
      const reponse = await appel('POST', '/rest/v1/rpc/etat_des_combats', { corps: {} });
      return reussie(reponse) ? { ok: true, etat: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    // ---------- La campagne de l'aventure, le jeu de cartes (le point 19 de outils/comptes.sql) ----------
    //
    // C'est le navigateur qui joue un combat de cartes (voir aventure/moteur.js). Avant, il demande au service de
    // le lancer : le service vérifie le deck et l'ordre des combats, et rend la graine du hasard et un jeton. À la
    // fin, il lui dit comment le combat a fini, avec ce jeton et le journal de ses gestes : le service compte la
    // victoire, une seule fois, et donne ce qu'elle rapporte.

    /** Où en est la personne connectée dans la campagne : { ok: true, campagne }, à relire (voir campagneLue dans aventure/campagne.js). */
    async lireMaCampagne(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/ma_campagne', { jeton: connexion.jeton, corps: {} });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, campagne: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Lance un combat de la campagne (son identifiant, « 2007-3 ») avec ce deck ({ jeux, actions, energies }).
     * Rend { ok: true, reponse }, où « reponse » est ce que le service en dit, à relire (voir departLu dans
     * aventure/campagne.js) : la graine du hasard et un jeton, ou son refus.
     */
    async commencerUnDuel(connexion, combat, deck) {
      const reponse = await appel('POST', '/rest/v1/rpc/commencer_un_duel', { jeton: connexion.jeton, corps: { le_combat: String(combat), le_deck: estUnObjet(deck) ? deck : {} } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * Dit au service comment le combat lancé a fini : le jeton reçu au départ, et le résultat ({ gagne: false }
     * pour une défaite ou un abandon ; { gagne: true, objectifs, gestes } pour une victoire). Rend { ok: true,
     * reponse }, à relire (voir finLue dans aventure/campagne.js).
     */
    async terminerUnDuel(connexion, jeton, resultat) {
      const reponse = await appel('POST', '/rest/v1/rpc/terminer_un_duel', { jeton: connexion.jeton, corps: { le_jeton: String(jeton), le_resultat: estUnObjet(resultat) ? resultat : {} } });
      if (!reussie(reponse)) return echec(reponse);
      return estUnObjet(reponse.donnees) ? { ok: true, reponse: reponse.donnees } : { ok: false, erreur: 'disparu' };
    },

    /**
     * La campagne que le service connaît, pour qui veut le vérifier sans être connecté : { ok: true, etat }, où
     * « etat » vaut { empreinte, combats }, ou null si rien n'est installé.
     */
    async lireLEtatDeLaCampagne() {
      const reponse = await appel('POST', '/rest/v1/rpc/etat_de_la_campagne', { corps: {} });
      return reussie(reponse) ? { ok: true, etat: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    /**
     * Le classement des collections (voir classement_des_collections dans outils/comptes.sql) : { ok: true,
     * joueurs }, la liste que rend le service, telle quelle (le site la relit : voir classementLu dans
     * js/classement.js). Pas besoin d'être connecté.
     */
    async lireLeClassement() {
      const reponse = await appel('POST', '/rest/v1/rpc/classement_des_collections', { corps: {} });
      return reussie(reponse) ? { ok: true, joueurs: Array.isArray(reponse.donnees) ? reponse.donnees : [] } : echec(reponse);
    },

    /**
     * La collection d'un joueur, pour tout le monde : { ok: true, collection }, où « collection » vaut { pseudo,
     * cartes } (ses cartes, une fois chacune), ou null si on ne peut pas la voir. Pas besoin d'être connecté.
     */
    async lireLaCollectionDUnJoueur(pseudo) {
      const reponse = await appel('POST', '/rest/v1/rpc/collection_d_un_joueur', { corps: { le_pseudo: pseudoNet(pseudo) } });
      return reussie(reponse) ? { ok: true, collection: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    /**
     * Les cartes que le service connaît, pour qui veut le vérifier sans être connecté : { ok: true, etat }, où
     * « etat » vaut { empreinte, cartes, boosters }, ou null si rien n'est installé.
     */
    async lireLEtatDesCartes() {
      const reponse = await appel('POST', '/rest/v1/rpc/etat_des_cartes', { corps: {} });
      return reussie(reponse) ? { ok: true, etat: estUnObjet(reponse.donnees) ? reponse.donnees : null } : echec(reponse);
    },

    // ---------- La fin d'un compte ----------

    /** Supprime le compte de la personne connectée, avec tout ce qu'il garde en ligne. */
    async supprimerLeCompte(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/supprimer_mon_compte', { jeton: connexion.jeton, corps: {} });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },
  };
}
