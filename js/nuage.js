// GOTY Club : le nuage (hors maquette). Tout ce que le site demande au service qui garde les comptes.
//
// Ce service est Supabase : une base de données en ligne, avec la connexion des joueurs. Le site lui parle
// directement, avec « fetch », sans bibliothèque. Deux sortes d'adresses : « /auth/v1/… » pour la connexion,
// « /rest/v1/… » pour les tables (c'est outils/comptes.sql qui installe les tables et leurs règles).
//
// La clé écrite ici est la clé publique du projet (« publishable key ») : elle est faite pour être lue par tout
// le monde, comme l'adresse. Ce qui protège les données, ce sont les règles des tables : chacun ne lit et
// n'écrit que ses lignes, et quelqu'un qui n'est pas connecté ne lit rien. La clé secrète du projet, elle, ne
// doit jamais entrer dans le site.
//
// Chaque demande rend { ok: true, … } ou { ok: false, erreur }, « erreur » étant l'une des pannes que
// js/comptes.js sait dire (voir messageDErreur). Rien ici ne plante : une panne de réseau est une réponse
// comme une autre.

import { SAUVEGARDES, adresseDuPseudo, connexionLue, pseudoNet } from './comptes.js';

/** L'adresse du projet qui garde les comptes, et sa clé publique. */
export const ADRESSE_DU_NUAGE = 'https://hauzvpzsnbvjtspjtewo.supabase.co';
export const CLE_PUBLIQUE = 'sb_publishable_PYSJxylzjdwfqRMSXZcHPQ_JE8r3-yk';

/** Le temps qu'on laisse au service pour répondre, en millisecondes. Au-delà, c'est une panne. */
const ATTENTE = 15000;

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
  // Un garde-fou des tables. Celui des sauvegardes : elle dépasse la taille permise. Un autre (une adresse
  // e-mail qui n'en est pas une) : c'est un refus.
  if (code === '23514') return message.includes('sauvegardes_taille') ? 'trop-gros' : 'refus';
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
  async function appel(methode, chemin, { corps, jeton, preference } = {}) {
    const entetes = { apikey: cle };
    if (corps !== undefined) entetes['Content-Type'] = 'application/json';
    // Le jeton de la personne connectée dit aux tables qui demande. La clé publique, elle, ne va jamais là.
    if (jeton) entetes.Authorization = `Bearer ${jeton}`;
    if (preference) entetes.Prefer = preference;
    const coupure = typeof AbortController === 'function' ? new AbortController() : null;
    const minuteur = coupure ? setTimeout(() => coupure.abort(), attente) : 0;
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

    /** Les dates des trois sauvegardes du compte : { maj_liste, maj_goat, maj_cartes }, null pour une sauvegarde jamais envoyée. */
    async lireLesDates(connexion) {
      return ligneDe(await appel('GET', `/rest/v1/sauvegardes?select=${dates}`, { jeton: connexion.jeton }));
    },

    /** Les sauvegardes demandées (« noms », pris dans SAUVEGARDES), avec leur date. */
    async lireLesSauvegardes(connexion, noms = SAUVEGARDES) {
      const colonnes = noms.flatMap((nom) => [nom, `maj_${nom}`]).join(',');
      return ligneDe(await appel('GET', `/rest/v1/sauvegardes?select=${colonnes}`, { jeton: connexion.jeton }));
    },

    /** Envoie des sauvegardes ({ liste, goat, cartes }, une ou plusieurs). Rend leurs nouvelles dates. */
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

    // ---------- La fin d'un compte ----------

    /** Supprime le compte de la personne connectée, avec tout ce qu'il garde en ligne. */
    async supprimerLeCompte(connexion) {
      const reponse = await appel('POST', '/rest/v1/rpc/supprimer_mon_compte', { jeton: connexion.jeton, corps: {} });
      return reussie(reponse) ? { ok: true } : echec(reponse);
    },
  };
}
