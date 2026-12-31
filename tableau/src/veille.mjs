// Veille : ce qui ne va pas dans les e-mails automatiques, à l'instant. Sert deux fois :
// la page affiche ces constats, et toutes les 15 minutes le tableau écrit une alerte (une par sujet et par 24 h).
import { PLAFOND, QUOTA_MOIS } from '../../programme/src/regles.mjs';
import { C } from '../../emails/config.mjs';
const H = 36e5, heureLocale = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: C.boutique.fuseau, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(d)).replace(':', ' h ');
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;

export async function constats(B, maintenant = new Date()) {
  const iso = maintenant.toISOString(), depuis = (h) => new Date(maintenant - h * H).toISOString();
  const [p, c] = await Promise.all([B.prepare('SELECT le, bilan FROM passages WHERE id = 1').first(),
    B.prepare(`SELECT COALESCE(SUM(statut = 'envoye' AND le >= ?), 0) jour, COALESCE(SUM(statut = 'envoye' AND le >= ?), 0) mois,
      COALESCE(SUM((statut = 'refuse' OR (statut = 'a_retenter' AND essais >= 6) OR retour = 'echec') AND le >= ?), 0) echecs, COALESCE(SUM(retour = 'plainte' AND retour_le >= ?), 0) plaintes,
      COALESCE(SUM(statut = 'envoye' AND le >= ?), 0) sept, COALESCE(SUM(retour = 'rebond' AND le >= ?), 0) rebonds FROM envois WHERE mode = 'reel'`)
      .bind(iso.slice(0, 10), iso.slice(0, 7), depuis(24), depuis(24), depuis(168), depuis(168)).first()]);
  let bilan = {}; try { bilan = JSON.parse(p?.bilan ?? '{}'); } catch { /* bilan illisible : traité comme absent */ }
  const reel = [bilan.mode, bilan.bienvenue?.mode, bilan.conversion?.mode, bilan.achat?.mode].includes('reel'), retard = p ? (maintenant - Date.parse(p.le)) / 6e4 : Infinity, A = [];
  // Le programme passe toutes les 5 minutes, même à l'arrêt : 30 minutes sans passage, c'est une panne.
  if (!p) A.push({ nom: 'depart', titre: 'le programme n’a pas encore tourné', texte: 'Aucun passage du programme d’emails pour l’instant. Le premier arrive dans les 5 minutes qui suivent la mise en ligne.' });
  else if (retard > 30 && (reel || retard < 7 * 24 * 60)) A.push({ nom: 'arret', titre: 'le programme est arrêté', texte: `Le programme d’emails ne tourne plus : dernier passage le ${heureLocale(p.le)}. Plus aucun email ne part.` });
  for (const [k, n] of [['bienvenue', 'Bienvenue'], ['conversion', 'Conversion'], ['achat', 'Après l’achat']]) if (bilan[k]?.erreur) A.push({ nom: 'erreur-' + k, titre: `le flow ${n} est en erreur`, texte: `Le flow ${n} s’est arrêté sur une erreur au dernier passage : ${String(bilan[k].erreur).slice(0, 160)}` });
  if (c.jour >= PLAFOND * .8) A.push({ nom: 'plafond', titre: 'plafond du jour presque atteint', texte: `${pl(c.jour, 'email')} envoyé${c.jour > 1 ? 's' : ''} aujourd’hui sur ${PLAFOND} possibles. Au-delà, les emails attendent le lendemain.` });
  if (c.mois >= QUOTA_MOIS * .9) A.push({ nom: 'quota', titre: 'quota du mois presque atteint', texte: `${pl(c.mois, 'email')} envoyé${c.mois > 1 ? 's' : ''} ce mois-ci sur les ${QUOTA_MOIS.toLocaleString('fr-FR')} prévus chez Resend.` });
  if (c.echecs) A.push({ nom: 'echecs', titre: 'des emails ne partent pas', texte: `${pl(c.echecs, 'email')} refusé${c.echecs > 1 ? 's' : ''} ou bloqué${c.echecs > 1 ? 's' : ''} depuis 24 heures.` });
  if (c.plaintes) A.push({ nom: 'plainte', titre: 'plainte pour spam', texte: `${pl(c.plaintes, 'personne')} ${c.plaintes > 1 ? 'ont' : 'a'} signalé un email comme spam depuis 24 heures. ${c.plaintes > 1 ? 'Elles ne recevront' : 'Elle ne recevra'} plus rien.` });
  if (c.sept >= 20 && c.rebonds / c.sept > .04) A.push({ nom: 'rebonds', titre: 'trop de rebonds', texte: `${pl(c.rebonds, 'rebond')} pour ${c.sept} emails en 7 jours (${(c.rebonds / c.sept * 100).toFixed(1).replace('.', ',')} %). Au-dessus de 4 %, les messageries se méfient de l’expéditeur.` });
  return { alertes: A, jour: c.jour, mois: c.mois };
}

async function ecrire(env, objet, texte) {
  if (!env.RESEND_API_KEY || !C.boutique.alertes) return false;
  const lien = env.ADRESSE ?? '', h = (s) => String(s).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `Emails ${C.boutique.nom.replace(/[<>"@,]/g, '')} <${C.boutique.email}>`, to: [C.boutique.alertes], subject: objet, text: `${texte}\n\nLe tableau de bord : ${lien}`,
        html: `<p style="font:16px/1.5 -apple-system,Helvetica,Arial,sans-serif;color:#111">${h(texte)}</p><p style="font:16px/1.5 -apple-system,Helvetica,Arial,sans-serif"><a href="${h(lien)}">Ouvrir le tableau de bord</a></p>` }) });
    if (!r.ok) console.error('alerte refusée :', r.status);
    return r.ok;
  } catch (e) { console.error('alerte :', e.message); return false; }
}

// Une alerte par sujet et par 24 h ; quand la panne du programme est finie, un mot pour le dire.
export async function veiller(env, maintenant = new Date()) {
  const B = env.BASE, iso = maintenant.toISOString(), { alertes } = await constats(B, maintenant);
  const deja = new Map((await B.prepare('SELECT nom, le FROM alertes').all()).results.map((a) => [a.nom, a.le])), parties = [];
  for (const a of alertes) {
    if (a.nom === 'depart') continue;   // juste après l'installation : visible sur la page, pas d'email
    if (deja.has(a.nom) && maintenant - Date.parse(deja.get(a.nom)) < 24 * H) continue;
    if (!await ecrire(env, `Emails ${C.boutique.nom} : ${a.titre}`, a.texte)) continue;
    await B.prepare('INSERT INTO alertes (nom, le, texte) VALUES (?, ?, ?) ON CONFLICT (nom) DO UPDATE SET le = excluded.le, texte = excluded.texte').bind(a.nom, iso, a.texte).run(); parties.push(a.nom);
  }
  if (deja.has('arret') && !alertes.some((a) => a.nom === 'arret') && await ecrire(env, `Emails ${C.boutique.nom} : le programme est reparti`, 'Le programme d’emails tourne de nouveau.')) { await B.prepare("DELETE FROM alertes WHERE nom = 'arret'").run(); parties.push('reparti'); }
  await B.prepare('DELETE FROM alertes WHERE le < ?').bind(new Date(maintenant - 30 * 24 * H).toISOString()).run();
  return parties;
}
