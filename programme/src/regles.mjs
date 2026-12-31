// Qui relancer, et quand. Fonctions pures, sans réseau : c'est ici que se lisent toutes les règles.
import { C } from '../../emails/config.mjs';
export const HEURES = { 1: 1, 2: 24, 3: 72 };  // délai après l'abandon du panier
const H = 3600e3;
export const dernierJour = (etapes) => Math.max(...Object.values(etapes));   // les séries s'allongent librement : .claude/skills/gerer-emails/references/ajouter.md
export const MARGE = 24;       // heures de retard acceptées : au-delà (panne), l'étape est abandonnée
export const ECART = 20;       // heures minimum entre deux e-mails
export const FENETRE = 14;     // jours : 3 e-mails au plus par client sur cette durée, même avec plusieurs paniers
export const PLAFOND = C.limites.parJour;       // e-mails par jour au plus, tous flows confondus (Resend gratuit : 100 par jour, 3 000 par mois)
export const QUOTA_MOIS = C.limites.parMois;
export const PAR_PASSAGE = C.limites.parPassage;   // e-mails par passage au plus (Cloudflare gratuit : 50 appels vers l'extérieur par passage)

// panier : { id, cree, modifie, termine, codes[], articles[{quantite,disponible}], client:{id,etat,derniereCommande} }
// envois : lignes « envois » de ce client dans ce mode · renvoie { etape } ou { stop: raison } ou { attente: raison }
// dernierAilleurs : date (ms) du dernier e-mail réellement envoyé à ce client par un autre flow
export function decider(panier, envois, { maintenant, debut, desinscrit = false, dernierAilleurs = 0 }) {
  const t = maintenant.getTime(), cree = Date.parse(panier.cree), c = panier.client;
  if (!c?.id) return { stop: 'sans client' };
  if (cree < Date.parse(debut)) return { stop: 'avant la mise en route' };
  if (panier.termine) return { stop: 'commande passée' };
  if (c.derniereCommande && Date.parse(c.derniereCommande) >= cree) return { stop: 'commande passée' };
  if (desinscrit || c.etat !== 'SUBSCRIBED') return { stop: 'pas abonné' };
  if (!panier.articles.length || panier.articles.some((a) => !a.disponible)) return { stop: 'produit indisponible' };
  const recents = envois.filter((e) => t - Date.parse(e.le) < FENETRE * 24 * H);
  const partis = recents.filter((e) => ['envoye', 'simule', 'refuse'].includes(e.statut));
  const etape = partis.length + 1;
  if (!(etape in HEURES)) return { stop: 'série terminée' };
  if (etape === 3 && panier.codes.length) return { stop: 'a déjà un code' };
  const age = (t - cree) / H;
  if (age < HEURES[etape]) return { attente: `e-mail ${etape} à ${HEURES[etape]} h` };
  if (age > HEURES[etape] + MARGE) return { stop: 'trop tard' };
  if (etape === 1 && t - Date.parse(panier.modifie) < 0.75 * H) return { attente: 'client peut-être encore sur la page' };
  const dernier = Math.max(0, dernierAilleurs, ...partis.map((e) => Date.parse(e.le)));
  if (t - dernier < ECART * H) return { attente: 'trop proche du précédent' };
  return { etape };
}

// --- Bienvenue : nouveaux abonnés qui n'ont jamais commandé -------------------------------------------
export const BIENVENUE = { 1: 0, 2: 48, 3: 120 };  // heures après l'inscription
// abonne : { id, etat, accord (date de l'inscription), commandes } · envois : lignes « bienvenue » de ce client dans ce mode
// panier : 'avant' = un panier existait déjà à l'inscription (la case du paiement, pas un formulaire) · 'apres' = panier abandonné depuis
export function deciderBienvenue(abonne, envois, { maintenant, debut, desinscrit = false, panier = null, dernierAilleurs = 0 }) {
  const t = maintenant.getTime(), accord = Date.parse(abonne.accord);
  if (desinscrit || abonne.etat !== 'SUBSCRIBED') return { stop: 'pas abonné' };
  if (!(accord >= Date.parse(debut))) return { stop: 'avant la mise en route' };
  if (abonne.commandes > 0) return { stop: 'a commandé' };
  if (panier === 'avant') return { stop: 'inscrit au paiement' };   // suivi par la relance de panier, pas par la bienvenue
  const partis = envois.filter((e) => ['envoye', 'simule', 'refuse'].includes(e.statut));
  const etape = partis.length + 1;
  if (!(etape in BIENVENUE)) return { stop: 'série terminée' };
  if (etape > 1 && panier) return { stop: 'relance de panier en cours' };   // l'e-mail 1 part quand même : il porte le code promis
  const age = (t - accord) / H;
  if (age < BIENVENUE[etape]) return { attente: `e-mail ${etape} à ${BIENVENUE[etape]} h` };
  if (age > BIENVENUE[etape] + MARGE) return { stop: 'trop tard' };
  const dernier = Math.max(0, dernierAilleurs, ...partis.map((e) => Date.parse(e.le)));
  if (t - dernier < ECART * H) return { attente: 'trop proche du précédent' };
  if (etape > 1) { const c = partis.find((e) => e.code_fin); if (!c || Date.parse(c.code_fin) - t < 12 * H) return { stop: 'code expiré' }; }
  return { etape };
}

