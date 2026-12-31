// Tout ce qui parle à Shopify.
import { C, SITE } from '../../emails/config.mjs';
const BOUTIQUE = `https://${C.boutique.shopify}/admin`, API = `${BOUTIQUE}/api/2026-10/graphql.json`;
// Deux façons d'entrer : une application du Dev Dashboard (identifiant et secret, jeton de 24 h renouvelé ici) ou une ancienne application de l'admin (jeton fixe « shpat_ »).
let jeton = null;
async function entrer(env) {
  if (env.SHOPIFY_TOKEN) return env.SHOPIFY_TOKEN;
  if (jeton && jeton.id === env.SHOPIFY_CLIENT_ID && Date.now() < jeton.fin) return jeton.cle;
  const r = await fetch(`${BOUTIQUE}/oauth/access_token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.SHOPIFY_CLIENT_ID ?? '', client_secret: env.SHOPIFY_CLIENT_SECRET ?? '' }).toString() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Shopify ${r.status} jeton refusé ${String(j.error ?? '').slice(0, 80)}`);
  jeton = { id: env.SHOPIFY_CLIENT_ID, cle: j.access_token, fin: Date.now() + (Number(j.expires_in ?? 86399) - 600) * 1000 };
  return jeton.cle;
}
export async function gql(env, query, variables = {}, encore = true) {
  const r = await fetch(API, { method: 'POST', headers: { 'X-Shopify-Access-Token': await entrer(env), 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
  if (r.status === 401 && !env.SHOPIFY_TOKEN && encore) { jeton = null; return gql(env, query, variables, false); }   // jeton révoqué avant l'heure : un seul nouvel essai
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors) throw new Error(`Shopify ${r.status} ${JSON.stringify(j.errors ?? '').slice(0, 200)}`);
  return j.data;
}

// Le lien « reprendre mon paiement » de Shopify demande l'accès aux quatre données clients (nom, email, téléphone, adresse). Refusé, il ferait perdre toute la liste :
// on la relit alors sans lui, et l'email mène à un panier recomposé (/cart/variante:quantité). Ces liens ne gardent pas une personnalisation : dans ce cas, la fiche du produit.
const refuse = (x) => /access denied|ACCESS_DENIED|not approved/i.test(x.message);
export const lienPanier = (lignes) => {
  const p = lignes.find((l) => l.customAttributes.some((a) => !a.key.startsWith('_'))); if (p) return p.product?.onlineStoreUrl ?? `${SITE}/cart`;
  const L = lignes.filter((l) => l.variant?.id && l.variant.availableForSale).map((l) => `${l.variant.id.split('/').pop()}:${l.quantity}`); return `${SITE}/cart${L.length ? '/' + L.join(',') : ''}`;
};
export async function paniers(env, depuis, lien = true) {
  try { return await lirePaniers(env, depuis, lien); } catch (x) { if (!lien || !refuse(x)) throw x; console.warn('lien de paiement refusé par Shopify : panier recomposé'); return lirePaniers(env, depuis, false); }
}
async function lirePaniers(env, depuis, lien) {
  const tous = []; let apres = null;
  do {
    const d = await gql(env, `query($q:String!,$a:String){ abandonedCheckouts(first:40,after:$a,sortKey:CREATED_AT,reverse:true,query:$q){ pageInfo{hasNextPage endCursor} nodes{
      id createdAt updatedAt completedAt ${lien ? 'abandonedCheckoutUrl' : ''} discountCodes
      customer{ id defaultEmailAddress{ emailAddress marketingState } lastOrder{ id createdAt totalPriceSet{shopMoney{amount}} } }
      lineItems(first:12){ nodes{ title variantTitle quantity customAttributes{key} originalUnitPriceSet{shopMoney{amount}} image{url} variant{id availableForSale} product{status onlineStoreUrl} } } } } }`,
      { q: `created_at:>='${depuis.toISOString()}'`, a: apres });
    const c = d.abandonedCheckouts; tous.push(...c.nodes); apres = c.pageInfo.hasNextPage ? c.pageInfo.endCursor : null;
  } while (apres && tous.length < 400);
  return tous.map((n) => ({
    id: n.id.split('/').pop().split('?')[0], cree: n.createdAt, modifie: n.updatedAt, termine: n.completedAt, lien: n.abandonedCheckoutUrl ?? lienPanier(n.lineItems.nodes), codes: n.discountCodes ?? [],
    client: n.customer && { id: n.customer.id.split('/').pop(), email: n.customer.defaultEmailAddress?.emailAddress, etat: n.customer.defaultEmailAddress?.marketingState,
      derniereCommande: n.customer.lastOrder?.createdAt, commande: n.customer.lastOrder?.id.split('/').pop(), montant: Number(n.customer.lastOrder?.totalPriceSet.shopMoney.amount ?? 0) },
    articles: n.lineItems.nodes.map((l) => ({ titre: l.title, variante: l.variantTitle === 'Default Title' ? null : l.variantTitle, quantite: l.quantity, prix: Number(l.originalUnitPriceSet.shopMoney.amount), image: l.image?.url,
      personnalise: l.customAttributes.some((a) => !a.key.startsWith('_')), disponible: Boolean(l.variant?.availableForSale && l.product?.status === 'ACTIVE') })),
  }));
}

// Adresses de clients connus par leur identifiant (journal du tableau de bord : « à qui »).
export async function adresses(env, ids) {
  const tous = [];
  for (let i = 0; i < ids.length; i += 100) {
    const d = await gql(env, `query($i:[ID!]!){ nodes(ids:$i){ ... on Customer { id defaultEmailAddress{ emailAddress } } } }`, { i: ids.slice(i, i + 100).map((x) => `gid://shopify/Customer/${x}`) });
    tous.push(...d.nodes.filter((n) => n?.id).map((n) => ({ id: n.id.split('/').pop(), email: n.defaultEmailAddress?.emailAddress })));
  }
  return tous;
}
// Clients modifiés récemment : on y trouve les nouveaux abonnés (Shopify ne sait pas filtrer sur l'abonnement, le tri se fait ensuite).
export async function abonnes(env, depuis) {
  const tous = []; let apres = null;
  do {
    const d = await gql(env, `query($q:String!,$a:String){ customers(first:250,after:$a,sortKey:UPDATED_AT,reverse:true,query:$q){ pageInfo{hasNextPage endCursor} nodes{
      ${FICHE} } } }`, { q: `updated_at:>='${depuis.toISOString()}'`, a: apres });
    const c = d.customers; tous.push(...c.nodes); apres = c.pageInfo.hasNextPage ? c.pageInfo.endCursor : null;
  } while (apres && tous.length < 2000);
  return tous.map(fiche);
}
const FICHE = 'id numberOfOrders defaultEmailAddress{ emailAddress marketingState marketingUpdatedAt } lastOrder{ id createdAt totalPriceSet{shopMoney{amount}} }';
const fiche = (n) => ({ id: n.id.split('/').pop(), email: n.defaultEmailAddress?.emailAddress, etat: n.defaultEmailAddress?.marketingState, accord: n.defaultEmailAddress?.marketingUpdatedAt, commandes: Number(n.numberOfOrders ?? 0),
  derniereCommande: n.lastOrder?.createdAt, commande: n.lastOrder?.id.split('/').pop(), montant: Number(n.lastOrder?.totalPriceSet.shopMoney.amount ?? 0) });
// État actuel de clients connus par leur identifiant (flow Conversion : abonné ou non, a commandé ou non).
export async function fiches(env, ids) {
  const tous = [];
  for (let i = 0; i < ids.length; i += 100) {
    const d = await gql(env, `query($i:[ID!]!){ nodes(ids:$i){ ... on Customer { ${FICHE} } } }`, { i: ids.slice(i, i + 100).map((x) => `gid://shopify/Customer/${x}`) });
    tous.push(...d.nodes.filter((n) => n?.id).map(fiche));
  }
  return tous;
}

// Produits les plus commandés sur 30 jours, encore en vente et en stock : ce que les e-mails appellent « les plus commandés ».
const PRODUIT = 'title status publishedAt onlineStoreUrl featuredMedia{ preview{ image{ url } } } priceRangeV2{ minVariantPrice{amount} maxVariantPrice{amount} } variants(first:20){ nodes{ availableForSale } }';
const PERSO = new RegExp(C.faits.retours.produitsExclus || '(?!)', 'i');
// Montrable dans un e-mail : en ligne, avec photo, en stock, et sans personnalisation à saisir.
const montrable = (p) => p?.status === 'ACTIVE' && p.onlineStoreUrl && p.featuredMedia?.preview?.image?.url && p.variants.nodes.some((v) => v.availableForSale) && !PERSO.test(p.title);
const produit = (p) => ({ titre: p.title, prix: Number(p.priceRangeV2.minVariantPrice.amount), des: p.priceRangeV2.minVariantPrice.amount !== p.priceRangeV2.maxVariantPrice.amount, image: p.featuredMedia.preview.image.url, url: p.onlineStoreUrl });
// Identifiants des produits vendus sur 30 jours, du plus commandé au moins commandé (commandes annulées écartées).
async function vendus(env, maintenant) {
  const ventes = new Map(); let apres = null, pages = 0;
  do {
    const d = await gql(env, `query($q:String!,$a:String){ orders(first:250,after:$a,query:$q){ pageInfo{hasNextPage endCursor} nodes{ cancelledAt lineItems(first:10){ nodes{ quantity product{ id } } } } } }`, { q: `created_at:>='${new Date(maintenant - 30 * 864e5).toISOString()}'`, a: apres });
    for (const o of d.orders.nodes) if (!o.cancelledAt) for (const l of o.lineItems.nodes) if (l.product) ventes.set(l.product.id, (ventes.get(l.product.id) ?? 0) + l.quantity);
    apres = d.orders.pageInfo.hasNextPage ? d.orders.pageInfo.endCursor : null;
  } while (apres && ++pages < 8);
  return [...ventes].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
export async function meilleuresVentes(env, maintenant, combien = 4) {
  const ids = (await vendus(env, maintenant)).slice(0, 16); if (!ids.length) return [];
  const d = await gql(env, `query($i:[ID!]!){ nodes(ids:$i){ ... on Product{ ${PRODUIT} } } }`, { i: ids });
  return d.nodes.filter(montrable).slice(0, combien).map(produit);
}

// Rayon d'un produit : l'appartenance aux collections de config.rayons, le premier rayon qui le contient l'emporte.
let collections = null;
async function lesRayons(env) {
  if (collections) return collections;
  const d = await gql(env, `query{ ${C.rayons.map((r, i) => `r${i}: collectionByIdentifier(identifier:{handle:${JSON.stringify(r.collection)}}){ id }`).join(' ')} }`);
  return (collections = C.rayons.map((r, i) => ({ cle: r.cle, id: d[`r${i}`]?.id ?? null })));
}
const champsRayons = (R) => R.map((r, i) => (r.id ? `r${i}: inCollection(id:${JSON.stringify(r.id)})` : '')).join(' ');
const famille = (p, R) => R.find((r, i) => p?.[`r${i}`])?.cle ?? 'autre';

// --- Flow Conversion : sa matière ----------------------------------------------------------------------
// Tout ce que les 9 e-mails montrent, lu en une fois. plafond : prix sous lequel un produit entre dans les « petits prix ».
export async function matiereConversion(env, maintenant, plafond) {
  const [T, N, A] = await Promise.all([classement(env, maintenant), nouveautes(env, maintenant), C.avis === 'judgeme' ? avisBoutique(env) : { avis: [], note: null }]);
  return { meilleurs: T.slice(0, 4), petits: plafond ? T.filter((p) => p.prix < plafond && !p.des).slice(0, 4) : [], plafond, parRayon: C.rayons.map((r) => T.filter((p) => p.famille === r.cle).slice(0, 2)), nouveautes: N, avis: A.avis, note: A.note };
}
// Classement des ventes sur 30 jours : les produits montrables, du plus commandé au moins commandé, avec leur rayon.
export async function classement(env, maintenant, combien = 80) {
  const [ids, R] = await Promise.all([vendus(env, maintenant), lesRayons(env)]), P = [];
  for (let i = 0; i < Math.min(ids.length, combien); i += 40) P.push(...(await gql(env, `query($i:[ID!]!){ nodes(ids:$i){ ... on Product{ ${PRODUIT} ${champsRayons(R)} } } }`, { i: ids.slice(i, Math.min(i + 40, combien)) })).nodes);
  return P.filter(montrable).map((p) => ({ ...produit(p), famille: famille(p, R) }));
}
// Derniers produits mis en ligne. Au-delà de `jours`, un produit n'est plus présenté comme une nouveauté.
export async function nouveautes(env, maintenant, jours = 45, combien = 4) {
  const d = await gql(env, `{ products(first:30,sortKey:PUBLISHED_AT,reverse:true,query:"status:active published_status:published"){ nodes{ ${PRODUIT} } } }`);
  return d.products.nodes.filter((p) => montrable(p) && Date.parse(p.publishedAt) >= maintenant - jours * 864e5).slice(0, combien).map(produit);
}
// Avis de clients : Judge.me range les 25 derniers et la note moyenne dans un métachamp de la boutique. Le texte est rendu tel quel (entités HTML décodées, rien d'autre).
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const clair = (s) => String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => (c[0] !== '#' ? ENTITES[c.toLowerCase()] ?? m : String.fromCodePoint(/^#x/i.test(c) ? parseInt(c.slice(2), 16) : Number(c.slice(1))))).replace(/\s+/g, ' ').trim();
export async function avisBoutique(env) {
  const d = await gql(env, `{ shop{ avis: metafield(namespace:"judgeme",key:"reviews_grid"){ value } } }`);
  let g = null; try { g = JSON.parse(d.shop?.avis?.value ?? 'null'); } catch { /* métachamp illisible : pas d'avis */ }
  const L = g?.all_reviews?.reviews, moyenne = Number(g?.average_rating), nombre = Number(g?.number_of_reviews);
  if (!Array.isArray(L) || !(moyenne > 0) || !(nombre > 0)) return { avis: [], note: null };
  return { note: { moyenne, nombre }, avis: L.map((r) => ({ texte: clair(r.body), nom: r.is_anonymous_reviewer || /^anonym/i.test(r.reviewer_name ?? '') ? null : clair(r.reviewer_name) || null, date: String(r.created_at ?? '').slice(0, 10), note: Number(r.rating), verifie: Boolean(r.verified_buyer), langue: r.language ?? null })) };
}

// --- Flow Après l'achat ---------------------------------------------------------------------------------
// Commandes récentes, en léger : de quoi savoir lesquelles sont livrées et depuis quand. Les produits ne sont lus que pour celles dont c'est l'heure.
// livree : date de la dernière remise quand TOUS les colis de la commande sont remis, sinon null (colis en route, en retard, perdu : on n'écrit pas).
export async function commandes(env, depuis) {
  const tous = []; let apres = null;
  do {
    const d = await gql(env, `query($q:String!,$a:String){ orders(first:100,after:$a,sortKey:CREATED_AT,reverse:true,query:$q){ pageInfo{hasNextPage endCursor} nodes{
      id name createdAt cancelledAt test returnStatus refunds{ id } fulfillments{ status deliveredAt }
      customer{ id defaultEmailAddress{ emailAddress marketingState } lastOrder{ id createdAt totalPriceSet{shopMoney{amount}} } } } } }`, { q: `created_at:>='${depuis.toISOString()}'`, a: apres });
    const c = d.orders; tous.push(...c.nodes); apres = c.pageInfo.hasNextPage ? c.pageInfo.endCursor : null;
  } while (apres && tous.length < 1500);
  return tous.map((n) => {
    const colis = (n.fulfillments ?? []).filter((f) => f.status !== 'CANCELLED'), remis = colis.length > 0 && colis.every((f) => f.deliveredAt);
    return { id: n.id.split('/').pop(), numero: n.name, cree: n.createdAt, annulee: Boolean(n.cancelledAt || n.test), remboursee: (n.refunds ?? []).length > 0 || (n.returnStatus ?? 'NO_RETURN') !== 'NO_RETURN',
      livree: remis ? colis.map((f) => f.deliveredAt).sort().at(-1) : null,
      client: n.customer && { id: n.customer.id.split('/').pop(), email: n.customer.defaultEmailAddress?.emailAddress, etat: n.customer.defaultEmailAddress?.marketingState,
        derniereCommande: n.customer.lastOrder?.createdAt, commande: n.customer.lastOrder?.id.split('/').pop(), montant: Number(n.customer.lastOrder?.totalPriceSet.shopMoney.amount ?? 0) } };
  });
}
// Les produits d'une commande, tels que l'e-mail les montre : titre, variante, photo, fiche en ligne, matière (métachamp de config.matiere) et rayon.
export async function produitsCommande(env, id) {
  const R = await lesRayons(env), [ns, cle] = String(C.matiere ?? '').split('.');
  const d = await gql(env, `query($i:ID!){ order(id:$i){ lineItems(first:10){ nodes{ title variantTitle quantity requiresShipping image{ url } product{ title onlineStoreUrl featuredMedia{ preview{ image{ url } } } ${champsRayons(R)} ${ns && cle ? `matiere: metafield(namespace:${JSON.stringify(ns)},key:${JSON.stringify(cle)}){ value }` : ''} } } } } }`, { i: `gid://shopify/Order/${id}` });
  const premiere = (v) => { try { const a = JSON.parse(v ?? 'null'); return (Array.isArray(a) ? a[0] : a) || null; } catch { return v || null; } };
  return (d.order?.lineItems.nodes ?? []).filter((l) => l.requiresShipping !== false && l.product && (l.image?.url || l.product.featuredMedia?.preview?.image?.url)).map((l) => ({
    titre: l.title, variante: !l.variantTitle || l.variantTitle === 'Default Title' ? null : l.variantTitle, quantite: l.quantity, image: l.image?.url ?? l.product.featuredMedia.preview.image.url,
    url: l.product.onlineStoreUrl ?? SITE, matiere: premiere(l.product.matiere?.value), famille: famille(l.product, R) }));
}
// Ce que les e-mails d'après achat proposent : le classement des ventes sur 30 jours (chaque produit avec son rayon) et les nouveautés.
export async function matiereAchat(env, maintenant) {
  const [T, N] = await Promise.all([classement(env, maintenant), nouveautes(env, maintenant)]);
  return { classement: T, nouveautes: N };
}

// Promos automatiques « x % dès n articles » relues à chaque passage : si elles changent dans Shopify, les e-mails suivent.
export async function remisesAuto(env) {
  const d = await gql(env, `{ automaticDiscountNodes(first:20,query:"status:active"){ nodes{ automaticDiscount{ ... on DiscountAutomaticBasic{ title
    minimumRequirement{ ... on DiscountMinimumQuantity{ greaterThanOrEqualToQuantity } } customerGets{ items{ ... on AllDiscountItems{ allItems } } value{ ... on DiscountPercentage{ percentage } } } } } } } }`);
  return d.automaticDiscountNodes.nodes.map((n) => n.automaticDiscount).filter((r) => r?.customerGets?.items?.allItems && r.customerGets.value?.percentage && r.minimumRequirement?.greaterThanOrEqualToQuantity)
    .map((r) => ({ nom: r.title, pourcent: Math.round(r.customerGets.value.percentage * 100), minimum: Number(r.minimumRequirement.greaterThanOrEqualToQuantity) }));
}

const SIGNES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const nouveauCode = () => C.reduction.prefixe + '-' + [...crypto.getRandomValues(new Uint8Array(6))].map((o) => SIGNES[o % 32]).join('');
export async function creerCoupon(env, code, pourcent, debut, fin, titre = 'Relance panier') {
  const d = await gql(env, `mutation($d:DiscountCodeBasicInput!){ discountCodeBasicCreate(basicCodeDiscount:$d){ codeDiscountNode{id} userErrors{message code} } }`,
    { d: { title: `${titre} ${code}`, code, startsAt: debut.toISOString(), endsAt: fin.toISOString(), usageLimit: 1, appliesOncePerCustomer: true, context: { all: 'ALL' }, customerGets: { value: { percentage: pourcent / 100 }, items: { all: true } } } });
  const e = d.discountCodeBasicCreate.userErrors;
  if (e.length && !e.every((x) => x.code === 'TAKEN')) throw new Error('Coupon : ' + e[0].message);
}
// Combien de fois chaque code a servi (0 ou 1 : nos codes sont à usage unique). Un code effacé dans Shopify est absent du résultat.
export async function usageCodes(env, codes) {
  const U = new Map();
  for (let i = 0; i < codes.length; i += 40) {
    const lot = codes.slice(i, i + 40).filter((c) => /^[A-Z0-9-]{4,40}$/.test(c)); if (!lot.length) continue;
    const d = await gql(env, `query{ ${lot.map((c, k) => `c${k}: codeDiscountNodeByCode(code:"${c}"){ codeDiscount{ ... on DiscountCodeBasic{ asyncUsageCount } } }`).join(' ')} }`);
    lot.forEach((c, k) => { const n = d[`c${k}`]?.codeDiscount?.asyncUsageCount; if (n != null) U.set(c, n); });
  }
  return U;
}
// Fenêtre d'inscription du site : crée la fiche ou note l'accord sur une fiche existante. Renvoie qui c'est, sans jamais désabonner.
export async function inscrire(env, email, maintenant, etiquettes = ['newsletter', 'fenetre']) {
  const accord = { marketingState: 'SUBSCRIBED', marketingOptInLevel: 'SINGLE_OPT_IN', consentUpdatedAt: maintenant.toISOString() };
  const d = await gql(env, `query($e:String!){ customerByIdentifier(identifier:{emailAddress:$e}){ id numberOfOrders defaultEmailAddress{ marketingState } } }`, { e: email });
  const c = d.customerByIdentifier;
  if (!c) {
    const r = await gql(env, `mutation($i:CustomerInput!){ customerCreate(input:$i){ customer{ id } userErrors{ field message } } }`, { i: { email, tags: etiquettes, emailMarketingConsent: accord } });
    const e = r.customerCreate.userErrors; if (e.length || !r.customerCreate.customer) throw new Error('Inscription : ' + (e[0]?.message ?? 'fiche non créée'));
    return { id: r.customerCreate.customer.id.split('/').pop(), cas: 'nouveau', commandes: 0 };
  }
  const id = c.id.split('/').pop(), abonne = c.defaultEmailAddress?.marketingState === 'SUBSCRIBED';
  if (!abonne) {
    const r = await gql(env, `mutation($i:CustomerEmailMarketingConsentUpdateInput!){ customerEmailMarketingConsentUpdate(input:$i){ userErrors{message} } }`, { i: { customerId: c.id, emailMarketingConsent: accord } });
    const e = r.customerEmailMarketingConsentUpdate.userErrors; if (e.length) throw new Error('Inscription : ' + e[0].message);
    await gql(env, `mutation($id:ID!,$t:[String!]!){ tagsAdd(id:$id,tags:$t){ userErrors{message} } }`, { id: c.id, t: etiquettes }).catch(() => {});
  }
  return { id, cas: abonne ? 'deja' : 'retour', commandes: Number(c.numberOfOrders ?? 0) };
}
export async function desabonner(env, client) {
  const d = await gql(env, `mutation($i:CustomerEmailMarketingConsentUpdateInput!){ customerEmailMarketingConsentUpdate(input:$i){ userErrors{message} } }`,
    { i: { customerId: `gid://shopify/Customer/${client}`, emailMarketingConsent: { marketingState: 'UNSUBSCRIBED', marketingOptInLevel: 'SINGLE_OPT_IN' } } });
  const e = d.customerEmailMarketingConsentUpdate.userErrors; if (e.length) throw new Error('Désinscription : ' + e[0].message);
}
