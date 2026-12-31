// Prépare ce que le tableau affiche. Les adresses des clients sont masquées ici : le navigateur ne reçoit jamais l'adresse entière.
import { decider, HEURES } from '../../programme/src/regles.mjs';
const J = 864e5, COURANTS = /^(gmail|hotmail|outlook|live|yahoo|icloud|orange|wanadoo|free|sfr|laposte|gmx|web|bbox|me|msn|aol|proton|protonmail)\./;
export function masquer(adresse) {
  if (!adresse?.includes('@')) return 'Sans adresse';
  const [nom, domaine] = adresse.toLowerCase().split('@');
  return `${nom.slice(0, nom.length > 3 ? 2 : 1)}•••@${COURANTS.test(domaine) ? domaine : '•••.' + domaine.split('.').pop()}`;
}

// Les relances visent le dernier panier de chaque client : un panier remplacé par un autre dans les 10 jours n'est pas compté deux fois.
export function sansDoublons(liste) {
  const vus = new Map(), gardes = [];
  for (const p of [...liste].sort((a, b) => b.cree.localeCompare(a.cree))) {
    const k = p.client?.id, t = Date.parse(p.cree);
    if (k && vus.has(k) && vus.get(k) - t < 10 * J) continue;
    if (k) vus.set(k, t);
    gardes.push(p);
  }
  return gardes;
}

const ARRETS = { 'commande passée': 'commande', 'produit indisponible': 'epuise', 'série terminée': 'fini', 'a déjà un code': 'fini', 'trop tard': 'fini', 'sans client': 'accord' };
// envois : lignes « paniers » de ce client · dernierAilleurs : dernier email envoyé par un autre flow
export function etatPanier(p, envois, { maintenant, debut, desinscrit, dernierAilleurs = 0 }) {
  const siens = envois.filter((e) => e.panier === p.id && e.statut === 'envoye'), n = siens.length;
  if (envois.some((e) => e.panier === p.id && e.commande)) return { etat: 'recupere', envoyes: n };
  const ancien = Date.parse(p.cree) < Date.parse(debut);
  const d = decider(p, envois, { maintenant, debut: ancien ? '1970-01-01' : debut, desinscrit, dernierAilleurs });
  if (d.stop === 'pas abonné') return { etat: desinscrit || p.client?.etat === 'UNSUBSCRIBED' ? 'desinscrit' : 'accord', envoyes: n };
  if (d.stop && ARRETS[d.stop] !== 'fini') return { etat: ARRETS[d.stop] ?? 'fini', envoyes: n };
  if (ancien) return { etat: 'avant', envoyes: 0 };
  if (d.stop) return { etat: n ? 'fini' : 'manque', envoyes: n };
  const etape = d.etape ?? n + 1;
  return { etat: 'prevu', envoyes: n, etape, prevu: new Date(Math.max(Date.parse(p.cree) + HEURES[etape] * 36e5, maintenant.getTime())).toISOString() };
}

// Le motif donné par Resend est en anglais : la page en montre le sens, la base garde le texte entier.
const motifRetour = (e) => !e.retour ? null : e.retour === 'plainte' ? 'la personne a signalé l’email comme spam, elle ne recevra plus rien' : e.retour === 'echec' ? 'l’email n’est pas parti de chez Resend'
  : /^Passager/.test(e.retour_motif ?? '') ? 'boîte pleine ou indisponible pour l’instant' : 'adresse introuvable ou qui refuse les messages, on ne lui écrit plus';