// --- Conversion : inscrits passés par la bienvenue, toujours sans commande ---------------------------
export const CONVERSION = { 1: 9, 2: 13, 3: 18, 4: 24, 5: 31, 6: 33, 7: 42, 8: 50, 9: 60 };  // jours après l'e-mail de bienvenue n° 1
export const MARGE_CONVERSION = 36;   // heures : une étape plus en retard que ça (panne, relance de panier, plafond du jour) est abandonnée, la suivante garde sa date
export const PAUSE_PANIER = 96;       // heures après un panier abandonné pendant lesquelles la relance de panier passe devant
export const JOURS_CODE = 4;          // durée du code de l'étape 5, rappelé à l'étape 6
const TRAITE = ['envoye', 'simule', 'refuse', 'saute'];   // « saute » : l'e-mail n'avait pas sa matière ce jour-là (pas assez de produits, pas d'avis)
// Étape dont c'est l'heure, 0 sinon. Ne regarde que les dates : sert à savoir pour qui interroger Shopify.
// depart : date de l'e-mail de bienvenue n° 1 · envois : lignes « conversion » de ce client dans ce mode
export function etapeConversion(depart, envois, maintenant) {
  const age = (maintenant.getTime() - Date.parse(depart)) / H;
  for (const [n, j] of Object.entries(CONVERSION)) if (age >= j * 24 && age <= j * 24 + MARGE_CONVERSION && !envois.some((e) => e.etape === Number(n) && TRAITE.includes(e.statut))) return Number(n);
  return 0;
}
// abonne : { etat, commandes } lu à l'instant dans Shopify · panier : true si un panier abandonné récent est en cours de relance
export function deciderConversion(abonne, envois, { maintenant, depart, desinscrit = false, panier = false, dernierAilleurs = 0 }) {
  const t = maintenant.getTime();
  if (desinscrit || abonne.etat !== 'SUBSCRIBED') return { stop: 'pas abonné' };
  if (abonne.commandes > 0) return { stop: 'a commandé' };
  const etape = etapeConversion(depart, envois, maintenant);
  if (!etape) return (t - Date.parse(depart)) / H > dernierJour(CONVERSION) * 24 ? { stop: 'série terminée' } : { attente: 'pas encore l’heure' };
  if (panier) return { attente: 'relance de panier en cours' };
  const partis = envois.filter((e) => ['envoye', 'simule'].includes(e.statut));
  const dernier = Math.max(0, dernierAilleurs, ...partis.map((e) => Date.parse(e.le)));
  if (t - dernier < ECART * H) return { attente: 'trop proche du précédent' };
  // L'étape 6 rappelle la fin du code de l'étape 5 : sans ce code, ou s'il finit dans moins de 12 h, elle n'a pas lieu d'être.
  if (etape === 6) { const c = partis.find((e) => e.etape === 5 && e.code_fin); if (!c || Date.parse(c.code_fin) - t < 12 * H) return { stop: 'pas de code en cours' }; }
  return { etape };
}

