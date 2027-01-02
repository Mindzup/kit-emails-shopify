// node --test : vraie base SQL (mémoire), Shopify et Resend simulés. Aucun appel réseau.
import '../../outils/essai.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs';
import worker, { passage, signer, inscription, signatureResend } from '../src/worker.mjs'; import { decider, deciderBienvenue, deciderConversion, etapeConversion, CONVERSION, finCoupon, meilleureRemise } from '../src/regles.mjs'; import { FLOW_CONVERSION } from '../../emails/conversion.mjs';
const T0 = new Date('2027-01-10T10:00:00Z'), h = (n) => new Date(T0.getTime() + n * 3600e3);
function base() {
  const b = new DatabaseSync(':memory:'); for (const m of ['0001_depart', '0002_flows', '0003_contenus', '0004_fenetre', '0005_retours']) b.exec(readFileSync(new URL(`../migrations/${m}.sql`, import.meta.url), 'utf8'));
  return { b, prepare(q) { let a = []; const s = b.prepare(q), o = { bind: (...x) => (a = x.map((v) => v ?? null), o), all: async () => ({ results: s.all(...a) }), first: async () => s.get(...a) ?? null, run: async () => { const r = s.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return o; } };
}
const panier = (x = {}) => ({ id: 'gid://shopify/AbandonedCheckout/' + (x.id ?? 1), createdAt: (x.cree ?? T0).toISOString(), updatedAt: (x.cree ?? T0).toISOString(), completedAt: x.termine ?? null, abandonedCheckoutUrl: 'https://boutique.example/recover?key=k', discountCodes: x.codes ?? [],
  customer: { id: 'gid://shopify/Customer/' + (x.client ?? 7), defaultEmailAddress: { emailAddress: `client${x.client ?? 7}@exemple.fr`, marketingState: x.etat ?? 'SUBSCRIBED' }, lastOrder: x.commande ? { id: 'gid://shopify/Order/99', createdAt: x.commande.toISOString(), totalPriceSet: { shopMoney: { amount: '22.41' } } } : null },
  lineItems: { nodes: [{ title: 'Objet test', variantTitle: 'Doré', quantity: x.n ?? 1, customAttributes: [], originalUnitPriceSet: { shopMoney: { amount: '24.90' } }, image: { url: 'https://cdn.shopify.com/a.jpg?v=1' }, variant: { availableForSale: x.dispo ?? true }, product: { status: 'ACTIVE' } }] } });
function monde(paniers, { mode = 'reel', resend, bienvenue, abonnes = [] } = {}) {
  const m = { envois: [], coupons: [], desabonnes: [], fiches: [], paniers, abonnes, ventes: 4, env: { MODE: mode, MODE_BIENVENUE: bienvenue, DEBUT_BIENVENUE: '2027-01-01T00:00:00Z', DEBUT: '2027-01-01T00:00:00Z', SECRET: 'secret', RESEND_API_KEY: 're_x', SHOPIFY_TOKEN: 't', ADRESSE: 'https://w.exemple', CLE_SUIVI: 'cle', BASE: base() } };
  globalThis.fetch = async (u, o) => {
    if (String(u).includes('dns-query')) { m.dns = [...(m.dns ?? []), String(u)]; if (m.reponseDns) return m.reponseDns(new URL(u).searchParams.get('name')); return new Response(JSON.stringify({ Status: 0, Answer: [{ type: 15, data: '10 mx.exemple.fr.' }] })); }
    const c = JSON.parse(o.body), J = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (String(u).includes('resend')) { const r = resend?.(m.envois.length); if (r) return J({ message: 'non' }, r); m.envois.push({ ...c, cle: o.headers['Idempotency-Key'] }); return J({ id: 'e' + m.envois.length }); }
    if (c.query.includes('abandonedCheckouts')) return J({ data: { abandonedCheckouts: { pageInfo: { hasNextPage: false }, nodes: m.paniers } } });
    if (c.query.includes('automaticDiscountNodes')) return J({ data: { automaticDiscountNodes: { nodes: [['DUO', .15, '2'], ['TRIO', .2, '3']].map(([title, percentage, q]) => ({ automaticDiscount: { title, minimumRequirement: { greaterThanOrEqualToQuantity: q }, customerGets: { items: { allItems: true }, value: { percentage } } } })) } } });
    if (c.query.includes('customerByIdentifier')) { const f = m.fiches.find((x) => x.email === c.variables.e); return J({ data: { customerByIdentifier: f ? { id: 'gid://shopify/Customer/' + f.id, numberOfOrders: String(f.commandes ?? 0), defaultEmailAddress: { marketingState: f.etat } } : null } }); }
    if (c.query.includes('customerCreate')) { if (m.panneShopify) return J({}, 500); const f = { id: 800 + m.fiches.length, email: c.variables.i.email, etat: c.variables.i.emailMarketingConsent.marketingState, commandes: 0, tags: c.variables.i.tags }; m.fiches.push(f); return J({ data: { customerCreate: { customer: { id: 'gid://shopify/Customer/' + f.id }, userErrors: [] } } }); }
    if (c.query.includes('tagsAdd')) return J({ data: { tagsAdd: { userErrors: [] } } });
    if (c.query.includes('customers(')) return J({ data: { customers: { pageInfo: { hasNextPage: false }, nodes: m.abonnes } } });
    if (c.query.includes('collectionByIdentifier')) return J({ data: { r0: { id: 'c0' }, r1: { id: 'c1' }, r2: { id: 'c2' } } });
    if (c.query.includes('fulfillments')) return m.panneCommandes ? J({}, 500) : J({ data: { orders: { pageInfo: { hasNextPage: false }, nodes: m.commandes ?? [] } } });
    if (c.query.includes('order(id')) return J({ data: { order: { lineItems: { nodes: m.lignes?.[c.variables.i.split('/').pop()] ?? [ligneAchat()] } } } });
    if (c.query.includes('orders(')) return J({ data: { orders: { pageInfo: { hasNextPage: false }, nodes: [{ cancelledAt: null, lineItems: { nodes: Array.from({ length: m.ventes }, (_, i) => ({ quantity: 9 - i, product: { id: 'p' + i } })) } }, { cancelledAt: 'x', lineItems: { nodes: [{ quantity: 99, product: { id: 'annule' } }] } }] } } });
    if (c.query.includes('on Customer')) return J({ data: { nodes: c.variables.i.map((id) => m.abonnes.find((a) => a.id === id) ?? null) } });
    if (c.query.includes('products(')) return J({ data: { products: { nodes: Array.from({ length: m.nouveaux ?? 0 }, (_, i) => ({ title: 'Nouveau ' + i, status: 'ACTIVE', publishedAt: T0.toISOString(), onlineStoreUrl: 'https://boutique.example/products/n' + i, featuredMedia: { preview: { image: { url: `https://cdn.shopify.com/s/files/1/1234/5678/9012/files/n${i}.jpg?v=1` } } }, priceRangeV2: { minVariantPrice: { amount: '29.90' }, maxVariantPrice: { amount: '29.90' } }, variants: { nodes: [{ availableForSale: true }] } })) } } });
    if (c.query.includes('reviews_grid')) return J({ data: { shop: { avis: m.avis ? { value: JSON.stringify({ average_rating: '4.78', number_of_reviews: 482, all_reviews: { reviews: m.avis } }) } : null } } });
    if (c.query.includes('nodes(ids')) return J({ data: { nodes: c.variables.i.map((id) => ({ title: 'Objet ' + id, r0: !['p4', 'p5', 'p6', 'p7'].includes(id), r1: ['p4', 'p5'].includes(id), r2: ['p6', 'p7'].includes(id), publishedAt: null, status: 'ACTIVE', onlineStoreUrl: 'https://boutique.example/products/' + id, featuredMedia: { preview: { image: { url: `https://cdn.shopify.com/s/files/1/1234/5678/9012/files/${id}.jpg?v=1` } } }, priceRangeV2: { minVariantPrice: { amount: '24.90' }, maxVariantPrice: { amount: '24.90' } }, variants: { nodes: [{ availableForSale: id !== 'p1' }] } })) } });
    if (c.query.includes('discountCodeBasicCreate')) { m.coupons.push(c.variables.d); return J({ data: { discountCodeBasicCreate: { userErrors: [] } } }); }
    if (c.query.includes('ConsentUpdate')) { const f = m.fiches.find((x) => 'gid://shopify/Customer/' + x.id === c.variables.i.customerId); if (f) f.etat = c.variables.i.emailMarketingConsent.marketingState; m.desabonnes.push(c.variables.i); return J({ data: { customerEmailMarketingConsentUpdate: { userErrors: [] } } }); }
    throw new Error('appel inattendu');
  };
  return m;
}
const derouler = async (m, a, z, pas = .25) => { for (let t = a; t <= z; t += pas) await passage(m.env, h(t)); };

test('série complète : 3 e-mails à 1 h, 24 h, 72 h, un seul de chaque', async () => {
  const m = monde([panier()]); await derouler(m, 0, .75); assert.equal(m.envois.length, 0);
  await derouler(m, 1, 23.75); assert.equal(m.envois.length, 1); await derouler(m, 24, 71.75); assert.equal(m.envois.length, 2); await derouler(m, 72, 200, 1); assert.equal(m.envois.length, 3);
  assert.deepEqual(m.envois.map((e) => e.to[0]), Array(3).fill('client7@exemple.fr')); assert.equal(m.coupons.length, 1);
  const c = m.coupons[0]; assert.equal(c.usageLimit, 1); assert.equal(c.customerGets.value.percentage, .1); assert.ok(m.envois[2].html.includes(c.code) && m.envois[2].html.includes('discount=' + c.code));
  assert.ok(m.envois.every((e) => e.headers['List-Unsubscribe'].includes('/desinscription?c=7&s=') && e.html.includes('desinscription?c=7&amp;s=')));
});
test('tout s’arrête dès que la personne commande, et la vente est comptée', async () => {
  const m = monde([panier()]); await derouler(m, 0, 2); m.paniers = [panier({ commande: h(3) })]; await derouler(m, 3.25, 120, 1); assert.equal(m.envois.length, 1);
  assert.equal(m.env.BASE.b.prepare('SELECT montant FROM envois').get().montant, 22.41);
});
test('jamais : non-abonné, désinscrit, produit épuisé, panier terminé, panier d’avant la mise en route', async () => {
  for (const x of [{ etat: 'NOT_SUBSCRIBED' }, { etat: 'UNSUBSCRIBED' }, { etat: 'PENDING' }, { dispo: false }, { termine: h(.5).toISOString() }]) { const m = monde([panier(x)]); await derouler(m, 0, 80, 1); assert.equal(m.envois.length, 0, JSON.stringify(x)); }
  const m = monde([panier()]); m.env.DEBUT = h(1).toISOString(); await derouler(m, 0, 80, 1); assert.equal(m.envois.length, 0);
});
test('simulation et arrêt : aucun envoi, aucun coupon', async () => {
  const m = monde([panier()], { mode: 'simulation' }); await derouler(m, 0, 80, .5); assert.equal(m.envois.length + m.coupons.length, 0); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM envois').get().n, 3);
  for (const mode of ['arret', undefined, 'REEL']) { const a = monde([panier()]); a.env.MODE = mode; await derouler(a, 0, 80, 4); assert.equal(a.envois.length, 0); }
});
test('deux objets : promo automatique rappelée, pas de code créé', async () => {
  const m = monde([panier({ n: 2 })]); await derouler(m, 0, 80, .5); assert.equal(m.envois.length, 3); assert.equal(m.coupons.length, 0); assert.match(m.envois[2].subject, /^15 %/);
});
test('code déjà utilisé : pas de troisième e-mail', async () => { const m = monde([panier({ codes: ['NOEL10'] })]); await derouler(m, 0, 80, .5); assert.equal(m.envois.length, 2); });
test('nouveaux paniers du même client : 3 e-mails au plus en 14 jours', async () => {
  const m = monde([panier()]); for (let j = 0; j < 12; j++) { m.paniers = [...m.paniers, panier({ id: j + 2, cree: h(j * 24) })]; await derouler(m, j * 24, j * 24 + 23, 1); } assert.ok(m.envois.length <= 3 && m.envois.length > 0, String(m.envois.length));
});
test('panne Resend : réessai avec la même clé et le même code, sans doublon', async () => {
  let ko = true; const m = monde([panier()], { resend: () => (ko ? 503 : 0) }); await derouler(m, 1, 1.5); assert.equal(m.envois.length, 0); ko = false; await derouler(m, 1.75, 3); assert.equal(m.envois.length, 1); assert.equal(m.envois[0].cle, 'kit-1-1');
  await derouler(m, 24, 25); ko = true; await derouler(m, 72, 72.5); ko = false; await derouler(m, 72.75, 74); assert.equal(m.envois.length, 3); assert.equal(new Set(m.coupons.map((c) => c.code)).size, 1);
});
test('deux passages en même temps : un seul e-mail', async () => { const m = monde([panier()]); await Promise.all([passage(m.env, h(1)), passage(m.env, h(1)), passage(m.env, h(1))]); assert.equal(m.envois.length, 1); });
test('longue panne : pas de rafale de rattrapage', async () => { const m = monde([panier()]); await derouler(m, 60, 200, 1); assert.equal(m.envois.length, 0); });
test('plafond de 90 e-mails par jour', async () => { const m = monde(Array.from({ length: 120 }, (_, i) => panier({ id: i + 1, client: i + 1 }))); await passage(m.env, h(1)); assert.equal(m.envois.length, 90); });
test('désinscription : bouton obligatoire, signature vérifiée, effet immédiat', async () => {
  const m = monde([panier()]), s = await signer(m.env, '7'), f = (u, o) => worker.fetch(new Request('https://w.exemple' + u, o), m.env);
  assert.equal((await f(`/desinscription?c=7&s=${s}`)).status, 200); assert.equal(m.desabonnes.length, 0);
  assert.equal((await f(`/desinscription?c=8&s=${s}`, { method: 'POST' })).status, 400); assert.equal((await f('/desinscription?c=7&s=', { method: 'POST' })).status, 400); assert.equal(m.desabonnes.length, 0);
  assert.equal((await f(`/desinscription?c=7&s=${s}`, { method: 'POST', body: 'List-Unsubscribe=One-Click' })).status, 200); assert.equal(m.desabonnes[0].emailMarketingConsent.marketingState, 'UNSUBSCRIBED');
  await derouler(m, 0, 80, 1); assert.equal(m.envois.length, 0);
});
test('suivi protégé par sa clé', async () => { const m = monde([]); for (const u of ['/suivi', '/suivi?cle=x', '/']) assert.equal((await worker.fetch(new Request('https://w.exemple' + u), m.env)).status, 404); assert.equal((await worker.fetch(new Request('https://w.exemple/suivi?cle=cle'), m.env)).status, 200); });
test('fin du coupon : 23 h 59 à Paris, été comme hiver', () => { assert.equal(finCoupon(new Date('2027-01-10T10:00:00Z')).toISOString(), '2027-01-17T22:59:59.000Z'); assert.equal(finCoupon(new Date('2027-07-10T10:00:00Z')).toISOString(), '2027-07-17T21:59:59.000Z'); assert.equal(meilleureRemise([{ minimum: 2, pourcent: 15 }, { minimum: 3, pourcent: 20 }], 3).pourcent, 20); });

// --- Bienvenue ---------------------------------------------------------------------------------------
const abonne = (x = {}) => ({ id: 'gid://shopify/Customer/' + (x.id ?? 5), numberOfOrders: String(x.commandes ?? 0), defaultEmailAddress: { emailAddress: `abonne${x.id ?? 5}@exemple.fr`, marketingState: x.etat ?? 'SUBSCRIBED', marketingUpdatedAt: (x.accord ?? T0).toISOString() },
  lastOrder: x.commande ? { id: 'gid://shopify/Order/88', createdAt: x.commande.toISOString(), totalPriceSet: { shopMoney: { amount: '35.91' } } } : null });
const accueil = (abonnes, o = {}) => monde(o.paniers ?? [], { mode: o.mode ?? 'arret', bienvenue: o.bienvenue ?? 'reel', abonnes, resend: o.resend });
test('bienvenue : 3 e-mails (tout de suite, 2 jours, 5 jours), un seul code pour les trois', async () => {
  const m = accueil([abonne()]); await passage(m.env, h(.05)); assert.equal(m.envois.length, 1);
  await derouler(m, .25, 47.75); assert.equal(m.envois.length, 1); await derouler(m, 48, 119, 1); assert.equal(m.envois.length, 2); await derouler(m, 120, 300, 2); assert.equal(m.envois.length, 3);
  assert.equal(m.coupons.length, 1); const c = m.coupons[0]; assert.equal(c.title, 'Bienvenue ' + c.code); assert.equal(c.usageLimit, 1); assert.equal(c.customerGets.value.percentage, .1); assert.equal(c.endsAt, '2027-01-17T22:59:59.000Z');
  assert.ok(m.envois.every((e) => e.to[0] === 'abonne5@exemple.fr' && e.html.includes(c.code) && e.html.includes(`/discount/${c.code}?redirect=`) && /17\sjanvier/.test(e.html)));
  assert.ok(m.envois.every((e) => e.headers['List-Unsubscribe'].includes('/desinscription?c=5&s=') && e.html.includes('desinscription?c=5&amp;s=') && e.html.includes('à la suite de votre inscription')));
  assert.deepEqual(m.envois.map((e) => e.cle), ['kit-b5-1', 'kit-b5-2', 'kit-b5-3']);
});
test('bienvenue : les produits montrés sont les plus commandés, en stock, hors commandes annulées', async () => {
  const m = accueil([abonne()]); await derouler(m, 0, 49, 1); const t = m.envois[1].html;
  assert.ok(t.includes('Objet p0') && t.includes('Objet p2') && !t.includes('Objet p1') && !t.includes('annule')); assert.ok(t.indexOf('Objet p0') < t.indexOf('Objet p2')); assert.ok(!t.includes('cdn.shopify.com'));
  const s = accueil([abonne()]); s.ventes = 0; await derouler(s, 0, 49, 1); assert.equal(s.envois.length, 2); assert.equal(s.envois[1].subject, 'Par où commencer ?');
});
test('bienvenue : jamais pour un non-abonné, un client qui a déjà commandé, un inscrit d’avant la mise en route ou un désinscrit', async () => {
  for (const x of [{ etat: 'NOT_SUBSCRIBED' }, { etat: 'UNSUBSCRIBED' }, { etat: 'PENDING' }, { commandes: 1 }, { accord: new Date('2026-12-31T23:00:00Z') }]) { const m = accueil([abonne(x)]); await derouler(m, 0, 130, 1); assert.equal(m.envois.length, 0, JSON.stringify(x)); }
  const m = accueil([abonne()]); m.env.BASE.b.prepare("INSERT INTO desinscrits (client, le) VALUES ('5', 'x')").run(); await derouler(m, 0, 130, 1); assert.equal(m.envois.length, 0);
});
test('bienvenue : tout s’arrête à la première commande, et la vente est comptée', async () => {
  const m = accueil([abonne()]); await derouler(m, 0, 2); m.abonnes = [abonne({ commandes: 1, commande: h(3) })]; await derouler(m, 3.25, 200, 1); assert.equal(m.envois.length, 1);
  assert.equal(m.env.BASE.b.prepare("SELECT montant FROM envois WHERE flow = 'bienvenue'").get().montant, 35.91);
});
test('bienvenue : inscrit par la case du paiement (panier déjà là) → aucun e-mail de bienvenue, la relance de panier s’en charge', async () => {
  const m = accueil([abonne({ id: 7 })], { mode: 'reel', paniers: [panier({ cree: h(-.01) })] }); await derouler(m, 0, 130, .5);
  assert.equal(m.envois.length, 3); assert.ok(m.envois.every((e) => e.cle.startsWith('kit-1-'))); assert.equal(m.coupons[0].title.split(' ')[0], 'Relance');
});
test('bienvenue puis panier abandonné : le code promis part, la relance prend la suite sans second code, 20 h entre deux e-mails', async () => {
  const m = accueil([abonne({ id: 7 })], { mode: 'reel' }); await passage(m.env, h(.1)); m.paniers = [panier({ cree: h(.5) })]; await derouler(m, .25, 200, .25);
  assert.deepEqual(m.envois.map((e) => e.cle), ['kit-b7-1', 'kit-1-1', 'kit-1-2', 'kit-1-3']); assert.equal(m.coupons.length, 1); assert.ok(m.envois[3].html.includes(m.coupons[0].code));
  const L = m.env.BASE.b.prepare('SELECT le FROM envois ORDER BY le').all().map((x) => Date.parse(x.le)); for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] >= 20 * 3600e3, String(i));
});
test('bienvenue : simulation sans envoi ni code, arrêt par défaut, et jamais de rattrapage après une panne', async () => {
  const s = accueil([abonne()], { bienvenue: 'simulation' }); await derouler(s, 0, 130, 1); assert.equal(s.envois.length + s.coupons.length, 0); assert.equal(s.env.BASE.b.prepare("SELECT COUNT(*) n FROM envois WHERE flow = 'bienvenue' AND statut = 'simule'").get().n, 3);
  const a = monde([], { mode: 'reel', abonnes: [abonne()] }); await derouler(a, 0, 130, 1); assert.equal(a.envois.length, 0);
  const p = accueil([abonne()]); await derouler(p, 30, 200, 1); assert.equal(p.envois.length, 0);
});
test('bienvenue : panne Resend → réessai avec la même clé et le même code ; deux passages en même temps → un seul e-mail', async () => {
  let ko = true; const m = accueil([abonne()], { resend: () => (ko ? 503 : 0) }); await derouler(m, 0, .5); assert.equal(m.envois.length, 0); ko = false; await derouler(m, .75, 2); assert.equal(m.envois.length, 1); assert.equal(new Set(m.coupons.map((c) => c.code)).size, 1); assert.ok(m.envois[0].html.includes(m.coupons[0].code));
  const d = accueil([abonne()]); await Promise.all([passage(d.env, h(.1)), passage(d.env, h(.1)), passage(d.env, h(.1))]); assert.equal(d.envois.length, 1);
});
test('bienvenue : si Shopify refuse de créer le code, rien ne part ; au passage suivant le même code est créé puis envoyé', async () => {
  const m = accueil([abonne()]), vrai = globalThis.fetch; let panne = true;
  globalThis.fetch = async (u, o) => (panne && String(o.body).includes('discountCodeBasicCreate') ? new Response('{}', { status: 500 }) : vrai(u, o));
  await passage(m.env, h(.1)); assert.equal(m.envois.length + m.coupons.length, 0); panne = false; await passage(m.env, h(.4)); await passage(m.env, h(.7));
  assert.equal(m.envois.length, 1); assert.equal(m.coupons.length, 1); assert.ok(m.envois[0].html.includes(m.coupons[0].code));
});
test('bienvenue : un incident Shopify n’arrête pas la relance des paniers', async () => {
  const m = accueil([abonne()], { mode: 'reel', paniers: [panier()] }); const vrai = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(o.body).includes('customers(') ? new Response('{}', { status: 500 }) : vrai(u, o));
  const b = await passage(m.env, h(1)); assert.equal(m.envois.length, 1); assert.equal(m.envois[0].cle, 'kit-1-1'); assert.match(b.bienvenue.erreur, /Shopify 500/); assert.ok(m.env.BASE.b.prepare('SELECT le FROM passages').get());
});
test('bienvenue : règles seules', () => {
  const ctx = { maintenant: h(121), debut: '2027-01-01T00:00:00Z' }, a = { etat: 'SUBSCRIBED', accord: T0.toISOString(), commandes: 0 }, E = (n, fin = h(170)) => Array.from({ length: n }, (_, i) => ({ statut: 'envoye', le: h(i * 48).toISOString(), code_fin: i ? null : fin.toISOString() }));
  assert.deepEqual(deciderBienvenue(a, E(2), ctx), { etape: 3 }); assert.equal(deciderBienvenue(a, E(2, h(125)), ctx).stop, 'code expiré'); assert.equal(deciderBienvenue(a, E(3), ctx).stop, 'série terminée');
  assert.equal(deciderBienvenue(a, E(2), { ...ctx, panier: 'apres' }).stop, 'relance de panier en cours'); assert.deepEqual(deciderBienvenue(a, [], { ...ctx, maintenant: h(1), panier: 'apres' }), { etape: 1 });
  assert.equal(deciderBienvenue(a, [], { ...ctx, maintenant: h(1), panier: 'avant' }).stop, 'inscrit au paiement'); assert.equal(deciderBienvenue({ ...a, accord: null }, [], ctx).stop, 'avant la mise en route');
  assert.match(deciderBienvenue(a, E(2), { ...ctx, dernierAilleurs: h(110).getTime() }).attente, /trop proche/);
});

