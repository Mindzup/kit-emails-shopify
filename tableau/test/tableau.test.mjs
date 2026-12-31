import '../../outils/essai.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { masquer, sansDoublons, etatPanier, preparer, modeGlobal } from '../src/donnees.mjs';
const debut = '2026-12-30T05:00:00Z', maintenant = new Date('2026-12-31T12:00:00Z');
const P = (o = {}) => ({ id: '1', cree: '2026-12-31T11:30:00Z', modifie: '2026-12-31T11:30:00Z', termine: null, codes: [], articles: [{ titre: 'Vase', prix: 20, quantite: 2, disponible: true }], client: { id: '9', email: 'camille.exemple@gmail.com', etat: 'SUBSCRIBED', derniereCommande: null }, ...o });
const E = (o = {}) => ({ mode: 'reel', client: '9', panier: '1', etape: 1, statut: 'envoye', le: '2026-12-31T09:00:00Z', commande: null, montant: null, ...o });
const etat = (p, e = [], d = false) => etatPanier(p, e, { maintenant, debut, desinscrit: d });
test('adresse masquée', () => { assert.equal(masquer('camille.exemple@gmail.com'), 'ca•••@gmail.com'); assert.equal(masquer('c@camille-exemple.fr'), 'c•••@•••.fr'); assert.equal(masquer(null), 'Sans adresse'); });
test('aucune adresse entière ne part vers le navigateur', () => { const t = JSON.stringify(preparer({ paniers: [P()], envois: [E()], desinscrits: [], passage: null, debut, maintenant })); assert.ok(!t.includes('camille.exemple')); });
test('email 1 prévu une heure après', () => assert.deepEqual(etat(P()), { etat: 'prevu', envoyes: 0, etape: 1, prevu: '2026-12-31T12:30:00.000Z' }));
test('email 2 prévu après le premier', () => { const r = etat(P({ cree: '2026-12-31T08:00:00Z' }), [E()]); assert.equal(r.etat, 'prevu'); assert.equal(r.etape, 2); assert.equal(r.envoyes, 1); assert.equal(r.prevu, '2027-01-01T08:00:00.000Z'); });
test('raisons de ne pas relancer', () => {
  assert.equal(etat(P({ client: { ...P().client, etat: 'NOT_SUBSCRIBED' } })).etat, 'accord');
  assert.equal(etat(P({ client: { ...P().client, etat: 'UNSUBSCRIBED' } })).etat, 'desinscrit');
  assert.equal(etat(P(), [], true).etat, 'desinscrit');
  assert.equal(etat(P({ articles: [{ ...P().articles[0], disponible: false }] })).etat, 'epuise');
  assert.equal(etat(P({ client: { ...P().client, derniereCommande: '2026-12-31T11:50:00Z' } })).etat, 'commande');
  assert.equal(etat(P({ cree: '2026-12-20T08:00:00Z' })).etat, 'avant');
});
test('vente récupérée', () => assert.equal(etat(P(), [E({ commande: '77', montant: 40 })]).etat, 'recupere'));
test('même client, deux paniers proches : un seul compté', () => { assert.equal(sansDoublons([P(), P({ id: '2', cree: '2026-12-29T10:00:00Z' })]).length, 1); assert.equal(sansDoublons([P(), P({ id: '2', cree: '2026-12-01T10:00:00Z' })]).length, 2); });
test('valeur du panier et envois simulés écartés', () => { const r = preparer({ paniers: [P()], envois: [E({ mode: 'simulation' })], desinscrits: [], passage: { le: 'x', bilan: '{"mode":"reel"}' }, debut, maintenant }); assert.equal(r.paniers[0].valeur, 40); assert.equal(r.envois.length, 0); assert.equal(r.mode, 'reel'); });
test('bienvenue : envoi listé avec son flow, adresse masquée, et prise en compte des 20 h pour le panier', () => {
  const r = preparer({ paniers: [P({ cree: '2026-12-31T10:00:00Z', modifie: '2026-12-31T10:00:00Z' })], abonnes: [{ id: '4', email: 'lucie.modele@orange.fr' }], desinscrits: [], passage: { le: 'x', bilan: '{"mode":"reel","bienvenue":{"mode":"simulation"}}' }, debut, maintenant,
    envois: [E({ client: '4', panier: 'b4', flow: 'bienvenue', code: 'CODE-AAAAAA' }), E({ flow: 'bienvenue', panier: 'b9', le: '2026-12-31T09:30:00Z' })] });
  assert.deepEqual(r.envois.map((e) => [e.flow, e.client, e.titre]), [['bienvenue', 'lu•••@orange.fr', 'Bienvenue'], ['bienvenue', 'ca•••@gmail.com', 'Bienvenue']]); assert.ok(!JSON.stringify(r).includes('lucie.modele'));
  assert.equal(r.paniers[0].etat, 'prevu'); assert.equal(r.paniers[0].etape, 1); assert.equal(r.paniers[0].envoyes, 0);
});


