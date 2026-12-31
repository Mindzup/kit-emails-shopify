// Les styles fournis se composent sans défaut, et la relecture du rendu voit bien les défauts qu'elle doit voir.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { verifierRendu } from '../rendu.mjs';
const ici = (x) => fileURLToPath(new URL(x, import.meta.url)), STYLES = readdirSync(ici('../../emails/styles/')).filter((f) => f.endsWith('.mjs'));
const extrait = (f) => new Promise((ok, non) => { const p = spawn(process.execPath, [ici('../extrait.mjs'), f]); let o = '', e = ''; p.stdout.on('data', (x) => { o += x; }); p.stderr.on('data', (x) => { e += x; }); p.on('close', (c) => (c ? non(new Error(e)) : ok(JSON.parse(o)))); p.stdin.end(); });
test('chaque style fourni compose les 19 emails sans erreur, avec désinscription', async () => {
  const R = await Promise.all([...STYLES.map((f) => extrait(ici(`../../emails/styles/${f}`))), extrait('classique')]);
  for (const r of R) { assert.deepEqual(r.erreurs, [], r.nom); assert.ok(r.idee.length > 20 && r.nom); for (const e of r.emails.filter(Boolean)) { assert.match(e.html, /Se désinscrire/); assert.doesNotMatch(e.html, /<!--(photo|plein)/); assert.equal((e.html.match(/<h1/g) ?? []).length <= 1, true); } }
  assert.equal(new Set(R.map((r) => r.emails[0].html.replace(/#[0-9A-F]{6}/gi, ''))).size, R.length, 'deux styles ne diffèrent que par la couleur');
});
test('une brique inconnue est refusée avec la liste des briques', async () => {
  const f = join(mkdtempSync(join(tmpdir(), 'style-')), 'x.mjs'); writeFileSync(f, "export default { nom: 'X', briques: () => ({ titres: () => '' }) };");
  try { await assert.rejects(extrait(f), /« titres » n’est pas une brique. Choix : ligne, titre/); } finally { rmSync(dirname(f), { recursive: true }); }
});
const corps = (x) => verifierRendu(`<html><body>${x}</body></html>`).join(' | ');
test('relecture du rendu : les défauts sont vus', () => {
  const cas = [['<p style="color:#999999;background:#FFFFFF">Texte pâle</p>', /illisible/], ['<div style="background:#111111"><p style="color:#222222">Noir sur noir</p></div>', /illisible/], ['<table><tr><td>a</td></tr></table>', /role="presentation"/], ['<img src="x" width="10">', /sans alt/], ['<img src="x" alt="">', /sans largeur/],
    ['<a href="x"><img src="x" alt="" width="10"></a>', /lien sans texte/], ['<div style="display:flex">a</div>', /flex/], ['<div style="background:linear-gradient(red,blue)">a</div>', /dégradé/], ['<div style="position:absolute">a</div>', /position/], ['<div style="margin:0 0 -10px">a</div>', /marge négative/], ['<p style="color:rgb(0,0,0)">a</p>', /#RRGGBB/], ['<p style="font-size:9px">a</p>', /9 px/],
    ['<a href="x" style="display:inline-block;padding:4px 10px;font-size:15px;line-height:20px">a</a>', /44 au moins/], ['<h1>a</h1><h1>b</h1>', /deux titres/], ['<svg></svg>', /<svg>/], ['<img src="x" alt="a" width="900">', /600 au plus/]];
  for (const [html, attendu] of cas) assert.match(corps(html), attendu, html);
});
test('relecture du rendu : un email correct passe', () => {
  assert.equal(corps('<table role="presentation" width="600"><tr><td bgcolor="#111111" style="background:#111111"><h1 style="color:#FFFFFF;font-size:40px">Titre</h1><a href="x" style="display:inline-block;padding:15px 30px;font-size:15px;line-height:18px;color:#FFFFFF">Voir</a></td></tr></table><div style="display:none;font-size:1px;color:#FFFFFF">caché</div>'), '');
});
// Une direction qui abîme un email doit être refusée. Chaque cas : le style, et ce que le contrôle doit dire.
const MAL = [
  ['bloc du code sans le code', "briques: (K) => ({ cadreCode: () => '' })", /absent de l’email dessiné, « [A-Z]+-7K2M9Q »/],
  ['bloc du code sans sa date', "briques: (K) => ({ blocCode: (c, o) => K.base.blocCode(c, { ...o, intro: '', mention: '' }) })", /absent de l’email dessiné, « Valable une seule fois/],
  ['produits sans prix', "briques: (K) => ({ grille: (L) => K.base.grille(L.map((p) => ({ ...p, sous: '' }))) })", /absent de l’email dessiné, « .*19,90/],
  ['en-tête sans nom', "briques: (K) => ({ entete: () => '', pied: (o) => K.base.pied({ ...o, raison: '' }) })", /nom de la boutique/],
  ['questions vides', "briques: () => ({ points: () => '' })", /absent de l’email dessiné, « Quand vais-je/],
  ['balise jamais fermée', "briques: (K) => ({ texte: (t, o) => '<table role=\"presentation\"><tr><td>' + K.base.texte(t, o) })", /<table> : \d+ ouverts pour/],
  ['feuille qui cache', "briques: () => ({ css: () => 'a{display:none}' })", /css\(\) cache/],
  ['pied sans désinscription', "briques: () => ({ pied: () => '' })", /Se désinscrire|désinscription/],
  ['titre trop large', "design: { geant: { espace: '0' } }, briques: (K) => ({ geant: (t, o) => K.base.geant(t, { ...o, taille: 260 }) })", /trop large/],
  ['clé mal écrite', "design: { couleurs: { acent: '#000000' } }", /« couleurs.acent » n’existe pas/],
  ['phrase introuvable', "textes: { 'Une phrase qui n’existe pas': 'x' }", /textes : aucune phrase/],
];
test('une direction qui perd un code, un prix, une date ou un lien est refusée', async () => {
  const D = mkdtempSync(join(tmpdir(), 'mal-'));
  try { await Promise.all(MAL.map(async ([nom, style, attendu], i) => { const f = join(D, `${i}.mjs`); writeFileSync(f, `export default { nom: 'X', ${style} };`);
    const dit = await extrait(f).then((r) => r.erreurs.join('\n'), (e) => e.message); assert.match(dit, attendu, nom); })); } finally { rmSync(D, { recursive: true }); }
});
test('la voix de la marque : une phrase remplacée l’est dans l’email, le texte et l’aperçu', async () => {
  const D = mkdtempSync(join(tmpdir(), 'voix-')), f = join(D, 'x.mjs'); writeFileSync(f, "export default { nom: 'X', textes: { 'Votre panier<br>vous attend': 'On a gardé<br>votre panier', 'Rien n’est perdu : votre panier est resté tel que vous l’avez laissé.': 'Il est là, au chaud & prêt.' } };");
  try { const r = await extrait(f); assert.deepEqual(r.erreurs, []); assert.match(r.emails[1].html, /On a gardé<br>votre panier/); assert.match(r.emails[1].html, /au chaud &amp; prêt/); assert.doesNotMatch(r.emails[1].html, /Rien n’est perdu/); } finally { rmSync(D, { recursive: true }); }
});