// --- Conversion --------------------------------------------------------------------------------------
const jr = (n) => n * 24, AVIS = ['Très joli vase, reçu rapidement et bien emballé. Je suis ravie de mon achat.', 'Un cadeau parfait pour ma sœur, elle a adoré. Livraison rapide, merci beaucoup !', 'Magnifique objet, conforme à la photo. Je le porte tous les jours, il est superbe.', 'Vase élégant et de bonne qualité pour le prix. Très satisfaite, je recommande.']
  .map((body, i) => ({ body, rating: 5, verified_buyer: true, reviewer_name: 'Client ' + i, is_anonymous_reviewer: false, created_at: '2026-12-0' + (i + 1) + 'T10:00:00Z', language: 'fr' }));
const serie = (abonnes, o = {}) => { const m = monde(o.paniers ?? [], { mode: o.mode ?? 'arret', bienvenue: o.bienvenue ?? 'reel', abonnes, resend: o.resend }); m.env.MODE_CONVERSION = 'conversion' in o ? o.conversion : 'reel'; m.ventes = o.ventes ?? 9; m.avis = 'avis' in o ? o.avis : AVIS; m.nouveaux = o.nouveaux ?? 4; return m; };
const lignesC = (m) => m.env.BASE.b.prepare("SELECT * FROM envois WHERE flow = 'conversion' ORDER BY etape").all();
test('conversion : après la bienvenue, 9 e-mails aux jours 9, 13, 18, 24, 31, 33, 42, 50 et 60, avec un seul nouveau code de 4 jours', async () => {
  const m = serie([abonne()]); await derouler(m, 0, jr(61), 1);
  assert.deepEqual(m.envois.map((e) => e.cle), ['kit-b5-1', 'kit-b5-2', 'kit-b5-3', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'kit-c5-' + n)]);
  const C = m.envois.slice(3), L = lignesC(m);
  assert.deepEqual(C.map((e) => e.subject.replace(/\u00a0/g, ' ')), ['Tout juste arrivés à la boutique', 'Ce que nos clients en disent', '2 objets : −15 %. 3 : −20 %', 'Nos petits prix, à moins de 25 €', 'Votre code a expiré, en voici un nouveau', 'Vos 10 % s’arrêtent le 14 février', 'Les préférés du moment', 'Connaissez-vous les bougies et les plateaux ?', 'On se dit à bientôt ?']);
  assert.deepEqual(L.map((l) => [l.etape, l.statut, (Date.parse(l.le) - T0.getTime()) / 864e5]), Object.entries(CONVERSION).map(([n, j]) => [Number(n), 'envoye', j]));
  assert.equal(m.coupons.length, 2); const c = m.coupons[1]; assert.equal(c.title, 'Seconde chance ' + c.code); assert.notEqual(c.code, m.coupons[0].code); assert.equal(c.usageLimit, 1); assert.equal(c.customerGets.value.percentage, .1); assert.equal(c.endsAt, '2027-02-14T22:59:59.000Z');
  assert.ok(C.every((e, i) => [4, 5].includes(i) === e.html.includes('CODE-')) && [C[4], C[5]].every((e) => e.html.includes(c.code) && e.html.includes(`/discount/${c.code}?redirect=`) && /14\sfévrier/.test(e.html)));
  assert.ok(C.every((e) => e.to[0] === 'abonne5@exemple.fr' && e.headers['List-Unsubscribe'].includes('/desinscription?c=5&s=') && e.html.includes('desinscription?c=5&amp;s=') && !e.html.includes('cdn.shopify.com') && e.text.includes('Se désinscrire')));
  assert.ok(C[0].html.includes('Nouveau 0') && C[6].html.indexOf('Objet p0') < C[6].html.indexOf('Objet p2') && !C[6].html.includes('Objet p1') && C[7].html.includes('Objet p4') && C[7].html.includes('Objet p6') && AVIS.slice(0, 3).some((a) => C[1].html.includes(a.body.slice(0, 20))));
  await derouler(m, jr(61), jr(80), 3); assert.equal(m.envois.length, 12);
});
test('conversion : tout s’arrête à la première commande, et la vente est comptée une seule fois, pour cette série', async () => {
  const m = serie([abonne()]); await derouler(m, 0, jr(9.5), 1); assert.equal(m.envois.length, 4);
  m.abonnes = [abonne({ commandes: 1, commande: h(jr(10)) })]; await derouler(m, jr(10) + 1, jr(34), 1); assert.equal(m.envois.length, 4);
  const v = m.env.BASE.b.prepare('SELECT flow, etape, montant FROM envois WHERE commande IS NOT NULL').all(); assert.deepEqual(v.map((x) => [x.flow, x.etape, x.montant]), [['conversion', 1, 35.91]]);
});
test('conversion : jamais pour une désinscrite, une non-abonnée, une fiche disparue, ni quand le flow est arrêté', async () => {
  for (const etat of ['UNSUBSCRIBED', 'NOT_SUBSCRIBED']) { const m = serie([abonne()]); await derouler(m, 0, jr(6), 1); m.abonnes = [abonne({ etat })]; await derouler(m, jr(6), jr(34), 1); assert.equal(m.envois.length, 3, etat); assert.equal(m.coupons.length, 1); }
  const d = serie([abonne()]); await derouler(d, 0, jr(6), 1); d.env.BASE.b.prepare("INSERT INTO desinscrits (client, le) VALUES ('5', 'x')").run(); await derouler(d, jr(6), jr(34), 1); assert.equal(d.envois.length, 3);
  const f = serie([abonne()]); await derouler(f, 0, jr(6), 1); f.abonnes = []; await derouler(f, jr(6), jr(14), 1); assert.equal(f.envois.length, 3);
  for (const conversion of ['arret', undefined, 'REEL']) { const a = serie([abonne()], { conversion }); await derouler(a, 0, jr(14), 1); assert.equal(a.envois.length, 3); assert.equal(lignesC(a).length, 0); }
});
test('conversion : simulation sans envoi ni code ; et jamais en réel pour une bienvenue seulement simulée', async () => {
  const s = serie([abonne()], { conversion: 'simulation' }); await derouler(s, 0, jr(61), 1); assert.equal(s.envois.length, 3); assert.equal(s.coupons.length, 1);
  const L = lignesC(s); assert.deepEqual(L.map((l) => l.statut), Array(9).fill('simule')); assert.ok(L[4].code && L[4].code !== s.coupons[0].code); assert.equal(s.env.BASE.b.prepare("SELECT COUNT(*) n FROM contenus c JOIN envois e ON e.id = c.envoi WHERE e.flow = 'conversion'").get().n, 9);
  const r = serie([abonne()], { bienvenue: 'simulation' }); await derouler(r, 0, jr(14), 1); assert.equal(r.envois.length, 0); assert.equal(lignesC(r).length, 0);
});
test('conversion : pendant une relance de panier, la série attend ; l’e-mail trop en retard est abandonné, le suivant garde sa date', async () => {
  const m = serie([abonne()], { mode: 'reel' }); await derouler(m, 0, jr(12.9) - 1, 1); assert.equal(m.envois.length, 4);
  m.paniers = [panier({ client: 5, cree: h(jr(12.9)) })]; await derouler(m, jr(12.9), jr(19), .5);
  assert.deepEqual(m.envois.slice(4).map((e) => e.cle), ['kit-1-1', 'kit-1-2', 'kit-1-3', 'kit-c5-3']); assert.deepEqual(lignesC(m).map((l) => l.etape), [1, 3]);
  const L = m.env.BASE.b.prepare("SELECT le FROM envois WHERE statut = 'envoye' ORDER BY le").all().map((x) => Date.parse(x.le)); for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] >= 20 * 3600e3, String(i));
});
test('conversion : sans matière (aucune vente, aucun avis, aucune nouveauté), seuls le code, son rappel et le dernier e-mail partent', async () => {
  const m = serie([abonne()], { ventes: 0, avis: null, nouveaux: 0 }); await derouler(m, 0, jr(61), 1);
  assert.deepEqual(m.envois.slice(3).map((e) => e.cle), ['kit-c5-5', 'kit-c5-6', 'kit-c5-9']); assert.deepEqual(lignesC(m).map((l) => l.statut), ['saute', 'saute', 'saute', 'saute', 'envoye', 'envoye', 'saute', 'saute', 'envoye']);
  assert.ok(m.envois.slice(3).every((e) => !/undefined|NaN|null/.test(e.html + e.text)));
});
test('conversion : nouveauté de plus de 45 jours écartée, avis non vérifié ou sous 5 étoiles jamais cité', async () => {
  const m = serie([abonne()], { avis: AVIS.map((a, i) => ({ ...a, verified_buyer: i > 1, rating: i === 3 ? 4 : 5 })) }); await derouler(m, 0, jr(14), 1);
  assert.deepEqual(lignesC(m).map((l) => [l.etape, l.statut]), [[1, 'envoye'], [2, 'saute']]);
  const v = serie([abonne({ accord: h(jr(40)) })]); await derouler(v, jr(40), jr(50), 1); assert.deepEqual(lignesC(v).map((l) => [l.etape, l.statut]), [[1, 'saute']]);
});
test('conversion : longue panne → pas de rafale ; panne de Shopify → rien n’est réservé, les autres flows continuent, l’e-mail part ensuite', async () => {
  const p = serie([abonne()]); await passage(p.env, h(.05)); await derouler(p, jr(40), jr(43), 1); assert.deepEqual(p.envois.map((e) => e.cle), ['kit-b5-1', 'kit-c5-7']);
  const m = serie([abonne()], { mode: 'reel', paniers: [] }); await derouler(m, 0, jr(9) - 1, 1); const vrai = globalThis.fetch; let panne = true;
  globalThis.fetch = async (u, o) => (panne && String(o.body).includes('reviews_grid') ? new Response('{}', { status: 500 }) : vrai(u, o));
  m.paniers = [panier({ client: 9, cree: h(jr(9) - 2) })]; const muet = console.error; console.error = () => {}; let b; try { b = await passage(m.env, h(jr(9))); } finally { console.error = muet; }
  assert.match(b.conversion.erreur, /Shopify 500/); assert.equal(lignesC(m).length, 0); assert.equal(m.envois.at(-1).cle, 'kit-1-1'); assert.ok(m.env.BASE.b.prepare('SELECT le FROM passages').get());
  panne = false; await passage(m.env, h(jr(9) + .25)); assert.equal(m.envois.at(-1).cle, 'kit-c5-1'); assert.equal(lignesC(m)[0].essais, 1);
});
test('conversion : panne Resend → réessai avec la même clé et le même code ; deux passages en même temps → un seul e-mail', async () => {
  let ko = false; const m = serie([abonne()], { resend: () => (ko ? 503 : 0) }); await derouler(m, 0, jr(31) - 1, 1); assert.equal(m.envois.length, 7);
  ko = true; await derouler(m, jr(31), jr(31) + 1, .25); assert.equal(m.envois.length, 7); ko = false; await derouler(m, jr(31) + 1.25, jr(31) + 3, .25);
  assert.equal(m.envois.length, 8); assert.equal(m.envois[7].cle, 'kit-c5-5'); assert.equal(new Set(m.coupons.map((c) => c.code)).size, 2); assert.ok(m.envois[7].html.includes(m.coupons.at(-1).code));
  const d = serie([abonne()]); await derouler(d, 0, jr(9) - 1, 1); await Promise.all([passage(d.env, h(jr(9))), passage(d.env, h(jr(9))), passage(d.env, h(jr(9)))]); assert.equal(d.envois.length, 4);
});
test('conversion : journal gardé avec les produits montrés ; plafond du jour partagé avec les autres flows', async () => {
  const m = serie([abonne()]); await derouler(m, 0, jr(9), 1);
  const c = m.env.BASE.b.prepare("SELECT c.* FROM contenus c JOIN envois e ON e.id = c.envoi WHERE e.flow = 'conversion'").get(), montres = JSON.parse(c.articles);
  assert.equal(c.objet, 'Tout juste arrivés à la boutique'); assert.equal(c.html, m.envois[3].html); assert.deepEqual(montres.map((a) => a.titre), ['Nouveau 0', 'Nouveau 1', 'Nouveau 2', 'Nouveau 3']); assert.ok(!JSON.stringify(c).includes('abonne5@'));
  const p = serie([abonne()]); await derouler(p, 0, jr(9) - 1, 1); p.env.BASE.b.exec(`INSERT INTO envois (mode, flow, client, panier, etape, statut, le) SELECT 'reel', 'checkout', '9' || value, 'x' || value, 1, 'envoye', '${h(jr(9)).toISOString()}' FROM json_each('${JSON.stringify(Array.from({ length: 90 }, (_, i) => i))}')`);
  const b = await passage(p.env, h(jr(9))); assert.equal(p.envois.length, 3); assert.equal(b.conversion.motifs['plafond du jour'], 1); await passage(p.env, h(jr(10) + 1)); assert.equal(p.envois.at(-1).cle, 'kit-c5-1');
});
test('conversion : essai à blanc de la page de suivi, protégé par la clé, sans envoi ni écriture', async () => {
  const m = serie([]), f = (u) => worker.fetch(new Request('https://w.exemple' + u), m.env); assert.equal((await f('/suivi?essai=conversion')).status, 404);
  const r = await f('/suivi?cle=cle&essai=conversion'), t = await r.text(); assert.equal(r.status, 200); for (const o of ['Tout juste arrivés', 'Ce que nos clients en disent', 'Les préférés du moment', 'On se dit à bientôt']) assert.ok(t.includes(o), o);
  assert.ok(!t.includes('sauté aujourd')); assert.equal(m.envois.length + m.coupons.length, 0); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM envois').get().n, 0);
  const v = serie([], { ventes: 0, avis: null, nouveaux: 0 }); assert.equal(((await (await worker.fetch(new Request('https://w.exemple/suivi?cle=cle&essai=conversion'), v.env)).text()).match(/sauté aujourd/g) ?? []).length, 6);
});
test('conversion : règles seules', () => {
  assert.deepEqual(Object.values(CONVERSION), FLOW_CONVERSION.map((f) => f.jour)); assert.equal(FLOW_CONVERSION.length, 9);
  const depart = T0.toISOString(), a = { etat: 'SUBSCRIBED', commandes: 0 }, E = (etape, o = {}) => ({ etape, statut: 'envoye', le: h(jr(CONVERSION[etape])).toISOString(), ...o }), ctx = (j, o = {}) => ({ maintenant: h(jr(j)), depart, ...o });
  assert.equal(etapeConversion(depart, [], h(jr(9) - 1)), 0); assert.equal(etapeConversion(depart, [], h(jr(9))), 1); assert.equal(etapeConversion(depart, [], h(jr(9) + 36)), 1); assert.equal(etapeConversion(depart, [], h(jr(9) + 37)), 0);
  assert.equal(etapeConversion(depart, [E(1)], h(jr(9) + 1)), 0); assert.equal(etapeConversion(depart, [E(1, { statut: 'a_retenter' })], h(jr(9) + 1)), 1); assert.equal(etapeConversion(depart, [E(1, { statut: 'saute' })], h(jr(9) + 1)), 0);
  assert.equal(etapeConversion(depart, [], h(jr(32.4))), 5); assert.equal(etapeConversion(depart, [], h(jr(33))), 6);
  assert.deepEqual(deciderConversion(a, [], ctx(9)), { etape: 1 }); assert.equal(deciderConversion({ ...a, commandes: 1 }, [], ctx(9)).stop, 'a commandé'); assert.equal(deciderConversion({ ...a, etat: 'UNSUBSCRIBED' }, [], ctx(9)).stop, 'pas abonné'); assert.equal(deciderConversion(a, [], ctx(9, { desinscrit: true })).stop, 'pas abonné');
  assert.match(deciderConversion(a, [], ctx(9, { panier: true })).attente, /relance de panier/); assert.match(deciderConversion(a, [], ctx(9, { dernierAilleurs: h(jr(9) - 5).getTime() })).attente, /trop proche/); assert.match(deciderConversion(a, [], ctx(11)).attente, /pas encore/); assert.equal(deciderConversion(a, [], ctx(62)).stop, 'série terminée');
  const cinq = E(5, { code: 'X', code_fin: h(jr(35.5)).toISOString() }); assert.deepEqual(deciderConversion(a, [cinq], ctx(33)), { etape: 6 }); assert.equal(deciderConversion(a, [], ctx(33)).stop, 'pas de code en cours'); assert.equal(deciderConversion(a, [{ ...cinq, code_fin: h(jr(33) + 6).toISOString() }], ctx(33)).stop, 'pas de code en cours');
  assert.match(deciderConversion(a, [E(5, { le: h(jr(32.4)).toISOString(), code_fin: cinq.code_fin })], ctx(33)).attente, /trop proche/);
});

