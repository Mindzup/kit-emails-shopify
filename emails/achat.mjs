// Flow « Après l'achat » : 4 emails comptés à partir de la LIVRAISON du colis (date donnée par Shopify ; sans elle, pas d'email).
// b = { articles:[{titre,variante,quantite,image,url,matiere,famille}], numero ('#1024'), famille (clé du rayon acheté, s'il n'y en a qu'un), suggestions, nouveautes, meilleurs, remises, coupon (emails 3 et 4), desinscription }
// Pas de demande d'avis ici : l'outil d'avis (Judge.me…) envoie la sienne, seule à donner un avis « vérifié ».
import { C, SITE, T, V as TOUT, h, jour, rayon, ligne, titre, sousTitre, texte, surtitre, lienTexte, espace, bouton, photo, grille, points, reperes, exclu, phraseRetour, offres, phraseOffres, rappelOffres, avecCode, regle, blocCode, pair, vitrine, liste, envoi } from './socle.mjs';
import { maj } from './config.mjs';
const PRINCIPAL = rayon(C.rayons[0]), SUR = 'sur votre prochaine<br>commande';
const duRayon = (A) => (new Set(A.map((a) => a.famille)).size === 1 ? C.rayons.find((r) => r.cle === A[0].famille) : null);
const autres = (P = [], b) => P.filter((p) => !(b.articles ?? []).some((a) => a.url === p.url));   // jamais le produit qu'on vient d'acheter

// 1. Le lendemain de la livraison : rien à vendre
export function arrive(b) {
  const A = b.articles ?? []; if (!A.length) return null;
  const F = duRayon(A), V = F?.V ?? TOUT;   // un seul rayon acheté : son mot et ses conseils, sinon ceux de toute la boutique
  const n = A.length > 1 || A[0].quantite > 1, guide = A.length === 1 ? C.guides.find((g) => new RegExp(g.si, 'i').test(A[0].matiere ?? '')) : null, K = F?.conseils ?? C.conseils ?? [], fini = `arrivé${V.e}${n ? 's' : ''}`;
  const intro = `Votre colis vous a été remis. Nous espérons que ${n ? `${V.vos} vous plaisent` : `${V.votre} vous plaît`}.`;
  const souci = 'Un article abîmé pendant le transport, un modèle qui n’est pas le bon ? Répondez simplement à cet email : nous regardons cela avec vous.', retour = A.some((a) => exclu(a.titre)) ? '' : phraseRetour();
  const tete = F?.conseilsTitre || C.conseilsTitre || `Pour ${n ? 'les' : V.pron} garder longtemps`;
  return envoi(b, 'achat', `${n ? `Vos ${V.noms} sont` : `Votre ${V.nom} est`} bien ${fini} ?`, K.length ? (F?.conseilsTitre || C.conseilsTitre ? 'Quelques conseils pour bien commencer.' : `Quelques conseils pour ${n ? 'les' : V.pron} garder longtemps.`) : 'Un souci ? Répondez à cet email.', [
    ligne(surtitre(b.numero ? `Commande ${h(b.numero)}` : 'Votre commande') + titre(`Bien<br>${fini} ?`) + texte(intro), { fond: T.fond, marge: '46px 40px 46px' }),
    ligne(grille(A.slice(0, 4).map((a) => ({ ...a, sous: a.variante ? h(a.variante) : '' }))), { marge: '46px 40px 40px' }),
    ...(K.length ? [ligne(sousTitre(tete), { marge: '0 40px 2px' }), ligne(points(K), { marge: '0 40px 18px', align: 'left' })] : []),
    guide ? ligne(lienTexte(`Lire notre guide sur ${h(guide.nom)}`, SITE + guide.page), { marge: '0 40px 50px' }) : ligne(espace(20)),
    ligne(sousTitre('Un souci avec<br>votre commande ?') + texte(souci, { marge: '14px 0 0' }) + (retour ? texte(h(retour), { taille: 13, marge: '22px 0 0' }) : ''), { fond: T.fond, marge: '46px 40px 46px' }),
  ], `${intro}\n\n${A.map((a) => `- ${a.titre}${a.variante ? ` (${a.variante})` : ''}`).join('\n')}${K.length ? `\n\n${tete}\n\n${K.map(([t, d]) => `${t}\n${d}`).join('\n\n')}` : ''}${guide ? `\n\nNotre guide sur ${guide.nom} : ${SITE + guide.page}` : ''}\n\nUn souci avec votre commande ?\n${souci}\n\n${retour}`);
}

