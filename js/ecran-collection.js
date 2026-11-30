// GOTY Club : l'écran « Ma collection » (hors maquette).
// Les cartes gagnées dans les boosters, de la plus rare à la plus courante : le compteur, les doubles à vendre
// contre des gemmes, une pastille par rareté pour ne voir que celle-là, et chaque carte en grand quand on
// clique dessus. Les règles (ce que vaut une carte, ce qu'est un double) sont dans js/cartes.js.

import { RARETES, bilanDuClasseur, exemplairesDe, valeurDe, vendre, vendreLesDoublons } from './cartes.js';
import { creerCarteJeu, enMilliers, eveiller, faireBrillerLesCartes, pencherLesCartes } from './carte-jeu.js';
import { SONS_DES_CARTES } from './sons-cartes.js';
import { attribut, creer, ecrire, reglerJauge } from './dom.js';

/** Le nombre de cartes affichées d'un coup : au-delà, un bouton montre les suivantes. */
const PAR_PAGE = 60;

/** La largeur d'une petite carte de la grille, et celle de la carte en grand : pour charger la bonne jaquette. */
const LARGEUR_D_UNE_PETITE_CARTE = '130px';
const LARGEUR_DE_LA_GRANDE_CARTE = '290px';

/** « 1 carte », « 12 cartes ». */
const tantDeCartes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'cartes' : 'carte'}`;

/** « 1 gemme », « 85 gemmes ». */
const tantDeGemmes = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'gemmes' : 'gemme'}`;

/** « 1 double », « 5 doubles ». */
const tantDeDoubles = (nombre) => `${enMilliers(nombre)} ${nombre > 1 ? 'doubles' : 'double'}`;

/**
 * Les cartes d'un classeur, dans l'ordre où la collection les montre : les plus rares d'abord, puis, dans une
 * même rareté, l'ordre du site (année après année). « rarete » : le rang d'une rareté pour ne garder qu'elle,
 * ou null pour toutes.
 */
export function cartesDeLaCollection(serie, classeur, rarete = null) {
  return serie.cartes
    .filter((carte) => exemplairesDe(classeur, carte.id) > 0 && (rarete === null || carte.rarete === rarete))
    .sort((a, b) => b.rarete - a.rarete || a.numero - b.numero);
}

/** Ce que l'écran dit sous le titre, à côté du compteur : les doubles qu'on peut vendre, ou un encouragement. */
export function indiceDeLaCollection(bilan) {
  if (bilan.uniques === 0) return 'Ouvre ton premier booster.';
  if (bilan.doublons > 0) return `${tantDeDoubles(bilan.doublons)} à vendre.`;
  if (bilan.uniques >= bilan.total) return 'Tu les as toutes.';
  return 'Aucun double à vendre.';
}

