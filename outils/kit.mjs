// L'outil unique du kit. « node outils/kit.mjs » liste les commandes ; « etat » dit toujours quelle est la prochaine étape.
// Chaque commande peut être relancée sans risque : ce qui existe déjà est repris. Aucune clé n'est jamais affichée.
import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { join, dirname } from 'node:path';
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..'), chemin = (...x) => join(RACINE, ...x);
const CLES = chemin('.secrets', 'cles.env'), ETAT = chemin('boutique', 'etat.json');
const [commande = 'aide', ...args] = process.argv.slice(2), option = (n) => args.includes('--' + n), mots = args.filter((a) => !a.startsWith('--'));
const dire = (...x) => console.log(...x), finir = (m) => { console.error('\n✗ ' + m); process.exit(1); };
const DROITS = ['read_products', 'read_orders', 'read_customers', 'write_customers', 'read_discounts', 'write_discounts'], NOMS = { paniers: 'Paiement abandonné', bienvenue: 'Bienvenue', conversion: 'Conversion', achat: 'Après l’achat' };

// --- clés, état, wrangler -------------------------------------------------------------------------------
const lireCles = () => (existsSync(CLES) ? Object.fromEntries(readFileSync(CLES, 'utf8').split(/\r?\n/).map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*"?([^"#\s]+)"?/)).filter(Boolean).map((m) => [m[1], m[2]])) : {});
function garderCle(nom, valeur) { const t = readFileSync(CLES, 'utf8'), l = `${nom}=${valeur}`; writeFileSync(CLES, new RegExp(`^${nom}=.*$`, 'm').test(t) ? t.replace(new RegExp(`^${nom}=.*$`, 'm'), () => l) : t.replace(/\n*$/, '\n') + l + '\n', { mode: 0o600 }); }
const VIDE = { modes: { paniers: 'arret', bienvenue: 'arret', conversion: 'arret', achat: 'arret' }, debuts: {}, fenetre: 'arret', base: null, programme: null, tableau: null, webhook: null };
const lireEtat = () => ({ ...structuredClone(VIDE), ...(existsSync(ETAT) ? JSON.parse(readFileSync(ETAT, 'utf8')) : {}) });
const garderEtat = (e) => writeFileSync(ETAT, JSON.stringify(e, null, 2) + '\n');
const { C } = await import('../emails/config.mjs'), { phrasePassages } = await import('./passages.mjs');
const masquer = (t) => Object.values(lireCles()).filter((v) => v.length > 7).reduce((x, v) => x.replaceAll(v, '•••'), String(t ?? ''));
function wrangler(a, { entree, muet = false, libre = false } = {}) {
  const bin = chemin('node_modules', 'wrangler', 'bin', 'wrangler.js'); if (!existsSync(bin)) finir('Dépendances absentes : lancer « npm install » dans le dossier du kit.');
  const k = lireCles(), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', ...(k.CLOUDFLARE_API_TOKEN ? { CLOUDFLARE_API_TOKEN: k.CLOUDFLARE_API_TOKEN } : {}), ...(k.CLOUDFLARE_ACCOUNT_ID ? { CLOUDFLARE_ACCOUNT_ID: k.CLOUDFLARE_ACCOUNT_ID } : {}) };
  if (libre) return spawnSync(process.execPath, [bin, ...a], { cwd: RACINE, env, stdio: 'inherit' });
  const r = spawnSync(process.execPath, [bin, ...a], { cwd: RACINE, env, input: entree, encoding: 'utf8', maxBuffer: 5e7 }), sortie = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.status && !muet) finir(`Cloudflare a refusé « wrangler ${a.slice(0, 3).join(' ')} » :\n${masquer(sortie).slice(-1500)}${/more than one account/i.test(sortie) ? '\n→ Plusieurs comptes Cloudflare : ajouter CLOUDFLARE_ACCOUNT_ID=… dans .secrets/cles.env.' : ''}${/workers\.dev/i.test(sortie) && /subdomain|onboarding/i.test(sortie) ? '\n→ Ouvrir une fois https://dash.cloudflare.com, rubrique « Workers & Pages », pour créer le sous-domaine workers.dev, puis relancer.' : ''}`);
  return { ok: !r.status, sortie, stdout: r.stdout ?? '' };
}
const json = (t) => { const i = t.search(/[[{]/); try { return JSON.parse(t.slice(i)); } catch { return null; } };
// Le nom du compte Cloudflare : une session déjà ouverte sur l'ordinateur peut appartenir à quelqu'un d'autre.
const compte = (t) => { const j = json(t), A = j?.accounts ?? []; return A.map((a) => a.name).filter(Boolean).join(', '); };
const ouvrir = (u) => { const [c, a] = process.platform === 'darwin' ? ['open', [u]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', u]] : ['xdg-open', [u]]; try { spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* pas de bureau */ } };
async function resend(methode, route, corps, cle = lireCles().RESEND_API_KEY) {
  const r = await fetch('https://api.resend.com' + route, { method: methode, headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' }, ...(corps ? { body: JSON.stringify(corps) } : {}) }).catch(() => null);
  const j = await r?.json().catch(() => ({})); return { ok: Boolean(r?.ok), code: r?.status ?? 0, ...j, erreur: r?.ok ? null : j?.message ?? 'injoignable' };
}
const domaine = () => C.boutique.email.split('@')[1];
const leDomaine = async () => { const d = await resend('GET', '/domains'); return d.ok ? (d.data ?? []).filter((x) => domaine() === x.name || domaine().endsWith('.' + x.name)).sort((a, b) => b.name.length - a.name.length)[0] ?? null : undefined; };
const shopify = async () => (await import('../programme/src/shopify.mjs')).gql;
const nomCourt = () => C.boutique.shopify.replace(/\.myshopify\.com$/, '').replace(/[^a-z0-9-]/g, '-').slice(0, 40);

// --- commandes ------------------------------------------------------------------------------------------
const AIDE = `Kit emails Shopify

  etat                          où en est l'installation, et la prochaine étape
  cles                          crée .secrets/cles.env et l'ouvre pour que la personne y colle ses clés
  boutique                      lit la boutique : chiffres, rayons, produits, volume d'emails prévu
  controle                      vérifie les réglages et les 19 emails
  apercu [--exemple]            compose les 19 emails et ouvre la page d'aperçu
  directions [--styles]         compare les directions dessinées pour la boutique ; --styles : les styles fournis avec le kit
                                 avec --html : écrit aussi chaque email dans apercu/directions/, pour des captures
  directions choisir <nom>      adopte une direction ou un style pour les 19 emails
  domaine [verifier]            ajoute le domaine chez Resend, donne les lignes DNS, puis les vérifie
  connexion                     ouvre la connexion à Cloudflare
  deployer                      contrôle, teste, puis met en ligne le programme et le tableau de bord
  flow <nom> <mode>             nom : paniers, bienvenue, conversion, achat · mode : arret, simulation, reel (avec --accord)
  fenetre <mode>                fenêtre d'inscription du site : arret, essai, active (avec --accord)
  essai <adresse> <flow> <n>    envoie un email de test, avec de vrais produits et un faux code
  suivi                         dernier passage, passages coupés, envois par flow, erreurs (aucune adresse)
  tableau                       ouvre le tableau de bord, déjà connecté
  arreter                       arrête tous les flows et la fenêtre d'un coup

  --sans-ouvrir                 avec cles, apercu et directions : écrit le fichier sans ouvrir de fenêtre`;

const MODELE = `# Les clés de la boutique. Ce fichier reste sur cet ordinateur : il n'est jamais envoyé sur GitHub.
# Coller chaque valeur juste après le signe =, sans espace, puis enregistrer. Où les trouver : docs/cles.md

# 1. Shopify : l'identifiant et le secret de l'application (Dev Dashboard, Settings)
SHOPIFY_CLIENT_ID=
SHOPIFY_CLIENT_SECRET=
# Seulement si une ancienne application existe déjà dans l'admin : son jeton shpat_ à la place des deux lignes du dessus
SHOPIFY_TOKEN=

# 2. Resend : une clé « Full access » (elle sert à l'installation ; le programme en ligne reçoit une clé d'envoi seulement)
RESEND_API_KEY=

# 3. Cloudflare : rien à coller, la connexion se fait dans le navigateur. À remplir seulement si l'IA le demande.
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_ACCOUNT_ID=

# --- Rien à toucher en dessous : rempli par l'outil ---
`;
function cles() {
  if (!existsSync(CLES)) { mkdirSync(dirname(CLES), { recursive: true }); writeFileSync(CLES, MODELE, { mode: 0o600 }); }
  try { chmodSync(CLES, 0o600); } catch { /* Windows */ }
  const k = lireCles(); dire('Fichier des clés : .secrets/cles.env');
  for (const [n, ok] of [['Shopify', k.SHOPIFY_TOKEN || (k.SHOPIFY_CLIENT_ID && k.SHOPIFY_CLIENT_SECRET)], ['Resend', k.RESEND_API_KEY]]) dire(`  ${ok ? '✓' : '·'} ${n} : ${ok ? 'remplie' : 'à remplir'}`);
  if (!option('sans-ouvrir')) { if (process.platform === 'darwin') spawn('open', ['-t', CLES], { stdio: 'ignore' }).on('error', () => {}); else if (process.platform === 'win32') spawn('notepad', [CLES], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); else ouvrir(CLES); }
}

// Shopify cache les adresses des clients tant que l'accès n'est pas demandé, et le réserve au forfait Grow et aux suivants. Sans adresse, le kit ne peut écrire à personne.
async function adressesLisibles(ok, k, forfait) {
  const gql = await shopify(), lit = async (q) => { try { return { d: await gql(k, q) }; } catch (x) { return { x }; } };
  const [c, p] = await Promise.all([lit('{ customers(first:20){ nodes{ defaultEmailAddress{ emailAddress marketingState } } } }'), lit('{ abandonedCheckouts(first:1){ nodes{ abandonedCheckoutUrl } } }')]);
  const L = (c.d?.customers.nodes ?? []).filter((n) => n.defaultEmailAddress), vu = !c.x && (!L.length || L.some((n) => n.defaultEmailAddress.emailAddress));
  ok(`Adresses des clients lisibles (forfait ${forfait})`, vu, `Shopify ne donne pas les adresses des clients. D’abord docs/cles.md, étape 4 (nom, email, téléphone et adresse).${/basic|starter/i.test(forfait) ? ` Si c’est déjà fait, c’est le forfait ${forfait} : Shopify réserve cet accès à Grow et aux suivants. Voir « Le forfait » dans docs/cles.md avant d’aller plus loin` : ''}`);
  if (vu && p.x) L_INFOS.push('Lien de paiement refusé par Shopify : les relances mèneront à un panier recomposé (ça marche). Pour le vrai lien : docs/cles.md, étape 4, les quatre données.');
}
const L_INFOS = [];
async function diagnostic() {
  const L = [], ok = (n, fait, suite) => { L.push([n, fait, suite]); return fait; }, k = lireCles(), e = lireEtat();
  ok('Node 22.19 ou plus récent', process.versions.node.split('.').map(Number).reduce((a, x, i) => a + x / 1000 ** i, 0) >= 22.019, 'Installer la version LTS de Node : https://nodejs.org');
  ok('Dépendances installées', existsSync(chemin('node_modules', 'wrangler')), 'npm install');
  const adresse = ok('Adresse Shopify dans boutique/config.mjs', C.boutique.shopify !== 'maison-exemple.myshopify.com', 'Demander l’adresse nom.myshopify.com et la mettre dans boutique.shopify');
  const cs = ok('Clé Shopify collée', Boolean(k.SHOPIFY_TOKEN || (k.SHOPIFY_CLIENT_ID && k.SHOPIFY_CLIENT_SECRET)), 'node outils/kit.mjs cles, puis guider la personne avec docs/cles.md (partie Shopify)');
  if (adresse && cs) {
    try { const d = await (await shopify())(k, '{ shop{ plan{ publicDisplayName } } currentAppInstallation{ accessScopes{ handle } } }'), a = d.currentAppInstallation.accessScopes.map((x) => x.handle), m = DROITS.filter((x) => !a.includes(x) && !a.includes(x.replace('read_', 'write_')));
      ok('Shopify répond, droits complets', !m.length, `Droits manquants : ${m.join(', ')}. Les ajouter dans une nouvelle version de l’application, puis accepter la mise à jour dans l’admin`);
      if (!m.length) await adressesLisibles(ok, k, d.shop.plan?.publicDisplayName ?? 'inconnu'); }
    catch (x) { ok('Shopify répond, droits complets', false, `${masquer(x.message).slice(0, 220)} → docs/depannage.md`); }
  }
  ok('Réglages de la boutique remplis', !C.exemple, 'node outils/kit.mjs boutique, remplir boutique/config.mjs avec la personne, puis retirer la ligne « exemple: true »');
  if (adresse && cs && !C.exemple) {
    try { const d = await (await shopify())(k, `{ ${C.rayons.map((r, i) => `r${i}: collectionByIdentifier(identifier:{handle:${JSON.stringify(r.collection)}}){ id }`).join(' ')} }`), m = C.rayons.filter((r, i) => !d[`r${i}`]).map((r) => r.collection);
      ok('Rayons trouvés dans la boutique', !m.length, `Aucune collection ne porte ces noms : ${m.join(', ')}. Corriger rayons[].collection (liste : node outils/kit.mjs boutique)`); } catch { /* déjà signalé plus haut */ }
  }
  if (ok('Clé Resend collée', Boolean(k.RESEND_API_KEY), 'docs/cles.md (partie Resend)') && !C.exemple) { const d = await leDomaine(); ok(`Domaine ${domaine()} validé chez Resend`, d?.status === 'verified', d === undefined ? 'La clé Resend est refusée : il faut une clé « Full access »' : d ? 'Poser les lignes DNS (node outils/kit.mjs domaine), puis « domaine verifier »' : 'node outils/kit.mjs domaine'); }
  // Cloudflare vient en dernier : inutile de l'interroger avant d'avoir les deux autres clés.
  if (!cs || !k.RESEND_API_KEY) ok('Cloudflare connecté', false, 'node outils/kit.mjs connexion');
  else if (existsSync(chemin('node_modules', 'wrangler'))) { const w = wrangler(['whoami', '--json'], { muet: true }), noms = compte(w.stdout); ok(`Cloudflare connecté${noms ? ` (compte : ${noms})` : ''}`, w.ok, 'node outils/kit.mjs connexion'); }
  ok('Programme et tableau en ligne', Boolean(e.programme?.adresse && e.tableau?.adresse && e.secrets), 'node outils/kit.mjs deployer');
  return { L, e };
}
async function etat() {
  const { L, e } = await diagnostic(); for (const [n, f] of L) dire(`  ${f ? '✓' : '·'} ${n}`);
  for (const x of L_INFOS) dire(`  i ${x}`);
  dire(''); for (const [c, n] of Object.entries(NOMS)) dire(`  ${n.padEnd(20)} ${e.modes[c]}`); dire(`  ${'Fenêtre du site'.padEnd(20)} ${e.fenetre}`);
  const p = L.find((x) => !x[1]); dire(`\n→ Prochaine étape : ${p ? p[2] : Object.values(e.modes).every((m) => m === 'arret') ? 'choisir les flows (skill choisir-flows), puis « flow <nom> simulation »' : 'rien d’obligatoire. « suivi » montre l’activité, « tableau » ouvre le tableau de bord'}`);
}

// Lecture de la boutique : uniquement des totaux et des produits, jamais une adresse ni un nom de client.
async function boutique() {
  if (C.boutique.shopify === 'maison-exemple.myshopify.com') finir('Mettre d’abord l’adresse nom.myshopify.com dans boutique/config.mjs (boutique.shopify).');
  if (!lireCles().SHOPIFY_TOKEN && !lireCles().SHOPIFY_CLIENT_SECRET) finir('Clé Shopify absente : node outils/kit.mjs cles, puis docs/cles.md (partie Shopify).');
  const k = lireCles(), gql = await shopify(), S = await import('../programme/src/shopify.mjs'), J = 864e5, t = Date.now(), le = (n) => new Date(t - n * J), q = (n) => `created_at:>='${le(n).toISOString()}'`;
  const [d, paniers, abonnes, cmd, remises, avis, ventes] = await Promise.all([
    gql(k, '{ shop{ name email currencyCode ianaTimezone primaryDomain{ url } plan{ publicDisplayName } } collections(first:100){ nodes{ handle title image{ url altText } productsCount{ count } } } }'),
    S.paniers(k, le(30)), S.abonnes(k, le(30)), S.commandes(k, le(60)), S.remisesAuto(k), S.avisBoutique(k),
    gql(k, 'query($q:String!){ orders(first:250,sortKey:CREATED_AT,reverse:true,query:$q){ nodes{ cancelledAt totalPriceSet{ shopMoney{ amount } } lineItems(first:5){ nodes{ title quantity originalUnitPriceSet{ shopMoney{ amount } } product{ collections(first:8){ nodes{ handle } } } } } } } }', { q: q(30) })]);
  const parti = cmd.filter((o) => { const a = t - Date.parse(o.cree); return a > 15 * J && !o.annulee; }), livre = parti.filter((o) => o.livree).length, V = ventes.orders.nodes.filter((o) => !o.cancelledAt), top = new Map(), rayons = new Map();
  for (const o of V) for (const l of o.lineItems.nodes) { const x = top.get(l.title) ?? { titre: l.title, vendus: 0, prix: Number(l.originalUnitPriceSet.shopMoney.amount) }; x.vendus += l.quantity; top.set(l.title, x); for (const c of l.product?.collections.nodes ?? []) rayons.set(c.handle, (rayons.get(c.handle) ?? 0) + l.quantity); }
  const neufs = abonnes.filter((a) => a.etat === 'SUBSCRIBED' && Date.parse(a.accord) >= t - 30 * J), uniques = [...new Map(paniers.filter((p) => p.client?.id).map((p) => [p.client.id, p])).values()], relancables = uniques.filter((p) => p.client.etat === 'SUBSCRIBED' && !p.termine && !(p.client.derniereCommande >= p.cree));
  const total = V.reduce((s, o) => s + Number(o.totalPriceSet.shopMoney.amount), 0), sansAchat = neufs.filter((a) => !a.commandes).length;
  const mois = { paniers: Math.round(relancables.length * 2.4), bienvenue: sansAchat * 3, conversion: sansAchat * 8, achat: Math.round(V.length * (parti.length ? livre / parti.length : 0) * 3.5) }, somme = Object.values(mois).reduce((a, b) => a + b, 0);
  const R = { lu: new Date().toISOString(), boutique: { ...d.shop, site: d.shop.primaryDomain.url }, trente_jours: { commandes: V.length, plafonne: ventes.orders.nodes.length === 250, panier_moyen: V.length ? Math.round(total / V.length * 100) / 100 : 0, paiements_abandonnes: uniques.length, dont_joignables: relancables.length, nouveaux_abonnes: neufs.length, dont_sans_commande: sansAchat },
    livraison: { commandes_de_plus_de_15_jours: parti.length, avec_date_de_livraison: livre }, promos_automatiques: remises, avis_judgeme: avis.note, emails_prevus_par_mois: { ...mois, total: somme },
    rayons: d.collections.nodes.map((c) => ({ handle: c.handle, titre: c.title, produits: c.productsCount.count, vendus_30_jours: rayons.get(c.handle) ?? 0, photo: c.image?.url ?? null })).filter((c) => c.produits).sort((a, b) => b.vendus_30_jours - a.vendus_30_jours || b.produits - a.produits).slice(0, 25), meilleures_ventes: [...top.values()].sort((a, b) => b.vendus - a.vendus).slice(0, 12) };
  writeFileSync(chemin('boutique', 'diagnostic.json'), JSON.stringify(R, null, 2)); const x = R.trente_jours;
  dire(`${d.shop.name} · ${R.boutique.site} · ${d.shop.currencyCode} · ${d.shop.ianaTimezone}\n\nSur 30 jours\n  ${x.commandes}${x.plafonne ? ' ou plus' : ''} commandes, panier moyen ${x.panier_moyen}\n  ${x.paiements_abandonnes} paiements abandonnés, dont ${x.dont_joignables} par des abonnés joignables\n  ${x.nouveaux_abonnes} nouveaux abonnés, dont ${x.dont_sans_commande} sans commande\n  Date de livraison connue : ${livre} commandes sur ${parti.length}\n  Promos automatiques : ${remises.map((r) => `${r.pourcent} % dès ${r.minimum}`).join(', ') || 'aucune'}\n  Avis Judge.me : ${avis.note ? `${avis.note.moyenne} sur ${avis.note.nombre} avis` : 'aucun'}`);
  dire(`\nEmails prévus par mois\n${Object.entries(mois).map(([c, n]) => `  ${NOMS[c].padEnd(20)} ${n}`).join('\n')}\n  ${'Total'.padEnd(20)} ${somme} (Resend gratuit : 3000 par mois, 100 par jour)`);
  dire(`\nRayons qui vendent le plus\n${R.rayons.slice(0, 8).map((c) => `  ${c.handle} (${c.titre}) : ${c.vendus_30_jours} vendus, ${c.produits} produits${c.photo ? ', avec photo' : ''}`).join('\n')}\n\nDétail complet : boutique/diagnostic.json`);
}

async function controle(calme = false) { const r = (await import('./controle.mjs')).controler(); if (r.erreurs.length) finir(`${r.erreurs.length} point(s) à corriger :\n${r.erreurs.map((x) => '  · ' + x).join('\n')}`); if (!calme) dire(`✓ ${r.emails} emails composés, ${r.controles} contrôles passés.${C.exemple ? ' Attention : la ligne « exemple: true » est encore dans boutique/config.mjs, le déploiement reste bloqué.' : ''}`); return r; }
async function apercu() {
  const A = await import('./apercu.mjs'), k = lireCles(); let d = {}, vrai = false;
  if (!option('exemple') && C.boutique.shopify !== 'maison-exemple.myshopify.com' && (k.SHOPIFY_TOKEN || k.SHOPIFY_CLIENT_ID)) try { d = await A.vraies(k); vrai = true; } catch (x) { dire('Boutique illisible, aperçu avec des produits inventés :', masquer(x.message).slice(0, 160)); }
  const f = A.fabriquer(d, vrai); dire(`✓ Aperçu ${vrai ? 'avec les vrais produits de la boutique' : 'avec des produits inventés'} : ${f}`); if (!option('sans-ouvrir')) ouvrir(f);
}
// Directions : celles que l'IA a dessinées pour la boutique (boutique/directions/), ou les styles fournis (--styles). Même contenu, allure différente.
const fichiersDe = (...d) => (existsSync(chemin(...d)) ? readdirSync(chemin(...d)).filter((f) => f.endsWith('.mjs')).sort().map((f) => ({ cle: f.slice(0, -4), fichier: chemin(...d, f), depuis: `${d[0] === 'emails' ? '../emails/styles' : './directions'}/${f}` })) : []);
async function directions() {
  const siennes = fichiersDe('boutique', 'directions'), fournis = [...fichiersDe('emails', 'styles'), { cle: 'classique', fichier: 'classique', depuis: null }];
  if (mots[0] === 'choisir') {
    const x = [...siennes, ...fournis].find((d) => d.cle === mots[1]); if (!x) finir(`directions choisir <nom>. Choix : ${[...siennes, ...fournis].map((d) => d.cle).join(', ')}`);
    const r = spawnSync(process.execPath, [chemin('outils', 'extrait.mjs'), x.fichier], { input: '', encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) finir(`Cette direction ne se compose pas :\n${r.stderr.trim().slice(0, 900)}`);
    const { erreurs } = JSON.parse(r.stdout); if (erreurs.length) finir(`${erreurs.length} point(s) à corriger avant de la choisir :\n${erreurs.slice(0, 20).map((e) => '  · ' + e).join('\n')}`);
    writeFileSync(chemin('boutique', 'style.mjs'), `// Le style en service, écrit par « node outils/kit.mjs directions choisir <nom> ».\n// null : la composition classique, avec le thème et les couleurs de config.design.\n${x.depuis ? `import style from '${x.depuis}';\nexport default style;` : 'export default null;'}\n`);
    return dire(`✓ « ${x.cle} » habille maintenant les 19 emails. À voir avec apercu ; rien ne change chez les clients avant deployer.`);
  }
  const L = option('styles') || !siennes.length ? fournis : siennes, k = lireCles(); let vraies = '';
  if (!option('exemple') && C.boutique.shopify !== 'maison-exemple.myshopify.com' && (k.SHOPIFY_TOKEN || k.SHOPIFY_CLIENT_ID)) try { vraies = JSON.stringify(await (await import('./apercu.mjs')).vraies(k)); } catch (x) { dire('Boutique illisible, produits inventés :', masquer(x.message).slice(0, 160)); }
  const faits = await Promise.all(L.map((d) => new Promise((ok) => { const p = spawn(process.execPath, [chemin('outils', 'extrait.mjs'), d.fichier]); let o = '', e = ''; p.stdout.on('data', (x) => { o += x; }); p.stderr.on('data', (x) => { e += x; }); p.on('close', (c) => ok(c ? { cle: d.cle, panne: e.trim().slice(0, 900) } : { cle: d.cle, ...JSON.parse(o) })); p.stdin.on('error', () => {}); p.stdin.end(vraies); })));
  for (const d of faits) dire(d.panne ? `✗ ${d.cle} ne se compose pas :\n${d.panne}` : `${d.erreurs.length ? '✗' : '✓'} ${d.cle} · ${d.nom}${d.erreurs.length ? ` : ${d.erreurs.length} point(s) à corriger\n${d.erreurs.slice(0, 12).map((e) => '    · ' + e).join('\n')}` : ''}`);
  if (option('html')) { const D = chemin('apercu', 'directions'); mkdirSync(D, { recursive: true }); for (const d of faits.filter((x) => !x.panne)) d.emails.forEach((e, i) => { if (e) writeFileSync(join(D, `${d.cle}-${i + 1}.html`), e.html); }); dire(`Emails séparés, pour des captures : ${D}`); }
  if (faits.some((d) => d.panne || d.erreurs.length)) process.exitCode = 1;
  const f = (await import('./apercu.mjs')).comparer(faits.filter((d) => !d.panne), Boolean(vraies)); dire(`\n${f}`); if (!option('sans-ouvrir')) ouvrir(f);
}

async function domaines() {
  if (C.exemple) finir('Remplir d’abord boutique/config.mjs (boutique.email).');
  let d = await leDomaine(); if (d === undefined) finir('Resend refuse la clé. Il faut une clé « Full access » dans .secrets/cles.env.');
  if (!d) { const r = await resend('POST', '/domains', { name: domaine(), region: 'eu-west-1' }); if (!r.ok) finir(`Resend : ${r.erreur}. L’offre gratuite accepte 3 domaines par compte.`); d = r; dire(`✓ ${domaine()} ajouté chez Resend.`); }
  if (mots[0] === 'verifier' && d.status !== 'verified') { await resend('POST', `/domains/${d.id}/verify`); for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 5000)); d = await resend('GET', `/domains/${d.id}`); if (d.status === 'verified') break; } }
  else d = await resend('GET', `/domains/${d.id}`);
  if (d.status === 'verified') return dire(`✓ ${d.name} est validé : les emails peuvent partir.`);
  dire(`Lignes à ajouter dans la zone DNS de ${d.name} (chez l’hébergeur du nom de domaine). Ne rien supprimer de ce qui existe.\n`);
  for (const r of (d.records ?? []).filter((x) => x.record !== 'Tracking')) dire(`  ${r.status === 'verified' ? '✓' : '·'} Type ${r.type}\n    Nom      ${r.name}\n    Valeur   ${r.value}${r.priority != null ? `\n    Priorité ${r.priority}` : ''}\n`);
  dire(`  · Type TXT (seulement s’il n’existe pas déjà une ligne _dmarc)\n    Nom      _dmarc\n    Valeur   v=DMARC1; p=none;\n\nPuis : node outils/kit.mjs domaine verifier (la propagation prend de quelques minutes à quelques heures).`);
}

// Écrit les deux configurations Cloudflare à partir de l'état : jamais modifiées à la main.
function ecrireConfigs(e) {
  const base = [{ binding: 'BASE', database_name: e.base.nom, database_id: e.base.id, migrations_dir: 'migrations' }], commun = { main: 'src/worker.mjs', compatibility_date: '2026-11-01', workers_dev: true, preview_urls: false, observability: { enabled: true } }, loin = '2100-01-01T00:00:00Z';
  const M = { MODE: e.modes.paniers, DEBUT: e.debuts.paniers ?? loin, MODE_BIENVENUE: e.modes.bienvenue, DEBUT_BIENVENUE: e.debuts.bienvenue ?? loin, MODE_CONVERSION: e.modes.conversion, MODE_ACHAT: e.modes.achat, DEBUT_ACHAT: e.debuts.achat ?? loin };
  writeFileSync(chemin('programme', 'wrangler.gen.json'), JSON.stringify({ name: e.programme.nom, ...commun, d1_databases: base, vars: { ...M, ADRESSE: e.programme.adresse ?? '', FENETRE: e.fenetre }, triggers: { crons: ['*/5 * * * *'] } }, null, 2));
  writeFileSync(chemin('tableau', 'wrangler.gen.json'), JSON.stringify({ name: e.tableau.nom, ...commun, d1_databases: base.map(({ migrations_dir, ...b }) => b), vars: { DEBUT: M.DEBUT, ADRESSE: e.tableau.adresse ?? '' }, triggers: { crons: ['*/15 * * * *'] } }, null, 2));
}
const publier = (quoi) => { const r = wrangler(['deploy', '-c', join(quoi, 'wrangler.gen.json')]), u = r.sortie.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/)?.[0]; if (!u) finir('Mise en ligne faite, mais adresse workers.dev introuvable dans la réponse de Cloudflare.'); return u; };
async function preparer() { await controle(true); spawnSync(process.execPath, [chemin('outils', 'generer-fenetre.mjs')]); const t = spawnSync(process.execPath, ['--test', chemin('programme', 'test', 'programme.test.mjs'), chemin('tableau', 'test', 'tableau.test.mjs')], { encoding: 'utf8', cwd: RACINE }); if (t.status) finir('Les tests échouent, rien n’est mis en ligne :\n' + (t.stdout.match(/^\s*not ok.*$/gm) ?? [t.stdout.slice(-800)]).join('\n')); }
async function deployer() {
  if (C.exemple) finir('boutique/config.mjs contient encore la boutique d’exemple. La remplir, puis retirer « exemple: true ».');
  const k = lireCles(); if (!(k.SHOPIFY_TOKEN || (k.SHOPIFY_CLIENT_ID && k.SHOPIFY_CLIENT_SECRET)) || !k.RESEND_API_KEY) finir('Il manque des clés : node outils/kit.mjs etat');
  if (!wrangler(['whoami', '--json'], { muet: true }).ok) finir('Cloudflare n’est pas connecté : node outils/kit.mjs connexion');
  await preparer(); dire('✓ Contrôles et tests passés'); const e = lireEtat(), n = nomCourt();
  if (!e.base) { const nom = `emails-${n}`, liste = () => (json(wrangler(['d1', 'list', '--json']).stdout) ?? []).find((b) => b.name === nom); let b = liste(); if (!b) { wrangler(['d1', 'create', nom, ...(/^Europe\//.test(C.boutique.fuseau) ? ['--jurisdiction', 'eu'] : [])]); b = liste(); } if (!b) finir('Base de données créée mais introuvable : relancer la commande.'); e.base = { nom, id: b.uuid }; garderEtat(e); dire('✓ Base de données prête'); }
  e.programme ??= { nom: `emails-${n}` }; e.tableau ??= { nom: `tableau-emails-${n}` }; ecrireConfigs(e);
  wrangler(['d1', 'migrations', 'apply', e.base.nom, '--remote', '-c', join('programme', 'wrangler.gen.json')]);
  for (const q of ['programme', 'tableau']) if (!e[q].adresse) { e[q].adresse = publier(q); garderEtat(e); }
  // Secrets fabriqués ici, une seule fois.
  for (const s of ['SECRET', 'CLE_SUIVI', 'CLE_TABLEAU']) if (!lireCles()[s]) garderCle(s, randomBytes(24).toString('hex'));
  if (!lireCles().RESEND_ENVOI) { const r = await resend('POST', '/api-keys', { name: `Emails ${n}`.slice(0, 50), permission: 'sending_access' }); if (!r.ok || !r.token) finir(`Resend n’a pas créé la clé d’envoi : ${r.erreur}`); garderCle('RESEND_ENVOI', r.token); }
  if (!e.webhook || !lireCles().RESEND_WEBHOOK) { const r = await resend('POST', '/webhooks', { endpoint: e.programme.adresse + '/resend', events: ['email.delivered', 'email.bounced', 'email.complained', 'email.failed', 'email.suppressed'] }); if (!r.ok || !r.signing_secret) finir(`Resend n’a pas créé le retour d’information (webhook) : ${r.erreur}. L’offre gratuite n’en accepte qu’un par compte : s’il sert à un autre site, il faut un compte Resend réservé à cette boutique (docs/cles.md).`); garderCle('RESEND_WEBHOOK', r.signing_secret); e.webhook = r.id; garderEtat(e); }
  const s = lireCles(), S = s.SHOPIFY_TOKEN ? { SHOPIFY_TOKEN: s.SHOPIFY_TOKEN } : { SHOPIFY_CLIENT_ID: s.SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET: s.SHOPIFY_CLIENT_SECRET };
  ecrireConfigs(e); e.programme.adresse = publier('programme'); e.tableau.adresse = publier('tableau');
  wrangler(['secret', 'bulk', '-c', join('programme', 'wrangler.gen.json')], { entree: JSON.stringify({ ...S, RESEND_API_KEY: s.RESEND_ENVOI, RESEND_WEBHOOK: s.RESEND_WEBHOOK, SECRET: s.SECRET, CLE_SUIVI: s.CLE_SUIVI }) });
  wrangler(['secret', 'bulk', '-c', join('tableau', 'wrangler.gen.json')], { entree: JSON.stringify({ ...S, RESEND_API_KEY: s.RESEND_ENVOI, CLE_TABLEAU: s.CLE_TABLEAU }) });
  e.secrets = true; garderEtat(e);
  dire(`✓ Programme en ligne\n✓ Tableau de bord : ${e.tableau.adresse}\n\nRien n’est envoyé pour l’instant : ${Object.entries(e.modes).map(([c, m]) => `${NOMS[c]} ${m}`).join(', ')}.\nÀ coller dans le thème pour la fenêtre d’inscription (docs/fenetre.md) :\n  <script src="${e.programme.adresse}/fenetre.js" defer></script>`);
}
const enLigne = () => { const e = lireEtat(); if (!e.secrets) finir('Rien n’est en ligne : node outils/kit.mjs deployer'); return e; };
// En simulation, on regarde un peu en arrière pour avoir tout de suite de quoi juger. En réel, seuls les départs à venir comptent : personne ne reçoit de rattrapage.
const RECUL = { paniers: 3, bienvenue: 5, achat: 36 };
async function flow() {
  const [nom, mode] = mots; if (!NOMS[nom] || !['arret', 'simulation', 'reel'].includes(mode)) finir('Usage : flow <paniers|bienvenue|conversion|achat> <arret|simulation|reel>');
  const e = enLigne();
  if (mode === 'reel') {
    if (!option('accord')) finir(`« ${NOMS[nom]} » va écrire à de vrais clients. Montrer d’abord les emails et la simulation à la personne ; quand elle a dit oui clairement, relancer avec --accord.`);
    if ((await leDomaine())?.status !== 'verified') finir(`Le domaine ${domaine()} n’est pas encore validé chez Resend : node outils/kit.mjs domaine verifier`);
    if (nom === 'conversion' && e.modes.bienvenue !== 'reel') finir('« Conversion » prend la suite de « Bienvenue » : mettre Bienvenue en réel d’abord.');
  }
  if (e.modes[nom] !== mode) { e.modes[nom] = mode; if (RECUL[nom] && mode !== 'arret') e.debuts[nom] = new Date(Date.now() - (mode === 'simulation' ? RECUL[nom] * 864e5 : 0)).toISOString(); }
  await preparer(); ecrireConfigs(e); publier('programme'); if (nom === 'paniers') publier('tableau'); garderEtat(e);
  dire(`✓ ${NOMS[nom]} : ${mode}. ${mode === 'simulation' ? 'Premier passage dans 5 minutes (« Après l’achat » : au début de l’heure suivante). Résultat : node outils/kit.mjs suivi' : mode === 'reel' ? 'Seuls les nouveaux départs sont suivis, à partir de maintenant.' : 'Plus aucun email de ce flow ne part.'}`);
}
async function fenetre() {
  const mode = mots[0]; if (!['arret', 'essai', 'active'].includes(mode)) finir('Usage : fenetre <arret|essai|active>');
  const e = enLigne(); if (mode === 'active' && !option('accord')) finir('Tous les visiteurs verront la fenêtre. La montrer d’abord en mode « essai » ; après un oui clair, relancer avec --accord.');
  if (mode === 'active' && e.modes.bienvenue !== 'reel') finir('La fenêtre promet un code : mettre d’abord le flow Bienvenue en réel.');
  e.fenetre = mode; await preparer(); ecrireConfigs(e); publier('programme'); garderEtat(e);
  dire(`✓ Fenêtre : ${mode}.${mode === 'essai' ? ` Visible seulement depuis ${C.boutique.site}/?fenetre=essai (et ?fenetre=fin pour en sortir). Compter 5 minutes à cause du cache.` : ''}`);
}
async function essai() {
  const [a, nom, n = '1'] = mots, A = await import('./apercu.mjs'), F = (await import('./controle.mjs')).FLOWS.find((f) => f.cle === nom), k = lireCles(); if (!/^[^@\s]+@[^@\s]+$/.test(a ?? '') || !F?.F[n - 1]) finir('Usage : essai <adresse> <paniers|bienvenue|conversion|achat> <numéro>');
  let d = {}; try { d = await A.vraies(k); } catch { /* produits inventés */ } const e = F.F[n - 1].email(d[nom] ?? F.d); if (!e) finir('Cet email n’a pas sa matière aujourd’hui.');
  const r = await resend('POST', '/emails', { from: `${C.boutique.nom.replace(/[<>"@,]/g, '')} <${C.boutique.email}>`, to: [a], reply_to: C.boutique.email, subject: `[Essai] ${e.objet}`, html: e.html, text: e.texte }); if (!r.ok) finir(`Resend : ${r.erreur}`); dire('✓ Email d’essai envoyé. Le code affiché est faux, et le lien de désinscription ne mène nulle part.');
}
function suivi() {
  const e = enLigne(), sql = (q) => json(wrangler(['d1', 'execute', e.base.nom, '--remote', '--json', '-c', join('programme', 'wrangler.gen.json'), '--command', q]).stdout)?.[0]?.results ?? [];
  const p = sql('SELECT le, bilan FROM passages')[0], L = sql("SELECT mode, flow, etape, statut, COUNT(*) n FROM envois GROUP BY mode, flow, etape, statut ORDER BY mode, flow, etape"), X = sql("SELECT le, flow, etape, erreur FROM envois WHERE erreur IS NOT NULL ORDER BY le DESC LIMIT 5"), Q = sql("SELECT nom, jour, n FROM compteurs WHERE nom IN ('passage', 'repos')");
  if (!p) return dire('Aucun passage pour l’instant : le programme tourne toutes les 5 minutes.');
  const b = JSON.parse(p.bilan), m = (o) => Object.entries(o?.motifs ?? {}).map(([k, n]) => `${k} (${n})`).join(', ') || 'rien'; dire(`Dernier passage : il y a ${Math.round((Date.now() - Date.parse(p.le)) / 6e4)} min`); dire(phrasePassages(Q));
  for (const [n, o] of [['Paiement abandonné', b], ['Bienvenue', b.bienvenue], ['Conversion', b.conversion], ['Après l’achat', b.achat]]) dire(`  ${n.padEnd(20)} ${o?.mode ?? 'arret'}${o?.erreur ? ` · ERREUR ${o.erreur}` : ''} · ${m(o)}`);
  if (L.length) dire('\nEmails enregistrés\n' + L.map((l) => `  ${l.mode} · ${{ checkout: 'paniers' }[l.flow] ?? l.flow} ${l.etape} · ${l.statut} : ${l.n}`).join('\n')); if (X.length) dire('\nDernières erreurs\n' + X.map((x) => `  ${x.le.slice(0, 16)} ${x.flow} ${x.etape} : ${x.erreur}`).join('\n'));
}
function tableau() { const e = enLigne(); ouvrir(`${e.tableau.adresse}/?cle=${lireCles().CLE_TABLEAU}`); dire(`✓ Tableau ouvert dans le navigateur : ${e.tableau.adresse}\nSur un téléphone, la clé demandée est la ligne CLE_TABLEAU de .secrets/cles.env.`); }
function arreter() { const e = enLigne(); for (const c of Object.keys(e.modes)) e.modes[c] = 'arret'; e.fenetre = 'arret'; ecrireConfigs(e); publier('programme'); garderEtat(e); dire('✓ Tout est arrêté : plus aucun email ne part.'); }

const COMMANDES = { aide: () => dire(AIDE), etat, cles, boutique, controle: () => controle(), apercu, directions, domaine: domaines, connexion: () => wrangler(['login'], { libre: true }), deployer, flow, fenetre, essai, suivi, tableau, arreter };
if (!COMMANDES[commande]) finir(`Commande inconnue : ${commande}\n\n${AIDE}`);
try { await COMMANDES[commande](); } catch (x) { finir(masquer(x.message).slice(0, 600)); }