// 2. Quatorze jours après : les plus commandés dans les autres rayons que celui du produit acheté.
// Un seul rayon acheté, et 2 produits à montrer dans chacun des deux autres : on les propose. Sinon : les plus commandés, tous rayons.
export function accorder(articles = [], classement = []) {
  const F = [...new Set(articles.map((a) => a.famille))], f = F.length === 1 && C.rayons.length === 3 && C.rayons.some((r) => r.cle === F[0]) ? F[0] : null, libres = classement.filter((p) => !articles.some((a) => a.url === p.url));
  if (f) { const [x, y] = C.rayons.filter((r) => r.cle !== f).map((r) => libres.filter((p) => p.famille === r.cle).slice(0, 2)); if (x.length === 2 && y.length === 2) return { famille: f, suggestions: [...x, ...y] }; }
  return { famille: null, suggestions: libres.slice(0, 4) };
}
export function associer(b) {
  const V = TOUT, P = pair(autres(b.suggestions, b)); if (P.length < 2) return null;
  const r = C.rayons.find((x) => x.cle === b.famille), [x, y] = r ? C.rayons.filter((z) => z !== r) : [C.rayons[0], C.rayons[1]], ux = SITE + rayon(x), uy = y && SITE + rayon(y);
  const fait = r ? 'Voici ce que nos clients choisissent le plus en ce moment dans deux autres rayons.' : `Voici ${V.les} en stock les plus commandé${V.e}s ces 30 derniers jours.`, mot = r?.mot ? `${r.mot} ${fait}` : fait;
  return envoi(b, 'achat', r ? `Ce qui va bien avec ${(b.articles ?? []).reduce((n, a) => n + a.quantite, 0) > 1 ? r.vos : r.votre}` : 'Ce qui va bien avec votre commande', `${P.length === 4 ? 'Quatre' : 'Deux'} idées pour l’accompagner.`, [
    photo('autrement', ux), ligne(surtitre('Pour l’accompagner') + titre('À associer') + texte(mot), { marge: '46px 40px 38px' }), ligne(vitrine(P), { marge: '0 40px 14px' }),
    ligne(bouton(`Voir ${x.les}`, ux) + (y ? `<div style="padding-top:20px">${lienTexte(`Voir ${y.les}`, uy)}</div>` : ''), { marge: '0 40px 52px' }), ...rappelOffres(b.remises), ligne(reperes(), { marge: '34px 24px 36px', classe: '' }),
  ], `${mot}\n\n${liste(P)}\n\n${maj(x.les)} : ${ux}${y ? `\n${maj(y.les)} : ${uy}` : ''}${offres(b.remises).length ? `\n\nEn ce moment, sans code : ${phraseOffres(b.remises)}.` : ''}`, P);
}

// 3. Trente jours après la livraison, sans nouvelle commande : un code personnel pour dire merci
export function merci(b) {
  const V = TOUT, c = b.coupon; if (!c) return null;
  const N = autres(b.nouveautes, b), neufs = N.length >= 2, lien = avecCode(c, PRINCIPAL), P = pair(neufs ? N : autres(b.meilleurs, b)), mot = 'Il y a un mois, vous receviez votre commande. Pour vous remercier de votre confiance, voici un code personnel, valable sur toute la boutique.';
  return envoi(b, 'achat', `Un merci : ${c.pourcent} % sur votre prochaine commande`, `Votre code personnel est valable jusqu’au ${jour(c.fin)} inclus.`, [
    photo('merci', lien), ligne(surtitre('Pour vous remercier') + titre('Un merci,<br>tout simplement') + texte(mot), { fond: T.fond, marge: '44px 40px 46px' }), blocCode(c, { sur: SUR, intro: `Valable jusqu’au ${jour(c.fin)} inclus. Il s’applique tout seul si vous passez par ce bouton.`, lien }),
    ...(P.length ? [ligne(sousTitre(neufs ? `Tout juste<br>arrivé${V.e}s` : `Les plus commandé${V.e}s<br>en ce moment`), { marge: '48px 40px 28px' }), ligne(vitrine(P, c), { marge: '0 40px 22px' })] : []), ligne(reperes(), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
  ], `${mot}\n\nCode : ${c.code}\n${regle(c)}\n\nUtiliser mon code : ${lien}\n\n${liste(P)}`, P);
}
// 4. Trente-cinq jours après : ce code arrive à sa fin
export function finDuMerci(b) {
  const V = TOUT, c = b.coupon; if (!c) return null;
  const lien = avecCode(c, PRINCIPAL), P = pair(autres(b.meilleurs, b)), intro = `Votre code est valable jusqu’au ${jour(c.fin)} inclus. Après cette date, il ne fonctionnera plus.`;
  return envoi(b, 'achat', `Vos ${c.pourcent} % s’arrêtent le ${jour(c.fin)}`, 'Après cette date, le code ne fonctionnera plus.', [
    blocCode(c, { sur: SUR, intro, lien }), ...(P.length ? [ligne(sousTitre(`Les plus commandé${V.e}s<br>en ce moment`), { marge: '48px 40px 28px' }), ligne(vitrine(P, c), { marge: '0 40px 22px' })] : []), ligne(reperes(), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
  ], `${intro}\n\nCode : ${c.code}\n${regle(c)}\n\nUtiliser mon code : ${lien}\n\n${liste(P)}`, P);
}
export const FLOW_ACHAT = [{ jour: 1, nom: 'Bien arrivé', email: arrive }, { jour: 14, nom: 'À associer', email: associer }, { jour: 30, nom: 'Un merci', email: merci }, { jour: 35, nom: 'Fin du code', email: finDuMerci }];