test('journal : chaque e-mail composé est gardé (objet, contenu, produits), sans l’adresse du destinataire', async () => {
  const m = monde([panier({ cree: h(0) })]); await derouler(m, 0, 30);
  const c = m.env.BASE.b.prepare('SELECT c.*, e.etape FROM contenus c JOIN envois e ON e.id = c.envoi ORDER BY e.etape').all();
  assert.equal(c.length, 2); assert.equal(c[0].objet, m.envois[0].subject); assert.equal(c[0].html, m.envois[0].html); assert.equal(c[1].html, m.envois[1].html);
  assert.deepEqual(JSON.parse(c[0].articles), [{ titre: 'Objet test', variante: 'Doré', quantite: 1, prix: 24.9, image: JSON.parse(c[0].articles)[0].image }]);
  assert.ok(!JSON.stringify(c).includes('client7@exemple.fr'));
});
test('journal : gardé aussi en simulation, et pour Bienvenue avec les produits montrés', async () => {
  const m = monde([], { mode: 'arret', bienvenue: 'simulation', abonnes: [abonne({ accord: h(0) })] }); await derouler(m, 0, 50);
  const c = m.env.BASE.b.prepare('SELECT c.*, e.etape FROM contenus c JOIN envois e ON e.id = c.envoi ORDER BY e.etape').all();
  assert.equal(m.envois.length, 0); assert.deepEqual(c.map((x) => x.etape), [1, 2]); assert.match(c[0].objet, /Bienvenue/); assert.deepEqual(JSON.parse(c[0].articles), []); const montres = JSON.parse(c[1].articles); assert.ok(montres.length >= 2 && montres.length % 2 === 0); for (const a of montres) assert.ok(c[1].html.includes(a.titre));
});
test('journal : une panne du journal ne bloque pas l’envoi', async () => {
  const m = monde([panier({ cree: h(0) })]); m.env.BASE.b.exec('DROP TABLE contenus; CREATE TABLE contenus (envoi INTEGER PRIMARY KEY, autre TEXT)');
  const muet = console.error; console.error = () => {}; try { await derouler(m, 0, 2); } finally { console.error = muet; }
  assert.equal(m.envois.length, 1); assert.equal(m.env.BASE.b.prepare("SELECT COUNT(*) n FROM envois WHERE statut = 'envoye'").get().n, 1);
});
test('journal : la copie est effacée après 90 jours, la ligne d’envoi reste', async () => {
  const m = monde([panier({ cree: h(0) })]); await derouler(m, 0, 2); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM contenus').get().n, 1);
  m.paniers = []; await passage(m.env, h(89 * 24)); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM contenus').get().n, 1);
  await passage(m.env, h(91 * 24)); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM contenus').get().n, 0); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM envois').get().n, 1);
});