export function creerCollection(app) {
  const compte = document.getElementById('collection-compte');
  const indice = document.getElementById('collection-indice');
  const jauge = document.getElementById('collection-jauge');
  const ouvrir = document.getElementById('collection-ouvrir');
  const vendreTout = document.getElementById('collection-vendre');
  const texteDeLaVente = document.getElementById('collection-vendre-texte');
  const message = document.getElementById('collection-message');
  const pastilles = document.getElementById('collection-raretes');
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
  const resume = document.getElementById('carte-vue-resume');
  const vendreUne = document.getElementById('carte-vue-vendre');
  const texteDeLaVenteDUne = document.getElementById('carte-vue-vendre-texte');

  let rarete = null; // la rareté affichée (son rang), ou null pour toutes
  let montrees = PAR_PAGE; // le nombre de cartes affichées
  let carteOuverte = null; // la carte montrée en grand
  let arreterLesClinsDOeil = null;

  // ---------- Le haut de l'écran ----------

  function montrerLeBilan() {
    const bilan = bilanDuClasseur(app.serie, app.classeur);
    ecrire(compte, `${tantDeCartes(bilan.uniques)} sur ${enMilliers(bilan.total)}`);
    ecrire(indice, indiceDeLaCollection(bilan));
    reglerJauge(jauge, bilan.uniques, bilan.total, `${tantDeCartes(bilan.uniques)} sur ${enMilliers(bilan.total)}`);
    vendreTout.hidden = bilan.doublons === 0;
    // La gemme est dessinée juste après le nombre, dans la page.
    ecrire(texteDeLaVente, `Vendre mes ${tantDeDoubles(bilan.doublons)}\u00a0: +${enMilliers(bilan.gemmesDesDoublons)}`);
    return bilan;
  }

  /** Une pastille « Toutes », puis une par rareté, de la plus rare à la plus courante, avec ce qu'on en a. */
  function montrerLesPastilles(bilan) {
    const choix = [{ rang: null, nom: 'Toutes', nombre: `${enMilliers(bilan.uniques)}` }];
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
        pastille.append(creer('span', 'rarete__nom', nom), creer('span', 'rarete__nombre', nombre));
        if (rang !== null) attribut(pastille, 'title', RARETES[rang].nom);
        return pastille;
      }),
    );
    pastilles.hidden = bilan.uniques === 0;
  }

  // ---------- La grille ----------

  function caseDe(carte) {
    const exemplaires = exemplairesDe(app.classeur, carte.id);
    const bloc = creer('li', 'classeur__case');
    const bouton = creer('button', 'classeur__ouvrir');
    bouton.type = 'button';
    bouton.dataset.id = carte.id;
    bouton.setAttribute('aria-label', `${carte.title}, ${RARETES[carte.rarete].sigle}${exemplaires > 1 ? `, ${exemplaires} exemplaires` : ''}. Voir la carte en grand.`);
    bloc.append(creerCarteJeu(carte, { jaquettes: app.jaquettes, place: LARGEUR_D_UNE_PETITE_CARTE }));
    if (exemplaires > 1) bloc.append(creer('span', 'classeur__double', `×${exemplaires}`));
    bloc.append(creer('span', 'classeur__titre', carte.title), bouton);
    return bloc;
  }

  function montrerLaGrille() {
    const cartes = cartesDeLaCollection(app.serie, app.classeur, rarete);
    grille.replaceChildren(...cartes.slice(0, montrees).map(caseDe));
    const restantes = cartes.length - Math.min(montrees, cartes.length);
    zoneDeLaSuite.hidden = restantes === 0;
    ecrire(suite, `Afficher ${tantDeCartes(Math.min(PAR_PAGE, restantes))} de plus`);

    const aucune = cartes.length === 0;
    vide.hidden = !aucune;
    if (aucune) {
      const aucuneDuTout = rarete === null;
      ecrire(vide, aucuneDuTout ? "Tu n'as pas encore de carte. Ouvre ton premier booster\u00a0: il y en a cinq dedans." : `Tu n'as pas encore de carte ${RARETES[rarete].sigle}.`);
    }
  }

  function afficher() {
    app.relireLesCartes();
    const bilan = montrerLeBilan();
    montrerLesPastilles(bilan);
    montrerLaGrille();
    // De temps en temps, une carte rare brille toute seule (voir faireBrillerLesCartes).
    if (!arreterLesClinsDOeil) arreterLesClinsDOeil = faireBrillerLesCartes(grille);
  }

  function reinitialiser() {
    if (arreterLesClinsDOeil) arreterLesClinsDOeil();
    arreterLesClinsDOeil = null;
    fermerLaCarte();
    message.hidden = true;
    ecrire(message, '');
    rarete = null;
    montrees = PAR_PAGE;
    grille.replaceChildren(); // les cartes ne restent pas dans la page quand on est sur un autre écran
  }

  // ---------- Vendre ses doubles ----------

  function direLaVente(vendues, gagnees) {
    app.sons.jouerNotes(SONS_DES_CARTES.gemmes);
    // Le texte n'est écrit qu'au moment de l'afficher, pour que les lecteurs d'écran l'annoncent.
    message.hidden = false;
    ecrire(message, `${tantDeDoubles(vendues)} ${vendues > 1 ? 'vendus' : 'vendu'}\u00a0: +${tantDeGemmes(gagnees)}. Tu as maintenant ${tantDeGemmes(app.classeur.gemmes)}.`);
  }

  vendreTout.addEventListener('click', () => {
    app.relireLesCartes();
    const vente = vendreLesDoublons(app.serie, app.classeur);
    if (vente.vendues === 0) return;
    app.changerCartes(vente.classeur);
    afficher();
    direLaVente(vente.vendues, vente.gemmes);
  });

  // ---------- Les pastilles, la suite, l'autre écran ----------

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

  // ---------- Une carte en grand ----------

  function montrerLaCarte() {
    const carte = carteOuverte;
    const exemplaires = exemplairesDe(app.classeur, carte.id);
    const rareteDeLaCarte = RARETES[carte.rarete];
    ecrire(titreDeLaCarte, carte.title);
    ecrire(
      detailDeLaCarte,
      `${rareteDeLaCarte.sigle} · ${rareteDeLaCarte.nom} · ${tantDeGemmes(valeurDe(carte))}. ${exemplaires > 1 ? `Tu en as ${exemplaires}.` : 'Tu en as une.'}`,
    );
    vendreUne.hidden = exemplaires < 2;
    ecrire(texteDeLaVenteDUne, `Vendre un double\u00a0: +${enMilliers(valeurDe(carte))}`);
  }

  function ouvrirLaCarte(id) {
    const carte = app.serie.parId.get(id);
    if (!carte || exemplairesDe(app.classeur, id) === 0) return;
    carteOuverte = carte;
    const grande = creerCarteJeu(carte, { jaquettes: app.jaquettes, place: LARGEUR_DE_LA_GRANDE_CARTE });
    eveiller(grande); // en grand, la carte brille sans arrêt : il n'y en a qu'une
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
  vendreUne.addEventListener('click', () => {
    if (!carteOuverte) return;
    app.relireLesCartes();
    const avant = app.classeur.gemmes;
    const apres = vendre(app.serie, app.classeur, carteOuverte.id, 1);
    if (apres === app.classeur) return;
    app.changerCartes(apres);
    afficher(); // la grille et le compteur suivent
    montrerLaCarte();
    direLaVente(1, apres.gemmes - avant);
  });

  return { afficher, reinitialiser };
}
