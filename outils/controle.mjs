// Contrôle des 19 emails avec les réglages de la boutique : faits, promesses, mots interdits, contrastes, poids, rendu. node outils/kit.mjs controle
import { C, T, SITE } from '../emails/config.mjs';
import { FLOW_PANIERS } from '../emails/paniers.mjs'; import { FLOW_BIENVENUE } from '../emails/bienvenue.mjs'; import { FLOW_CONVERSION } from '../emails/conversion.mjs'; import { FLOW_ACHAT, accorder } from '../emails/achat.mjs';
import { donnees as D } from './exemple.mjs';
import { contraste } from '../emails/couleurs.mjs'; import { net, texteVisible, verifierRendu } from './rendu.mjs'; import { PHRASES } from '../emails/socle.mjs';
export { contraste };
export const FLOWS = [{ cle: 'paniers', nom: 'Paiement abandonné', F: FLOW_PANIERS, d: D.paniers }, { cle: 'bienvenue', nom: 'Bienvenue', F: FLOW_BIENVENUE, d: D.bienvenue }, { cle: 'conversion', nom: 'Conversion', F: FLOW_CONVERSION, d: D.conversion }, { cle: 'achat', nom: 'Après l’achat', F: FLOW_ACHAT, d: { ...D.achat, ...accorder(D.achat.articles, D.classement) } }];

// Interdits partout : fausse urgence, promesses de santé, allégations qu'il faudrait prouver. La boutique ajoute les siens dans config.interdits.
export const INTERDITS = [/plus que \d+ (h|heure|minute|jour|exemplaire|en stock)/i, /derni[èe]re chance/i, /d[ée]p[êe]chez-vous/i, /offre limit[ée]e/i, /stocks? limit[ée]s?/i, /ne ratez pas/i, /gu[ée]ri(t|r|son)/i, /hypoallerg[ée]nique/i, /100 ?% naturel/i, /satisfait ou rembours[ée]/i, /meilleur prix garanti/i, /porte-bonheur/i];
const PAIRES = [['surBouton', 'bouton', 4.5], ['encre', 'carte', 4.5], ['encre', 'fond', 4.5], ['gris', 'carte', 4.5], ['gris', 'fond', 4.5], ['accent', 'carte', 4.5], ['accent', 'fond', 4.5], ['surNuit', 'nuit', 4.5], ['grisNuit', 'nuit', 4.5], ['petitNuit', 'nuit', 4.5], ['accentNuit', 'nuit', 4.5]];