// ——— Fenêtre d'inscription du site ———
const fenetre = (o = {}) => { const m = monde([], { mode: 'reel', bienvenue: 'reel', ...o }); m.env.FENETRE = o.fenetre ?? 'active'; return m; };
const demande = (email, { origine = 'https://boutique.example', ip = '1.2.3.4', site } = {}) => new Request('https://w.exemple/inscription', { method: 'POST', headers: { Origin: origine, 'CF-Connecting-IP': ip, 'Content-Type': 'text/plain' }, body: JSON.stringify({ email, site }) });
const lu = async (r) => ({ http: r.status, ...(await r.json()) });
test('fenêtre : nouvelle adresse → abonnée dans Shopify, code créé et affiché, e-mail de bienvenue parti tout de suite, accord noté', async () => {
  const m = fenetre(), r = await lu(await inscription(demande(' Lea.Martin@Exemple.fr '), m.env, h(0)));
  assert.equal(r.http, 200); assert.equal(r.etat, 'code'); assert.match(r.code, /^CODE-/); assert.equal(r.code, m.coupons[0].code); assert.ok(Date.parse(r.fin) > h(24 * 6).getTime()); assert.equal(r.note, 'Dès 2 objets, 15 % de réduction s’appliquent automatiquement à la place du code, et 20 % dès 3 objets.');
  assert.deepEqual([m.fiches[0].email, m.fiches[0].etat, m.fiches[0].tags], ['lea.martin@exemple.fr', 'SUBSCRIBED', ['newsletter', 'fenetre']]);
  assert.equal(m.envois.length, 1); assert.deepEqual(m.envois[0].to, ['lea.martin@exemple.fr']); assert.match(m.envois[0].subject, /Bienvenue/); assert.ok(m.envois[0].html.includes(m.coupons[0].code));
  assert.equal(m.coupons.length, 1); assert.equal(m.coupons[0].usageLimit, 1); assert.equal(m.coupons[0].customerGets.value.percentage, 0.1);
  const i = m.env.BASE.b.prepare('SELECT * FROM inscriptions').all(); assert.deepEqual([i.length, i[0].cas, i[0].texte, i[0].client], [1, 'nouveau', 'v1', String(m.fiches[0].id)]);
  assert.ok(!JSON.stringify(i).includes('@'));
});
test('fenêtre : le code renvoyé est celui de l’e-mail, et le passage suivant ne renvoie pas un deuxième e-mail 1', async () => {
  const m = fenetre(), r = await lu(await inscription(demande('lea@exemple.fr'), m.env, h(0)));
  assert.equal(r.code, (await m.env.BASE.prepare("SELECT code FROM envois WHERE etape = 1").first()).code); assert.ok(m.envois[0].html.includes(r.code));
  m.abonnes = [abonne({ id: m.fiches[0].id, accord: h(0) })]; await derouler(m, 0.1, 30); assert.equal(m.envois.length, 1); assert.equal(m.coupons.length, 1);
  await derouler(m, 47, 49); assert.equal(m.envois.length, 2); assert.match(m.envois[1].subject, /plus commandés|commencer/);
});
test('fenêtre : inscrite par la fenêtre avec un panier déjà commencé → pas classée « inscrite au paiement »', async () => {
  const m = fenetre(); m.paniers = [panier({ client: 800, cree: h(-1), etat: 'NOT_SUBSCRIBED' })]; m.fiches.push({ id: 800, email: 'client800@exemple.fr', etat: 'NOT_SUBSCRIBED', commandes: 0 });
  const r = await lu(await inscription(demande('client800@exemple.fr'), m.env, h(0))); assert.equal(r.etat, 'code'); assert.equal(m.fiches[0].etat, 'SUBSCRIBED');
  m.abonnes = [abonne({ id: 800, accord: h(0) })]; m.paniers = [panier({ client: 800, cree: h(-1) })]; const b = await passage(m.env, h(0.2));
  assert.ok(!b.bienvenue.motifs['inscrit au paiement']); assert.equal(m.env.BASE.b.prepare("SELECT cas FROM inscriptions").get().cas, 'retour');
});
test('fenêtre : adresse déjà abonnée qui a reçu son code → rien de neuf, aucun code affiché', async () => {
  const m = fenetre(); await inscription(demande('lea@exemple.fr'), m.env, h(0));
  const r = await lu(await inscription(demande('lea@exemple.fr', { ip: '5.6.7.8' }), m.env, h(1))); assert.deepEqual([r.http, r.etat, r.code, r.fin], [200, 'deja', undefined, undefined]); assert.equal(m.envois.length, 1); assert.equal(m.coupons.length, 1);
});
test('fenêtre : adresse déjà abonnée sans code (ancienne inscrite) → code par e-mail seulement, jamais à l’écran', async () => {
  const m = fenetre(); m.fiches.push({ id: 801, email: 'ancienne@exemple.fr', etat: 'SUBSCRIBED', commandes: 0 });
  const r = await lu(await inscription(demande('ancienne@exemple.fr'), m.env, h(0))); assert.equal(r.etat, 'email'); assert.equal(r.fin, undefined); assert.equal(m.envois.length, 1);
});
test('fenêtre : déjà personne → abonnée, mais pas de code de première commande', async () => {
  const m = fenetre(); m.fiches.push({ id: 802, email: 'personne@exemple.fr', etat: 'NOT_SUBSCRIBED', commandes: 2 });
  const r = await lu(await inscription(demande('personne@exemple.fr'), m.env, h(0))); assert.equal(r.etat, 'deja'); assert.equal(m.fiches[0].etat, 'SUBSCRIBED'); assert.equal(m.envois.length, 0); assert.equal(m.coupons.length, 0);
});
test('fenêtre : une désinscrite qui se réinscrit redevient joignable', async () => {
  const m = fenetre(); m.fiches.push({ id: 803, email: 'retour@exemple.fr', etat: 'UNSUBSCRIBED', commandes: 0 }); m.env.BASE.b.exec("INSERT INTO desinscrits (client, le) VALUES ('803', '2027-01-01')");
  const r = await lu(await inscription(demande('retour@exemple.fr'), m.env, h(0))); assert.equal(r.etat, 'code'); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM desinscrits').get().n, 0);
});
test('fenêtre : refus (autre site, fenêtre arrêtée, adresse fausse) et robot ignoré sans rien créer', async () => {
  const m = fenetre();
  assert.equal((await inscription(demande('a@exemple.fr', { origine: 'https://autre.fr' }), m.env, h(0))).status, 403);
  assert.equal((await inscription(demande('pas une adresse'), m.env, h(0))).status, 400); assert.equal((await inscription(demande('a@b'), m.env, h(0))).status, 400);
  const r = await lu(await inscription(demande('robot@exemple.fr', { site: 'http://spam' }), m.env, h(0))); assert.equal(r.etat, 'email');
  const a = fenetre({ fenetre: 'arret' }); assert.equal((await inscription(demande('a@exemple.fr'), a.env, h(0))).status, 403);
  assert.equal(m.fiches.length, 0); assert.equal(m.envois.length, 0); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM inscriptions').get().n, 0);
});
test('fenêtre : domaine qui ne reçoit pas d’emails → refusé sans rien créer ; registre en panne ou muet → accepté', async () => {
  const m = fenetre(), D = { 'example.com': { Status: 0, Answer: [{ type: 15, data: '0 .' }] }, 'gmail.con': { Status: 3 }, 'test.com': { Status: 0 }, 'alias.fr': { Status: 0, Answer: [{ type: 5, data: 'autre.fr.' }] } };
  m.reponseDns = (n) => new Response(JSON.stringify(D[n]));
  let i = 0; for (const n of Object.keys(D)) { const r = await lu(await inscription(demande('lea@' + n, { ip: 'f' + i++ }), m.env, h(0))); assert.deepEqual([r.http, r.erreur], [400, 'adresse'], n); }
  assert.deepEqual([m.fiches.length, m.coupons.length, m.envois.length, m.env.BASE.b.prepare('SELECT COUNT(*) n FROM inscriptions').get().n], [0, 0, 0, 0]);
  assert.ok(m.dns.length === 4 && m.dns.every((u) => !/lea|%40|@/.test(u)));   // l'adresse ne sort jamais, seulement le domaine
  const pannes = [() => { throw new Error('délai'); }, () => new Response('', { status: 500 }), () => new Response('pas du json'), () => new Response('{"Status":2}')];
  for (const p of pannes) { m.reponseDns = p; const r = await lu(await inscription(demande(`ok${i}@exemple.fr`, { ip: 'f' + i++ }), m.env, h(0))); assert.equal(r.etat, 'code'); }
});
test('fenêtre : 5 essais par adresse IP et par jour, pas plus', async () => {
  const m = fenetre(); const codes = []; for (let i = 0; i < 7; i++) codes.push((await inscription(demande(`p${i}@exemple.fr`), m.env, h(0))).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429]); assert.equal(m.fiches.length, 5);
  assert.equal((await inscription(demande('demain@exemple.fr'), m.env, h(24))).status, 200);
  assert.ok(!JSON.stringify(m.env.BASE.b.prepare('SELECT * FROM limites').all()).includes('1.2.3.4'));
});
test('fenêtre : au-delà de 40 codes dans la journée, l’inscription est prise mais le code part plus tard par e-mail', async () => {
  const m = fenetre(); m.env.BASE.b.exec(`INSERT INTO limites VALUES ('codes', '${h(0).toISOString().slice(0, 10)}', 40)`);
  const r = await lu(await inscription(demande('tard@exemple.fr'), m.env, h(0))); assert.equal(r.etat, 'email'); assert.equal(m.envois.length, 0); assert.equal(m.fiches[0].etat, 'SUBSCRIBED');
  m.abonnes = [abonne({ id: m.fiches[0].id, accord: h(0) })]; await passage(m.env, h(0.1)); assert.equal(m.envois.length, 1);
});
test('fenêtre : Shopify en panne → erreur propre, rien d’envoyé', async () => {
  const m = fenetre(); m.panneShopify = true; const muet = console.error; console.error = () => {}; let r; try { r = await inscription(demande('x@exemple.fr'), m.env, h(0)); } finally { console.error = muet; }
  assert.equal(r.status, 502); assert.equal(m.envois.length, 0);
});
test('fenêtre : le script servi suit le mode, et le fichier fabriqué est à jour', async () => {
  const { produit } = await import('../../outils/generer-fenetre.mjs'); assert.equal(readFileSync(new URL('../src/fenetre.gen.mjs', import.meta.url), 'utf8'), produit);
  const m = fenetre({ fenetre: 'essai' }), r = await worker.fetch(new Request('https://w.exemple/fenetre.js'), m.env), t = await r.text();
  assert.match(r.headers.get('Content-Type'), /javascript/); assert.ok(t.includes('"mode":"essai"') && t.includes('"delai":25') && !t.includes('__CONFIG__')); assert.ok(!t.includes('secret') && !t.includes('re_x'));
  delete m.env.FENETRE; assert.ok((await (await worker.fetch(new Request('https://w.exemple/fenetre.js'), m.env)).text()).includes('"mode":"arret"'));
  const v = await worker.fetch(new Request('https://w.exemple/fenetre/vue', { method: 'POST', headers: { Origin: 'https://boutique.example' } }), { ...m.env, FENETRE: 'active' }); assert.equal(v.status, 204);
  assert.equal(m.env.BASE.b.prepare("SELECT n FROM compteurs WHERE nom = 'vue'").get().n, 1);
});

