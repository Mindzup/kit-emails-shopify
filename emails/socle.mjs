// Les briques communes à tous les emails. Chacune peut être redessinée par le style de la boutique (boutique/style.mjs) : les emails gardent leurs produits,
// leurs codes et leurs règles, seule l'allure change. Mode d'emploi : .claude/skills/designer-emails/references/briques.md. Aucun accès réseau ici.
// Règle de rendu : tableaux et styles en ligne (Outlook, Gmail), pas de police ni de script à télécharger, pas d'icônes bloquées par les messageries.
import { C, SITE, HOTE, T, V, STYLE, euros, euroRond, jour, rayon } from './config.mjs';
export { C, SITE, HOTE, T, V, euros, euroRond, jour, rayon };
const P = T.polices, AU = T.align, POSE = AU === 'center' ? ' align="center"' : '';   // à gauche, pas d'attribut : align="left" ferait flotter le tableau et le texte suivant se collerait à côté
export const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Images servies par le domaine de la boutique et non par cdn.shopify.com : un filtre antispam connu (SpamAssassin, SHOPIFY_IMG_NOT_RCVD_SFY)
// pénalise les images Shopify d'un email que Shopify n'a pas envoyé. Toute boutique Shopify répond à la même image sous /cdn/shop/.
export const chezNous = (u) => String(u).replace(/^https:\/\/cdn\.shopify\.com\/s\/files\/\d+\/\d+\/\d+\/\d+\//, `${SITE}/cdn/shop/`);
export const vignette = (u, l, autre = '') => (!u ? '' : /^data:/.test(u) ? u : `${chezNous(u)}${u.includes('?') ? '&' : '?'}width=${l}${autre}`);
export const avecParam = (u, k, v) => { const x = new URL(u); x.searchParams.set(k, v); return x.toString(); };
export const lienVers = (page) => (/^https?:/.test(page) ? page : SITE + page);

// Les briques redessinables. Un appel passe toujours par B : un titre redessiné l'est partout, y compris dans le bloc du code.
const B = {}, brique = (nom, f) => { B[nom] = f; return (...a) => B[nom](...a); };

// --- textes et blocs ---------------------------------------------------------------------------------
export const ligne = brique('ligne', (contenu, { fond = T.carte, marge = '0 40px', classe = 'cote', align = AU } = {}) => `<tr><td class="${classe}" align="${align}" bgcolor="${fond}" style="padding:${marge};background:${fond}">${contenu}</td></tr>`);
const police = `font-family:${P.titre};font-weight:${T.titre.graisse};text-transform:${T.titre.casse}`;
export const titre = brique('titre', (t, { taille = T.titre.taille, couleur = T.encre, marge = '0 0 16px' } = {}) => `<h1 class="titre" style="margin:${marge};${police};font-size:${taille}px;line-height:1.12;letter-spacing:${T.titre.espace};color:${couleur}">${t}</h1>`);
export const sousTitre = brique('sousTitre', (t, couleur = T.encre) => `<h2 style="margin:0;${police};font-size:27px;line-height:1.2;color:${couleur}">${t}</h2>`);
export const texte = brique('texte', (t, { couleur = T.gris, taille = 16, marge = '0' } = {}) => `<p style="margin:${marge};font-family:${P.texte};font-size:${taille}px;line-height:1.6;color:${couleur}">${t}</p>`);
export const petit = brique('petit', (t, couleur = T.encre, taille = 22, bas = 8) => `<div style="${police};font-size:${taille}px;line-height:1.3;color:${couleur};padding-bottom:${bas}px">${t}</div>`);
export const surtitre = brique('surtitre', (t, couleur = T.accent) => `<div style="font-family:${P.texte};font-size:13px;line-height:1.4;font-weight:600;color:${couleur};padding-bottom:12px">${t}</div>`);
export const lienTexte = brique('lienTexte', (t, url, couleur = T.encre) => `<a href="${h(url)}" style="font-family:${P.texte};font-size:15px;color:${couleur};text-decoration:underline">${t}</a>`);
export const espace = (n) => `<div style="height:${n}px;line-height:${n}px;font-size:0">&nbsp;</div>`;
export const bouton = brique('bouton', (t, url, { fond = T.bouton, encre = T.surBouton } = {}) => `<table role="presentation" cellpadding="0" cellspacing="0"${POSE}><tr><td align="center" bgcolor="${fond}" style="border-radius:${T.arrondi.bouton}px;background:${fond}"><a href="${h(url)}" style="display:inline-block;padding:17px 38px;font-family:${P.texte};font-size:15px;font-weight:600;letter-spacing:.2px;color:${encre};text-decoration:none;border-radius:${T.arrondi.bouton}px">${h(t)}</a></td></tr></table>`);
export const boutonNuit = brique('boutonNuit', (t, url) => bouton(t, url, { fond: T.surNuit, encre: T.nuit }));

// Grande photo en tête. cle : la photo voulue dans config.photos ; « accueil » en secours ; sans photo, la ligne disparaît (page() retire les lignes vides).
export const trouverPhoto = (cle) => { const p = C.photos[cle] ?? C.photos.accueil; return p?.url ? p : null; };
const dessinerPhoto = brique('photo', (cle, url) => {
  const p = trouverPhoto(cle); if (!p) return '';
  return `<tr><td style="padding:0;font-size:0;line-height:0"><a href="${h(url)}"><img src="${h(vignette(p.url, 1080, '&height=900&crop=center'))}" width="600" alt="${h(p.alt)}" style="display:block;width:100%;height:auto;border:0;background:${T.fond}"></a></td></tr>`;
});
export const photo = (cle, url) => { const x = dessinerPhoto(cle, url); return x && `<!--photo-->${x}`; };   // repère pour « ordre », retiré de l'email final
const cadre = `display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;margin:0 0 14px;border:0;border-radius:${T.arrondi.image}px;background:${T.fond}`;
export const legende = brique('legende', (haut, bas) => `<div style="font-family:${P.texte};font-size:16px;line-height:1.4;color:${T.encre}">${h(haut)}</div>${bas ? `<div style="font-family:${P.texte};font-size:14px;line-height:1.5;color:${T.gris};padding-top:5px">${bas}</div>` : ''}`);
// Grille de produits : L = [{ image, titre, url, sous (déjà protégé), avant }]. Un seul produit : en grand.
export const grille = brique('grille', (L) => {
  if (L.length === 1) { const p = L[0]; return `<a href="${h(p.url)}" style="text-decoration:none"><img src="${h(vignette(p.image, 840))}" width="420" alt="${h(p.titre)}" style="${cadre};max-width:420px;margin:0 ${AU === 'left' ? 0 : 'auto'} 18px"></a>${legende(p.titre, p.sous)}`; }
  let r = '';
  for (let i = 0; i < L.length; i += 2) r += `<tr>${[L[i], L[i + 1]].map((p, k) => `<td class="case" width="50%" valign="top" align="${AU}" style="padding:${k ? '0 0 28px 9px' : '0 9px 28px 0'}">${p ? `<a href="${h(p.url)}" style="text-decoration:none"><img src="${h(vignette(p.image, 520))}" width="251" alt="${h(p.titre)}" style="${cadre}">${p.avant ?? ''}${legende(p.titre, p.sous)}</a>` : ''}</td>`).join('')}</tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r}</table>`;
});
// Colonnes de repères : les chiffres servent de visuel.
export const colonnes = brique('colonnes', (R) => (R.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${R.map(([a, b], i) => `<td class="repere" width="${(100 / R.length).toFixed(2)}%" valign="top" align="center" style="padding:4px 10px;${i ? `border-left:1px solid ${T.trait}` : ''}"><div class="chiffre" style="${police};font-size:23px;line-height:1.2;color:${T.encre}${a.length > 12 ? '' : ';white-space:nowrap'}">${a}</div><div class="mot" style="font-family:${P.texte};font-size:13px;line-height:1.45;color:${T.gris};padding-top:7px">${b}</div></td>`).join('')}</tr></table>` : ''));
export const points = brique('points', (L) => L.map(([q, r], i) => `<div style="padding:24px 0;${i ? `border-top:1px solid ${T.trait}` : ''}">${petit(h(q))}${texte(h(r))}</div>`).join(''));
// Les rayons de la boutique. Sans photo : de grands liens, jamais une case vide.
export const univers = brique('univers', (lien = (page) => SITE + page) => {
  const R = C.rayons; if (R.length < 2) return '';
  if (R.some((r) => !r.photo)) return R.map((r, i) => `<div style="padding:16px 0;${i ? `border-top:1px solid ${T.trait}` : ''}"><a href="${h(lien(rayon(r)))}" style="${police};font-size:24px;color:${T.encre};text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px">${h(r.nom)}</a></div>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${R.map((r) => `<td width="${(100 / R.length).toFixed(2)}%" valign="top" align="center" style="padding:0 4px"><a href="${h(lien(rayon(r)))}" style="text-decoration:none"><img src="${h(vignette(r.photo, 400, '&height=480&crop=center'))}" width="${Math.floor(510 / R.length)}" alt="" style="display:block;width:100%;height:auto;aspect-ratio:5/6;object-fit:cover;border:0;border-radius:${T.arrondi.image}px;background:${T.fond}"><div style="font-family:${P.texte};font-size:14px;color:${T.encre};padding-top:11px">${h(r.nom)}</div></a></td>`).join('')}</tr></table>`;
});

// --- les faits de la boutique, dits une seule fois ----------------------------------------------------
const L = C.faits.livraison, R = C.faits.retours;
export const exclu = (titreProduit) => Boolean(R.produitsExclus) && new RegExp(R.produitsExclus, 'i').test(titreProduit ?? '');
export const phraseFrais = (total = null) => (L.offerteDes === 0 ? `La livraison est offerte ${L.zone}.` : L.offerteDes == null ? `La livraison ${L.zone} coûte ${L.frais}.`
  : total != null && total >= L.offerteDes ? `La livraison est offerte ${L.zone} pour cette commande.` : `La livraison ${L.zone} coûte ${L.frais}, et elle est offerte dès ${euroRond(L.offerteDes)} d’achat.`);
export const phraseRetour = () => `Vous avez ${R.jours} jours après réception pour changer d’avis. La commande est à renvoyer ${R.conditions}. ${R.frais}${R.exclusions ? ` ${R.exclusions}` : ''}`;
export const phraseDelai = () => `Comptez ${L.preparation} de préparation, puis ${L.transport} de transport ${L.zone}${L.transporteur ? `, avec ${L.transporteur}` : ''}.`;
// sansRetour : un produit de la commande n'ouvre pas droit au retour → on ne cite jamais le délai de rétractation.
export const reperes = ({ sansRetour = false } = {}) => colonnes([[h(L.transport), `de transport ${h(L.zone)}`],
  sansRetour ? [h(L.preparation), 'de préparation avant l’envoi'] : [`${R.jours} jours`, `pour changer d’avis${R.exclusions ? `. ${h(R.exclusions)}` : ''}`],
  ...(L.offerteDes == null ? [] : [[euroRond(0), `de livraison ${h(L.zone)}${L.offerteDes ? ` dès ${euroRond(L.offerteDes)}` : ''}`]])]);
export const QUESTIONS = [['Quand vais-je recevoir ma commande ?', `${phraseDelai()} ${phraseFrais()}`], ['Et si je change d’avis ?', phraseRetour()], ['Le paiement est-il sécurisé ?', 'Oui. Vos informations sont chiffrées et transmises sur une page de paiement sécurisée.']];

// --- promos automatiques et codes ---------------------------------------------------------------------
// remises : [{ pourcent, minimum }], les promos « x % dès n articles » actives dans Shopify, relues par le programme à chaque passage.
export const offres = (r = []) => [...r].sort((x, y) => x.minimum - y.minimum).slice(0, 2);
export const phraseOffres = (r, lien = ', ') => offres(r).map((o) => `−${o.pourcent} % dès ${o.minimum} ${V.noms}`).join(lien);
export const rappelOffres = (r, fond = T.fond) => (offres(r).length ? [ligne(surtitre('En ce moment, sans code') + sousTitre(phraseOffres(r, '<br>')) + texte('La réduction s’applique toute seule dans votre panier.', { taille: 15, marge: '12px 0 0' }), { fond, marge: '40px 40px 42px' })] : []);
// Avec une promo automatique, Shopify applique la plus forte des deux : le dire évite une mauvaise surprise au paiement.
export function plusieurs(r = []) { const [a, b] = offres(r); return a ? `Dès ${a.minimum} ${V.noms}, ${a.pourcent} % de réduction s’appliquent automatiquement à la place du code${b ? `, et ${b.pourcent} % dès ${b.minimum} ${V.noms}` : ''}.` : ''; }
// Lien Shopify qui pose le code puis ouvre la page : le code s'applique seul au paiement.
export const avecCode = (c, page) => `${SITE}/discount/${encodeURIComponent(c.code)}?redirect=${encodeURIComponent(page)}`;
export const regle = (c) => `Valable une seule fois, jusqu’au ${jour(c.fin)} inclus. Hors frais de livraison, non cumulable avec une autre offre.`;
export const cadreCode = brique('cadreCode', (c, encre, trait) => `<table role="presentation"${POSE} cellpadding="0" cellspacing="0" style="margin:0 ${AU === 'left' ? 0 : 'auto'} 26px"><tr><td align="center" style="padding:17px 32px;border:1px solid ${trait};border-radius:${T.arrondi.bouton > 20 ? 14 : T.arrondi.bouton}px;font-family:${P.texte};font-size:21px;font-weight:600;letter-spacing:3px;color:${encre}">${h(c.code)}</td></tr></table>`);
export const geant = brique('geant', (t, { taille = 128, couleur = T.surNuit } = {}) => `<div class="geant" style="font-family:${P.titre};font-weight:${T.geant.graisse};font-size:${taille}px;line-height:1;letter-spacing:${T.geant.espace};color:${couleur};white-space:nowrap">${t}</div>`);
// Le grand bloc du pourcentage. c.code absent : promo automatique, rien à saisir.
export const blocCode = brique('blocCode', (c, { sur, intro, lien, action = 'Utiliser mon code', mention = regle(c) }) => ligne(geant(`−${c.pourcent} %`)
  + `<h1 style="margin:14px 0 14px;${police};font-size:27px;line-height:1.25;color:${T.surNuit}">${sur}</h1>` + texte(intro, { couleur: T.grisNuit, marge: '0 0 28px' })
  + (c.code ? cadreCode(c, T.surNuit, T.traitNuit) : '') + boutonNuit(action, lien) + texte(mention, { couleur: T.petitNuit, taille: 13, marge: '24px 0 0' }), { fond: T.nuit, marge: '58px 40px 52px' }));

// --- produits -----------------------------------------------------------------------------------------
export const prixDe = (p) => `${p.des ? 'dès ' : ''}${euros(p.prix)}`;
export const pair = (P = [], max = 4) => { const x = P.slice(0, max); return x.slice(0, x.length - (x.length % 2)); };   // jamais de case vide dans la grille
export const vitrine = (P, c = null) => grille(P.map((p) => ({ ...p, url: c ? avecCode(c, new URL(p.url).pathname) : p.url, sous: h(prixDe(p)) })));
export const liste = (P) => P.map((p) => `- ${p.titre} : ${prixDe(p)}\n  ${p.url}`).join('\n');

// --- la page ------------------------------------------------------------------------------------------
// Le logo repose sur un fond opaque : en mode sombre, Gmail inverse les fonds mais jamais les images. Utiliser une image de logo elle-même sur fond opaque.
const logo = () => { const g = C.design.logo; return g?.url ? `<img src="${h(vignette(g.url, (g.largeur ?? 180) * 2))}" width="${g.largeur ?? 180}" alt="${h(C.boutique.nom)}" style="display:inline-block;width:${g.largeur ?? 180}px;max-width:70%;height:auto;border:0;vertical-align:middle">` : null; };
const entete = brique('entete', () => `<tr><td align="center" bgcolor="${T.carte}" style="padding:${logo() ? '26px' : '30px'} 40px;background:${T.carte}"><a href="${SITE}" style="text-decoration:none;${police};font-size:26px;line-height:1.2;color:${T.encre}">${logo() ?? h(C.boutique.nom)}</a></td></tr>`);
// Le pied : pourquoi ce message, et comment ne plus en recevoir. Un style peut le redessiner, jamais retirer ces liens (controle le vérifie).
export const liensPied = (desinscription, couleur) => [['Se désinscrire', desinscription], ['Confidentialité', lienVers(C.pages.confidentialite)], ['Mentions\u00a0légales', lienVers(C.pages.mentions)]].map(([t, u]) => `<a href="${h(u)}" style="color:${couleur}">${t}</a>`).join(' &nbsp;·&nbsp; ');
const pied = brique('pied', ({ raison, desinscription }) => ligne(`<p style="margin:0 0 14px;font-family:${P.texte};font-size:13px;line-height:1.7;color:${T.grisNuit}">${h(raison)}<br>Une question ? Répondez simplement à ce message.</p>
<p style="margin:0;font-family:${P.texte};font-size:13px;line-height:1.7;color:${T.grisNuit}">${liensPied(desinscription, T.grisNuit)}</p>`, { fond: T.nuit, marge: '38px 40px 40px' }));
// L'ordre des lignes d'un email. La photo de tête, quand il y en a une, est la première : un style peut la descendre sous le titre.
const ordre = brique('ordre', (lignes) => lignes);
const css = brique('css', () => '');
// Espaces insécables : jamais « 40 » en fin de ligne et « € » au début de la suivante.
const insecables = (s) => s.replace(/(dès) (\d)/g, '$1\u00a0$2').replace(/(\d) (€|%|jours?\b|h\b)/g, '$1\u00a0$2').replace(/ ([?!])/g, '\u00a0$1').replace(/([a-zàâéèêîôûç’'0-9]) :(?=[ <\n])/g, '$1\u00a0:');
const sansReperes = (x) => x.replace(/<!--(?!\[)[\s\S]*?-->/g, '');
// Un seul titre principal par email, pour les lecteurs d'écran : les suivants passent au rang 2 sans changer d'aspect.
const unSeulTitre = (x) => { let n = 0; return x.replace(/<h1\b([\s\S]*?)<\/h1>/g, (m, d) => (n++ ? `<h2${d}</h2>` : m)); };
const page = ({ objet, apercu, lignes, desinscription, raison }) => insecables(voix(sansReperes(`<!doctype html>
<html lang="${C.boutique.langue.slice(0, 2)}" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${h(objet)}</title>
<style>@media(max-width:520px){.cote{padding-left:22px!important;padding-right:22px!important}.titre{font-size:35px!important}.geant{font-size:88px!important}.chiffre{font-size:18px!important}.duo{font-size:42px!important}.repere{padding-left:4px!important;padding-right:4px!important}.mot{font-size:12px!important;overflow-wrap:break-word}}${css()}</style></head>
<body style="margin:0;padding:0;background:${T.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${h(apercu)}</div>
<div lang="${C.boutique.langue.slice(0, 2)}" dir="ltr"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${T.page}"><tr><td align="center" style="padding:0">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${T.carte}">
${entete()}
${unSeulTitre(ordre(lignes.filter(Boolean)).filter(Boolean).join('\n'))}
${pied({ raison, desinscription })}
</table></td></tr></table></div></body></html>`), true));
export const RAISONS = { paniers: `Vous recevez cet email car vous avez commencé une commande sur ${HOTE}.`, bienvenue: `Vous recevez cet email à la suite de votre inscription sur ${HOTE}.`, achat: `Vous recevez cet email à la suite de votre commande sur ${HOTE}.` };
// La voix de la marque : un style peut remplacer des phrases exactes, partout où elles apparaissent. textes: { 'phrase du kit': 'phrase de la boutique' }.
const paires = Object.entries(STYLE?.textes ?? {}), vues = new Set();
export const PHRASES = { inutiles: () => paires.map(([a]) => a).filter((a) => !vues.has(a)) };
const voix = (s, html = false) => paires.reduce((x, [a, b]) => { const f = html ? (t) => h(t).replaceAll('&lt;br&gt;', '<br>') : (t) => t.replaceAll('<br>', ' ');
  return [...new Set([a, f(a)])].reduce((y, de) => { if (!y.includes(de)) return y; vues.add(a); return y.replaceAll(de, () => f(b)); }, x); }, s);
// Assemble un email. montre : les produits affichés, gardés dans le journal du tableau de bord.
export const envoi = (b, raison, objet, apercu, lignes, brut, montre = []) => ({ objet: voix(objet), apercu: voix(apercu), html: page({ objet: voix(objet), apercu: voix(apercu), raison: RAISONS[raison], desinscription: b.desinscription, lignes }), texte: `${voix(brut).replace(/\n{3,}/g, '\n\n')}\n\nUne question ? Répondez à cet email.\n\nSe désinscrire : ${b.desinscription}`, montre });

// --- le style de la boutique --------------------------------------------------------------------------
// Il reçoit les outils et les briques de base, et rend celles qu'il redessine. À garder en dernier : tout ce qui précède doit exister.
if (STYLE?.briques) {
  const faites = STYLE.briques({ C, SITE, HOTE, T, V, h, euros, vignette, trouverPhoto, logo, liensPied, lienVers, rayon, regle, espace, ligne, titre, sousTitre, texte, petit, surtitre, lienTexte, bouton, boutonNuit, legende, grille, colonnes, points, univers, cadreCode, geant, base: { ...B } });
  for (const [nom, f] of Object.entries(faites)) { if (!B[nom] || typeof f !== 'function') throw new Error(`style « ${STYLE.nom} » : « ${nom} » n’est pas une brique. Choix : ${Object.keys(B).join(', ')}`); B[nom] = f; }
}