test('journal : objet et produits affichés repris de la copie gardée, lien vers la fiche client, jamais d’adresse entière', () => {
  const r = preparer({ paniers: [P()], desinscrits: [], passage: null, debut, maintenant, envois: [E({ id: 12, essais: 2 }), E({ id: 13, etape: 2, panier: 'ancien' })],
    contenus: [{ envoi: 12, objet: 'Votre objet est toujours dans votre panier', articles: JSON.stringify([{ titre: 'Vase bleu', variante: 'Bleu', quantite: 1, prix: 27.9, image: 'https://boutique.example/cdn/shop/a.jpg' }]) }, { envoi: 99, objet: 'x', articles: 'pas du json' }] });
  const [a, b] = r.envois;
  assert.deepEqual([a.id, a.garde, a.objet, a.titre, a.image, a.fiche, a.essais], [12, true, 'Votre objet est toujours dans votre panier', 'Vase bleu', 'https://boutique.example/cdn/shop/a.jpg', '9', 2]);
  assert.deepEqual(a.articles, [{ titre: 'Vase bleu', variante: 'Bleu', quantite: 1, prix: 27.9, image: 'https://boutique.example/cdn/shop/a.jpg' }]);
  assert.deepEqual([b.garde, b.objet, b.articles, b.titre], [false, null, [], 'Panier']); assert.ok(!JSON.stringify(r).includes('camille.exemple'));
});
test('conversion : envoi listé avec son flow et sa photo ; une étape sautée (sans matière) n’est pas un email', () => {
  const r = preparer({ paniers: [], abonnes: [{ id: '4', email: 'lucie.modele@orange.fr' }], desinscrits: [], passage: { le: 'x', bilan: '{"mode":"reel","conversion":{"mode":"reel"}}' }, debut, maintenant,
    envois: [E({ id: 21, client: '4', panier: 'c4', flow: 'conversion', etape: 1 }), E({ id: 22, client: '4', panier: 'c4', flow: 'conversion', etape: 2, statut: 'saute' }), E({ id: 23, client: '77', panier: 'c77', flow: 'conversion', etape: 5, code: 'CODE-BBBBBB' })],
    contenus: [{ envoi: 21, objet: 'Tout juste arrivés à la boutique', articles: JSON.stringify([{ titre: 'Vase neuf', prix: 29.9, image: 'https://boutique.example/cdn/shop/n.jpg' }]) }] });
  assert.deepEqual(r.envois.map((e) => [e.flow, e.etape, e.client, e.titre, e.image, e.objet]), [['conversion', 1, 'lu•••@orange.fr', 'Conversion', 'https://boutique.example/cdn/shop/n.jpg', 'Tout juste arrivés à la boutique'], ['conversion', 5, 'Abonné', 'Conversion', null, null]]);
  assert.ok(!JSON.stringify(r).includes('lucie.modele'));
});