// ——— Retours de Resend (/resend) ———
const SECRET_W = 'whsec_' + Buffer.from('secret-du-webhook').toString('base64');
async function retour(m, type, mail, { data = {}, secret = SECRET_W, age = 0, signe = true } = {}) {
  const corps = JSON.stringify({ type, created_at: '2027-01-10T11:00:00.000Z', data: { email_id: mail, to: ['x@exemple.fr'], ...data } }), t = String(Math.floor(Date.now() / 1000) - age);
  return worker.fetch(new Request('https://w.exemple/resend', { method: 'POST', body: corps, headers: { 'svix-id': 'msg_1', 'svix-timestamp': t, 'svix-signature': signe ? 'v1,' + await signatureResend(secret, 'msg_1', t, corps) : 'v1,AAAA' } }), { ...m.env, RESEND_WEBHOOK: SECRET_W });
}
const ligneDe = (m, mail) => m.env.BASE.b.prepare('SELECT * FROM envois WHERE resend_id = ?').get(mail);
test('retour Resend : signature fausse, appel trop vieux ou secret absent refusés', async () => {
  const m = monde([panier({ cree: h(-2) })]); await passage(m.env, T0); const mail = m.env.BASE.b.prepare("SELECT resend_id r FROM envois WHERE statut = 'envoye'").get().r; assert.ok(mail);
  assert.equal((await retour(m, 'email.bounced', mail, { signe: false })).status, 400);
  assert.equal((await retour(m, 'email.bounced', mail, { secret: 'whsec_' + Buffer.from('autre').toString('base64') })).status, 400);
  assert.equal((await retour(m, 'email.bounced', mail, { age: 900 })).status, 400);
  assert.equal((await worker.fetch(new Request('https://w.exemple/resend', { method: 'POST', body: '{}' }), m.env)).status, 400);
  assert.equal(ligneDe(m, mail).retour, null); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM desinscrits').get().n, 0);
});
test('retour Resend : remis, puis rebond passager sans blocage, e-mail inconnu ignoré', async () => {
  const m = monde([panier({ cree: h(-2) })]); await passage(m.env, T0); const mail = m.env.BASE.b.prepare("SELECT resend_id r FROM envois WHERE statut = 'envoye'").get().r;
  assert.equal((await retour(m, 'email.delivered', mail)).status, 200); assert.equal(ligneDe(m, mail).recu, '2027-01-10T11:00:00.000Z');
  assert.equal((await retour(m, 'email.delivered', 'inconnu')).status, 200);
  await retour(m, 'email.bounced', mail, { data: { bounce: { type: 'Temporary', subType: 'MailboxFull', message: 'boîte pleine' } } });
  assert.equal(ligneDe(m, mail).retour, 'rebond'); assert.match(ligneDe(m, mail).retour_motif, /Passager · MailboxFull/); assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM desinscrits').get().n, 0);
});
test('retour Resend : rebond définitif, plus aucun e-mail à cette adresse, fiche Shopify intacte', async () => {
  const m = monde([panier({ cree: h(-2) })]); await passage(m.env, T0); const mail = m.env.BASE.b.prepare("SELECT resend_id r FROM envois WHERE statut = 'envoye'").get().r;
  await retour(m, 'email.bounced', mail, { data: { bounce: { type: 'Permanent', subType: 'General', message: 'adresse inconnue' } } });
  assert.equal(ligneDe(m, mail).retour, 'rebond'); assert.equal(m.env.BASE.b.prepare('SELECT motif FROM desinscrits').get().motif, 'rebond'); assert.equal(m.desabonnes.length, 0);
  const avant = m.envois.length; await passage(m.env, h(30)); assert.equal(m.envois.length, avant);
});
test('retour Resend : plainte pour spam, désabonnée dans Shopify, plus aucun e-mail, jamais effacée par un « remis »', async () => {
  const m = monde([panier({ cree: h(-2) })]); await passage(m.env, T0); const mail = m.env.BASE.b.prepare("SELECT resend_id r FROM envois WHERE statut = 'envoye'").get().r;
  await retour(m, 'email.complained', mail); await retour(m, 'email.bounced', mail, { data: { bounce: { type: 'Permanent' } } });
  assert.equal(ligneDe(m, mail).retour, 'plainte'); assert.equal(m.env.BASE.b.prepare('SELECT motif FROM desinscrits').get().motif, 'plainte');
  assert.equal(m.desabonnes.length, 1); assert.equal(m.desabonnes[0].emailMarketingConsent.marketingState, 'UNSUBSCRIBED');
  const avant = m.envois.length; await passage(m.env, h(30)); assert.equal(m.envois.length, avant);
});
test('tout à l’arrêt : le passage est quand même noté', async () => { const m = monde([], { mode: 'arret' }); await passage(m.env, T0); assert.equal(m.env.BASE.b.prepare('SELECT le FROM passages').get().le, T0.toISOString()); });

