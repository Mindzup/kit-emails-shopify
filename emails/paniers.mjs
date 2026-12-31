// Flow « Paiement abandonné » : 3 emails, 1 h, 24 h et 72 h après.
// pan = { articles:[{titre,variante,quantite,prix,image,personnalise?}], reprise, desinscription, remiseAuto?:{pourcent}, coupon?:{code,pourcent,fin} }
import { C, T, V, h, euros, jour, vignette, avecParam, ligne, titre, sousTitre, texte, bouton, photo, grille, points, espace, univers, reperes, exclu, phraseFrais, phraseDelai, phraseRetour, blocCode, regle, envoi } from './socle.mjs';

const nombre = (pan) => pan.articles.reduce((n, a) => n + a.quantite, 0);
const total = (pan) => pan.articles.reduce((t, a) => t + a.prix * a.quantite, 0) * (1 - (pan.remiseAuto?.pourcent ?? 0) / 100);
// Un produit personnalisé n'ouvre pas droit au retour (art. L221-28 du code de la consommation) : ne jamais le promettre dans ce cas.
const sansRetour = (pan) => pan.articles.some((a) => a.personnalise || exclu(a.titre));
const selection = (pan, lien = pan.reprise) => grille(pan.articles.map((a) => ({ image: a.image, titre: a.titre, url: lien, sous: [a.variante, a.quantite > 1 ? `${a.quantite} exemplaires` : '', euros(a.prix * a.quantite)].filter(Boolean).map(h).join(' &nbsp;·&nbsp; ') })));
const liste = (pan) => pan.articles.map((a) => `- ${a.titre}${a.variante ? ` (${a.variante})` : ''} x${a.quantite} : ${euros(a.prix * a.quantite)}`).join('\n');
const noteRemise = (pan) => (pan.remiseAuto ? `Vos ${pan.remiseAuto.pourcent} % de réduction s’appliquent automatiquement.` : '');

// 1. Une heure après : simple rappel, sans pression ni réduction
export function rappel(pan) {
  const n = nombre(pan) > 1, objet = `${n ? `Vos ${V.noms} sont` : `Votre ${V.nom} est`} toujours dans votre panier`, intro = 'Rien n’est perdu : votre panier est resté tel que vous l’avez laissé.', note = noteRemise(pan);
  return envoi(pan, 'paniers', objet, 'Reprenez votre commande là où vous en étiez.', [
    photo('accueil', pan.reprise),
    ligne(titre('Votre panier<br>vous attend') + texte(intro, { marge: '0 auto 28px' }) + bouton('Reprendre ma commande', pan.reprise), { fond: T.fond, marge: '44px 40px 48px' }),
    ligne(sousTitre('Votre sélection'), { marge: '48px 40px 26px' }),
    ligne(selection(pan), { marge: '0 40px 14px' }),
    ligne((note ? texte(note, { taille: 15, marge: '0 0 22px' }) : espace(14)) + bouton('Voir mon panier', pan.reprise), { marge: '0 40px 50px' }),
    ligne(reperes({ sansRetour: sansRetour(pan) }), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
    ...(C.rayons.length > 1 ? [ligne(sousTitre('Poursuivre la visite'), { marge: '48px 40px 26px' }), ligne(univers(), { marge: '0 40px 52px' })] : []),
  ], `${intro}\n\n${liste(pan)}\n${note}\n\nReprendre ma commande : ${pan.reprise}\n\n${phraseFrais(total(pan))}`);
}

// 2. Vingt-quatre heures après : répondre aux doutes
export function rassurer(pan) {
  const intro = 'Voici les réponses aux questions qui reviennent le plus souvent avant de commander.';
  const Q = [['Quand vais-je recevoir ma commande ?', `${phraseDelai()} ${phraseFrais(total(pan))}`],
    sansRetour(pan) ? ['Comment bien choisir ma personnalisation ?', 'Vérifiez l’orthographe et les options avant de valider. En cas de doute, écrivez-nous, nous regardons avec vous.'] : ['Et si je change d’avis ?', phraseRetour()],
    ['Le paiement est-il sécurisé ?', 'Oui. Vos informations sont chiffrées et transmises sur une page de paiement sécurisée.']];
  return envoi(pan, 'paniers', 'Une question avant de commander ?', 'Livraison, retours, paiement : nos réponses.', [
    photo('detail', pan.reprise),
    ligne(titre('Prenez le temps<br>de choisir') + texte(intro), { marge: '46px 40px 24px' }),
    ligne(points(Q), { marge: '0 40px 34px', align: 'left' }),
    ligne(sousTitre('Votre sélection') + espace(26) + selection(pan) + espace(26) + bouton('Revoir mon panier', pan.reprise), { fond: T.fond, marge: '46px 40px 50px' }),
  ], `${intro}\n\n${Q.map(([q, r]) => `${q}\n${r}`).join('\n\n')}\n\n${liste(pan)}\n\nRevoir mon panier : ${pan.reprise}`);
}

// 3. Soixante-douze heures après. Une promo automatique s'applique déjà au panier : on la rappelle au lieu d'envoyer un code inutile. Sinon : un code unique.
export function offre(pan) {
  const auto = pan.remiseAuto, c = pan.coupon; if (!auto && !c) return null;
  const pourcent = auto ? auto.pourcent : c.pourcent, lien = auto ? pan.reprise : avecParam(pan.reprise, 'discount', c.code), un = nombre(pan) === 1;
  const objet = auto ? `${pourcent} % de réduction dans votre panier` : `${pourcent} % sur ${un ? `${V.le} que vous avez choisi${V.e}` : 'votre sélection'}`;
  const intro = auto ? 'Avec ce que contient votre panier, la réduction s’applique automatiquement. Aucun code à saisir.' : 'Votre code personnel, à utiliser sur la commande que vous avez commencée.';
  const mention = auto ? 'Offre non cumulable avec un code de réduction.' : regle(c), action = auto ? 'Finaliser ma commande' : 'Utiliser mon code';
  return envoi(pan, 'paniers', objet, auto ? 'La réduction s’applique automatiquement à votre commande.' : `Votre code personnel est valable jusqu’au ${jour(c.fin)} inclus.`, [
    blocCode({ pourcent, code: auto ? null : c.code, fin: c?.fin }, { sur: 'sur votre sélection', intro, lien, action, mention }),
    ligne(sousTitre('Votre sélection'), { marge: '48px 40px 26px' }),
    ligne(selection(pan, lien), { marge: '0 40px 22px' }),
    ligne(bouton(action, lien), { marge: '8px 40px 50px' }),
    ligne(reperes({ sansRetour: sansRetour(pan) }), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
  ], `${objet}\n\n${intro}\n${auto ? '' : `\nCode : ${c.code}\n`}${mention}\n\n${liste(pan)}\n\n${action} : ${lien}`);
}
export const FLOW_PANIERS = [{ heures: 1, nom: 'Rappel', email: rappel }, { heures: 24, nom: 'Questions', email: rassurer }, { heures: 72, nom: 'Réduction', email: offre }];