// ——— Retours de Resend, codes utilisés, veille et alertes ———
import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs';
import { constats, veiller } from '../src/veille.mjs';
test('rebonds, plaintes et codes utilisés arrivent à la page ; plaintes et rebonds hors des désinscriptions', () => {
  const r = preparer({ paniers: [P()], envois: [E({ id: 1, recu: 'x', code: 'CODE-AAAAAA' }), E({ id: 2, etape: 2, retour: 'rebond', retour_motif: 'Définitif · General', code: 'CODE-BBBBBB' })],
    desinscrits: [{ client: '1', le: 'a', motif: null }, { client: '2', le: 'b', motif: 'plainte' }, { client: '3', le: 'c', motif: 'rebond' }], usages: new Map([['CODE-AAAAAA', 1]]), passage: null, debut, maintenant });
  assert.deepEqual(r.envois.map((e) => [e.recu, e.retour, e.motif, e.codeUtilise]), [[true, null, null, true], [false, 'rebond', 'adresse introuvable ou qui refuse les messages, on ne lui écrit plus', false]]); assert.deepEqual(r.desinscrits, ['a']);
  assert.equal(preparer({ paniers: [], envois: [E({ code: 'X' })], desinscrits: [], passage: null, debut, maintenant }).envois[0].codeUtilise, null);
});
function base() {
  const b = new DatabaseSync(':memory:'); for (const m of ['0001_depart', '0002_flows', '0003_contenus', '0004_fenetre', '0005_retours']) b.exec(readFileSync(new URL(`../../programme/migrations/${m}.sql`, import.meta.url), 'utf8'));
  return { b, prepare(q) { let a = []; const st = b.prepare(q), o = { bind: (...x) => (a = x.map((v) => v ?? null), o), all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) ?? null, run: async () => { st.run(...a); return {}; } }; return o; } };
}
const T = new Date('2027-01-10T10:00:00Z'), il = (min) => new Date(T - min * 6e4).toISOString();
const passe = (B, min, bilan = { mode: 'reel' }) => B.b.prepare('INSERT INTO passages (id, le, bilan) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET le = excluded.le, bilan = excluded.bilan').run(il(min), JSON.stringify(bilan));
const envoi = (B, n, o = {}) => { for (let i = 0; i < n; i++) B.b.prepare('INSERT INTO envois (mode, flow, client, panier, etape, statut, essais, le, retour, retour_le) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?)').run(o.mode ?? 'reel', 'checkout', 'c', `p${Math.random()}`, o.statut ?? 'envoye', o.essais ?? 1, o.le ?? il(60), o.retour ?? null, o.retour ? il(30) : null); };
const noms = async (B) => (await constats(B, T)).alertes.map((a) => a.nom);
test('veille : rien à signaler quand tout va bien, ni quand tout est arrêté exprès', async () => {
  const B = base(); passe(B, 3); envoi(B, 10); assert.deepEqual(await noms(B), []); assert.equal((await constats(B, T)).jour, 10);
  const C = base(); passe(C, 2, { mode: 'arret', bienvenue: { mode: 'arret' } }); assert.deepEqual(await noms(C), []);
});
test('veille : programme arrêté, flow en erreur, plafond, échecs, plainte, rebonds', async () => {
  const B = base(); assert.deepEqual(await noms(B), ['depart']);   // jamais tourné : vu sur la page, sans email d'alerte
 
  passe(B, 45); assert.deepEqual(await noms(B), ['arret']);
  passe(B, 3, { mode: 'reel', bienvenue: { mode: 'reel', erreur: 'Shopify 502' } }); assert.deepEqual(await noms(B), ['erreur-bienvenue']);
  passe(B, 3, { mode: 'reel', achat: { mode: 'simulation', erreur: 'Shopify 502' } }); assert.deepEqual(await noms(B), ['erreur-achat']);
  passe(B, 3); envoi(B, 72); assert.deepEqual(await noms(B), ['plafond']);
  const C = base(); passe(C, 3); envoi(C, 30); envoi(C, 1, { statut: 'refuse' }); envoi(C, 1, { statut: 'a_retenter', essais: 6 }); envoi(C, 1, { statut: 'a_retenter', essais: 2 }); envoi(C, 1, { retour: 'plainte' }); envoi(C, 2, { retour: 'rebond' });
  const a = (await constats(C, T)).alertes; assert.deepEqual(a.map((x) => x.nom), ['echecs', 'plainte', 'rebonds']); assert.match(a[0].texte, /^2 emails refusés ou bloqués/); assert.match(a[2].texte, /2 rebonds pour 33 emails/);
  const S = base(); passe(S, 3); envoi(S, 80, { mode: 'simulation' }); assert.deepEqual(await noms(S), []);
});
test('veille : une alerte par sujet et par 24 h, rien sans clé, et un mot quand c’est reparti', async () => {
  const B = base(), partis = [], env = { BASE: B, RESEND_API_KEY: 're_x', ADRESSE: 'https://tableau.exemple' };
  globalThis.fetch = async (u, o) => { partis.push(JSON.parse(o.body)); return new Response('{}', { status: env.refus ? 500 : 200 }); };
  passe(B, 50); assert.deepEqual(await veiller({ ...env, RESEND_API_KEY: '' }, T), []); assert.equal(partis.length, 0);
  env.refus = true; assert.deepEqual(await veiller(env, T), []); env.refus = false; partis.length = 0;   // envoi refusé : l'alerte n'est pas notée, elle repartira
  assert.deepEqual(await veiller(env, T), ['arret']); assert.equal(partis[0].to[0], 'alerte@boutique.example'); assert.match(partis[0].subject, /programme est arrêté/); assert.ok(!JSON.stringify(partis[0]).includes('cle='));
  assert.deepEqual(await veiller(env, new Date(T.getTime() + 3600e3)), []); assert.equal(partis.length, 1);
  assert.deepEqual(await veiller(env, new Date(T.getTime() + 25 * 3600e3)), ['arret']);
  B.b.prepare('UPDATE passages SET le = ?').run(new Date(T.getTime() + 26 * 3600e3).toISOString());
  assert.deepEqual(await veiller(env, new Date(T.getTime() + 26 * 3600e3 + 6e4)), ['reparti']); assert.match(partis.at(-1).subject, /reparti/); assert.equal(B.b.prepare('SELECT COUNT(*) n FROM alertes').get().n, 0);
});
test('état global : un seul flow en réel suffit, même si les paniers sont arrêtés', () => { const p = (b) => ({ bilan: JSON.stringify(b) }); assert.equal(modeGlobal(p({ mode: 'arret', bienvenue: { mode: 'reel' } })), 'reel'); assert.equal(modeGlobal(p({ mode: 'simulation' })), 'simulation'); assert.equal(modeGlobal(p({ mode: 'arret' })), 'arret'); assert.equal(modeGlobal(null), null); });