// ——— Après l'achat ———
const commande = (x = {}) => ({ id: 'gid://shopify/Order/' + (x.id ?? 500), name: '#' + (x.id ?? 500), createdAt: (x.cree ?? h(-96)).toISOString(), cancelledAt: x.annulee ? 'x' : null, test: false, returnStatus: x.retour ?? 'NO_RETURN', refunds: x.rembourse ? [{ id: 'r' }] : [],
  fulfillments: x.colis ?? [{ status: 'SUCCESS', deliveredAt: x.livree === null ? null : (x.livree ?? T0).toISOString() }],
  customer: { id: 'gid://shopify/Customer/' + (x.client ?? 7), defaultEmailAddress: { emailAddress: `client${x.client ?? 7}@exemple.fr`, marketingState: x.etat ?? 'NOT_SUBSCRIBED' },
    lastOrder: { id: 'gid://shopify/Order/' + (x.derniere?.id ?? x.id ?? 500), createdAt: (x.derniere?.le ?? x.cree ?? h(-96)).toISOString(), totalPriceSet: { shopMoney: { amount: '31.90' } } } } });
const ligneAchat = (x = {}) => ({ title: x.titre ?? 'Objet acheté', variantTitle: 'Doré', quantity: 1, requiresShipping: true, image: { url: 'https://cdn.shopify.com/s/files/1/1234/5678/9012/files/achete.jpg?v=1' },
  product: { title: x.titre ?? 'Objet acheté', r0: x.tag == null, r1: x.tag === 'bougies', r2: false, onlineStoreUrl: 'https://boutique.example/products/achete', featuredMedia: null, matiere: { value: '["Laiton"]' } } });
