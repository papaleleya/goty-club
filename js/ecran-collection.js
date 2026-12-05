// GOTY Club : l'écran « Ma collection » (hors maquette).
// Les cartes gagnées dans les boosters, de la plus rare à la plus courante, ou celles qui manquent encore : le
// compteur, les doubles à vendre contre des gemmes, une recherche, une pastille par rareté pour ne voir que
// celle-là, et chaque carte en grand quand on clique dessus. Les règles (ce que vaut une carte, ce qu'est un
// double, de quel booster elle sort) sont dans js/cartes.js. La collection, elle, est gardée par le service des
// comptes, et c'est lui qui fait les ventes (voir js/classeur.js) : sans compte, on n'en a pas.
// Les cartes qui manquent ne se montrent pas au public pour l'instant (voir MANQUANTES_EN_LIGNE) : en ligne, on
// ne voit que les siennes.
// En grand, une carte qu'on a peut aussi se montrer sur son profil, en éventail : cinq au plus, la première
// au centre (« Montrer sur mon profil », voir le point 12 de outils/comptes.sql).

import { RARETES, auCentre, avecCetteCarte, bilanDuClasseur, boostersDUneCarte, exemplairesDe, sansCetteCarte, valeurDe } from './cartes.js';
import { messageDesCartes } from './classeur.js';
import { classeurDUnJoueur, collectionLue, titreDeLaCollection } from './classement.js';
import { deQui } from './joueur.js';
import { creerCarteJeu, enMilliers, eveiller, faireBrillerLesCartes, pencherLesCartes } from './carte-jeu.js';
import { FICHIERS_DES_SONS, jouerUnSonDesCartes } from './sons-cartes.js';
import { normaliser } from './logique.js';
import { chezSoi } from './menu.js';
import { attribut, creer, ecrire, reglerJauge } from './dom.js';

/**
 * Les cartes qui manquent se montrent-elles au public ? Pas pour l'instant (décidé le 5 décembre 2026) : on ne
 * sait pas, en ligne, quelles cartes on peut avoir. La collection n'y montre que les cartes qu'on a : ni les deux
 * pastilles « Mes cartes » et « Manquantes », ni la phrase de l'invitation qui propose de feuilleter toutes les
 * cartes. Là où le site est fabriqué (http://localhost:8000), elles se montrent toujours. Pour les montrer à tout
 * le monde : écrire « true », puis mettre en ligne.
 */
export const MANQUANTES_EN_LIGNE = false;

/** Vrai si les cartes qui manquent se montrent à cette adresse (« hote » : location.hostname). */
export function manquantesMontrees(hote, enLigne = MANQUANTES_EN_LIGNE) {
  return enLigne === true || chezSoi(hote);
}

/** Le nombre de cartes affichées d'un coup : au-delà, un bouton montre les suivantes. */
const PAR_PAGE = 60;

/** Le temps laissé à la personne pour finir de taper avant de refaire la grille, en millisecondes. */
const ATTENTE_DE_LA_RECHERCHE = 140;

/** La largeur d'une petite carte de la grille, et celle de la carte en grand : pour charger la bonne jaquette. */
const LARGEUR_D_UNE_PETITE_CARTE = '130px';
const LARGEUR_DE_LA_GRANDE_CARTE = '290px';

/** « 1 carte », « 12 cartes ». */
const tantDeCartes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'cartes' : 'carte'}`;

/** « 1 gemme », « 85 gemmes ». */
const tantDeGemmes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'gemmes' : 'gemme'}`;

/** « 1 double », « 5 doubles ». */
const tantDeDoubles = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'doubles' : 'double'}`;

/** Un nom entre guillemets, avec leurs espaces insécables : « RPG ». */
const entreGuillemets = (nom) => `« ${nom} »`;

/** « A », « A et B », « A, B et C ». */
function enumeration(mots) {
  if (mots.length <= 1) return mots.join('');
  return `${mots.slice(0, -1).join(', ')} et ${mots[mots.length - 1]}`;
}

/**
 * Ce que la carte en grand dit de sa place sur son profil : « place », son rang parmi les cartes montrées (0 : au
 * centre de l'éventail ; -1 : elle n'y est pas).
 */
export function phraseDeLaPlace(place) {
  if (place < 0) return '';
  return place === 0 ? "Elle est au centre de l'éventail, sur ton profil." : "Elle est dans l'éventail de ton profil.";
}

/** Ce qu'on dit quand elle montre déjà cinq cartes : lesquelles, pour qu'elle en retire une. */
export function phraseDesCinq(titres) {
  return `Tu montres déjà cinq cartes sur ton profil${titres.length > 0 ? ` : ${enumeration(titres)}` : ''}. Retires-en une d'abord.`;
}

