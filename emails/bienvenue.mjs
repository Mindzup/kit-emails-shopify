// Flow « Bienvenue » : nouveaux abonnés qui n'ont jamais commandé. 3 emails : tout de suite, 2 jours, 5 jours.
// b = { coupon:{code,pourcent,fin}, remises:[{pourcent,minimum}], meilleurs:[{titre,prix,des,image,url}] ← les plus commandés sur 30 jours, en stock, desinscription }
import { C, T, V, jour, rayon, ligne, titre, sousTitre, texte, bouton, photo, points, espace, univers, reperes, QUESTIONS, plusieurs, avecCode, regle, cadreCode, blocCode, pair, vitrine, liste, envoi } from './socle.mjs';
const PRINCIPAL = rayon(C.rayons[0]), SUR = 'sur votre première<br>commande';
export const choisis = (b) => pair(b.meilleurs);
const rayons = (c) => univers((page) => avecCode(c, page));

// 1. Tout de suite : le code promis à l'inscription
export function accueil(b) {
  const c = b.coupon, lien = avecCode(c, PRINCIPAL), note = plusieurs(b.remises), merci = 'Merci pour votre inscription. Voici votre réduction sur votre première commande.';
  return envoi(b, 'bienvenue', `Bienvenue : voici vos ${c.pourcent} % de réduction`, `Votre code personnel est valable jusqu’au ${jour(c.fin)} inclus.`, [
    photo('accueil', lien),
    ligne(titre('Bienvenue') + texte(merci), { fond: T.fond, marge: '44px 40px 46px' }),
    blocCode(c, { sur: SUR, intro: 'Votre code personnel. Il s’applique tout seul si vous passez par ce bouton.', lien }),
    ...(C.rayons.length > 1 ? [ligne(sousTitre('Par où commencer ?'), { marge: '48px 40px 28px' }), ligne(rayons(c), { marge: '0 40px 34px' })] : []),
    note ? ligne(texte(note, { taille: 15 }), { marge: '14px 40px 46px' }) : ligne(espace(14)),
    ligne(reperes(), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
  ], `${merci}\n\nCode : ${c.code}\n${regle(c)}\n${note}\n\nUtiliser mon code : ${lien}`);
}

// 2. Deux jours après : ce que les autres clients commandent, puis les réponses aux questions
export function decouvrir(b) {
  const c = b.coupon, lien = avecCode(c, PRINCIPAL), P = choisis(b), top = P.length > 0;
  const intro = top ? `Voici ${V.les} les plus commandé${V.e}s sur la boutique ces 30 derniers jours.` : 'Commencez par ce qui vous ressemble.';
  const rappel = `${c.pourcent} % sur votre première commande, jusqu’au ${jour(c.fin)} inclus.`;
  return envoi(b, 'bienvenue', top ? `Les ${V.noms} les plus commandé${V.e}s en ce moment` : 'Par où commencer ?', `Et votre code de bienvenue reste valable jusqu’au ${jour(c.fin)} inclus.`, [
    photo('detail', lien),
    ligne(titre(top ? `Les plus commandé${V.e}s<br>en ce moment` : 'Par où<br>commencer ?') + texte(intro), { marge: '46px 40px 36px' }),
    top ? ligne(vitrine(P, c), { marge: '0 40px 22px' }) : ligne(rayons(c), { marge: '0 40px 50px' }),
    ligne(sousTitre('Votre code de bienvenue') + espace(22) + cadreCode(c, T.encre, T.encre) + texte(rappel, { marge: '0 0 26px' }) + bouton('Utiliser mon code', lien), { fond: T.fond, marge: '46px 40px 50px' }),
    ligne(points(QUESTIONS), { marge: '26px 40px 30px', align: 'left' }),
  ], `${intro}\n\n${liste(P)}\n\nVotre code de bienvenue : ${c.code}\n${rappel}\nUtiliser mon code : ${lien}\n\n${QUESTIONS.map(([q, r]) => `${q}\n${r}`).join('\n\n')}`, P);
}

// 3. Cinq jours après : le code arrive à sa fin. La date est donnée telle quelle, sans compte à rebours.
export function dernierJours(b) {
  const c = b.coupon, lien = avecCode(c, PRINCIPAL), P = choisis(b), intro = `Votre code de bienvenue est valable jusqu’au ${jour(c.fin)} inclus. Après cette date, il ne fonctionnera plus.`;
  return envoi(b, 'bienvenue', `Votre code de bienvenue est valable jusqu’au ${jour(c.fin)}`, `${c.pourcent} % sur votre première commande, jusqu’à ce jour inclus.`, [
    blocCode(c, { sur: SUR, intro, lien }),
    ...(P.length ? [ligne(sousTitre(`Les plus commandé${V.e}s<br>en ce moment`), { marge: '48px 40px 28px' }), ligne(vitrine(P, c), { marge: '0 40px 22px' })] : C.rayons.length > 1 ? [ligne(sousTitre('Par où commencer ?'), { marge: '48px 40px 28px' }), ligne(rayons(c), { marge: '0 40px 52px' })] : []),
    ligne(reperes(), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
  ], `${intro}\n\nCode : ${c.code}\n${regle(c)}\n\nUtiliser mon code : ${lien}\n\n${liste(P)}`, P);
}
export const FLOW_BIENVENUE = [{ heures: 0, nom: 'Le code', email: accueil }, { heures: 48, nom: 'Les plus commandés', email: decouvrir }, { heures: 120, nom: 'Fin du code', email: dernierJours }];
