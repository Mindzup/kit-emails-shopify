// Tableau de bord des emails, protégé par une clé (CLE_TABLEAU). Il ne lit que : sa seule écriture est le carnet des alertes qu'il envoie (veille.mjs, toutes les 15 minutes).
import PAGE from './page.html';
import ENTREE from './entree.html';
import { paniers, abonnes, remisesAuto, meilleuresVentes, matiereConversion, matiereAchat, adresses, usageCodes } from '../../programme/src/shopify.mjs';
import { HEURES, BIENVENUE, CONVERSION, JOURS_CODE, ACHAT, JOURS_MERCI, ECART, FENETRE, PLAFOND, QUOTA_MOIS } from '../../programme/src/regles.mjs';
import { C, SITE, V } from '../../emails/config.mjs';
import { FLOW_PANIERS } from '../../emails/paniers.mjs';
import { FLOW_BIENVENUE } from '../../emails/bienvenue.mjs';
import { FLOW_CONVERSION } from '../../emails/conversion.mjs';
import { FLOW_ACHAT, accorder } from '../../emails/achat.mjs';
import { preparer } from './donnees.mjs';
import { constats, veiller } from './veille.mjs';
import ICONE from './icone.mjs';

const EN_STOCK = `${V.noms[0].toUpperCase()}${V.noms.slice(1)} en stock`, POURCENT = C.reduction.pourcent;
const emailsDe = (F) => ({ emails: Object.fromEntries(F.map((f, i) => [i + 1, f.email])), noms: Object.fromEntries(F.map((f, i) => [i + 1, f.nom])) });
// Ce que la page montre de chaque flow. Les délais et les emails viennent du programme lui-même.
const FLOWS = [
  { cle: 'checkout', nom: 'Paiement abandonné', depart: 'La personne laisse son email au paiement, puis s’en va.', heures: HEURES, ...emailsDe(FLOW_PANIERS),
    regles: [['stop', 'S’arrête dès la commande'], ['non', 'Abonnés seulement'], ['boite', `${EN_STOCK} seulement`], ['tag', C.reduction.paniers ? `Code unique de ${POURCENT} % à l’email 3` : 'Aucun code de réduction'], ['lettre', `3 emails au plus en ${FENETRE} jours`]] },
  { cle: 'bienvenue', nom: 'Bienvenue', depart: 'La personne s’inscrit aux emails sur le site.', heures: BIENVENUE, ...emailsDe(FLOW_BIENVENUE),
    regles: [['non', 'Nouveaux abonnés qui n’ont jamais commandé'], ['tag', `Code unique de ${POURCENT} %, valable 7 jours`], ['stop', 'S’arrête dès la première commande'], ['boite', `Les plus commandé${V.e}s, en stock`], ['lettre', `${ECART} h au moins entre deux emails`]] },
  { cle: 'conversion', nom: 'Conversion', depart: 'La personne a reçu son code de bienvenue et n’a toujours pas commandé.', heures: Object.fromEntries(Object.entries(CONVERSION).map(([n, j]) => [n, j * 24])), ...emailsDe(FLOW_CONVERSION),
    regles: [['non', 'Abonnés sans aucune commande'], ['stop', 'S’arrête dès la première commande'], ['tag', C.reduction.conversion ? `Nouveau code de ${POURCENT} % au jour ${CONVERSION[5]}, valable ${JOURS_CODE} jours` : 'Aucun code de réduction'], ['horloge', 'Attend la fin d’une relance de panier'], ['boite', `Vrais avis, ${V.noms} en stock`], ['lettre', 'Un email sans matière est sauté']] },
  { cle: 'achat', nom: 'Après l’achat', depart: 'Le colis est livré.', heures: Object.fromEntries(Object.entries(ACHAT).map(([n, j]) => [n, j * 24])), ...emailsDe(FLOW_ACHAT),
    regles: [['boite', 'Tous les clients dont le colis est livré'], ['stop', 'Emails 2 à 4 : s’arrêtent dès une nouvelle commande'], ['tag', C.reduction.merci ? `Code de ${POURCENT} % au jour ${ACHAT[3]}, valable ${JOURS_MERCI} jours` : 'Aucun code de réduction'], ['non', 'Jamais après une désinscription, une annulation ou un remboursement'], ['horloge', 'Attend la fin d’une relance de panier'], ['lettre', 'La demande d’avis reste celle de l’outil d’avis']] },
];
// Empreinte de la page : une page restée ouverte se recharge quand elle ne correspond plus à celle en ligne.
const VERSION = (() => { let h = 2166136261; for (let i = 0; i < PAGE.length; i++) h = Math.imul(h ^ PAGE.charCodeAt(i), 16777619); return (h >>> 0).toString(36); })();
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((o) => o.toString(16).padStart(2, '0')).join('');
const jeton = async (cle) => hex(await crypto.subtle.digest('SHA-256', enc.encode('tableau:' + cle)));
const pareil = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const COMMUNS = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Strict-Transport-Security': 'max-age=31536000' };
const texteHtml = (s) => String(s).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
const REGLAGES = { nom: C.boutique.nom, shopify: C.boutique.shopify.replace(/\.myshopify\.com$/, ''), un: V.nom, des: V.noms, e: V.e, langue: C.boutique.langue, devise: C.boutique.devise, fuseau: C.boutique.fuseau };
function html(corps, status = 200, extra = {}) {
  const n = hex(crypto.getRandomValues(new Uint8Array(12)));
  return new Response(corps.replaceAll('__NOM__', texteHtml(C.boutique.nom)).replace('__BOUTIQUE__', () => JSON.stringify(REGLAGES).replace(/</g, '\\u003c')).replaceAll('__NONCE__', n).replaceAll('__VERSION__', VERSION), { status, headers: { ...COMMUNS, 'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${n}'; img-src 'self' https://cdn.shopify.com ${SITE} data:; connect-src 'self'; frame-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`, ...extra } });
}

// Évite de relire Shopify à chaque clic : une lecture par minute pour les listes, toutes les 10 minutes pour les ventes.
const memoire = new Map(), connus = new Map();
// La lecture en cours est partagée : dix aperçus demandés en même temps ne lisent Shopify qu'une fois.
function garde(nom, duree, lire) { const m = memoire.get(nom); if (m && Date.now() - m.le < duree) return m.v; const v = lire(); memoire.set(nom, { le: Date.now(), v }); v.catch(() => { if (memoire.get(nom)?.v === v) memoire.delete(nom); }); return v; }
const lesPaniers = (env) => garde('paniers', 60e3, () => paniers(env, new Date(Date.now() - 61 * 864e5)));   // la page montre 30 jours au plus, et les compare aux 30 d'avant
const lesAbonnes = (env) => garde('abonnes', 60e3, () => abonnes(env, new Date(Date.now() - 8 * 864e5)));
const lesVentes = (env) => garde('ventes', 600e3, () => meilleuresVentes(env, new Date()));
const lesRemises = (env) => garde('remises', 600e3, () => remisesAuto(env));
// Codes de réduction : Shopify dit lesquels ont servi. S'il ne répond pas, la page n'affiche pas ce chiffre plutôt qu'un chiffre faux.
const lesUsages = (env, codes) => codes.length ? garde('codes:' + codes.length, 600e3, () => usageCodes(env, codes)).catch((e) => { console.error('codes :', e.message); return null; }) : Promise.resolve(new Map());
const laMatiere = (env) => garde('matiere', 600e3, () => matiereConversion(env, new Date(), C.petitPrix));
const laMatiereAchat = (env) => garde('matiereAchat', 600e3, () => matiereAchat(env, new Date()));

// Les aperçus montrent les vrais emails, avec de vrais produits en stock et un faux code.
async function exemple(env, flow) {
  const coupon = { code: `${C.reduction.prefixe}-XXXXXX`, pourcent: POURCENT, fin: new Date(Date.now() + 7 * 864e5) };
  if (flow === 'conversion') { const [m, remises] = await Promise.all([laMatiere(env), lesRemises(env)]); return { ...m, remises, coupon: { ...coupon, fin: new Date(Date.now() + JOURS_CODE * 864e5) }, desinscription: SITE }; }
  // Après l'achat : la « commande » de l'aperçu est le produit le plus commandé du premier rayon.
  if (flow === 'achat') {
    const [m, remises] = await Promise.all([laMatiereAchat(env), lesRemises(env)]), a = m.classement.find((p) => p.famille === C.rayons[0].cle) ?? m.classement[0];
    const A = a ? [{ titre: a.titre, variante: null, quantite: 1, image: a.image, url: a.url, matiere: null, famille: a.famille }] : [];
    return { articles: A, numero: null, ...accorder(A, m.classement), nouveautes: m.nouveautes, meilleurs: m.classement.slice(0, 6), remises, coupon, desinscription: SITE };
  }
  if (flow === 'bienvenue') { const [meilleurs, remises] = await Promise.all([lesVentes(env), lesRemises(env)]); return { coupon, remises, meilleurs, desinscription: SITE }; }
  const p = (await lesPaniers(env)).find((x) => x.articles.length === 1 && x.articles[0].disponible && x.articles[0].image && !x.articles[0].personnalise);
  return { articles: p?.articles ?? [{ titre: C.mots.un, variante: null, quantite: 1, prix: 24.9, image: '', personnalise: false }], reprise: SITE, desinscription: SITE, coupon };
}
async function apercu(env, f, n) {
  const d = await exemple(env, f.cle); if (f.cle === 'checkout' && n !== 3) delete d.coupon;
  // Un email de la série Conversion peut manquer de matière aujourd'hui (pas assez de produits, pas d'avis) : il serait sauté.
  const e = f.emails[n](d) ?? { html: '<!doctype html><meta charset="utf-8"><body style="margin:0;font:17px/1.5 -apple-system,Helvetica,Arial,sans-serif;color:#48484d;padding:48px 28px;text-align:center">Cet email n’a pas sa matière aujourd’hui (pas assez de produits ou d’avis à montrer). Il serait sauté.</body>' };
  return new Response(e.html, { headers: { ...COMMUNS, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; frame-ancestors 'self'" } });
}
// Journal : l'e-mail tel qu'il a été composé pour ce client. Affiché dans un cadre sans script, ses liens n'y mènent nulle part.
async function envoye(env, id) {
  const c = await env.BASE.prepare("SELECT c.html FROM contenus c JOIN envois e ON e.id = c.envoi WHERE c.envoi = ? AND e.mode = 'reel'").bind(id).first();
  return c ? new Response(c.html, { headers: { ...COMMUNS, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; frame-ancestors 'self'; form-action 'none'; base-uri 'none'" } }) : null;
}
async function donnees(env) {
  const [liste, nouveaux, vues, inscrits, envois, contenus, desinscrits, passage, veille, ex] = await Promise.all([lesPaniers(env), lesAbonnes(env),
    env.BASE.prepare("SELECT jour, n FROM compteurs WHERE nom = 'vue'").all(), env.BASE.prepare('SELECT le, cas FROM inscriptions ORDER BY le DESC LIMIT 5000').all(),
    env.BASE.prepare('SELECT * FROM envois ORDER BY le DESC LIMIT 6000').all(), env.BASE.prepare('SELECT envoi, objet, articles FROM contenus').all(), env.BASE.prepare('SELECT * FROM desinscrits').all(), env.BASE.prepare('SELECT * FROM passages WHERE id = 1').first(), constats(env.BASE),
    Promise.all(FLOWS.map((f) => exemple(env, f.cle)))]);
  // « À qui » : les destinataires absents des paniers et des abonnés récents sont relus dans Shopify (gardés en mémoire, jamais envoyés entiers au navigateur).
  const vus = new Set([...nouveaux.map((a) => a.id), ...liste.map((p) => p.client?.id)]), manquants = [...new Set(envois.results.filter((e) => e.mode === 'reel' && /^\d+$/.test(e.client) && !vus.has(e.client) && !connus.has(e.client)).map((e) => e.client))].slice(0, 300);
  if (manquants.length) try { for (const id of manquants) connus.set(id, null); for (const c of await adresses(env, manquants)) connus.set(c.id, c.email ?? null); } catch (e) { for (const id of manquants) connus.delete(id); console.error('adresses :', e.message); }
  const usages = await lesUsages(env, [...new Set(envois.results.filter((e) => e.mode === 'reel' && e.code).map((e) => e.code))].slice(0, 400));
  const autres = [...connus].filter(([, email]) => email).map(([id, email]) => ({ id, email }));
  const bilan = passage ? JSON.parse(passage.bilan) : {}, modes = { checkout: bilan.mode ?? 'arret', bienvenue: bilan.bienvenue?.mode ?? 'arret', conversion: bilan.conversion?.mode ?? 'arret', achat: bilan.achat?.mode ?? 'arret' };
  return Response.json({ ...preparer({ paniers: liste, abonnes: [...autres, ...nouveaux], envois: envois.results, contenus: contenus.results, desinscrits: desinscrits.results, usages, passage, debut: env.DEBUT }),
    version: VERSION, alertes: veille.alertes.map((a) => a.texte), plafond: { jour: PLAFOND, mois: QUOTA_MOIS, duJour: veille.jour, duMois: veille.mois }, fenetre: { vues: vues.results, inscrits: inscrits.results },   // fenêtre d'inscription du site : affichages par jour, inscriptions (date et cas, sans identité)
    flows: FLOWS.map((f, i) => ({ cle: f.cle, nom: f.nom, depart: f.depart, regles: f.regles, mode: modes[f.cle], simules: envois.results.filter((e) => e.flow === f.cle && e.statut === 'simule').length,
      etapes: Object.keys(f.emails).map(Number).map((n) => ({ n, heures: f.heures[n], objet: f.emails[n](ex[i])?.objet ?? f.noms?.[n] ?? 'Email' })) })) }, { headers: COMMUNS });
}

export default {
  async scheduled(_, env, ctx) { ctx.waitUntil(veiller(env).then((a) => { if (a.length) console.log('alertes :', a.join(', ')); })); },
  async fetch(req, env) {
    const url = new URL(req.url);
    // L'icône de l'écran d'accueil : un simple logo, servi sans clé (l'iPhone la demande hors de la page).
    if (url.pathname === '/icone.png' && req.method === 'GET') return new Response(Uint8Array.from(atob(ICONE), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
    const bon = await jeton(env.CLE_TABLEAU);
    const entrer = () => new Response(null, { status: 303, headers: { ...COMMUNS, Location: '/', 'Set-Cookie': `tableau=${bon}; Path=/; Max-Age=5184000; HttpOnly; Secure; SameSite=Lax` } });
    if (url.pathname === '/entree' && req.method === 'POST') {
      const cle = String((await req.formData()).get('cle') ?? '').trim();
      return pareil(await jeton(cle), bon) ? entrer() : html(ENTREE.replace('hidden data-erreur', 'data-erreur'), 401);
    }
    if (req.method !== 'GET') return new Response('Introuvable', { status: 404, headers: COMMUNS });
    if (url.searchParams.has('cle')) return pareil(await jeton(url.searchParams.get('cle')), bon) ? entrer() : html(ENTREE.replace('hidden data-erreur', 'data-erreur'), 401);
    const connu = pareil((req.headers.get('Cookie') ?? '').match(/(?:^|;\s*)tableau=([0-9a-f]{64})/)?.[1] ?? '', bon);
    const page = /^\/(?:|flows(?:\/[a-z]+)?|paniers|emails)\/?$/.test(url.pathname);   // les pages du tableau : une seule page HTML, qui lit l'adresse
    if (!connu) return page ? html(ENTREE, 401) : new Response('Accès refusé', { status: 401, headers: COMMUNS });
    try {
      if (page) return html(PAGE);
      if (url.pathname === '/api/donnees') return await donnees(env).catch(async (e) => { console.error('donnees, 1er essai :', e.message); await new Promise((r) => setTimeout(r, 700)); return donnees(env); });   // un raté passager de Shopify ou de la base : un second essai avant de renoncer
      const j = url.pathname.match(/^\/envoi\/(\d{1,12})$/), copie = j && await envoye(env, Number(j[1])); if (copie) return copie;
      const a = url.pathname.match(/^\/apercu\/([a-z]+)\/([1-9]\d?)$/), f = a && FLOWS.find((x) => x.cle === a[1] && x.emails[a[2]]); if (f) return await apercu(env, f, Number(a[2]));
    } catch (e) { console.error(e.message); return Response.json({ erreur: /^Shopify/.test(e.message) ? 'Shopify ne répond pas pour l’instant.' : /D1_/.test(e.message) ? 'La base des envois ne répond pas pour l’instant.' : 'Le tableau a rencontré une erreur.' }, { status: 502, headers: COMMUNS }); }
    return new Response('Introuvable', { status: 404, headers: COMMUNS });
  },
};