/** Ce qu'on cherche dans une carte : le nom du jeu, son studio et son année, sans accents ni majuscules. */
const textesDesCartes = new WeakMap();
function texteDUneCarte(carte) {
  let texte = textesDesCartes.get(carte);
  if (texte === undefined) {
    texte = normaliser(`${carte.title} ${carte.studio} ${carte.annee}`);
    textesDesCartes.set(carte, texte);
  }
  return texte;
}

/**
 * Les cartes que la collection montre, dans son ordre : les plus rares d'abord, puis, dans une même rareté,
 * l'ordre du site (année après année).
 * - rarete     : le rang d'une rareté pour ne garder qu'elle, ou null pour toutes ;
 * - manquantes : faux pour les cartes que la personne a, vrai pour celles qu'elle n'a pas encore ;
 * - recherche  : ce qu'elle a tapé. Chaque mot doit se trouver dans le nom du jeu, son studio ou son année
 *                (« zelda wind », « valve 2007 »), sans tenir compte des accents ni des majuscules.
 */
export function cartesDeLaCollection(serie, classeur, rarete = null, { manquantes = false, recherche = '' } = {}) {
  const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
  return serie.cartes
    .filter((carte) => {
      if ((exemplairesDe(classeur, carte.id) > 0) === manquantes) return false;
      if (rarete !== null && carte.rarete !== rarete) return false;
      if (mots.length === 0) return true;
      const texte = texteDUneCarte(carte);
      return mots.every((mot) => texte.includes(mot));
    })
    .sort((a, b) => b.rarete - a.rarete || a.numero - b.numero);
}

/** Ce que l'écran dit sous le titre, à côté du compteur : les doubles qu'on peut vendre, ou un encouragement. */
export function indiceDeLaCollection(bilan) {
  if (bilan.uniques === 0) return 'Ouvre ton premier booster.';
  if (bilan.doublons > 0) return `${tantDeDoubles(bilan.doublons)} à vendre.`;
  if (bilan.uniques >= bilan.total) return 'Tu les as toutes.';
  return 'Aucun double à vendre.';
}

/**
 * Ce que l'écran dit quand la grille est vide : rien ne correspond à la recherche, il ne manque aucune carte, ou
 * la personne n'a pas encore de carte (de cette rareté). « rarete » est le rang de la rareté choisie, ou null.
 */
export function messageSansCarte({ manquantes = false, rarete = null, recherche = '' } = {}) {
  const sigle = rarete === null ? '' : ` ${RARETES[rarete].sigle}`;
  const cherche = String(recherche).trim();
  if (cherche) {
    return manquantes
      ? `Aucune des cartes${sigle} qui te manquent ne correspond à ${entreGuillemets(cherche)}.`
      : `Aucune de tes cartes${sigle} ne correspond à ${entreGuillemets(cherche)}.`;
  }
  if (manquantes) return `Il ne te manque aucune carte${sigle}.`;
  if (rarete === null) return "Tu n'as pas encore de carte. Ouvre ton premier booster : il y en a cinq dedans.";
  return `Tu n'as pas encore de carte${sigle}.`;
}

/** La même chose, pour la collection d'un autre joueur (on n'y voit que ses cartes). */
export function messageSansCarteDUnAutre({ rarete = null, recherche = '' } = {}) {
  const sigle = rarete === null ? '' : ` ${RARETES[rarete].sigle}`;
  const cherche = String(recherche).trim();
  if (cherche) return `Aucune de ses cartes${sigle} ne correspond à ${entreGuillemets(cherche)}.`;
  return rarete === null ? '' : `Pas de carte${sigle} dans sa collection.`;
}

/**
 * D'où sort une carte qu'on n'a pas encore, en une ou deux phrases. « noms » sont les noms de ses boosters,
 * celui où elle a le plus de chances d'abord (voir boostersDUneCarte dans js/cartes.js) : ceux qu'on peut ouvrir.
 * « fermes » : les noms de ses boosters fermés pour l'instant, qu'on ne cite que si elle ne sort d'aucun autre.
 */
export function texteDesBoosters(noms, fermes = []) {
  if (noms.length === 0) {
    // Elle ne sort que de boosters fermés pour l'instant (voir BOOSTERS_FERMES dans js/cartes.js) : on le dit.
    const lesquels = fermes.map(entreGuillemets);
    if (lesquels.length === 0) return '';
    if (lesquels.length === 1) return `Elle sortira du booster ${lesquels[0]}, qui n'est pas encore disponible.`;
    return `Elle sortira des boosters ${lesquels.slice(0, -1).join(', ')} et ${lesquels[lesquels.length - 1]}, qui ne sont pas encore disponibles.`;
  }
  if (noms.length === 1) return `Elle sort du booster ${entreGuillemets(noms[0])}.`;
  const autres = noms.slice(1).map(entreGuillemets);
  const suite = autres.length === 1 ? `du booster ${autres[0]}` : `des boosters ${autres.slice(0, -1).join(', ')} et ${autres[autres.length - 1]}`;
  return `C'est dans un booster ${entreGuillemets(noms[0])} qu'elle a le plus de chances de sortir. Elle sort aussi ${suite}.`;
}

