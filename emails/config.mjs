// Point d'entrée unique vers les réglages. Les tests posent leur propre boutique dans globalThis.__BOUTIQUE avant de charger le reste.
import boutique from '../boutique/config.mjs';
import choisi from '../boutique/style.mjs';
import { THEMES } from './themes.mjs';
import { contraste } from './couleurs.mjs';
const lu = globalThis.__BOUTIQUE ?? boutique;
// Un mot, accordé. un « un objet » · le « l’objet » · e « » ou « e » (arrivé, arrivée).
const accorder = ({ un, des, feminin = false }) => { const voyelle = /^[aeiouyhâàéèêëîïôûœ]/i.test(un);
  return { nom: un, noms: des, un: `${feminin ? 'une' : 'un'} ${un}`, le: voyelle ? `l’${un}` : `${feminin ? 'la' : 'le'} ${un}`, les: `les ${des}`, votre: `votre ${un}`, vos: `vos ${des}`, e: feminin ? 'e' : '', pron: feminin ? 'la' : 'le' }; };
export const C = { ...lu, rayons: lu.rayons.map((r) => { const V = accorder(r); return { ...r, V, les: V.les, votre: V.votre, vos: V.vos }; }) };
export const SITE = C.boutique.site.replace(/\/+$/, ''), HOTE = new URL(C.boutique.site).host;
// Le style en service (boutique/style.mjs) : ses réglages passent avant ceux de config.design. __STYLE : sert à comparer des directions (outils/extrait.mjs).
export const STYLE = globalThis.__STYLE !== undefined ? globalThis.__STYLE : globalThis.__BOUTIQUE ? null : choisi;
const S = STYLE?.design ?? {}, D = C.design, nom = S.theme ?? D.theme, base = THEMES[nom];
if (!base) throw new Error(`Thème inconnu : ${nom}. Choix : ${Object.keys(THEMES).join(', ')}`);
// Une clé mal écrite serait ignorée en silence : on la refuse.
const CLES = { '': ['theme', 'align', 'couleurs', 'polices', 'titre', 'geant', 'arrondi', 'logo'], couleurs: [...Object.keys(base.couleurs), 'bouton', 'surBouton', 'page'], polices: ['titre', 'texte'], titre: ['graisse', 'espace', 'casse', 'taille'], geant: ['graisse', 'espace'], arrondi: ['bouton', 'image'] };
for (const [ou, d] of [['config.design', D], [`style « ${STYLE?.nom} »`, S]]) for (const [partie, permis] of Object.entries(CLES)) for (const k of Object.keys((partie ? d[partie] : d) ?? {})) if (!permis.includes(k)) throw new Error(`${ou} : « ${partie ? partie + '.' : ''}${k} » n’existe pas. Choix : ${permis.join(', ')}`);
const teintes = { ...base.couleurs, ...D.couleurs, ...S.couleurs }, mele = (k) => ({ ...base[k], ...D[k], ...S[k] });
// page : ce qui entoure l'email sur un ordinateur. alerte : le message d'erreur de la fenêtre, lisible sur son fond.
export const T = { ...base, bouton: teintes.encre, surBouton: teintes.carte, page: teintes.fond, alerte: ['#A3261A', '#FFB4A8'].find((x) => contraste(x, teintes.carte) >= 4.5) ?? teintes.encre, ...teintes, align: S.align ?? D.align ?? 'center', titre: mele('titre'), geant: mele('geant'), arrondi: mele('arrondi'), polices: mele('polices') };

export const V = accorder(C.mots);   // le mot qui vaut pour toute la boutique ; celui d'un rayon : rayon.V
export const maj = (s) => s[0].toUpperCase() + s.slice(1);

export const euros = (n) => new Intl.NumberFormat(C.boutique.langue, { style: 'currency', currency: C.boutique.devise }).format(n);
export const euroRond = (n) => new Intl.NumberFormat(C.boutique.langue, { style: 'currency', currency: C.boutique.devise, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
export const jour = (d) => new Intl.DateTimeFormat(C.boutique.langue, { day: 'numeric', month: 'long', timeZone: C.boutique.fuseau }).format(new Date(d)).replace(/^1(?=\s)/, '1er').replace(' ', '\u00a0');   // « 6 janvier » ne se coupe jamais en deux lignes
export const mois = (d) => new Intl.DateTimeFormat(C.boutique.langue, { month: 'long', year: 'numeric', timeZone: C.boutique.fuseau }).format(new Date(d));
export const rayon = (r) => `/collections/${r.collection}`;