const deFlow = (e) => e.flow ?? 'checkout';
const lire0 = (t) => { try { return JSON.parse(t) ?? {}; } catch { return {}; } };
const lire = (t) => { try { const a = JSON.parse(t ?? '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
// L'état affiché en bas du menu : « reel » dès qu'un des quatre flows écrit vraiment, quel qu'il soit.
export function modeGlobal(passage) {
  if (!passage) return null;
  const b = lire0(passage.bilan), M = [b.mode, b.bienvenue?.mode, b.conversion?.mode, b.achat?.mode];
  return ['reel', 'simulation'].find((m) => M.includes(m)) ?? 'arret';
}
// contenus : copies des e-mails gardées par le programme (objet et produits affichés ; le HTML est servi à part, à la demande)
// usages : combien de fois chaque code a servi (Map), ou null si Shopify ne l'a pas dit
export function preparer({ paniers, abonnes = [], envois, contenus = [], desinscrits, usages = null, passage, debut, maintenant = new Date() }) {
  const gardes = new Map(contenus.map((c) => [c.envoi, { objet: c.objet, articles: lire(c.articles).map((a) => ({ titre: String(a.titre ?? ''), variante: a.variante ?? null, quantite: a.quantite ?? 1, prix: a.prix ?? null, image: a.image ?? null })) }]));
  const reels = envois.filter((e) => e.mode === 'reel' && e.statut !== 'saute'), partis = new Set(desinscrits.map((d) => d.client));
  const parClient = new Map(); for (const e of reels) parClient.set(e.client, [...(parClient.get(e.client) ?? []), e]);
  const noms = new Map([...abonnes.map((a) => [a.id, masquer(a.email)]), ...paniers.filter((p) => p.client).map((p) => [p.client.id, masquer(p.client.email)])]), titres = new Map(paniers.map((p) => [p.id, p.articles[0]]));
  return {
    maj: maintenant.toISOString(), debut, mode: modeGlobal(passage), passage: passage?.le ?? null,
    paniers: sansDoublons(paniers).map((p) => { const siens = parClient.get(p.client?.id) ?? []; return {
      id: p.id, le: p.cree, client: masquer(p.client?.email), abonne: p.client?.etat === 'SUBSCRIBED' && !partis.has(p.client.id),
      valeur: Math.round(p.articles.reduce((t, a) => t + a.prix * a.quantite, 0) * 100) / 100,
      articles: p.articles.map((a) => ({ titre: a.titre, image: a.image ?? null, prix: a.prix, quantite: a.quantite, dispo: a.disponible })),
      ...etatPanier(p, siens.filter((e) => deFlow(e) === 'checkout'), { maintenant, debut, desinscrit: partis.has(p.client?.id),
        dernierAilleurs: Math.max(0, ...siens.filter((e) => deFlow(e) !== 'checkout' && e.statut === 'envoye').map((e) => Date.parse(e.le))) }) }; }),
    envois: reels.map((e) => { const c = gardes.get(e.id), a = c?.articles[0]; return { id: e.id ?? null, le: e.le, flow: deFlow(e), etape: e.etape, statut: e.statut, essais: e.essais ?? 1, recu: Boolean(e.recu), retour: e.retour ?? null, motif: motifRetour(e), code: e.code ?? null, codeFin: e.code_fin ?? null, codeUtilise: e.code && usages ? (usages.get(e.code) ?? 0) > 0 : null, vente: Boolean(e.commande), montant: e.montant ?? 0,
      client: noms.get(e.client) ?? ({ bienvenue: 'Nouvel abonné', conversion: 'Abonné' }[deFlow(e)] ?? 'Client'), fiche: /^\d+$/.test(e.client ?? '') ? e.client : null, garde: Boolean(c), objet: c?.objet ?? null, articles: c?.articles ?? [],
      titre: { bienvenue: 'Bienvenue', conversion: 'Conversion', achat: 'Après l’achat' }[deFlow(e)] ?? a?.titre ?? titres.get(e.panier)?.titre ?? 'Panier', image: a?.image ?? titres.get(e.panier)?.image ?? null }; }),
    desinscrits: desinscrits.filter((d) => !d.motif).map((d) => d.le),   // par le lien seulement : plaintes et rebonds ont leur propre compte
  };
}