const mondeAchat = (commandes, mode = 'reel') => { const m = monde([], { mode: 'arret' }); m.env.MODE_ACHAT = mode; m.env.DEBUT_ACHAT = '2027-01-01T00:00:00Z'; m.commandes = commandes; m.ventes = 8; return m; };
const j = (n) => n * 24;
test('après achat : 4 e-mails aux jours 1, 14, 30 et 35 après la livraison, un seul code, même à une personne non abonnée', async () => {
  const m = mondeAchat([commande()]); await derouler(m, 0, j(1) - 1, 1); assert.equal(m.envois.length, 0);
  await derouler(m, j(1), j(14) - 1, 1); assert.equal(m.envois.length, 1); await derouler(m, j(14), j(30) - 1, 1); assert.equal(m.envois.length, 2);
  await derouler(m, j(30), j(35) - 1, 1); assert.equal(m.envois.length, 3); await derouler(m, j(35), j(45), 1); assert.equal(m.envois.length, 4);
  assert.deepEqual(m.envois.map((e) => e.to[0]), Array(4).fill('client7@exemple.fr'));
  assert.match(m.envois[0].subject, /bien arrivé/); assert.match(m.envois[1].subject, /va bien avec votre vase/); assert.match(m.envois[2].subject, /^Un merci/); assert.match(m.envois[3].subject, /s’arrêtent le/);
  assert.ok(m.envois[0].html.includes('Objet acheté') && m.envois[0].html.includes('Commande #500') && /guide sur le laiton/.test(m.envois[0].html) && /vous a été remis/.test(m.envois[0].html));
  assert.ok(/Objet p4/.test(m.envois[1].html) && /Objet p6/.test(m.envois[1].html) && !/Objet p0/.test(m.envois[1].html), 'les deux autres rayons proposés à qui a acheté un vase');
  assert.equal(m.coupons.length, 1); const c = m.coupons[0]; assert.match(c.title, /^Merci /); assert.equal(c.usageLimit, 1);
  assert.ok(Math.abs(Date.parse(c.endsAt) - h(j(37)).getTime()) < 36 * 3600e3, 'code valable 7 jours');
  assert.ok(m.envois.slice(2).every((e) => e.html.includes(c.code) && e.html.includes(`/discount/${c.code}?redirect=`)) && m.envois.slice(0, 2).every((e) => !/CODE-/.test(e.html + e.text)));
  assert.ok(m.envois.every((e) => e.headers['List-Unsubscribe'].includes('/desinscription?c=7&s=') && /à la suite de votre commande/.test(e.html)));
  assert.deepEqual(m.env.BASE.b.prepare("SELECT flow, panier, etape, statut FROM envois ORDER BY etape").all().map((r) => Object.values(r).join(' ')), [1, 2, 3, 4].map((n) => `achat a500 ${n} envoye`));
});
test('après achat : jamais pour une commande annulée, remboursée, retournée, pas livrée, livrée en partie, d’avant la mise en route, ni à une désinscrite', async () => {
  for (const x of [{ annulee: true }, { rembourse: true }, { retour: 'RETURN_REQUESTED' }, { etat: 'UNSUBSCRIBED' }, { livree: null }, { livree: h(-400) }, { colis: [{ status: 'SUCCESS', deliveredAt: T0.toISOString() }, { status: 'SUCCESS', deliveredAt: null }] }, { colis: [] }]) {
    const m = mondeAchat([commande(x)]); await derouler(m, 0, j(40), 6); assert.equal(m.envois.length, 0, JSON.stringify(x)); }
  const d = mondeAchat([commande()]); d.env.BASE.b.exec("INSERT INTO desinscrits (client, le) VALUES ('7', '2027-01-01')"); await derouler(d, 0, j(40), 6); assert.equal(d.envois.length, 0);
  const a = mondeAchat([commande({ colis: [{ status: 'CANCELLED', deliveredAt: null }, { status: 'SUCCESS', deliveredAt: T0.toISOString() }] })]); await derouler(a, 0, j(3), 6); assert.equal(a.envois.length, 1, 'un colis annulé puis réexpédié ne bloque pas');
  for (const mode of ['arret', undefined, 'REEL']) { const s = mondeAchat([commande()]); s.env.MODE_ACHAT = mode; await derouler(s, 0, j(40), 6); assert.equal(s.envois.length, 0); }
});
test('après achat : une nouvelle commande arrête les e-mails 2 à 4, et la vente est comptée ; la nouvelle commande a son propre « bien arrivé »', async () => {
  const m = mondeAchat([commande()]); await derouler(m, 0, j(4), 1); assert.equal(m.envois.length, 1);
  const neuve = { id: 501, le: h(j(5)) }; m.commandes = [commande({ derniere: neuve }), commande({ id: 501, cree: neuve.le, livree: h(j(8)), derniere: neuve })];
  await derouler(m, j(5), j(20), 1); assert.equal(m.envois.length, 2); assert.ok(m.envois.every((e) => /bien arrivé/.test(e.subject)));
  const l = m.env.BASE.b.prepare("SELECT commande, montant FROM envois WHERE panier = 'a500' AND etape = 1").get(); assert.equal(l.commande, '501'); assert.equal(l.montant, 31.9);
  assert.equal(m.env.BASE.b.prepare("SELECT COUNT(*) n FROM envois WHERE panier = 'a500'").get().n, 1);
});
test('après achat, simulation : rien ne part, aucun code créé, tout est noté', async () => {
  const m = mondeAchat([commande()], 'simulation'); await derouler(m, 0, j(40), 1); assert.equal(m.envois.length + m.coupons.length, 0);
  const L = m.env.BASE.b.prepare("SELECT etape, statut, code FROM envois WHERE flow = 'achat' ORDER BY etape").all(); assert.deepEqual(L.map((r) => r.statut), Array(4).fill('simule')); assert.ok(L[2].code && !L[0].code);
  assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM contenus').get().n, 4);
});
test('après achat : Shopify lu une fois par heure, le bilan de l’heure est gardé entre deux', async () => {
  const m = mondeAchat([commande()]); await passage(m.env, h(j(1) + .25)); assert.equal(m.envois.length, 0); await passage(m.env, h(j(1) + 1)); assert.equal(m.envois.length, 1);
  await passage(m.env, h(j(1) + 1.25)); const b = JSON.parse(m.env.BASE.b.prepare('SELECT bilan FROM passages').get().bilan).achat; assert.equal(b.envois, 1); assert.equal(b.commandes, 1); assert.equal(b.mode, 'reel');
});
test('après achat : deux commandes livrées le même jour, un seul « bien arrivé » ; produits de rayons différents, e-mail 2 sans famille', async () => {
  const m = mondeAchat([commande(), commande({ id: 502 })]); m.lignes = { 502: [ligneAchat(), ligneAchat({ titre: 'Bougie achetée', tag: 'bougies' })] }; await derouler(m, 0, j(13), 1); assert.equal(m.envois.length, 1);
  const n = mondeAchat([commande({ id: 502 })]); n.lignes = m.lignes; await derouler(n, 0, j(15), 1); assert.equal(n.envois.length, 2); assert.equal(n.envois[1].subject, 'Ce qui va bien avec votre commande'); assert.match(n.envois[0].subject, /^Vos objets/);
});
test('après achat : Shopify en panne → erreur notée, les autres flows continuent, rien n’est perdu', async () => {
  const m = mondeAchat([commande()]); m.panneCommandes = true; const b = await passage(m.env, h(j(1))); assert.match(b.achat.erreur, /Shopify 500/); assert.equal(m.envois.length, 0);
  m.panneCommandes = false; await passage(m.env, h(j(1) + 1)); assert.equal(m.envois.length, 1);
});
test('après achat : commande sans produit à montrer (carte cadeau seule) → aucun e-mail', async () => {
  const m = mondeAchat([commande()]); m.lignes = { 500: [{ ...ligneAchat(), requiresShipping: false }] }; await derouler(m, 0, j(3), 1); assert.equal(m.envois.length, 0);
  assert.equal(m.env.BASE.b.prepare('SELECT COUNT(*) n FROM envois').get().n, 0);
});
test('après achat : 25 e-mails au plus par heure, les suivants à l’heure d’après', async () => {
  const m = mondeAchat(Array.from({ length: 30 }, (_, i) => commande({ id: 600 + i, client: 100 + i }))); await passage(m.env, h(j(1))); assert.equal(m.envois.length, 25);
  await passage(m.env, h(j(1) + 1)); assert.equal(m.envois.length, 30); assert.equal(new Set(m.envois.map((e) => e.to[0])).size, 30);
});