export function creerCollection(app) {
  const compte = document.getElementById('collection-compte');
  const indice = document.getElementById('collection-indice');
  const jauge = document.getElementById('collection-jauge');
  const ouvrir = document.getElementById('collection-ouvrir');
  const vendreTout = document.getElementById('collection-vendre');
  const texteDeLaVente = document.getElementById('collection-vendre-texte');
  const message = document.getElementById('collection-message');
  const invite = document.getElementById('collection-invite');
  const champ = document.getElementById('collection-cherche');
  const vues = document.getElementById('collection-vues');
  const nombreDesMiennes = document.getElementById('collection-miennes');
  const nombreDesManquantes = document.getElementById('collection-manquantes');
  const pastilles = document.getElementById('collection-raretes');
  const filtres = document.querySelector('#ecran-collection .classeur__filtres');
  const annonce = document.getElementById('collection-annonce');
  const grille = document.getElementById('collection-grille');
  const zoneDeLaSuite = document.getElementById('collection-suite-zone');
  const suite = document.getElementById('collection-suite');
  const vide = document.getElementById('collection-vide');
  // La carte en grand.
  const fenetre = document.getElementById('carte-vue');
  const croix = document.getElementById('carte-vue-fermer');
  const placeDeLaCarte = document.getElementById('carte-vue-carte');
  const titreDeLaCarte = document.getElementById('carte-vue-titre');
  const detailDeLaCarte = document.getElementById('carte-vue-detail');
  const boostersDeLaCarte = document.getElementById('carte-vue-boosters');
  const resume = document.getElementById('carte-vue-resume');
  const vendreUne = document.getElementById('carte-vue-vendre');
  const texteDeLaVenteDUne = document.getElementById('carte-vue-vendre-texte');
  const placeSurLeProfil = document.getElementById('carte-vue-profil');
  const montrerSurLeProfil = document.getElementById('carte-vue-montrer');
  const mettreAuCentre = document.getElementById('carte-vue-centre');
  const feuilleter = document.getElementById('collection-feuilleter');
  const titre = document.querySelector('#ecran-collection [data-titre-ecran]');
  const versSonProfil = document.getElementById('collection-profil');

  // Les cartes qui manquent ne se montrent pas au public pour l'instant (voir MANQUANTES_EN_LIGNE) : ni les deux
  // pastilles du haut, ni la phrase de l'invitation qui propose de feuilleter toutes les cartes.
  const voirLesManquantes = manquantesMontrees(location.hostname);
  vues.hidden = !voirLesManquantes;
  feuilleter.hidden = !voirLesManquantes;

  let rarete = null; // la rareté affichée (son rang), ou null pour toutes
  let manquantes = false; // faux : les cartes qu'on a ; vrai : celles qu'on n'a pas encore
  let recherche = ''; // ce que la personne a tapé dans « Chercher une carte »
  let montrees = PAR_PAGE; // le nombre de cartes affichées
  let carteOuverte = null; // la carte montrée en grand
  let arreterLesClinsDOeil = null;
  let attente = 0; // le minuteur de la recherche
  let vente = false; // vrai pendant qu'une vente attend la réponse du service
  let choixEnCours = false; // vrai pendant qu'un choix de cartes à montrer attend la réponse du service
  let messageDuProfil = ''; // ce que la carte en grand dit une fois de son profil (une panne, cinq cartes déjà…)
  // La collection d'un autre joueur, quand on la regarde (« #collection-Mika ») : { pseudo, statut, classeur }, où
  // « statut » vaut 'attente', 'pret', 'introuvable' ou 'panne'. Sinon null : c'est la sienne.
  let autre = null;
  let demandeDeLAutre = 0; // change à chaque demande : une réponse arrivée trop tard est jetée
  let vu = null; // le classeur que la grille montre, et le statut qu'il avait : pour ne la refaire que s'il a changé
  let statutVu = '';

  /** Où en est le classeur de la personne (voir creerClasseur dans js/classeur.js) : son statut, et ce qui ne va pas. */
  const service = () => app.cartes.etat();
  /** Le classeur que l'écran montre : celui de la personne, ou celui du joueur qu'elle regarde. */
  const classeurMontre = () => (autre ? autre.classeur : app.classeur);

  // ---------- Le haut de l'écran ----------

  function montrerLeBilan() {
    const { statut, erreur } = service();
    const bilan = bilanDuClasseur(app.serie, classeurMontre());
    // La collection d'un autre joueur : tant qu'elle n'est pas arrivée, ou si on ne peut pas la voir, pas de compteur.
    const sansCompteur = Boolean(autre) && autre.statut !== 'pret';
    ecrire(compte, sansCompteur ? '' : `${tantDeCartes(bilan.uniques)} sur ${enMilliers(bilan.total)}`);
    // Tant que le classeur n'est pas arrivé, on ne dit pas « Ouvre ton premier booster » à quelqu'un qui en a ouvert cent.
    let texte = indiceDeLaCollection(bilan);
    if (autre) {
      if (autre.statut === 'attente') texte = 'Un instant…';
      else if (autre.statut === 'panne') texte = messageDesCartes('panne');
      else if (autre.statut === 'introuvable') texte = `Aucune collection ne se voit sous le pseudo ${entreGuillemets(autre.pseudo)}.`;
      else texte = 'Ses cartes, une fois chacune.';
    }
    // Sans compte, l'invitation posée juste dessous dit déjà tout : pas de phrase ici, ni le point qui la précède.
    else if (statut === 'sans-compte') texte = '';
    else if (statut === 'attente') texte = 'Un instant…';
    else if (statut === 'panne') texte = messageDesCartes(erreur);
    ecrire(indice, texte);
    if (indice.previousElementSibling) indice.previousElementSibling.hidden = texte === '' || sansCompteur;
    invite.hidden = Boolean(autre) || statut !== 'sans-compte';
    jauge.hidden = sansCompteur;
    reglerJauge(jauge, bilan.uniques, bilan.total, `${tantDeCartes(bilan.uniques)} sur ${enMilliers(bilan.total)}`);
    vendreTout.hidden = Boolean(autre) || bilan.doublons === 0 || statut !== 'pret';
    // La gemme est dessinée juste après le nombre, dans la page.
    ecrire(texteDeLaVente, `Vendre mes ${tantDeDoubles(bilan.doublons)} : +${enMilliers(bilan.gemmesDesDoublons)}`);
    return bilan;
  }

  /**
   * Une pastille « Toutes », puis une par rareté, de la plus rare à la plus courante, avec ce qu'on en a.
   * « Toutes » n'a pas de nombre : il est déjà sur les deux pastilles du haut.
   */
  function montrerLesPastilles(bilan) {
    const choix = [{ rang: null, nom: 'Toutes', nombre: '' }];
    for (let rang = RARETES.length - 1; rang >= 0; rang -= 1) {
      choix.push({ rang, nom: RARETES[rang].sigle, nombre: `${enMilliers(bilan.parRarete[rang].uniques)} sur ${enMilliers(bilan.parRarete[rang].total)}` });
    }
    pastilles.replaceChildren(
      ...choix.map(({ rang, nom, nombre }) => {
        const pastille = creer('button', 'rarete');
        pastille.type = 'button';
        pastille.dataset.rarete = rang === null ? '' : RARETES[rang].id;
        pastille.dataset.rang = rang === null ? '' : String(rang);
        pastille.setAttribute('aria-pressed', rang === rarete ? 'true' : 'false');
        pastille.append(creer('span', 'rarete__nom', nom));
        if (nombre) pastille.append(creer('span', 'rarete__nombre', nombre));
        if (rang !== null) attribut(pastille, 'title', RARETES[rang].nom);
        return pastille;
      }),
    );
  }

  // ---------- La grille ----------

  function caseDe(carte) {
    const exemplaires = exemplairesDe(classeurMontre(), carte.id);
    const bloc = creer('li', `classeur__case${exemplaires === 0 ? ' classeur__case--manquante' : ''}`);
    const bouton = creer('button', 'classeur__ouvrir');
    bouton.type = 'button';
    bouton.dataset.id = carte.id;
    let precision = '';
    if (exemplaires === 0) precision = ", tu ne l'as pas encore";
    else if (exemplaires > 1) precision = `, ${exemplaires} exemplaires`;
    bouton.setAttribute('aria-label', `${carte.title}, ${RARETES[carte.rarete].sigle}${precision}. Voir la carte en grand.`);
    bloc.append(creerCarteJeu(carte, { jaquettes: app.jaquettes, place: LARGEUR_D_UNE_PETITE_CARTE, eteinte: exemplaires === 0 }));
    if (exemplaires > 1) bloc.append(creer('span', 'classeur__double', `×${exemplaires}`));
    bloc.append(creer('span', 'classeur__titre', carte.title), bouton);
    return bloc;
  }

  /**
   * La grille, d'après ce qu'on regarde : ses cartes ou celles qui manquent, une rareté, une recherche. Sur
   * chacune des deux pastilles du haut : le nombre de cartes qu'on verrait en la choisissant.
   */
  function montrerLaGrille() {
    const miennes = cartesDeLaCollection(app.serie, classeurMontre(), rarete, { recherche });
    const aTrouver = cartesDeLaCollection(app.serie, classeurMontre(), rarete, { manquantes: true, recherche });
    ecrire(nombreDesMiennes, enMilliers(miennes.length));
    ecrire(nombreDesManquantes, enMilliers(aTrouver.length));

    const cartes = manquantes && !autre ? aTrouver : miennes;
    grille.replaceChildren(...cartes.slice(0, montrees).map(caseDe));
    const restantes = cartes.length - Math.min(montrees, cartes.length);
    zoneDeLaSuite.hidden = restantes === 0;
    ecrire(suite, `Afficher ${tantDeCartes(Math.min(PAR_PAGE, restantes))} de plus`);

    // Une collection qu'on ne peut pas voir : rien à dire ici, le haut de l'écran l'a dit.
    const texte = cartes.length === 0 ? texteSansCarte() : '';
    vide.hidden = texte === '';
    ecrire(vide, texte);
    return cartes.length;
  }

  /**
   * Ce que la grille dit quand elle est vide. Tant que le classeur n'est pas là (personne n'est connecté, le
   * service n'a pas encore répondu, ou il ne répond pas), « Mes cartes » ne dit pas qu'on n'a pas de carte.
   */
  function texteSansCarte() {
    if (autre) return autre.statut === 'pret' ? messageSansCarteDUnAutre({ rarete, recherche }) : '';
    const { statut, erreur } = service();
    if (!manquantes && statut === 'sans-compte') return 'Tes cartes apparaîtront ici.';
    if (!manquantes && statut === 'attente') return 'Un instant…';
    if (!manquantes && statut === 'panne') return messageDesCartes(erreur);
    return messageSansCarte({ manquantes, rarete, recherche });
  }

  /** Tout ce qui dépend du classeur : le bilan, les pastilles, la grille, et la carte ouverte en grand. */
  function montrerLeClasseur() {
    vu = classeurMontre();
    statutVu = service().statut;
    // La collection d'un autre joueur, tant qu'elle n'est pas là (ou qu'on ne peut pas la voir) : ni recherche, ni
    // pastilles des raretés.
    const sansFiltres = Boolean(autre) && autre.statut !== 'pret';
    filtres.hidden = sansFiltres;
    pastilles.hidden = sansFiltres;
    const bilan = montrerLeBilan();
    montrerLesPastilles(bilan);
    montrerLaGrille();
    if (carteOuverte) montrerLaCarte();
  }

  /**
   * Le haut de l'écran, selon qu'on regarde sa collection ou celle d'un autre joueur : le titre, le bouton vers son
   * profil (à la place d'« Ouvrir des boosters »), les deux pastilles des cartes qui manquent, le titre de l'onglet.
   */
  function montrerQui() {
    ecrire(titre, !autre ? 'Ma collection' : autre.statut === 'introuvable' ? 'Collection introuvable' : titreDeLaCollection(autre.pseudo));
    versSonProfil.hidden = !autre || autre.statut === 'introuvable';
    ouvrir.hidden = Boolean(autre);
    vues.hidden = Boolean(autre) || !voirLesManquantes;
    if (autre) document.title = autre.statut === 'introuvable' ? "Goaty Games · Collection d'un joueur" : `Goaty Games · Collection ${deQui(autre.pseudo)}`;
  }

  /** Demande au service la collection d'un autre joueur, puis la montre. */
  async function chargerLAutre(pseudo) {
    demandeDeLAutre += 1;
    const numero = demandeDeLAutre;
    autre = { pseudo, statut: 'attente', classeur: classeurDUnJoueur([]) };
    montrerQui();
    montrerLeClasseur();
    const reponse = await app.compte.lireLaCollectionDUnJoueur(pseudo);
    if (numero !== demandeDeLAutre || !autre || app.ecran !== 'collection') return;
    if (!reponse.ok) autre.statut = 'panne';
    else {
      const collection = collectionLue(reponse.collection, app.serie.parId);
      if (!collection) autre.statut = 'introuvable';
      else {
        autre = { pseudo: collection.pseudo, statut: 'pret', classeur: classeurDUnJoueur(collection.cartes) };
        // L'adresse s'écrit comme le joueur écrit son pseudo.
        const adresse = `#collection-${collection.pseudo}`;
        if (location.hash !== adresse) history.replaceState(null, '', adresse);
      }
    }
    montrerQui();
    montrerLeClasseur();
  }

  function afficher() {
    app.cartes.regarder(true); // le classeur est demandé au service des comptes, s'il n'est pas déjà là
    app.sons.chargerDesFichiers(FICHIERS_DES_SONS); // le son des gemmes sera prêt à la première vente
    if (app.collectionDe) chargerLAutre(app.collectionDe);
    else {
      autre = null;
      montrerQui();
      montrerLeClasseur();
    }
    // De temps en temps, une carte rare brille toute seule (voir faireBrillerLesCartes).
    if (!arreterLesClinsDOeil) arreterLesClinsDOeil = faireBrillerLesCartes(grille);
  }

  // Le classeur vient de changer (il est arrivé, quelqu'un s'est connecté, une vente est faite) : l'écran suit.
  app.cartes.ecouter(() => {
    if (app.ecran !== 'collection') return;
    if (autre) {
      if (carteOuverte) montrerLaCarte(); // « Tu l'as aussi. » suit son classeur à elle
      return;
    }
    if (app.classeur === vu && service().statut === statutVu) {
      montrerLeBilan();
      // Les cartes qu'elle montre sur son profil sont peut-être arrivées : la carte en grand le dit.
      if (carteOuverte) montrerLaCarte();
    } else montrerLeClasseur();
  });
  // Sans compte : la fenêtre du compte s'ouvre par-dessus la page. Une fois connecté, le classeur arrive tout seul.
  document.getElementById('collection-creer').addEventListener('click', () => app.ecranDuCompte.ouvrir('inscription'));
  document.getElementById('collection-connecter').addEventListener('click', () => app.ecranDuCompte.ouvrir('connexion'));

  function reinitialiser() {
    app.cartes.regarder(false);
    autre = null;
    demandeDeLAutre += 1;
    if (arreterLesClinsDOeil) arreterLesClinsDOeil();
    arreterLesClinsDOeil = null;
    clearTimeout(attente);
    fermerLaCarte();
    message.hidden = true;
    ecrire(message, '');
    ecrire(annonce, '');
    rarete = null;
    manquantes = false;
    recherche = '';
    champ.value = '';
    for (const vue of vues.querySelectorAll('[data-vue]')) vue.setAttribute('aria-pressed', vue.dataset.vue === 'miennes' ? 'true' : 'false');
    montrees = PAR_PAGE;
    grille.replaceChildren(); // les cartes ne restent pas dans la page quand on est sur un autre écran
  }

  // ---------- Vendre ses doubles ----------

  function direLaVente(vendues, gagnees) {
    jouerUnSonDesCartes(app.sons, 'gemmes');
    // Le texte n'est écrit qu'au moment de l'afficher, pour que les lecteurs d'écran l'annoncent.
    message.hidden = false;
    ecrire(message, `${tantDeDoubles(vendues)} ${vendues > 1 ? 'vendus' : 'vendu'} : +${tantDeGemmes(gagnees)}. Tu as maintenant ${tantDeGemmes(app.classeur.gemmes)}.`);
  }

  /**
   * Demande une vente au service des comptes, et attend sa réponse : le bouton ne répond plus d'ici là. L'écran
   * suit tout seul (voir l'écouteur du classeur, plus haut). Rend ce qui a été vendu, ou null si rien ne l'a été.
   */
  async function vendreParLeService(demander, bouton) {
    if (vente) return null;
    vente = true;
    bouton.disabled = true;
    const resultat = await demander();
    vente = false;
    bouton.disabled = false;
    if (app.ecran !== 'collection') return null;
    if (!resultat.ok) {
      app.sons.jouer('erreur');
      message.hidden = false;
      ecrire(message, messageDesCartes(resultat.erreur));
      return null;
    }
    return resultat.vendus > 0 ? resultat : null;
  }

  vendreTout.addEventListener('click', async () => {
    const vendu = await vendreParLeService(() => app.cartes.vendreLesDoubles(), vendreTout);
    if (vendu) direLaVente(vendu.vendus, vendu.gemmes);
  });

  // ---------- La recherche, les pastilles, la suite, l'autre écran ----------

  champ.addEventListener('input', () => {
    // On attend que la personne ait fini de taper : la grille n'est pas refaite à chaque lettre.
    clearTimeout(attente);
    attente = setTimeout(() => {
      recherche = champ.value;
      montrees = PAR_PAGE;
      const trouvees = montrerLaGrille();
      // Pour les lecteurs d'écran : ce que la recherche a donné.
      ecrire(annonce, recherche.trim() ? `${tantDeCartes(trouvees)} ${trouvees > 1 ? 'trouvées' : 'trouvée'}.` : '');
    }, ATTENTE_DE_LA_RECHERCHE);
  });
  vues.addEventListener('click', (evenement) => {
    const choisie = evenement.target instanceof Element ? evenement.target.closest('[data-vue]') : null;
    if (!choisie) return;
    manquantes = choisie.dataset.vue === 'manquantes';
    montrees = PAR_PAGE;
    for (const vue of vues.querySelectorAll('[data-vue]')) vue.setAttribute('aria-pressed', vue === choisie ? 'true' : 'false');
    montrerLaGrille();
  });
  pastilles.addEventListener('click', (evenement) => {
    const pastille = evenement.target instanceof Element ? evenement.target.closest('.rarete') : null;
    if (!pastille) return;
    rarete = pastille.dataset.rang === '' ? null : Number(pastille.dataset.rang);
    montrees = PAR_PAGE;
    for (const autre of pastilles.querySelectorAll('.rarete')) autre.setAttribute('aria-pressed', autre === pastille ? 'true' : 'false');
    montrerLaGrille();
  });
  suite.addEventListener('click', () => {
    montrees += PAR_PAGE;
    montrerLaGrille();
  });
  ouvrir.addEventListener('click', () => app.aller('cartes'));
  versSonProfil.addEventListener('click', () => {
    if (autre) app.aller('joueur', autre.pseudo);
  });

  // ---------- Une carte en grand ----------

  function montrerLaCarte() {
    const carte = carteOuverte;
    const exemplaires = autre ? 0 : exemplairesDe(app.classeur, carte.id);
    const rareteDeLaCarte = RARETES[carte.rarete];
    let possession = "Tu ne l'as pas encore.";
    if (exemplaires === 1) possession = 'Tu en as une.';
    else if (exemplaires > 1) possession = `Tu en as ${exemplaires}.`;
    // La carte d'un autre joueur : si la personne l'a aussi, une fois son classeur arrivé.
    if (autre) possession = service().statut === 'pret' ? (exemplairesDe(app.classeur, carte.id) > 0 ? "Tu l'as aussi." : "Tu ne l'as pas encore.") : '';
    ecrire(titreDeLaCarte, carte.title);
    ecrire(detailDeLaCarte, `${rareteDeLaCarte.sigle} · ${rareteDeLaCarte.nom} · ${tantDeGemmes(valeurDe(carte))}.${possession ? ` ${possession}` : ''}`);
    // Une carte qu'on n'a pas : de quels boosters elle peut sortir. Tant qu'il n'y a qu'un booster, rien à dire.
    const aDire = !autre && exemplaires === 0 && app.boosters.length > 1;
    boostersDeLaCarte.hidden = !aDire;
    // Les boosters qu'on peut ouvrir d'abord ; un booster fermé pour l'instant n'est cité que si elle ne sort que de lui.
    const sorties = aDire ? boostersDUneCarte(app.boosters, carte) : [];
    const nomsDes = (fermes) => sorties.filter((booster) => Boolean(booster.ferme) === fermes).map((booster) => booster.nom);
    ecrire(boostersDeLaCarte, aDire ? texteDesBoosters(nomsDes(false), nomsDes(true)) : '');
    vendreUne.hidden = Boolean(autre) || exemplaires < 2 || service().statut !== 'pret';
    ecrire(texteDeLaVenteDUne, `Vendre un double : +${enMilliers(valeurDe(carte))}`);
    montrerLaPlaceSurLeProfil(!autre && exemplaires > 0);
  }

  /**
   * Sa place sur son profil : « Montrer sur mon profil », ou « Retirer de mon profil » et « Mettre au
   * centre ». Seulement pour une carte qu'on a, une fois qu'on sait lesquelles on montre déjà.
   */
  function montrerLaPlaceSurLeProfil(aElle) {
    const preferees = app.cartes.preferees();
    const possible = aElle && service().statut === 'pret' && preferees !== null;
    const place = possible ? preferees.indexOf(carteOuverte.id) : -1;
    montrerSurLeProfil.hidden = !possible;
    ecrire(montrerSurLeProfil, place >= 0 ? 'Retirer de mon profil' : 'Montrer sur mon profil');
    mettreAuCentre.hidden = !possible || place <= 0;
    montrerSurLeProfil.disabled = choixEnCours;
    mettreAuCentre.disabled = choixEnCours;
    const texte = messageDuProfil || (possible ? phraseDeLaPlace(place) : '');
    placeSurLeProfil.hidden = texte === '';
    ecrire(placeSurLeProfil, texte);
  }

  /** Une carte montrée sort du profil ; une autre y entre, au centre (null s'il y en a déjà cinq). */
  const retirerOuMontrer = (preferees, id) => (preferees.includes(id) ? sansCetteCarte(preferees, id) : avecCetteCarte(preferees, id));

  /**
   * Change les cartes montrées sur le profil : « calculer » reçoit celles d'aujourd'hui et la carte ouverte, et
   * rend les nouvelles (ou null s'il y en a déjà cinq). Le service les garde ; la carte en grand suit.
   */
  async function changerLeProfil(calculer) {
    const preferees = app.cartes.preferees();
    if (!carteOuverte || choixEnCours || preferees === null) return;
    const id = carteOuverte.id;
    const retiree = calculer === retirerOuMontrer && preferees.includes(id);
    const nouvelles = calculer(preferees, id);
    if (nouvelles === null) {
      app.sons.jouer('erreur');
      messageDuProfil = phraseDesCinq(preferees.map((une) => app.serie.parId.get(une)).filter(Boolean).map((une) => une.title));
      montrerLaCarte();
      return;
    }
    choixEnCours = true;
    messageDuProfil = '';
    montrerLaCarte();
    const resultat = await app.cartes.choisirLesPreferees(nouvelles);
    choixEnCours = false;
    app.sons.jouer(resultat.ok ? 'copie' : 'erreur');
    if (!resultat.ok) messageDuProfil = messageDesCartes(resultat.erreur);
    else if (retiree) messageDuProfil = "Elle n'est plus sur ton profil.";
    if (carteOuverte && carteOuverte.id === id) montrerLaCarte();
  }

  function ouvrirLaCarte(id) {
    const carte = app.serie.parId.get(id);
    if (!carte) return;
    carteOuverte = carte;
    messageDuProfil = '';
    const aElle = exemplairesDe(classeurMontre(), id) > 0;
    // Les cartes qu'elle montre sur son profil : demandées une fois, la première fois qu'elle ouvre une des siennes.
    if (aElle && !autre && app.cartes.preferees() === null) app.cartes.lireLesPreferees();
    const grande = creerCarteJeu(carte, { jaquettes: app.jaquettes, place: LARGEUR_DE_LA_GRANDE_CARTE, eteinte: !aElle });
    if (aElle) eveiller(grande); // en grand, la carte qu'on a brille sans arrêt : il n'y en a qu'une
    placeDeLaCarte.replaceChildren(grande);
    montrerLaCarte();
    if (!fenetre.open) {
      if (typeof fenetre.showModal === 'function') fenetre.showModal();
      else fenetre.setAttribute('open', '');
    }
    titreDeLaCarte.focus({ preventScroll: true });
  }

  function fermerLaCarte() {
    carteOuverte = null;
    placeDeLaCarte.replaceChildren();
    if (!fenetre.open) return;
    if (typeof fenetre.close === 'function') fenetre.close();
    else fenetre.removeAttribute('open');
  }

  pencherLesCartes(placeDeLaCarte);
  grille.addEventListener('click', (evenement) => {
    const bouton = evenement.target instanceof Element ? evenement.target.closest('.classeur__ouvrir') : null;
    if (bouton) ouvrirLaCarte(bouton.dataset.id);
  });
  croix.addEventListener('click', fermerLaCarte);
  // Un clic à côté de la fenêtre la ferme : c'est alors la fenêtre elle-même qui reçoit le clic, hors de son
  // cadre. La touche Échap la ferme aussi : le navigateur s'en charge.
  fenetre.addEventListener('click', (evenement) => {
    if (evenement.target !== fenetre) return;
    const cadre = fenetre.getBoundingClientRect();
    const dedans =
      evenement.clientX >= cadre.left && evenement.clientX <= cadre.right && evenement.clientY >= cadre.top && evenement.clientY <= cadre.bottom;
    if (!dedans) fermerLaCarte();
  });
  fenetre.addEventListener('close', () => {
    carteOuverte = null;
    placeDeLaCarte.replaceChildren();
  });
  resume.addEventListener('click', () => {
    if (carteOuverte && app.fiche) app.fiche.ouvrir(carteOuverte.id);
  });
  montrerSurLeProfil.addEventListener('click', () => changerLeProfil(retirerOuMontrer));
  mettreAuCentre.addEventListener('click', () => changerLeProfil(auCentre));
  vendreUne.addEventListener('click', async () => {
    if (!carteOuverte) return;
    const id = carteOuverte.id;
    const vendu = await vendreParLeService(() => app.cartes.vendreDesDoubles(id, 1), vendreUne);
    if (vendu) direLaVente(vendu.vendus, vendu.gemmes); // la grille, le compteur et la carte en grand ont suivi
  });

  return { afficher, reinitialiser };
}
