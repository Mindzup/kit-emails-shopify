// Épure : peu de choses, bien placées. Une colonne étroite, de petites lettres, des boutons au trait, un bloc clair au lieu d'un bloc sombre.
export default {
  nom: 'Épure', idee: 'Une colonne étroite, de petits titres fins, des boutons au trait. Le calme fait le luxe.', pour: 'produits chers ou très dessinés : parfum, mobilier, cosmétique, art de la table',
  design: { theme: 'galerie', couleurs: { encre: '#20282B', gris: '#58635F', fond: '#EEF1EF', carte: '#FBFCFB', trait: '#CBD3CF', accent: '#57655F', nuit: '#DFE6E2', surNuit: '#20282B', grisNuit: '#47524E', petitNuit: '#52605B', traitNuit: '#8E9D97', accentNuit: '#4B5A54' }, titre: { graisse: 400, espace: '0', taille: 34 }, geant: { graisse: 400, espace: '-2px' }, arrondi: { bouton: 0, image: 0 } },
  briques: ({ C, SITE, T, h, vignette, trouverPhoto, logo, ligne, texte, geant, cadreCode, boutonNuit, regle, base }) => {
    const P = T.polices, serif = `font-family:${P.titre};font-weight:400`, trait = (t, url, encre) => `<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="border:1px solid ${encre}"><a href="${h(url)}" style="display:inline-block;padding:15px 34px;font-family:${P.texte};font-size:14px;line-height:18px;letter-spacing:.4px;color:${encre};text-decoration:none">${h(t)}</a></td></tr></table>`;
    const air = (m) => m.replace(/(\d+)px/g, (x, n) => (+n >= 44 ? `${Math.round(n * 1.45)}px` : x)).replace(/ 40px/, ' 90px');
    return {
      entete: () => `<tr><td align="center" bgcolor="${T.carte}" style="padding:44px 40px 40px;background:${T.carte}"><a href="${SITE}" style="text-decoration:none;${serif};font-size:21px;line-height:1.2;letter-spacing:1px;color:${T.encre}">${logo() ?? h(C.boutique.nom)}</a></td></tr>`,
      ligne: (contenu, o = {}) => base.ligne(contenu, { ...o, classe: 'cote', marge: /<img|class="repere"/.test(contenu) ? (o.marge ?? '0 40px').replace(/ 24px/, ' 40px') : air(o.marge ?? '0 40px') }),
      photo: (cle, url) => { const p = trouverPhoto(cle); return p ? `<tr><td class="cote" bgcolor="${T.carte}" style="padding:0 90px;background:${T.carte};font-size:0;line-height:0"><a href="${h(url)}"><img src="${h(vignette(p.url, 840, '&height=1050&crop=center'))}" width="420" alt="${h(p.alt)}" style="display:block;width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;border:0;background:${T.fond}"></a></td></tr>` : ''; },
      titre: (t, o = {}) => base.titre(t, { ...o, marge: '0 0 18px' }).replace('line-height:1.12', 'line-height:1.25'),
      sousTitre: (t, couleur = T.encre) => `<h2 style="margin:0;${serif};font-size:23px;line-height:1.35;color:${couleur}">${t}</h2>`,
      surtitre: (t, couleur = T.accent) => `<div style="font-family:${P.texte};font-size:13px;line-height:1.4;color:${couleur};padding-bottom:14px">${t}</div>`,
      texte: (t, o = {}) => base.texte(t, { taille: 15, ...o }).replace('line-height:1.6', 'line-height:1.75'),
      petit: (t, couleur = T.encre, taille = 22, bas = 8) => `<div style="${serif};font-size:${Math.max(16, taille - 3)}px;line-height:1.45;color:${couleur};padding-bottom:${bas}px">${t}</div>`,
      bouton: (t, url) => trait(t, url, T.encre), boutonNuit: (t, url) => trait(t, url, T.surNuit),
      legende: (haut, bas) => `<div style="${serif};font-size:16px;line-height:1.45;color:${T.encre}">${h(haut)}</div>${bas ? `<div style="font-family:${P.texte};font-size:13px;line-height:1.6;color:${T.gris};padding-top:3px">${bas}</div>` : ''}`,
      points: (L) => L.map(([q, r]) => `<div style="padding:20px 0;text-align:center"><div style="${serif};font-size:19px;line-height:1.4;color:${T.encre};padding-bottom:7px">${h(q)}</div>${texte(h(r))}</div>`).join(''),
      cadreCode: (c, encre, bord) => `<div style="border-top:1px solid ${bord};border-bottom:1px solid ${bord};padding:18px 0;margin:0 0 30px;font-family:${P.texte};font-size:19px;line-height:1.3;letter-spacing:4px;color:${encre};text-align:center">${h(c.code)}</div>`,
      blocCode: (c, { sur, intro, lien, action = 'Utiliser mon code', mention = regle(c) }) => ligne(geant(`${c.pourcent} %`, { taille: 74 }) + `<h1 style="margin:10px 0 18px;${serif};font-size:21px;line-height:1.4;color:${T.surNuit}">${sur.replace('<br>', ' ')}</h1>` + texte(intro, { couleur: T.grisNuit, marge: '0 0 30px' }) + (c.code ? cadreCode(c, T.surNuit, T.traitNuit) : '') + boutonNuit(action, lien) + texte(mention, { couleur: T.petitNuit, taille: 13, marge: '26px 0 0' }), { fond: T.nuit, marge: '52px 40px 48px' }),
      css: () => '@media(max-width:520px){.titre{font-size:30px!important}.geant{font-size:66px!important}.cote{padding-left:30px!important;padding-right:30px!important}}@media(max-width:375px){.cote{padding-left:20px!important;padding-right:20px!important}.duo{font-size:36px!important}}',
    };
  },
};