// --- Après l'achat : tous les clients dont le colis est livré ---------------------------------------
export const ACHAT = { 1: 1, 2: 14, 3: 30, 4: 35 };   // jours après la livraison du colis (date donnée par Shopify)
export const JOURS_MERCI = 7;                          // durée du code de l'étape 3, rappelé à l'étape 4
const REFUS = ['UNSUBSCRIBED', 'REDACTED', 'INVALID']; // la personne a dit non, ou l'adresse n'est plus utilisable. « NOT_SUBSCRIBED » reçoit : c'est un client (exception « client existant », docs/regles.md). Pour n'écrire qu'aux abonnés : ajouter 'NOT_SUBSCRIBED' ici
export function etapeAchat(livree, envois, maintenant) {
  const age = (maintenant.getTime() - Date.parse(livree)) / H;
  for (const [n, j] of Object.entries(ACHAT)) if (age >= j * 24 && age <= j * 24 + MARGE_CONVERSION && !envois.some((e) => e.etape === Number(n) && TRAITE.includes(e.statut))) return Number(n);
  return 0;
}
// commande : { cree, livree (null tant que Shopify ne dit pas « livré » : pas de date, pas d'e-mail), annulee, remboursee, client:{ id, etat, derniereCommande } }
// envois : lignes « achat » de cette commande dans ce mode · autres : lignes « achat » du même client pour ses autres commandes
// panier : true si un panier abandonné récent est en cours de relance
export function deciderAchat(commande, envois, { maintenant, debut, desinscrit = false, panier = false, dernierAilleurs = 0, autres = [] }) {
  const t = maintenant.getTime(), c = commande.client, parti = (e) => ['envoye', 'simule'].includes(e.statut);
  if (!c?.id) return { stop: 'sans client' };
  if (commande.annulee) return { stop: 'commande annulée' };
  if (commande.remboursee) return { stop: 'remboursée ou retournée' };
  if (!commande.livree) return { attente: 'pas encore livrée' };
  if (!(Date.parse(commande.livree) >= Date.parse(debut))) return { stop: 'avant la mise en route' };
  if (desinscrit || REFUS.includes(c.etat)) return { stop: 'désinscrit' };
  const etape = etapeAchat(commande.livree, envois, maintenant);
  if (!etape) return (t - Date.parse(commande.livree)) / H > dernierJour(ACHAT) * 24 ? { stop: 'série terminée' } : { attente: 'pas encore l’heure' };
  // L'e-mail 1 (« bien arrivé ? ») vaut pour chaque commande ; les suivants cherchent un deuxième achat, et s'arrêtent s'il a eu lieu.
  if (etape > 1 && c.derniereCommande && Date.parse(c.derniereCommande) > Date.parse(commande.cree)) return { stop: 'a recommandé' };
  if (etape === 1 && autres.some((e) => e.etape === 1 && parti(e) && t - Date.parse(e.le) < 72 * H)) return { stop: 'déjà écrit pour une autre commande' };
  if (etape > 1 && panier) return { attente: 'relance de panier en cours' };
  const dernier = Math.max(0, dernierAilleurs, ...[...envois, ...autres].filter(parti).map((e) => Date.parse(e.le)));
  if (t - dernier < ECART * H) return { attente: 'trop proche du précédent' };
  // L'étape 4 rappelle la fin du code de l'étape 3 : sans ce code, ou s'il finit dans moins de 12 h, elle n'a pas lieu d'être.
  if (etape === 4) { const k = envois.find((e) => e.etape === 3 && parti(e) && e.code_fin); if (!k || Date.parse(k.code_fin) - t < 12 * H) return { stop: 'pas de code en cours' }; }
  return { etape };
}

// Un seul panier par client : le plus récent.
export function dernierPanier(paniers) {
  const m = new Map();
  for (const p of paniers) { const k = p.client?.id; if (k && (!m.has(k) || p.cree > m.get(k).cree)) m.set(k, p); }
  return [...m.values()];
}
export const meilleureRemise = (remises, n) => remises.filter((r) => n >= r.minimum).sort((a, b) => b.pourcent - a.pourcent)[0];
// Fin du 7e jour, à l'heure de la boutique : ce que l'e-mail annonce (« jusqu'au … inclus ») est exactement ce que Shopify applique.
export function finCoupon(maintenant, jours = 7, fuseau = C.boutique.fuseau) {
  const j = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau }).format(new Date(maintenant.getTime() + jours * 24 * H)), voulu = Date.parse(`${j}T23:59:59Z`);
  const lu = (d) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value])); return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`); };
  let d = voulu; for (let i = 0; i < 3; i++) d += voulu - lu(new Date(d));   // décalage du fuseau, changements d'heure compris
  return new Date(d);
}
