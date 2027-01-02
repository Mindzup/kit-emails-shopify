// E-mails automatiques de la boutique.
// Quatre flows : relance des paniers (MODE, DEBUT), bienvenue (MODE_BIENVENUE, DEBUT_BIENVENUE), conversion (MODE_CONVERSION) et après l'achat (MODE_ACHAT, DEBUT_ACHAT). Passage toutes les 5 minutes.
// Modes : "arret" (rien), "simulation" (journal seulement, rien n'est envoyé, aucun coupon créé), "reel" (envois). Ils se règlent avec « node outils/kit.mjs flow ».
import { C, SITE, HOTE, T } from '../../emails/config.mjs';
import { FLOW_PANIERS } from '../../emails/paniers.mjs';
import { FLOW_BIENVENUE, accueil, choisis } from '../../emails/bienvenue.mjs';
import { FLOW_CONVERSION } from '../../emails/conversion.mjs';
import { FLOW_ACHAT, accorder } from '../../emails/achat.mjs';
import { plusieurs } from '../../emails/socle.mjs';
import { decider, deciderBienvenue, deciderConversion, deciderAchat, etapeConversion, dernierJour, dernierPanier, meilleureRemise, finCoupon, CONVERSION, PAUSE_PANIER, JOURS_CODE, ACHAT, JOURS_MERCI, MARGE_CONVERSION, PLAFOND, PAR_PASSAGE } from './regles.mjs';
import { paniers, remisesAuto, abonnes, fiches, meilleuresVentes, matiereConversion, commandes, produitsCommande, matiereAchat, creerCoupon, nouveauCode, desabonner, inscrire } from './shopify.mjs';
import FENETRE from './fenetre.gen.mjs';

