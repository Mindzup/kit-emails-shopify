// De quoi composer les 19 emails sans toucher à une boutique : produits inventés, images dessinées ici. Sert aux contrôles et à l'aperçu avant l'installation.
import { C, SITE, V, maj } from '../emails/config.mjs';
// Des objets modelés à la lumière (dégradés) plutôt que des aplats : on juge mieux un style. Ils servent aussi de photos de tête à la boutique d'exemple.
const TONS = [['#E9E4DC', '#D3CABD', '#C4694A', '#7D3524'], ['#DDE4E1', '#C2CECA', '#4E7C74', '#274842'], ['#ECE0D2', '#DBC7B0', '#E9DFCF', '#AE977A'], ['#DCE0E8', '#C1C8D6', '#40557F', '#1E2B49']];
const OBJETS = [
  (f, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="6" cy="2" rx="92" ry="13" fill="#000" opacity=".22" filter="url(#o)"/><path d="M-22-262h44v52c0 26 62 58 62 124C84-26 44 0 0 0s-84-26-84-86c0-66 62-98 62-124z" fill="url(#${f})"/><ellipse cy="-262" rx="22" ry="6" fill="#000" opacity=".45"/></g>`,
  (f, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="6" cy="2" rx="74" ry="11" fill="#000" opacity=".22" filter="url(#o)"/><path d="M-60-150V-14C-60-4-34 0 0 0s60-4 60-14v-136z" fill="url(#${f})"/><ellipse cy="-150" rx="60" ry="14" fill="#F6EBD8"/><path d="M0-150v-20" stroke="#3a2a20" stroke-width="3"/><path d="M0-206c14 18 12 36 0 38-12-2-14-20 0-38z" fill="#FFC46B"/><ellipse cy="-184" rx="60" ry="46" fill="#FFD48A" opacity=".28" filter="url(#o)"/></g>`,
  (f, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="4" cy="0" rx="150" ry="14" fill="#000" opacity=".2" filter="url(#o)"/><path d="M-150-34h300c0 24-66 34-150 34s-150-10-150-34z" fill="url(#${f})"/><ellipse cy="-34" rx="150" ry="22" fill="url(#${f})"/><ellipse cy="-33" rx="132" ry="16" fill="#000" opacity=".13"/></g>`,
  (f, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="6" cy="2" rx="104" ry="13" fill="#000" opacity=".22" filter="url(#o)"/><path d="M-34-210c-4 20-70 42-70 118C-104-26-54 0 0 0s104-26 104-92c0-76-66-98-70-118z" fill="url(#${f})"/><ellipse cy="-210" rx="34" ry="8" fill="#000" opacity=".45"/></g>`,
];
const scene = (l, a, ton, dedans, sol = .7) => { const [clair, ombre] = TONS[ton]; return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${a}" width="${l * 2}" height="${a * 2}" preserveAspectRatio="xMidYMid slice"><defs><filter id="o" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="9"/></filter><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="${ombre}"/></linearGradient>${TONS.map(([, , c, s], i) => `<linearGradient id="c${i}"><stop stop-color="${c}" stop-opacity="1"/><stop offset=".3" stop-color="${c}"/><stop offset="1" stop-color="${s}"/></linearGradient>`).join('')}</defs><rect width="${l}" height="${a}" fill="${clair}"/><rect width="${l}" height="${a}" fill="url(#m)"/><rect y="${a * sol}" width="${l}" height="${a * (1 - sol)}" fill="${ombre}"/><rect y="${a * sol}" width="${l}" height="${a * (1 - sol)}" fill="#fff" opacity=".18"/>${dedans}</svg>`)}`; };
// La boutique de démonstration a ses vases et ses promos. Une vraie boutique, tant que ses clés manquent, voit des cases neutres : jamais les produits ou les offres d'une autre.
export const DEMO = C.boutique.shopify === 'maison-exemple.myshopify.com';
const neutre = (i) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800"><rect width="400" height="400" fill="${['#D9D9D6', '#CFD0CE', '#E1E0DC', '#C8CAC9'][i % 4]}"/><circle cx="200" cy="176" r="62" fill="#fff" opacity=".55"/><text x="200" y="300" font-family="Arial,sans-serif" font-size="22" text-anchor="middle" fill="#55585A">Votre produit</text></svg>`)}`;
const dessin = (i) => { if (!DEMO) return neutre(i); const t = (i + Math.floor(i / 4)) % 4, f = i % 4; return scene(400, 400, t, OBJETS[f](`c${(t + 2 * (i % 2)) % 4}`, 200, f === 2 ? 296 : 322, f === 2 ? 1.05 : .98)); };
// Une composition par photo de tête, pour la démonstration seulement.
if (DEMO && !Object.keys(C.photos).length) {
  const P = (t, d) => ({ url: scene(800, 700, t, d, .72), alt: 'Vases, bougies et plateaux sur une table claire' });
  Object.assign(C.photos, {
    accueil: P(0, OBJETS[2]('c2', 300, 596, 1.5) + OBJETS[0]('c0', 250, 566, 1.55) + OBJETS[1]('c3', 420, 580, 1) + OBJETS[3]('c1', 610, 606, 1.25)),
    detail: P(1, OBJETS[3]('c3', 330, 600, 1.8) + OBJETS[1]('c2', 600, 616, 1.05)), nouveautes: P(3, OBJETS[1]('c0', 220, 600, 1.2) + OBJETS[0]('c3', 420, 590, 1.6) + OBJETS[1]('c2', 610, 612, .9)),
    duo: P(2, OBJETS[0]('c1', 290, 600, 1.7) + OBJETS[0]('c0', 520, 612, 1.35)), preferes: P(1, OBJETS[2]('c2', 400, 610, 1.9) + OBJETS[1]('c0', 330, 580, 1.15) + OBJETS[1]('c3', 490, 586, .85)),
    merci: P(2, OBJETS[1]('c1', 400, 604, 1.9)), autrement: P(0, OBJETS[1]('c1', 250, 604, 1.5) + OBJETS[2]('c3', 520, 620, 1.25)), code: P(3, OBJETS[3]('c2', 400, 610, 1.9)), aurevoir: P(1, OBJETS[0]('c2', 400, 606, 1.9)), petits: P(0, [1, 2, 3].map((n) => OBJETS[1](`c${n}`, 60 + n * 170, 606, .95)).join('')),
  });
}
const produit = (i, famille) => ({ titre: `${maj(C.rayons.find((r) => r.cle === famille)?.un ?? V.nom)} d’exemple ${i + 1}`, prix: 19.9 + (i % 4) * 7, des: i % 4 === 3, image: dessin(i), url: `${SITE}/products/exemple-${i + 1}`, famille });
const R = C.rayons.map((r) => r.cle), classement = Array.from({ length: 9 }, (_, i) => produit(i, R[Math.floor(i / 3) % R.length]));
const article = (p, o = {}) => ({ titre: p.titre, variante: 'Taille unique', quantite: 1, prix: p.prix, image: p.image, url: p.url, famille: p.famille, matiere: null, ...o });
const coupon = { code: `${C.reduction.prefixe}-7K2M9Q`, pourcent: C.reduction.pourcent, fin: new Date(Date.now() + 7 * 864e5) }, desinscription = `${SITE}/desinscription-exemple`, reprise = `${SITE}/checkouts/exemple/recover?key=exemple`;
const TEXTES = ['Très belle qualité, reçu rapidement et bien emballé. Je suis ravie de mon achat.', 'Un cadeau parfait pour ma sœur, elle a adoré. Livraison rapide, merci beaucoup !', 'Magnifique, conforme à la photo. Je recommande cette boutique les yeux fermés.', 'Belle finition et envoi soigneux. Très satisfait, je reviendrai avec plaisir.'];
const si = (serie) => (C.reduction[serie] ? coupon : undefined);   // code désactivé pour cette série : l'email est sauté, comme en vrai
export const remises = [{ pourcent: 15, minimum: 2 }, { pourcent: 20, minimum: 3 }];
export const donnees = {
  paniers: { articles: [article(classement[0])], reprise, desinscription, coupon: si('paniers') },
  panierDouble: { articles: [article(classement[0]), article(classement[4], { quantite: 2 })], reprise, desinscription, remiseAuto: { pourcent: 15 } },
  panierPerso: { articles: [article(classement[1], { titre: `${maj(V.nom)} avec prénom`, personnalise: true })], reprise, desinscription, coupon: si('paniers') },
  bienvenue: { coupon, remises, meilleurs: classement.slice(0, 4), desinscription },
  conversion: { coupon: si('conversion'), remises, desinscription, meilleurs: classement.slice(0, 4), petits: C.petitPrix ? [0, 1, 2, 3].map((i) => ({ ...produit(i), des: false, prix: Math.round(C.petitPrix * .8 * 100) / 100 })) : [], plafond: C.petitPrix, parRayon: R.map((r) => classement.filter((p) => p.famille === r).slice(0, 2)), nouveautes: classement.slice(4, 8), note: { moyenne: 4.8, nombre: 126 }, avis: !C.avis ? [] : TEXTES.map((texte, i) => ({ texte, nom: ['Camille', 'Dominique', null, 'Alix'][i], date: '2026-11-05', note: 5, verifie: true, langue: null })) },
  achat: { articles: [article(classement[0])], numero: '#1024', famille: null, suggestions: classement.slice(3, 7), nouveautes: classement.slice(4, 8), meilleurs: classement.slice(0, 6), remises, coupon: si('merci'), desinscription },
  classement,
};