// Une ligne du texte est présente si ses mots importants (chiffres, prix, codes, mots de plus de 3 lettres) sont tous dans l'email.
const contient = (vu, l) => vu.includes(l) || l.split(/[\s,()]+/).filter((m) => m.length > 3 || /\d/.test(m)).every((m) => vu.toLowerCase().includes(m.toLowerCase().replace(/[.:]$/, '')));
export function controler() {
  const E = [], ok = { n: 0 }, v = (c, m) => { ok.n++; if (!c) E.push(m); };
  // Réglages
  v(/^https:\/\/[^/]+$/.test(SITE), 'boutique.site : une adresse https sans / final'); v(/^[a-z0-9-]+\.myshopify\.com$/.test(C.boutique.shopify), 'boutique.shopify : nom.myshopify.com'); v(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(C.boutique.email), 'boutique.email : adresse invalide');
  v(!/@(gmail|hotmail|outlook|yahoo|orange|icloud)\./i.test(C.boutique.email), 'boutique.email : il faut une adresse sur le domaine de la boutique, pas une messagerie grand public');
  v(C.rayons.length >= 1 && C.rayons.length <= 3, 'rayons : 1 à 3'); v(/^[A-Z0-9]{2,12}$/.test(C.reduction.prefixe), 'reduction.prefixe : 2 à 12 lettres majuscules ou chiffres'); v(C.reduction.pourcent > 0 && C.reduction.pourcent <= 50, 'reduction.pourcent : entre 1 et 50');
  v(C.limites.parJour <= 100 || C.limites.parMois > 3000, 'limites.parJour : 100 au plus avec Resend gratuit');
  for (const [a, b, min] of PAIRES) { const bon = /^#[0-9a-f]{6}$/i; if (!bon.test(T[a]) || !bon.test(T[b])) { v(false, `couleur ${a} ou ${b} : écrire #RRGGBB`); continue; } const k = contraste(T[a], T[b]); v(k >= min, `contraste ${a} sur ${b} : ${k.toFixed(1)}, il faut ${min}`); }
  // Emails
  const tous = []; const compose = (nom, f, d) => { try { const e = f(d); if (e) tous.push([nom, e]); return e; } catch (x) { v(false, `${nom} : ${x.message}`); return null; } };
  for (const f of FLOWS) f.F.forEach((x, i) => { compose(`${f.nom} ${i + 1}`, x.email, f.d); compose(`${f.nom} ${i + 1} (sans promo)`, x.email, { ...f.d, remises: [] }); });
  FLOW_PANIERS.forEach((x, i) => { compose(`Panier double ${i + 1}`, x.email, D.panierDouble); compose(`Panier personnalisé ${i + 1}`, x.email, D.panierPerso); });
  // « Bien arrivé ? » pour un achat dans chaque rayon, puis dans plusieurs : le mot et les conseils changent.
  C.rayons.forEach((r) => { const a = D.classement.find((p) => p.famille === r.cle); if (a) compose(`Après l’achat 1 (${r.cle})`, FLOW_ACHAT[0].email, { ...D.achat, articles: [{ ...a, variante: null, quantite: 2 }] }); });
  compose('Après l’achat 1 (rayons mêlés)', FLOW_ACHAT[0].email, { ...D.achat, articles: [D.classement[0], D.classement.at(-1)].map((a) => ({ ...a, variante: null, quantite: 1 })) });
  for (const r of C.rayons) v(r.un && r.des && r.nom && r.collection && r.cle, `rayons : « ${r.cle ?? r.nom} » doit avoir cle, nom, un, des et collection`);
  const X = [...INTERDITS, ...C.interdits.map((m) => new RegExp(m, 'i'))], jours = new RegExp(`${C.faits.retours.jours}\\s+jours (pour changer|après réception)`);
  for (const [nom, e] of tous) {
    const lu = e.html.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ') + e.objet + e.apercu + e.texte;
    v(!/undefined|NaN|\bnull\b|\[object/.test(lu), `${nom} : champ vide`); v(e.objet.length <= 60, `${nom} : objet de ${e.objet.length} signes (60 au plus) : « ${e.objet} »`); v(e.html.includes('Se désinscrire') && e.texte.includes('Se désinscrire'), `${nom} : lien de désinscription absent`);
    v(e.html.length < 100e3, `${nom} : trop lourd, Gmail le couperait`); v(!/<(script|form|iframe|video)/i.test(e.html), `${nom} : balise refusée par les messageries`); v(!e.html.includes('cdn.shopify.com'), `${nom} : image servie par cdn.shopify.com`);
    // La version texte et la version dessinée doivent dire la même chose : une brique redessinée ne peut pas perdre un code, une date, un prix ou une réponse.
    const vu = texteVisible(e.html); v(vu.includes(net(C.boutique.nom)), `${nom} : le nom de la boutique n’apparaît pas`); v(vu.includes('Se désinscrire'), `${nom} : « Se désinscrire » ne se voit pas`);
    for (const l of e.texte.split('\n').map((x) => net(x.replace(/^(- |N° \d+ : )/, '').replace(/ ?:? https?:\S+/g, '').replace(/ x\d+ : /, ' '))).filter((x) => x.length > 11 && x !== net(e.objet) && !/^(Se désinscrire|Une question \? Répondez|La livraison )/.test(x))) {
      const m = l.match(/^Code : (.+)$/)?.[1] ?? l; v(contient(vu, m), `${nom} : absent de l’email dessiné, « ${m.slice(0, 60)} »`); }
    for (const x of verifierRendu(e.html)) v(false, `${nom} : ${x}`); ok.n++;
    for (const r of X) { const m = lu.match(r); v(!m, `${nom} : terme interdit « ${m?.[0]} »`); }
    if (C.faits.retours.exclusions && jours.test(lu)) v(lu.includes(C.faits.retours.exclusions.slice(0, 20)), `${nom} : délai de retour cité sans ses exclusions`);
    if (nom.startsWith('Panier personnalisé')) v(!jours.test(lu), `${nom} : délai de retour promis pour un produit personnalisé`);
    if (/^Code :/m.test(e.texte)) v(/jusqu’au/.test(e.texte), `${nom} : code sans date de fin`);
  }
  for (const p of PHRASES.inutiles()) v(false, `textes : aucune phrase des emails n’est exactement « ${p.slice(0, 70)} »`);
  const codes = tous.filter(([, e]) => e.html.includes(`${C.reduction.prefixe}-7K2M9Q`)).length; v(codes >= 3, 'les emails à code ne montrent pas le code');
  v(!D.bienvenue.remises.length || tous.some(([, e]) => /Aucun code à saisir/.test(e.texte)), 'promo automatique non rappelée');
  return { erreurs: [...new Set(E)], controles: ok.n, emails: tous.length };
}