const ESSAIS = 6, POURCENT = C.reduction.pourcent, GARDE = 90;   // GARDE : jours pendant lesquels la copie d'un e-mail est gardée
const PAR_HEURE = 25;   // après l'achat : e-mails composés par passage, pour rester loin des limites d'appels d'un Worker
const enc = new TextEncoder();
export async function signer(env, client) {
  const k = await crypto.subtle.importKey('raw', enc.encode(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode('desinscription:' + client)))].slice(0, 16).map((o) => o.toString(16).padStart(2, '0')).join('');
}
const ORIGINE = `https://${HOTE}`;   // seule la boutique peut appeler la fenêtre d'inscription
const pareil = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function poster(env, corps, cle) {
  let r;
  try { r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': cle }, body: JSON.stringify(corps) }); }
  catch (e) { return { ok: false, provisoire: true, erreur: 'injoignable' }; }
  const j = await r.json().catch(() => ({}));
  return r.ok ? { ok: true, id: j.id } : { ok: false, provisoire: r.status === 429 || r.status >= 500 || r.status === 401 || r.status === 403, quota: r.status === 429, erreur: `${r.status} ${j.message ?? ''}`.slice(0, 200) };
}

// Réserve la ligne, compose l'e-mail, l'envoie. Commun à tous les flows. Renvoie 'quota' si Resend demande d'arrêter.
// lignes : e-mails de ce client dans ce flow et ce mode · tous : toutes ses lignes
async function expedier(env, S, { mode, flow, client: c, ref, etape, lignes, tous, composer }) {
  const { B, iso, maintenant, note, bilan, compte } = S;
  if (!c.email) return note('sans adresse');
  if (compte.jour >= PLAFOND) return note('plafond du jour');
  if (compte.passage >= PAR_PASSAGE) return note('reporté au passage suivant');
  // Réservation avant l'envoi : deux passages ne peuvent pas écrire deux fois au même client.
  let ligne = lignes.find((e) => e.panier === ref && e.etape === etape);
  if (ligne) {
    const bloque = ligne.statut === 'reserve' && maintenant - Date.parse(ligne.le) < 30 * 60e3;
    if (bloque || ligne.essais >= ESSAIS) return note(bloque ? 'en cours' : 'trop d’essais');
    const u = await B.prepare("UPDATE envois SET statut = 'reserve', essais = essais + 1, le = ? WHERE id = ? AND essais = ?").bind(iso, ligne.id, ligne.essais).run();
    if (!u.meta.changes) return;
  } else {
    const i = await B.prepare("INSERT OR IGNORE INTO envois (mode, flow, client, panier, etape, statut, le) VALUES (?, ?, ?, ?, ?, 'reserve', ?)").bind(mode, flow, c.id, ref, etape, iso).run();
    if (!i.meta.changes) return;
    ligne = { id: i.meta.last_row_id };
  }
  try {
    const s = await signer(env, c.id), arg = `?c=${c.id}&s=${s}`;
    // Un code encore valable chez ce client est repris tel quel : jamais deux codes pour la même personne.
    const coupon = async (titre, jours = 7) => {
      const deja = tous.find((e) => e.id !== ligne.id && e.mode === mode && e.code && Date.parse(e.code_fin) - maintenant > 864e5);
      const code = ligne.code ?? deja?.code ?? nouveauCode(), fin = new Date(ligne.code_fin ?? deja?.code_fin ?? finCoupon(maintenant, jours));
      await B.prepare('UPDATE envois SET code = ?, code_fin = ? WHERE id = ?').bind(code, fin.toISOString(), ligne.id).run();
      if (mode === 'reel' && !deja) await creerCoupon(env, code, POURCENT, maintenant, fin, titre);
      return { code, pourcent: POURCENT, fin };
    };
    const e = await composer({ desinscription: `${env.ADRESSE}/desinscription${arg}`, coupon });
    // Pas de matière pour cet e-mail aujourd'hui (pas assez de produits, pas d'avis) : l'étape est sautée, jamais un e-mail creux.
    if (!e) { await B.prepare("UPDATE envois SET statut = 'saute' WHERE id = ?").bind(ligne.id).run(); return note(`e-mail ${etape} sauté, sans matière`); }
    // Journal : copie de ce qui est composé, sans l'adresse du destinataire. Un souci ici ne doit jamais bloquer un envoi.
    try { await B.prepare('INSERT INTO contenus (envoi, objet, html, articles) VALUES (?, ?, ?, ?) ON CONFLICT (envoi) DO UPDATE SET objet = excluded.objet, html = excluded.html, articles = excluded.articles').bind(ligne.id, e.objet, e.html, JSON.stringify(e.montre ?? [])).run(); }
    catch (x) { console.error('journal :', x.message); }
    compte.passage++;
    if (mode === 'simulation') { await B.prepare("UPDATE envois SET statut = 'simule' WHERE id = ?").bind(ligne.id).run(); bilan.envois++; return note(`e-mail ${etape} (simulé)`); }
    const r = await poster(env, { from: `${C.boutique.nom.replace(/[<>"@,]/g, '')} <${C.boutique.email}>`, to: [c.email], reply_to: C.boutique.email, subject: e.objet, html: e.html, text: e.texte,
      headers: { 'List-Unsubscribe': `<${env.ADRESSE}/desinscription${arg}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }, `kit-${ref}-${etape}`);
    if (r.ok) { await B.prepare("UPDATE envois SET statut = 'envoye', resend_id = ?, erreur = NULL WHERE id = ?").bind(r.id, ligne.id).run(); bilan.envois++; compte.jour++; return note(`e-mail ${etape}`); }
    await B.prepare('UPDATE envois SET statut = ?, erreur = ? WHERE id = ?').bind(r.provisoire ? 'a_retenter' : 'refuse', r.erreur, ligne.id).run(); note('échec : ' + r.erreur);
    if (r.quota) return 'quota';
  } catch (x) {
    await B.prepare("UPDATE envois SET statut = 'a_retenter', erreur = ? WHERE id = ?").bind(String(x.message).slice(0, 200), ligne.id).run(); note('échec : ' + String(x.message).slice(0, 80));
  }
}
// Une commande passée après le premier e-mail d'une série est notée sur cet e-mail.
// Elle n'est comptée qu'une fois : pour la série du dernier e-mail parti avant elle (tous : toutes les lignes de ce client, triées par date).
async function noterVente(B, lignes, c, tous = lignes) {
  const parti = (e) => e.statut === 'envoye' || e.statut === 'simule', premier = lignes.find(parti);
  if (!premier || premier.commande || !c.commande || !(c.derniereCommande > premier.le)) return;
  const memes = tous.filter((e) => e.mode === premier.mode), avant = memes.filter((e) => parti(e) && Date.parse(e.le) < Date.parse(c.derniereCommande)).at(-1);
  if (memes.some((e) => e.commande === c.commande) || (avant && avant.flow !== premier.flow)) return;
  premier.commande = c.commande;
  await B.prepare('UPDATE envois SET commande = ?, montant = ? WHERE id = ?').bind(c.commande, c.montant, premier.id).run();
}
const resume = (a) => ({ titre: a.titre, variante: a.variante ?? null, quantite: a.quantite ?? 1, prix: a.prix ?? null, image: a.image ?? null });
const ailleurs = (tous, flow) => Math.max(0, ...tous.filter((e) => e.flow !== flow && e.statut === 'envoye').map((e) => Date.parse(e.le)));

async function relancePaniers(env, S, liste, remises) {
  const { B, maintenant, note, bilan } = S, mode = env.MODE;
  const uniques = dernierPanier(liste); bilan.paniers = uniques.length;
  for (const p of uniques) {
    const c = p.client, tous = await S.lignesDe(c.id), envois = tous.filter((e) => e.mode === mode && e.flow === 'checkout');
    await noterVente(B, envois, c, tous);
    const d = decider(p, envois, { maintenant, debut: env.DEBUT, desinscrit: await S.desinscrit(c.id), dernierAilleurs: ailleurs(tous, 'checkout') });
    if (!d.etape) { note(d.stop ?? `attente : ${d.attente}`); continue; }
    if (d.etape === 3 && !C.reduction.paniers && !meilleureRemise(remises, p.articles.reduce((t, a) => t + a.quantite, 0))) { note('série sans code'); continue; }
    const r = await expedier(env, S, { mode, flow: 'checkout', client: c, ref: p.id, etape: d.etape, lignes: envois, tous, composer: async ({ desinscription, coupon }) => {
      const n = p.articles.reduce((t, a) => t + a.quantite, 0), remise = meilleureRemise(remises, n);
      const pan = { articles: p.articles, reprise: p.lien, desinscription, ...(remise ? { remiseAuto: { pourcent: remise.pourcent } } : {}) };
      if (d.etape === 3 && !remise) pan.coupon = await coupon('Relance panier');
      const e = FLOW_PANIERS[d.etape - 1].email(pan);
      return e && { ...e, montre: p.articles.map(resume) };
    } });
    if (r === 'quota') break;
  }
}

async function bienvenue(env, S, liste, remises) {
  const { B, maintenant, note, bilan } = S, mode = env.MODE_BIENVENUE, debut = env.DEBUT_BIENVENUE;
  const paniersDe = new Map(); for (const p of liste) if (p.client?.id && !p.termine) paniersDe.set(p.client.id, [...(paniersDe.get(p.client.id) ?? []), Date.parse(p.cree)]);
  const A = (await abonnes(env, new Date(maintenant - 8 * 864e5))).filter((a) => a.etat === 'SUBSCRIBED' && Date.parse(a.accord) >= Date.parse(debut));
  bilan.abonnes = A.length;
  let top; const meilleurs = async () => (top ??= await meilleuresVentes(env, maintenant));
  for (const a of A) {
    const tous = await S.lignesDe(a.id), envois = tous.filter((e) => e.mode === mode && e.flow === 'bienvenue');
    await noterVente(B, envois, a, tous);
    const P = paniersDe.get(a.id) ?? [], parFenetre = envois.some((e) => e.etape === 1);   // l'e-mail 1 déjà réservé = inscription par un formulaire, pas par la case du paiement
    const panier = !parFenetre && P.some((t) => t <= Date.parse(a.accord) + 60e3) ? 'avant' : P.length ? 'apres' : null;
    const d = deciderBienvenue(a, envois, { maintenant, debut, desinscrit: await S.desinscrit(a.id), panier, dernierAilleurs: ailleurs(tous, 'bienvenue') });
    if (!d.etape) { note(d.stop ?? `attente : ${d.attente}`); continue; }
    const r = await expedier(env, S, { mode, flow: 'bienvenue', client: a, ref: 'b' + a.id, etape: d.etape, lignes: envois, tous, composer: async ({ desinscription, coupon }) => {
      const premier = envois.find((e) => e.code);
      const c = d.etape === 1 ? await coupon('Bienvenue') : { code: premier.code, pourcent: POURCENT, fin: new Date(premier.code_fin) };
      const top = await meilleurs();
      return { ...FLOW_BIENVENUE[d.etape - 1].email({ coupon: c, remises, meilleurs: top, desinscription }), montre: d.etape === 1 ? [] : choisis({ meilleurs: top }).map(resume) };
    } });
    if (r === 'quota') break;
  }
}

// Conversion : ceux qui ont reçu l'e-mail de bienvenue n° 1 (et son code) et n'ont toujours pas commandé. 9 e-mails, du jour 9 au jour 60.
// Le départ est la date de cet e-mail, lue dans notre base : Shopify n'est interrogé que pour ceux dont c'est l'heure.
async function conversion(env, S, liste, remises) {
  const { B, maintenant, note, bilan } = S, mode = env.MODE_CONVERSION, t = maintenant.getTime(), parti = (e) => e.statut === 'envoye' || e.statut === 'simule';
  // En réel, seuls ceux qui ont vraiment reçu la bienvenue : l'e-mail 5 parle de leur code de bienvenue.
  const recu = mode === 'reel' ? "= 'envoye'" : "IN ('envoye', 'simule')";
  const { results } = await B.prepare(`SELECT * FROM envois WHERE client IN (SELECT client FROM envois WHERE flow = 'bienvenue' AND etape = 1 AND statut ${recu} AND le >= ?) ORDER BY le`).bind(new Date(t - (dernierJour(CONVERSION) + 20) * 864e5).toISOString()).all();
  const parCliente = new Map(); for (const e of results) parCliente.set(e.client, [...(parCliente.get(e.client) ?? []), e]);
  bilan.suivies = parCliente.size;
  const dossiers = [...parCliente].map(([id, tous]) => {
    const depart = tous.findLast((e) => e.flow === 'bienvenue' && e.etape === 1 && (mode === 'reel' ? e.statut === 'envoye' : parti(e))).le, siens = tous.filter((e) => e.mode === mode && e.flow === 'conversion');
    return { id, tous, siens, depart, due: etapeConversion(depart, siens, maintenant) };
  });
  // Une fois par heure, on regarde aussi si ceux qui ont déjà reçu un e-mail de la série ont commandé (vente notée au tableau de bord).
  const releve = maintenant.getUTCMinutes() < 5, aLire = dossiers.filter((d) => d.due || (releve && d.siens.some(parti) && !d.siens.some((e) => e.commande)));
  if (!aLire.length) return;
  const connues = new Map((await fiches(env, aLire.map((d) => d.id))).map((a) => [a.id, a]));
  let M; const matiere = async () => (M ??= await matiereConversion(env, maintenant, C.petitPrix));
  for (const d of aLire) {
    const a = connues.get(d.id); if (!a) { if (d.due) note('fiche introuvable'); continue; }
    await noterVente(B, d.siens, a, d.tous);
    if (!d.due) continue;
    const panier = liste.some((p) => p.client?.id === d.id && !p.termine && t - Date.parse(p.cree) < PAUSE_PANIER * 3600e3);
    const r = deciderConversion(a, d.siens, { maintenant, depart: d.depart, desinscrit: await S.desinscrit(d.id), panier, dernierAilleurs: ailleurs(d.tous, 'conversion') });
    if (!r.etape) { note(r.stop ?? `attente : ${r.attente}`); continue; }
    const m = await matiere();   // lue avant de réserver l'e-mail : une panne de Shopify ici ne consomme aucun essai
    const q = await expedier(env, S, { mode, flow: 'conversion', client: a, ref: 'c' + d.id, etape: r.etape, lignes: d.siens, tous: d.tous, composer: async ({ desinscription, coupon }) => {
      const b = { ...m, remises, desinscription }, cinq = d.siens.find((e) => e.etape === 5 && e.code);
      if (r.etape === 5 && C.reduction.conversion) b.coupon = await coupon('Seconde chance', JOURS_CODE);
      if (r.etape === 6 && cinq) b.coupon = { code: cinq.code, pourcent: POURCENT, fin: new Date(cinq.code_fin) };
      const e = FLOW_CONVERSION[r.etape - 1].email(b);
      return e && { ...e, montre: e.montre.map(resume) };
    } });
    if (q === 'quota') break;
  }
}

// Après l'achat : tous les clients dont le colis est livré (date donnée par Shopify). 4 e-mails : jours 1, 14, 30 et 35 après la livraison.
// Les étapes se comptent en jours : Shopify n'est lu qu'une fois par heure (passage()), et les produits d'une commande seulement quand c'est son heure.
async function apresAchat(env, S, liste, remises) {
  const { B, maintenant, note, bilan } = S, mode = env.MODE_ACHAT, t = maintenant.getTime(), parti = (e) => e.statut === 'envoye' || e.statut === 'simule';
  const recentes = await commandes(env, new Date(t - (dernierJour(ACHAT) + 21) * 864e5)); bilan.commandes = recentes.length;
  const { results } = await B.prepare("SELECT * FROM envois WHERE flow = 'achat' AND mode = ? AND le >= ? ORDER BY le").bind(mode, new Date(t - (dernierJour(ACHAT) + 25) * 864e5).toISOString()).all();
  const parCommande = new Map(); for (const e of results) parCommande.set(e.panier, [...(parCommande.get(e.panier) ?? []), e]);
  let M, faits = 0; const matiere = async () => (M ??= await matiereAchat(env, maintenant));
  for (const o of recentes) {
    const c = o.client, ref = 'a' + o.id, deja = parCommande.get(ref) ?? [];
    // Une nouvelle commande passée après le premier e-mail de la série est notée (vente comptée au tableau de bord).
    if (c?.id && deja.some(parti) && !deja.some((e) => e.commande) && c.derniereCommande > deja.find(parti).le) await noterVente(B, deja, c, await S.lignesDe(c.id));
    // Sans la base : cette commande est-elle à l'heure d'une étape ? Sinon, rien à lire de plus.
    const age = o.livree ? (t - Date.parse(o.livree)) / 3600e3 : -1;
    if (!c?.id || o.annulee || o.remboursee || !Object.values(ACHAT).some((j) => age >= j * 24 && age <= j * 24 + MARGE_CONVERSION)) continue;
    const tous = await S.lignesDe(c.id), siens = tous.filter((e) => e.mode === mode && e.flow === 'achat' && e.panier === ref), autres = tous.filter((e) => e.mode === mode && e.flow === 'achat' && e.panier !== ref);
    const panier = liste.some((p) => p.client?.id === c.id && !p.termine && t - Date.parse(p.cree) < PAUSE_PANIER * 3600e3);
    const d = deciderAchat(o, siens, { maintenant, debut: env.DEBUT_ACHAT, desinscrit: await S.desinscrit(c.id), panier, dernierAilleurs: ailleurs(tous, 'achat'), autres });
    if (!d.etape) { note(d.stop ?? `attente : ${d.attente}`); continue; }
    // 25 e-mails au plus par passage : le reste part à l'heure suivante (chaque étape garde 36 h de marge).
    if (++faits > PAR_HEURE) { note('reporté à l’heure suivante'); continue; }
    // Lus avant de réserver l'e-mail : une panne de Shopify ici ne consomme aucun essai.
    const A = await produitsCommande(env, o.id), m = await matiere();
    if (!A.length) { note('commande sans produit à montrer'); continue; }
    const q = await expedier(env, S, { mode, flow: 'achat', client: c, ref, etape: d.etape, lignes: siens, tous, composer: async ({ desinscription, coupon }) => {
      const b = { articles: A, numero: o.numero, ...accorder(A, m.classement), nouveautes: m.nouveautes, meilleurs: m.classement.slice(0, 6), remises, desinscription }, trois = siens.find((e) => e.etape === 3 && e.code);
      if (d.etape === 3 && C.reduction.merci) b.coupon = await coupon('Merci', JOURS_MERCI);
      if (d.etape === 4 && trois) b.coupon = { code: trois.code, pourcent: POURCENT, fin: new Date(trois.code_fin) };
      const e = FLOW_ACHAT[d.etape - 1].email(b);
      return e && { ...e, montre: (d.etape === 1 ? A : e.montre).map(resume) };   // journal : l'e-mail 1 montre le produit acheté, les autres les produits proposés
    } });
    if (q === 'quota') break;
  }
}

const actif = (m) => m === 'simulation' || m === 'reel';
// Ce dont tout envoi a besoin : la base, l'heure, le compte du jour (plafond partagé par tous les flows).
async function socle(env, maintenant) {
  const B = env.BASE, iso = maintenant.toISOString();
  return { B, iso, maintenant, compte: { passage: 0, jour: (await B.prepare("SELECT COUNT(*) n FROM envois WHERE statut = 'envoye' AND le >= ?").bind(iso.slice(0, 10)).first()).n },
    lignesDe: async (id) => (await B.prepare('SELECT * FROM envois WHERE client = ? ORDER BY le').bind(id).all()).results,
    desinscrit: async (id) => Boolean(await B.prepare('SELECT 1 x FROM desinscrits WHERE client = ?').bind(id).first()) };
}
export async function passage(env, maintenant = new Date()) {
  const bilan = { mode: env.MODE, paniers: 0, envois: 0, motifs: {}, bienvenue: { mode: env.MODE_BIENVENUE ?? 'arret', abonnes: 0, envois: 0, motifs: {} }, conversion: { mode: env.MODE_CONVERSION ?? 'arret', suivies: 0, envois: 0, motifs: {} }, achat: { mode: env.MODE_ACHAT ?? 'arret', commandes: 0, envois: 0, motifs: {} } };
  const B = env.BASE, iso = maintenant.toISOString(), noter = () => B.prepare('INSERT INTO passages (id, le, bilan) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET le = excluded.le, bilan = excluded.bilan').bind(iso, JSON.stringify(bilan)).run();
  // Tout à l'arrêt : le passage est quand même noté, pour que le tableau distingue « arrêté exprès » de « en panne ».
  if (!actif(env.MODE) && !actif(env.MODE_BIENVENUE) && !actif(env.MODE_CONVERSION) && !actif(env.MODE_ACHAT)) { await noter(); await compterPassage(B, 'repos', iso); return bilan; }
  const [liste, remises] = await Promise.all([paniers(env, new Date(maintenant - 10 * 864e5)), remisesAuto(env)]);
  // Plafond du jour : tous les flows le partagent.
  const commun = await socle(env, maintenant);
  const etat = (b) => ({ ...commun, bilan: b, note: (m) => { b.motifs[m] = (b.motifs[m] ?? 0) + 1; } });
  if (actif(env.MODE)) await relancePaniers(env, etat(bilan), liste, remises);
  // Un incident dans le flow Bienvenue ne doit jamais arrêter la relance des paniers.
  if (actif(env.MODE_BIENVENUE)) try { await bienvenue(env, etat(bilan.bienvenue), liste, remises); } catch (x) { bilan.bienvenue.erreur = String(x.message).slice(0, 200); console.error('bienvenue :', x.message); }
  if (actif(env.MODE_CONVERSION)) try { await conversion(env, etat(bilan.conversion), liste, remises); } catch (x) { bilan.conversion.erreur = String(x.message).slice(0, 200); console.error('conversion :', x.message); }
  // Après l'achat : une lecture de Shopify par heure (les 5 premières minutes). Entre deux, le bilan de l'heure est gardé, pour que le tableau et les alertes le voient.
  if (actif(env.MODE_ACHAT)) {
    if (maintenant.getUTCMinutes() < 5) try { await apresAchat(env, etat(bilan.achat), liste, remises); } catch (x) { bilan.achat.erreur = String(x.message).slice(0, 200); console.error('après achat :', x.message); }
    else try { const avant = JSON.parse((await B.prepare('SELECT bilan FROM passages WHERE id = 1').first())?.bilan ?? '{}').achat; if (avant) bilan.achat = { ...avant, mode: env.MODE_ACHAT }; } catch { /* bilan précédent illisible : on garde le bilan vide */ }
  }
  await noter();
  await B.prepare('DELETE FROM envois WHERE le < ?').bind(new Date(maintenant - 400 * 864e5).toISOString()).run();
  await B.prepare('DELETE FROM limites WHERE jour < ?').bind(new Date(maintenant - 2 * 864e5).toISOString().slice(0, 10)).run();
  await B.prepare('DELETE FROM contenus WHERE envoi NOT IN (SELECT id FROM envois WHERE le >= ?)').bind(new Date(maintenant - GARDE * 864e5).toISOString()).run();
  await compterPassage(B, 'passage', iso);   // en dernier : un passage coupé en route par Cloudflare n'est pas compté
  return bilan;
}
// Passages allés au bout, heure par heure, gardés 8 jours : « suivi » les compare aux 12 attendus par heure (outils/passages.mjs) et dit si l'offre gratuite de Cloudflare suffit. « repos » : tout était à l'arrêt.
async function compterPassage(B, nom, iso) {
  await compter(B, 'compteurs', nom, iso.slice(0, 13));
  await B.prepare("DELETE FROM compteurs WHERE nom IN ('passage', 'repos') AND jour < ?").bind(new Date(Date.parse(iso) - 8 * 864e5).toISOString().slice(0, 13)).run();
}

const page = (corps, code = 200) => new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${h(C.boutique.nom)}</title><style>body{margin:0;background:${T.fond};color:${T.encre};font:17px/1.6 ${T.polices.texte}}main{max-width:900px;margin:0 auto;padding:56px 22px}h1{font:${T.titre.graisse} 38px/1.15 ${T.polices.titre};margin:0 0 18px}table{width:100%;border-collapse:collapse;background:${T.carte}}td,th{padding:11px 14px;text-align:left;border-bottom:1px solid ${T.trait}}button{border:0;border-radius:${T.arrondi.bouton}px;background:${T.encre};color:${T.carte};font:inherit;font-weight:600;padding:14px 32px;cursor:pointer}</style><main>${corps}</main></html>`, { status: code, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
const h = (s) => String(s ?? '').replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));

async function desinscription(req, env, url) {
  const c = url.searchParams.get('c') ?? '', s = url.searchParams.get('s') ?? '';
  const cors = { 'Access-Control-Allow-Origin': ORIGINE, 'Cache-Control': 'no-store' };
  if (!/^\d{1,20}$/.test(c) || !pareil(s, await signer(env, c))) return req.method === 'POST' ? new Response('lien invalide', { status: 400, headers: cors }) : page(`<h1>Lien incomplet</h1><p>Écrivez-nous à ${h(C.boutique.email)}, nous vous désinscrivons.</p>`, 400);
  // Ouvrir le lien ne désinscrit pas : les antivirus de messagerie ouvrent tous les liens. Il faut le bouton (POST).
  if (req.method !== 'POST') return page(`<h1>Se désinscrire</h1><p>Vous ne recevrez plus nos emails.</p><form method="post"><button>Confirmer</button></form>`);
  await env.BASE.prepare('INSERT OR IGNORE INTO desinscrits (client, le) VALUES (?, ?)').bind(c, new Date().toISOString()).run();
  let ok = true; try { await desabonner(env, c); } catch (e) { ok = false; console.error(e.message); }
  return req.headers.get('Origin') === ORIGINE ? new Response(ok ? 'ok' : 'enregistre', { headers: cors }) : page('<h1>C’est fait</h1><p>Vous ne recevrez plus nos emails.</p>');
}

// ——— Fenêtre d'inscription du site (le code collé dans le thème charge /fenetre.js) ———
// FENETRE : "arret" (le script ne fait rien), "essai" (visible seulement après être passé par ?fenetre=essai), "active" (tout le monde).
const TEXTE = 'v1', PAR_IP = 5, PAR_JOUR = 300, CODES_PAR_JOUR = 40;
const hacher = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))].slice(0, 12).map((o) => o.toString(16).padStart(2, '0')).join('');
const compter = async (B, table, cle, jour) => (await B.prepare(`INSERT INTO ${table} VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n`).bind(cle, jour).first()).n;
// Ce que la fenêtre a besoin de savoir : aucun secret, tout est lisible par les visiteurs.
const reglagesFenetre = (env, mode) => ({ mode, delai: C.fenetre.delai, coin: C.fenetre.coin, api: env.ADRESSE, texte: TEXTE, nom: C.boutique.nom, pourcent: POURCENT, langue: C.boutique.langue, fuseau: C.boutique.fuseau, photo: C.fenetre.photo ?? C.photos.accueil?.url ?? null, confidentialite: C.pages.confidentialite,
  style: { encre: T.encre, bouton: T.bouton, surBouton: T.surBouton, gris: T.gris, fond: T.fond, carte: T.carte, trait: T.trait, accent: T.accentNuit, nuit: T.nuit, surNuit: T.surNuit, titre: T.polices.titre, corps: T.polices.texte, graisse: T.titre.graisse, casse: T.titre.casse, alerte: T.alerte, rond: T.arrondi.bouton } });
function scriptFenetre(env) {
  const mode = ['essai', 'active'].includes(env.FENETRE) ? env.FENETRE : 'arret';
  return new Response(FENETRE.replace('__CONFIG__', () => JSON.stringify(reglagesFenetre(env, mode)).replace(/</g, '\\u003c')), { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}
// Le domaine peut-il recevoir des emails ? Registre public des domaines (enregistrement MX), seul le domaine est envoyé, jamais l'adresse.
// Refusés : domaine qui n'existe pas (gmail.con), sans messagerie (test.com) ou qui déclare n'en avoir aucune (example.com). Au moindre doute (panne, lenteur) : accepté.
async function domaineRecoit(domaine) {
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?type=MX&name=${encodeURIComponent(domaine)}`, { headers: { Accept: 'application/dns-json' }, signal: AbortSignal.timeout(2000) });
    if (!r.ok) return true;
    const d = await r.json(); if (d.Status === 3) return false; if (d.Status !== 0) return true;
    return (d.Answer ?? []).some((a) => a.type === 15 && !/^\d+\s+\.?$/.test(String(a.data).trim()));
  } catch { return true; }
}
export async function inscription(req, env, maintenant = new Date()) {
  const cors = { 'Access-Control-Allow-Origin': ORIGINE, Vary: 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' }, rep = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
  if (req.headers.get('Origin') !== ORIGINE || !['essai', 'active'].includes(env.FENETRE)) return rep({ erreur: 'ferme' }, 403);
  let d; try { d = JSON.parse(await req.text()); } catch { return rep({ erreur: 'forme' }, 400); }
  const B = env.BASE, jour = maintenant.toISOString().slice(0, 10), email = String(d?.email ?? '').trim().toLowerCase();
  if (d?.site) return rep({ etat: 'email' });   // champ invisible rempli : un robot. On répond comme si de rien n'était, sans rien faire.
  if (email.length > 120 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/.test(email)) return rep({ erreur: 'adresse' }, 400);
  // Anti-abus : par adresse IP (hachée, jamais gardée en clair) et pour la journée entière.
  if (await compter(B, 'limites', await hacher(`${env.SECRET}:${jour}:${req.headers.get('CF-Connecting-IP') ?? ''}`), jour) > PAR_IP || await compter(B, 'limites', 'tout', jour) > PAR_JOUR) return rep({ erreur: 'trop' }, 429);
  if (!await domaineRecoit(email.split('@')[1])) return rep({ erreur: 'adresse' }, 400);   // avant toute écriture : ni fiche Shopify, ni code, ni email
  try {
    const c = await inscrire(env, email, maintenant);
    await B.prepare('INSERT INTO inscriptions (client, le, cas, texte) VALUES (?, ?, ?, ?)').bind(c.id, maintenant.toISOString(), c.cas, TEXTE).run();
    await B.prepare('DELETE FROM desinscrits WHERE client = ?').bind(c.id).run();   // la personne vient de redire oui
    if (c.commandes > 0 || env.MODE_BIENVENUE !== 'reel') return rep({ etat: c.commandes > 0 ? 'deja' : 'email' });
    const S = await socle(env, maintenant), tous = await S.lignesDe(c.id), envois = tous.filter((e) => e.mode === 'reel' && e.flow === 'bienvenue');
    if (envois.some((e) => e.etape === 1 && e.statut === 'envoye')) return rep({ etat: 'deja' });   // code de bienvenue déjà reçu
    if (await compter(B, 'limites', 'codes', jour) > CODES_PAR_JOUR) return rep({ etat: 'email' });   // le passage suivant enverra l'e-mail
    const remises = await remisesAuto(env);
    await expedier(env, { ...S, bilan: { envois: 0 }, note: () => {} }, { mode: 'reel', flow: 'bienvenue', client: { id: c.id, email }, ref: 'b' + c.id, etape: 1, lignes: envois, tous,
      composer: async ({ desinscription, coupon }) => ({ ...accueil({ coupon: await coupon('Bienvenue'), remises, meilleurs: [], desinscription }), montre: [] }) });
    const l = await B.prepare("SELECT code, code_fin FROM envois WHERE mode = 'reel' AND panier = ? AND etape = 1").bind('b' + c.id).first();
    // Le code ne s'affiche à l'écran que pour une adresse qui vient de dire oui : jamais pour une adresse déjà abonnée (on ne sait pas qui la tape).
    return rep(l?.code && c.cas !== 'deja' ? { etat: 'code', code: l.code, fin: l.code_fin, note: plusieurs(remises) } : { etat: 'email' });
  } catch (x) { console.error('inscription :', x.message); return rep({ erreur: 'panne' }, 502); }
}
async function vue(req, env) {
  if (req.headers.get('Origin') === ORIGINE && ['essai', 'active'].includes(env.FENETRE)) await compter(env.BASE, 'compteurs', 'vue', new Date().toISOString().slice(0, 10)).catch(() => {});
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': ORIGINE } });
}

// ——— Retours de Resend (/resend) : remis, rebond, plainte pour spam ———
// Resend signe chaque appel (méthode Svix) : HMAC-SHA256 de « identifiant.horodatage.corps » avec le secret du webhook, en base64. Un appel non signé ou vieux de plus de 5 minutes est refusé.
const b64 = (o) => btoa(String.fromCharCode(...new Uint8Array(o)));
export async function signatureResend(secret, id, t, corps) {
  const k = await crypto.subtle.importKey('raw', Uint8Array.from(atob(secret.replace(/^whsec_/, '')), (c) => c.charCodeAt(0)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', k, enc.encode(`${id}.${t}.${corps}`)));
}
export async function retourResend(req, env, maintenant = new Date()) {
  const corps = await req.text(), id = req.headers.get('svix-id') ?? '', t = req.headers.get('svix-timestamp') ?? '', signes = (req.headers.get('svix-signature') ?? '').split(' ');
  if (!env.RESEND_WEBHOOK || !id || !(Math.abs(maintenant / 1000 - Number(t)) <= 300)) return new Response('refusé', { status: 400 });
  let attendu; try { attendu = await signatureResend(env.RESEND_WEBHOOK, id, t, corps); } catch { return new Response('refusé', { status: 400 }); }
  if (!signes.some((s) => s.startsWith('v1,') && pareil(s.slice(3), attendu))) return new Response('refusé', { status: 400 });
  let e; try { e = JSON.parse(corps); } catch { return new Response('forme', { status: 400 }); }
  const B = env.BASE, mail = String(e?.data?.email_id ?? ''), le = new Date(Date.parse(e?.created_at) || maintenant).toISOString();
  const ligne = mail && await B.prepare('SELECT id, client FROM envois WHERE resend_id = ?').bind(mail).first();
  if (!ligne) return new Response('inconnu', { status: 200 });   // un e-mail qui n'est pas parti d'ici (test, alerte) : rien à noter, et Resend n'a pas à réessayer
  const noter = (retour, motif) => B.prepare("UPDATE envois SET retour = ?, retour_le = ?, retour_motif = ? WHERE id = ? AND (retour IS NULL OR retour <> 'plainte')").bind(retour, le, String(motif ?? '').slice(0, 200) || null, ligne.id).run();
  const bloquer = (motif) => B.prepare('INSERT OR IGNORE INTO desinscrits (client, le, motif) VALUES (?, ?, ?)').bind(ligne.client, le, motif).run();
  if (e.type === 'email.delivered') await B.prepare('UPDATE envois SET recu = ? WHERE id = ? AND recu IS NULL').bind(le, ligne.id).run();
  else if (e.type === 'email.bounced') {
    const b = e.data.bounce ?? {}, definitif = !/temp|transient/i.test(String(b.type ?? ''));
    await noter('rebond', [definitif ? 'Définitif' : 'Passager', b.subType, b.message].filter(Boolean).join(' · '));
    if (definitif) await bloquer('rebond');   // l'adresse n'existe pas : on n'écrit plus, sans toucher à la fiche Shopify
  } else if (e.type === 'email.complained') {
    // Signalé comme spam : c'est un refus. Plus aucun e-mail, et la fiche Shopify est désabonnée.
    await noter('plainte', 'Signalé comme spam'); await bloquer('plainte');
    if (/^\d+$/.test(ligne.client)) try { await desabonner(env, ligne.client); } catch (x) { console.error('plainte, désabonnement :', x.message); }
  } else if (e.type === 'email.suppressed') { await noter('rebond', 'Définitif · adresse déjà bloquée chez Resend'); await bloquer('rebond'); }
  else if (e.type === 'email.failed') await noter('echec', e.data.failed?.reason ?? 'Non parti de chez Resend');
  return new Response('ok');
}

async function suivi(env) {
  const [{ results: e }, { results: d }, p] = await Promise.all([
    env.BASE.prepare("SELECT mode, flow || ' ' || etape etape, COUNT(*) n, COUNT(commande) c, COALESCE(SUM(montant), 0) m FROM envois WHERE statut IN ('envoye', 'simule') GROUP BY mode, flow, etape ORDER BY mode, flow, etape").all(),
    env.BASE.prepare("SELECT le, mode, flow || ' ' || etape etape, statut, code, commande, erreur FROM envois ORDER BY le DESC LIMIT 40").all(), env.BASE.prepare('SELECT * FROM passages').first()]);
  const T = (t, l) => `<table><tr>${t.map((x) => `<th>${x}</th>`).join('')}</tr>${l.map((r) => `<tr>${r.map((x) => `<td>${h(x)}</td>`).join('')}</tr>`).join('')}</table>`;
  const m = Object.fromEntries(['reel', 'simulation'].map((k) => [k, e.filter((x) => x.mode === k)]));
  return page(`<h1>E-mails automatiques</h1><p>Paniers : <b>${h(env.MODE)}</b> · bienvenue : <b>${h(env.MODE_BIENVENUE ?? 'arret')}</b> · conversion : <b>${h(env.MODE_CONVERSION ?? 'arret')}</b> · après l’achat : <b>${h(env.MODE_ACHAT ?? 'arret')}</b> · dernier passage : ${h(p?.le ?? 'aucun')}</p>${['reel', 'simulation'].filter((k) => m[k].length).map((k) => `<p>${k === 'reel' ? 'Envois réels' : 'Simulation'} : ${m[k].reduce((t, x) => t + x.c, 0)} commande(s) après relance, ${m[k].reduce((t, x) => t + x.m, 0).toFixed(2)} €</p>${T(['Email', 'Nombre'], m[k].map((x) => [x.etape, x.n]))}`).join('')}<p>Dernier bilan : ${h(p?.bilan)}</p>${T(['Date', 'Mode', 'Email', 'Statut', 'Code', 'Commande', 'Erreur'], d.map((x) => [x.le.slice(0, 16).replace('T', ' '), x.mode, x.etape, x.statut, x.code, x.commande, x.erreur]))}`);
}

// Essai à blanc de la série Conversion (page de suivi, ?essai=conversion) : lit la boutique à l'instant et compose les 9 e-mails avec un faux code. Rien n'est envoyé ni écrit.
async function essaiConversion(env) {
  const maintenant = new Date(), [m, remises] = await Promise.all([matiereConversion(env, maintenant, C.petitPrix), remisesAuto(env)]);
  const b = { ...m, remises, desinscription: SITE, coupon: { code: `${C.reduction.prefixe}-XXXXXX`, pourcent: POURCENT, fin: finCoupon(maintenant, JOURS_CODE) } };
  const L = FLOW_CONVERSION.map((f, i) => { const e = f.email(b); return `<tr><td>${i + 1}</td><td>jour ${f.jour}</td><td>${e ? h(e.objet) : '<b>sauté aujourd’hui, sans matière</b>'}</td><td>${e ? `${Math.round(e.html.length / 1024)} Ko · ${e.montre.length} produit(s)` : ''}</td></tr>`; }).join('');
  return page(`<h1>Essai Conversion</h1><p>Boutique lue à l’instant, rien n’est envoyé. Mode : <b>${h(env.MODE_CONVERSION ?? 'arret')}</b> · ${m.avis.length} avis lus, note ${h(m.note?.moyenne ?? 'absente')} sur ${h(m.note?.nombre ?? 0)} avis · ${m.nouveautes.length} nouveauté(s) · promos : ${h(remises.map((r) => `${r.pourcent} % dès ${r.minimum}`).join(', ') || 'aucune')}</p><table><tr><th>N°</th><th>Quand</th><th>Objet</th><th>Contenu</th></tr>${L}</table>`);
}

export default {
  async scheduled(_, env, ctx) { ctx.waitUntil(passage(env).then((b) => console.log(JSON.stringify(b)))); },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/desinscription' && ['GET', 'POST'].includes(req.method)) return desinscription(req, env, url);
    if (url.pathname === '/fenetre.js' && req.method === 'GET') return scriptFenetre(env);
    if (url.pathname === '/inscription' && req.method === 'POST') return inscription(req, env);
    if (url.pathname === '/fenetre/vue' && req.method === 'POST') return vue(req, env);
    if (url.pathname === '/resend' && req.method === 'POST') return retourResend(req, env);
    if (url.pathname === '/suivi' && env.CLE_SUIVI && pareil(url.searchParams.get('cle') ?? '', env.CLE_SUIVI)) return url.searchParams.get('essai') === 'conversion' ? essaiConversion(env) : suivi(env);
    return new Response('Introuvable', { status: 404 });
  },
};
