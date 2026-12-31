// Cloudflare a-t-il coupé des passages ? Le programme tourne 12 fois par heure et compte ceux qui vont au bout (table « compteurs »).
// lignes : [{ nom: 'passage' | 'repos', jour: '2027-01-10T14', n }]. On juge les 24 dernières heures complètes, sans l'heure de la mise en ligne.
export const TOLERANCE = 3;   // un passage peut glisser d'une heure à l'autre
export function compterPassages(lignes, maintenant = new Date()) {
  const H = 3600e3, heure = (l) => Date.parse(l.jour + ':00:00Z'), fin = Math.floor(maintenant / H) * H, L = lignes.filter((l) => l.nom === 'passage' || l.nom === 'repos');
  if (!L.length) return { heures: 0, attendus: 0, faits: 0, manques: 0 };
  const debut = Math.max(fin - 24 * H, Math.min(...L.map(heure)) + H), heures = Math.max(0, (fin - debut) / H), total = (nom) => L.filter((l) => l.nom === nom && heure(l) >= debut && heure(l) < fin).reduce((t, l) => t + l.n, 0);
  const attendus = Math.max(0, heures * 12 - total('repos')), faits = total('passage'); return { heures, attendus, faits, manques: Math.max(0, attendus - faits) };
}
export function phrasePassages(lignes, maintenant) {
  const { attendus: a, faits: f, manques: m } = compterPassages(lignes, maintenant); if (!a) return 'Passages complets : pas encore de quoi juger, revenir dans quelques heures';
  const t = `Passages complets, 24 dernières heures au plus : ${f} sur ${a} attendus`;
  if (m > TOLERANCE) return `${t}\n  ✗ Il en manque ${m}. Regarder si Cloudflare les coupe : docs/cles.md, « Gratuit ou 5 $ par mois »`;
  return a < 250 ? `${t}. Rien à signaler, mais attendre une journée complète avant de conclure` : `${t}\n  ✓ L’offre Cloudflare actuelle suffit`;
}