// ——— Propre au kit ———
test('Dev Dashboard : le jeton de 24 h est demandé une fois, puis renouvelé si Shopify le refuse', async () => {
  const m = monde([panier()]), vrai = globalThis.fetch; delete m.env.SHOPIFY_TOKEN; m.env.SHOPIFY_CLIENT_ID = 'id-' + Math.random(); m.env.SHOPIFY_CLIENT_SECRET = 'cle';
  const jetons = [], vus = []; let refuse = false;
  globalThis.fetch = async (u, o) => {
    if (String(u).endsWith('/admin/oauth/access_token')) { const p = new URLSearchParams(o.body); assert.deepEqual([p.get('grant_type'), p.get('client_secret')], ['client_credentials', 'cle']); jetons.push(1); return new Response(JSON.stringify({ access_token: 'j' + jetons.length, expires_in: 86399 }), { status: 200 }); }
    if (String(u).includes('graphql')) { vus.push(o.headers['X-Shopify-Access-Token']); if (refuse && vus.at(-1) === 'j1') return new Response('{}', { status: 401 }); }
    return vrai(u, o);
  };
  await passage(m.env, h(0)); await passage(m.env, h(.1)); assert.ok(jetons.length <= 2 && vus.every((v) => /^j[12]$/.test(v))); const avant = jetons.length;
  await passage(m.env, h(1)); assert.equal(jetons.length, avant); assert.equal(m.envois.length, 1);
  refuse = vus.at(-1) === 'j1'; await passage(m.env, h(24)); assert.equal(m.envois.length, 2);
});
test('lien de paiement refusé par Shopify : les relances partent quand même, vers un panier recomposé', async () => {
  const { lienPanier } = await import('../src/shopify.mjs'), site = globalThis.__BOUTIQUE.boutique.site;
  const l = (id, o = {}) => ({ quantity: 2, customAttributes: [], variant: { id: 'gid://shopify/ProductVariant/' + id, availableForSale: true }, product: { onlineStoreUrl: site + '/products/x' }, ...o });
  assert.equal(lienPanier([l(11), l(12, { quantity: 1 }), l(13, { variant: { id: 'gid://shopify/ProductVariant/13', availableForSale: false } })]), `${site}/cart/11:2,12:1`);
  assert.equal(lienPanier([l(11, { customAttributes: [{ key: 'Prénom' }] })]), site + '/products/x'); assert.equal(lienPanier([l(11, { customAttributes: [{ key: '_interne' }] })]), site + '/cart/11:2'); assert.equal(lienPanier([]), site + '/cart');
  const p = panier(); delete p.abandonedCheckoutUrl; p.lineItems.nodes[0].variant.id = 'gid://shopify/ProductVariant/41';
  const m = monde([p]), vrai = globalThis.fetch; let demandes = 0;
  globalThis.fetch = async (u, o) => (String(o.body).includes('abandonedCheckoutUrl') ? (demandes++, new Response(JSON.stringify({ errors: [{ message: 'Access denied for abandonedCheckoutUrl field.', extensions: { code: 'ACCESS_DENIED' } }], data: null }), { status: 200 })) : vrai(u, o));
  await derouler(m, 0, 80, 1); assert.ok(demandes); assert.equal(m.envois.length, 3); assert.ok(m.envois.every((e) => e.html.includes('/cart/41:1')));
  assert.ok(m.envois[2].text.includes(`/cart/41:1?discount=${m.coupons[0].code}`));
  globalThis.fetch = async () => new Response(JSON.stringify({ errors: [{ message: 'This app is not approved to access the Customer object.' }] }), { status: 200 }); await assert.rejects(passage(m.env, h(90)), /not approved/);
});
test('limite par passage : le reste part au passage suivant', async () => {
  const { PAR_PASSAGE } = await import('../src/regles.mjs'); assert.equal(PAR_PASSAGE, globalThis.__BOUTIQUE.limites.parPassage);
  const m = monde(Array.from({ length: 5 }, (_, i) => panier({ id: i + 1, client: i + 1 }))), b = await passage(m.env, h(1)); assert.equal(b.envois, 5);
});
test('codes désactivés dans les réglages : les emails qui en portent un ne partent pas, les autres oui', async () => {
  const r = globalThis.__BOUTIQUE.reduction, garde = { ...r }; Object.assign(r, { paniers: false, conversion: false, merci: false });
  try {
    const m = monde([panier()]); await derouler(m, 0, 100, 1); assert.equal(m.envois.length, 2); assert.equal(m.coupons.length, 0);
    const auto = monde([panier({ n: 2 })]); await derouler(auto, 0, 100, 1); assert.equal(auto.envois.length, 3);
    const a = mondeAchat([commande()]); await derouler(a, 0, j(45), 1); assert.equal(a.envois.length, 2); assert.equal(a.coupons.length, 0);
    const s = serie([abonne()]); await derouler(s, 0, jr(61), 1); assert.equal(s.envois.length, 10); assert.equal(s.coupons.length, 1);
  } finally { Object.assign(r, garde); }
});
test('fin du coupon : minuit à l’heure de la boutique, partout dans le monde', () => {
  assert.equal(finCoupon(new Date('2027-01-10T10:00:00Z'), 7, 'America/Montreal').toISOString(), '2027-01-18T04:59:59.000Z');
  assert.equal(finCoupon(new Date('2027-03-22T10:00:00Z'), 7, 'Europe/Brussels').toISOString(), '2027-03-29T21:59:59.000Z');
  assert.equal(finCoupon(new Date('2027-07-10T10:00:00Z'), 7, 'Indian/Reunion').toISOString(), '2027-07-17T19:59:59.000Z');
});
test('désinscription : la page porte le nom de la boutique, l’expéditeur vient des réglages', async () => {
  const m = monde([panier()]); await passage(m.env, h(1)); assert.equal(m.envois[0].from, 'Maison Exemple <contact@boutique.example>'); assert.equal(m.envois[0].reply_to, 'contact@boutique.example');
  const s = await signer(m.env, '7'); assert.match(await (await worker.fetch(new Request(`https://w.exemple/desinscription?c=7&s=${s}`), m.env)).text(), /Maison Exemple/);
});
test('fenêtre : couleurs et pourcentage injectés, aucun secret', async () => {
  const m = fenetre(), t = await (await worker.fetch(new Request('https://w.exemple/fenetre.js'), m.env)).text(); assert.ok(t.includes('"pourcent":10') && t.includes('"nom":"Maison Exemple"') && !t.includes('__CONFIG__')); new Function(t);
});
test('après achat : le mot et les conseils du rayon acheté, ceux de la boutique si les rayons sont mêlés', async () => {
  const { arrive } = await import('../../emails/achat.mjs'), { C } = await import('../../emails/config.mjs'), a = (famille) => ({ titre: 'Produit', variante: null, quantite: 1, image: 'data:,', url: 'https://boutique.example/products/' + famille, famille });
  const b = C.rayons.find((r) => r.cle === 'bougies'); b.conseils = [['La mèche', 'À couper avant chaque allumage.']];
  const un = arrive({ articles: [a('bougies')], desinscription: 'x' }), deux = arrive({ articles: [a('bougies'), a('vases')], desinscription: 'x' }), autre = arrive({ articles: [a('autre')], desinscription: 'x' }); delete b.conseils;
  assert.equal(un.objet, 'Votre bougie est bien arrivée ?'); assert.match(un.texte, /La mèche/);
  assert.equal(deux.objet, 'Vos objets sont bien arrivés ?'); assert.doesNotMatch(deux.texte, /La mèche/); assert.match(deux.texte, /chiffon doux/);
  assert.equal(autre.objet, 'Votre objet est bien arrivé ?');
});
test('passages complets : comptés heure par heure, un passage coupé ne l’est pas, l’arrêt n’est pas pris pour une panne', async () => {
  const { compterPassages, phrasePassages } = await import('../../outils/passages.mjs'), lire = (m) => m.env.BASE.b.prepare('SELECT * FROM compteurs').all();
  const m = monde([panier()], { mode: 'simulation' }); for (let i = 0; i < 25 * 12; i++) await passage(m.env, new Date(T0.getTime() + i * 3e5));
  assert.deepEqual(compterPassages(lire(m), h(25)), { heures: 24, attendus: 288, faits: 288, manques: 0 }); assert.match(phrasePassages(lire(m), h(25)), /suffit/); assert.match(phrasePassages(lire(m), h(5)), /attendre une journée/); assert.match(phrasePassages([], h(5)), /pas encore/);
  // Cloudflare arrête le programme avant la fin : la dernière écriture n'a jamais lieu.
  const c = monde([panier()], { mode: 'simulation' }), vrai = c.env.BASE.prepare; for (let i = 0; i < 24; i++) { c.env.BASE.prepare = i % 2 ? (q) => { if (q.startsWith('DELETE FROM contenus')) throw new Error('coupé'); return vrai.call(c.env.BASE, q); } : vrai; await passage(c.env, new Date(T0.getTime() + i * 3e5)).catch(() => {}); }
  c.env.BASE.prepare = vrai; assert.equal(compterPassages(lire(c), h(2)).manques, 6); assert.match(phrasePassages(lire(c), h(2)), /Il en manque 6/); assert.equal(compterPassages(lire(c), h(10)).manques, 102);
  const a = monde([], { mode: 'arret' }); for (let i = 0; i < 36; i++) await passage(a.env, new Date(T0.getTime() + i * 3e5)); assert.equal(compterPassages(lire(a), h(3)).attendus, 0);
  await passage(m.env, h(24 * 12)); assert.equal(lire(m).length, 1);
});
test('séries extensibles : un 10e email ajouté à Conversion part à son jour, et la série finit après lui', async () => {
  const { dernierJour } = await import('../src/regles.mjs'); FLOW_CONVERSION.push({ jour: 75, nom: 'Ajouté', email: FLOW_CONVERSION[0].email }); CONVERSION[10] = 75;
  try {
    assert.equal(dernierJour(CONVERSION), 75); const s = serie([abonne()]); await derouler(s, 0, jr(74), 1); const avant = lignesC(s).length; await derouler(s, jr(74), jr(80), 1);
    assert.equal(lignesC(s).length, avant + 1); assert.equal(lignesC(s).at(-1).etape, 10);
    assert.equal(deciderConversion({ etat: 'SUBSCRIBED', commandes: 0 }, [], { maintenant: h(jr(70)), depart: T0.toISOString() }).attente, 'pas encore l’heure'); assert.equal(deciderConversion({ etat: 'SUBSCRIBED', commandes: 0 }, [], { maintenant: h(jr(80)), depart: T0.toISOString() }).stop, 'série terminée');
  } finally { FLOW_CONVERSION.pop(); delete CONVERSION[10]; }
});
