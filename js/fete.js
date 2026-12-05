// GOTY Club : les confettis.
// Une gerbe jaillit de la plaque qu'on vient d'élire ; une pluie tombe du haut de l'écran quand la liste
// est complète. Ils sont dessinés dans le bloc « fete » de index.html, par-dessus la page, et s'effacent
// tout seuls. Pur décor : rien ici ne touche à la liste.

import { animationsReduites } from './dom.js';

/** Les couleurs du site qui se voient bien sur la nuit : du clair et de l'orange surtout, un peu de bleu et de violet. */
const COULEURS = ['#F3F5FF', '#FFB170', '#F3F5FF', '#FF8E44', '#AFC3FF', '#C9A6FF'];
const FORMES = ['carre', 'bande', 'bande', 'carre', 'etoile'];
/** Le nombre d'étapes du chemin d'un confetti. */
const PAS = 10;
/** Jamais plus de confettis que ça à l'écran en même temps. */
const MAXIMUM = 420;

/**
 * Le chemin d'un confetti lancé à la vitesse (vx, vy), en pixels par seconde, puis tiré vers le bas
 * par la gravité : sa position à intervalles réguliers pendant « duree » secondes.
 * Avec un « frein », il ralentit vite sur les côtés, comme un vrai morceau de papier.
 */
export function trajectoire(vx, vy, gravite, duree, pas = PAS, frein = 0) {
  const points = [];
  for (let k = 0; k <= pas; k += 1) {
    const t = (duree * k) / pas;
    const x = frein > 0 ? (vx * (1 - Math.exp(-frein * t))) / frein : vx * t;
    points.push({ x, y: vy * t + (gravite * t * t) / 2 });
  }
  return points;
}

export function creerFete(zone) {
  const hasard = (min, max) => min + Math.random() * (max - min);
  const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
  const impossible = () => animationsReduites() || typeof zone.animate !== 'function';

  /** Lance un confetti depuis le point (x, y) de l'écran. Durée et délai en millisecondes. « couleurs » : les siennes, sinon celles du site. */
  function lancer(x, y, vx, vy, { gravite, duree, delai = 0, frein = 0, couleurs = null }) {
    if (zone.childElementCount >= MAXIMUM) return;
    const confetti = document.createElement('i');
    confetti.className = `confetti confetti--${auHasard(FORMES)}`;
    confetti.style.left = `${Math.round(x)}px`;
    confetti.style.top = `${Math.round(y)}px`;
    confetti.style.background = auHasard(Array.isArray(couleurs) && couleurs.length > 0 ? couleurs : COULEURS);
    zone.append(confetti);

    // Il tourne sur lui-même et se retourne en tombant, puis s'efface sur la fin.
    const tours = hasard(-720, 720);
    const bascules = hasard(360, 1080);
    const etapes = trajectoire(vx, vy, gravite, duree / 1000, PAS, frein).map((point, k) => ({
      transform:
        `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0) ` +
        `rotate(${Math.round((tours * k) / PAS)}deg) rotateX(${Math.round((bascules * k) / PAS)}deg)`,
      opacity: Math.min(1, (PAS - k) / 3),
    }));
    const animation = confetti.animate(etapes, { duration: duree, delay: delai, easing: 'linear', fill: 'both' });
    const retirer = () => confetti.remove();
    animation.onfinish = retirer;
    animation.oncancel = retirer;
    // Filet de sécurité : si la page est en arrière-plan, l'animation n'avance pas et ne finit jamais.
    setTimeout(retirer, duree + delai + 1500);
  }

  /**
   * Une gerbe de confettis qui jaillit du point (x, y) de l'écran, vers le haut, puis retombe.
   * Deux réglages, si on veut : « couleurs », une liste de couleurs à la place de celles du site (l'or d'une
   * carte SSR, le violet d'une UR), et « tour », pour qu'ils partent dans tous les sens au lieu de jaillir vers
   * le haut (une carte qui s'ouvre en grand au milieu de l'écran).
   */
  function gerbe(x, y, nombre = 30, { couleurs = null, tour = false } = {}) {
    if (impossible()) return;
    for (let k = 0; k < nombre; k += 1) {
      const angle = ((tour ? hasard(-180, 180) : hasard(-150, -30)) * Math.PI) / 180;
      const vitesse = hasard(320, 780) * (tour ? 1.2 : 1);
      lancer(x, y, Math.cos(angle) * vitesse, Math.sin(angle) * vitesse, {
        gravite: tour ? 1100 : 1800,
        duree: hasard(900, 1300),
        delai: hasard(0, 70),
        frein: 2.2,
        couleurs,
      });
    }
  }

  /** Une pluie de confettis sur toute la largeur de l'écran : la liste est complète. */
  function pluie() {
    if (impossible()) return;
    const largeur = window.innerWidth;
    const nombre = Math.round(Math.min(Math.max(largeur / 8, 70), 170));
    for (let k = 0; k < nombre; k += 1) {
      lancer(hasard(0, largeur), -24, hasard(-70, 70), hasard(140, 420), {
        gravite: hasard(380, 620),
        duree: hasard(2400, 3600),
        delai: hasard(0, 1400),
      });
    }
  }

  return { gerbe, pluie };
}
