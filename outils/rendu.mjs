// Relit le HTML d'un email comme une messagerie le ferait : contrastes réels, balises que Gmail ou Outlook ignorent, images sans description, liens muets, boutons trop petits.
// Et comme un lecteur : ce que la version texte annonce doit se voir dans l'email.
// Indispensable dès qu'un style redessine une brique : les couleurs du thème peuvent être bonnes et le résultat illisible.
import { contraste } from '../emails/couleurs.mjs';
const HEX = /^#[0-9a-f]{6}$/i, VIDES = /^(img|br|meta|hr|link|col|input)$/;
// Mises en page que des messageries très utilisées ignorent ou retirent.
const REFUS = [[/(^|;)\s*position\s*:/i, 'position'], [/display\s*:\s*(inline-)?(flex|grid)/i, 'flex ou grid'], [/background-image|url\(/i, 'image de fond'], [/background-clip|text-fill-color/i, 'texte en dégradé'], [/gradient\(/i, 'dégradé'], [/(^|;)\s*transform\s*:/i, 'transform'], [/margin[^;:]*:[^;]*-\d/i, 'marge négative'], [/(^|;)\s*opacity\s*:\s*0?\.\d/i, 'opacité (écrire la couleur obtenue)'], [/var\(--|calc\(/i, 'var ou calc'], [/box-shadow/i, 'ombre']];
const lire = (s = '') => Object.fromEntries(s.split(';').map((x) => { const i = x.indexOf(':'); return i < 0 ? null : [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1).trim()]; }).filter(Boolean));
// Le texte réellement affiché, sans les parties cachées ni la feuille de style.
export const texteVisible = (html) => net(html.slice(html.indexOf('<body')).replace(/<div style="display:none[\s\S]*?<\/div>/, ' ').replace(/<img[^>]*?\salt="([^"]*)"[^>]*>/g, ' $1 ').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ' '));
export const net = (s) => String(s).replace(/&nbsp;|\u00a0/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const px = (v) => (/^-?[\d.]+(px)?$/.test(v ?? '') ? parseFloat(v) : null);
export function verifierRendu(html) {
  const E = new Set(), corps = html.slice(html.indexOf('<body')), pile = [{ couleur: '#000000', fond: '#FFFFFF', taille: 16, graisse: 400, serre: 0 }]; let h1 = 0, lien = null;
  const feuille = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? ''; for (const [r, quoi] of REFUS) if (feuille.split(/[{}]/).some((x) => r.test(x))) E.add(`css() : ${quoi}, des messageries l’ignorent`);
  if (/display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0/i.test(feuille)) E.add('css() cache une partie de l’email');
  for (const t of ['table', 'tr', 'td', 'a', 'div', 'p', 'span']) { const o = (corps.match(new RegExp(`<${t}[\\s>]`, 'gi')) ?? []).length, f = (corps.match(new RegExp(`</${t}>`, 'gi')) ?? []).length; if (o !== f) E.add(`<${t}> : ${o} ouverts pour ${f} fermés`); }
  for (const [, balise, texte] of corps.matchAll(/(<[^>]+>)|([^<]+)/g)) {
    const ici = pile.at(-1);
    if (texte !== undefined) {
      const mot = texte.replace(/&nbsp;|&#160;|\u00a0|\s/g, ''); if (!mot || ici.cache) continue;
      if (lien) lien.texte = true;
      if (ici.taille < 12) E.add(`texte de ${ici.taille} px : 12 au moins (« ${texte.trim().slice(0, 24)} »)`);
      // Largeur estimée : un mot, ou toute la phrase si elle ne peut pas revenir à la ligne, doit tenir dans 600 px.
      const long = ici.insecable ? texte.replace(/&nbsp;/g, ' ').trim().length : Math.max(...texte.replace(/&nbsp;/g, '\u00a0').split(/[ \n-]/).map((m) => m.length)), large = long * (ici.taille * (ici.majuscules ? .64 : .52) + ici.serre);
      if (large > 590) E.add(`trop large, environ ${Math.round(large)} px pour 600 (« ${texte.trim().slice(0, 24)} »)`);
      const min = ici.taille >= 24 || (ici.taille >= 19 && ici.graisse >= 700) ? 3 : 4.5, k = contraste(ici.couleur, ici.fond);
      if (k < min) E.add(`illisible : ${ici.couleur} sur ${ici.fond}, contraste ${k.toFixed(1)} pour ${min} (« ${texte.trim().slice(0, 24)} »)`);
      continue;
    }
    if (/^<!/.test(balise)) continue;
    const nom = balise.match(/^<\/?([a-z0-9]+)/i)?.[1].toLowerCase(); if (!nom) continue;
    if (balise.startsWith('</')) {
      if (nom === 'a' && lien) { if (!lien.texte) E.add('lien sans texte ni description d’image'); lien = null; }
      const i = pile.findLastIndex((x) => x.nom === nom); if (i > 0) pile.length = i; continue;
    }
    const att = (n) => balise.match(new RegExp(`\\s${n}="([^"]*)"`, 'i'))?.[1], style = att('style') ?? '', S = lire(style), n = { ...ici, nom };
    for (const [r, quoi] of REFUS) if (r.test(style)) E.add(`${quoi} : des messageries l’ignorent`);
    for (const c of [S.color, S.background, S['background-color'], att('bgcolor')]) if (c && !HEX.test(c) && !/^(transparent|inherit)$/.test(c)) E.add(`couleur « ${c.slice(0, 30)} » : écrire #RRGGBB`);
    const fond = [S.background, S['background-color'], att('bgcolor')].find((c) => HEX.test(c ?? '')); if (fond) n.fond = fond; if (HEX.test(S.color ?? '')) n.couleur = S.color;
    if (nom === 'td' && S.background && !att('bgcolor') && HEX.test(S.background)) E.add('case colorée sans bgcolor : Outlook la laisserait blanche');
    if (/em$/.test(S['font-size'] ?? '')) n.taille = ici.taille * parseFloat(S['font-size']); else if (px(S['font-size']) !== null) n.taille = px(S['font-size']);
    if (S['white-space']) n.insecable = S['white-space'] === 'nowrap'; if (S['text-transform']) n.majuscules = S['text-transform'] === 'uppercase'; if (S['letter-spacing']) n.serre = px(S['letter-spacing']) ?? 0;
    if (S['font-weight']) n.graisse = S['font-weight'] === 'bold' ? 700 : Number(S['font-weight']) || 400; if (/none/.test(S.display ?? '') || S['font-size'] === '0') n.cache = true; else if (px(S['font-size'])) n.cache = false;
    if (/^(svg|script|form|iframe|video|link|object|button)$/.test(nom)) E.add(`balise <${nom}> refusée par les messageries`);
    if (nom === 'table' && !/\srole="(presentation|none)"/.test(balise)) E.add('tableau sans role="presentation"');
    if (px(att('width')) > 600) E.add(`largeur de ${att('width')} : 600 au plus`);
    if (nom === 'h1' && ++h1 > 1) E.add('deux titres <h1>');
    if (nom === 'img') { const alt = att('alt'); if (alt === undefined) E.add('image sans alt'); else if (alt && lien) lien.texte = true; if (!att('width')) E.add('image sans largeur : Outlook l’afficherait en taille réelle'); }
    if (nom === 'a') { lien = { texte: false }; if (!att('href')) E.add('lien sans adresse');
      const m = (S.padding ?? '').split(/\s+/).map(px); if (/block/.test(S.display ?? '') && m[0] !== null) { const haut = m[0] + (m[2] ?? m[0]) + (px(S['line-height']) ?? n.taille * 1.3); if (haut < 44) E.add(`bouton de ${Math.round(haut)} px de haut : 44 au moins pour un pouce`); } }
    if (!VIDES.test(nom) && !balise.endsWith('/>')) pile.push(n);
  }
  return [...E];
}
