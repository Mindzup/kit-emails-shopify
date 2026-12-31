// Flow « Conversion » : abonnés passés par la bienvenue, toujours sans commande. 9 emails sur 2 mois, un angle par email.
// b = { desinscription, remises, coupon (emails 5 et 6 seulement), nouveautes, meilleurs, petits (+ plafond), parRayon:[[…],[…],[…]] ← produits en stock, dans l'ordre de config.rayons,
//       avis:[{texte,nom,date,note,verifie,langue}] + note:{moyenne,nombre} ← vrais avis }
// Un email à qui il manque sa matière renvoie null : l'étape est sautée, jamais un email creux.
// Règles de fond : aucun avis inventé ni retouché, aucune fausse urgence, une date de fin seulement pour un vrai code.
import { C, SITE, T, V, h, jour, euroRond, rayon, lienVers, ligne, titre, sousTitre, texte, petit, surtitre, lienTexte, espace, bouton, boutonNuit, photo, grille, points, univers, reperes, QUESTIONS, offres, phraseOffres, rappelOffres, avecCode, regle, geant, blocCode, prixDe, pair, vitrine, liste, envoi } from './socle.mjs';
import { maj, mois } from './config.mjs';
const [R1, R2, R3] = C.rayons, PRINCIPAL = rayon(R1), BOUTIQUE = SITE + PRINCIPAL, SUR = 'sur votre première<br>commande';
const NOUVEAU = lienVers(C.pages.nouveautes), PREFERES = lienVers(C.pages.preferes);
const TETE = { marge: '46px 40px 38px' }, REPERES = () => ligne(reperes(), { marge: '34px 24px 36px', classe: '' });

// --- Avis : uniquement de vrais avis, recopiés au mot près ----------------------------------------------
const INTERDITS = new RegExp(['guéri', 'soigne', 'hypoallerg', 'allergi', 'véritable', ...C.interdits].join('|'), 'i');
const CHALEUR = /ador|magnifique|ravie?\b|content|cadeau|élégan|satisf|superbe|sublime|parfait|fiable|rapide|qualité/gi;
// 5 étoiles, achat vérifié, assez long pour dire quelque chose, sans terme que la boutique n'a pas le droit d'employer. Le texte n'est jamais retouché.
export function choisirAvis(avis = [], combien = 3) {
  const vus = new Set(), chaleur = (a) => new Set((a.texte.match(CHALEUR) ?? []).map((m) => m.toLowerCase().slice(0, 4))).size, langue = C.boutique.langue.slice(0, 2);
  return avis.filter((a) => a.note === 5 && a.verifie && (!a.langue || a.langue === langue) && a.texte.length >= 45 && a.texte.length <= 230 && !INTERDITS.test(a.texte) && !/https?:|@|[<>]|&[a-z#]/i.test(a.texte)
    && !/[a-zàâéèêîôûç] [A-Z][a-zàâéèêîôûç]+ [a-zàâéèêîôûç]/.test(a.texte) && !vus.has(a.texte.slice(0, 30)) && vus.add(a.texte.slice(0, 30)))
    .sort((x, y) => chaleur(y) - chaleur(x) || y.texte.length - x.texte.length).slice(0, combien);
}
const virgule = (n) => n.toFixed(1).replace('.', ',');
const etoiles = (couleur = T.accent) => `<div style="font-family:${T.polices.texte};font-size:17px;line-height:1;letter-spacing:4px;color:${couleur};padding-bottom:16px" role="img" aria-label="5 étoiles sur 5">★★★★★</div>`;
const citation = (a, taille = 21) => `${etoiles()}${petit(`«&nbsp;${h(a.texte)}&nbsp;»`, T.encre, taille, 14)}<div style="font-family:${T.polices.texte};font-size:13px;line-height:1.5;color:${T.gris}">${a.nom ? `${h(a.nom)} &nbsp;·&nbsp; ` : ''}Achat vérifié &nbsp;·&nbsp; ${h(mois(a.date))}</div>`;
const signe = (a) => `« ${a.texte} »\n${a.nom ? a.nom + ', ' : ''}achat vérifié, ${mois(a.date)}`;

// 1. Jour 9 : les dernières nouveautés
export function nouveautes(b) {
  const P = pair(b.nouveautes); if (P.length < 2) return null;
  const intro = `Voici ${V.les} qui viennent de rejoindre la boutique.`;
  return envoi(b, 'bienvenue', `Tout juste arrivé${V.e}s à la boutique`, `${P.length} nouveautés à découvrir.`, [
    photo('nouveautes', NOUVEAU), ligne(surtitre('Nouveautés') + titre(`Tout juste<br>arrivé${V.e}s`) + texte(intro), TETE),
    ligne(vitrine(P), { marge: '0 40px 14px' }), ligne(bouton('Voir toutes les nouveautés', NOUVEAU), { marge: '0 40px 52px' }), ...rappelOffres(b.remises), REPERES(),
  ], `${intro}\n\n${liste(P)}\n\nVoir toutes les nouveautés : ${NOUVEAU}`, P);
}
// 2. Jour 13 : ce qu'en disent les clients (vrais avis)
export function avisClients(b) {
  const A = choisirAvis(b.avis), n = b.note; if (A.length < 2 || !n?.nombre) return null;
  const [une, ...autres] = A, P = pair(b.meilleurs, 2), tous = C.pages.avis && lienVers(C.pages.avis), intro = 'Le plus simple reste d’écouter celles et ceux qui ont déjà commandé.';
  const source = `Avis déposés par des clients après leur commande et recueillis par Judge.me. La note moyenne est calculée sur l’ensemble des ${n.nombre} avis.`;
  return envoi(b, 'bienvenue', 'Ce que nos clients en disent', `${virgule(n.moyenne)} sur 5, d’après ${n.nombre} avis.`, [
    photo('avis', tous || BOUTIQUE), ligne(surtitre('Avis clients') + titre('Ils en parlent<br>mieux que nous') + texte(intro), { marge: '46px 40px 44px' }),
    ligne(geant(`${virgule(n.moyenne)}<span style="font-size:.3em;letter-spacing:0;color:${T.grisNuit}">&nbsp;/&nbsp;5</span>`, { taille: 112 }) + espace(18) + etoiles(T.accentNuit) + texte(`Note moyenne donnée par nos clients, sur ${n.nombre} avis.`, { couleur: T.grisNuit, taille: 15 }), { fond: T.nuit, marge: '50px 40px 44px' }),
    ligne(citation(une, 25), { fond: T.fond, marge: '48px 40px 48px' }),
    ligne(autres.map((a, i) => `<div style="padding:${i ? '34px' : '0'} 0 34px;${i ? `border-top:1px solid ${T.trait}` : ''}">${citation(a)}</div>`).join('') + bouton('Découvrir la boutique', BOUTIQUE) + (tous ? `<div style="padding-top:20px">${lienTexte('Lire tous les avis', tous)}</div>` : ''), { marge: '46px 40px 46px' }),
    ...(P.length ? [ligne(sousTitre(`Les plus commandé${V.e}s<br>en ce moment`), { fond: T.fond, marge: '46px 40px 28px' }), ligne(vitrine(P), { fond: T.fond, marge: '0 40px 18px' })] : []),
    ligne(texte(source, { taille: 13 }), { marge: '30px 40px 32px' }),
  ], `${intro}\n\n${virgule(n.moyenne)} sur 5, sur ${n.nombre} avis.\n\n${A.map(signe).join('\n\n')}\n\nDécouvrir la boutique : ${BOUTIQUE}\n\n${source}`, P);
}
// 3. Jour 18 : à plusieurs, avec les promos automatiques si elles existent
export function ensemble(b) {
  const P = pair(b.meilleurs), o = offres(b.remises), I = C.idees ?? []; if (P.length < 2 || (!o.length && !I.length)) return null;
  const intro = o.length ? `Deux ${V.noms} qui vont ensemble, ou ${feminin('la', 'le')} même pour quelqu’un d’autre : la réduction suit toute seule.` : `Quelques idées pour associer ${V.les} entre ${V.e ? 'elles' : 'eux'}.`;
  return envoi(b, 'bienvenue', o.length ? `${o[0].minimum} ${V.noms} : −${o[0].pourcent} %${o[1] ? `. ${o[1].minimum} : −${o[1].pourcent} %` : ''}` : `Les ${V.noms} qui vont bien ensemble`, o.length ? 'Sans code : la réduction s’applique toute seule dans votre panier.' : 'Quelques idées pour les associer.', [
    photo('duo', BOUTIQUE), ligne(surtitre('À plusieurs') + titre('Ils vont bien<br>ensemble'.replace('Ils', V.e ? 'Elles' : 'Ils')) + texte(intro), { marge: '46px 40px 46px' }),
    ...(o.length ? [ligne(surtitre('Sans code à saisir', T.accentNuit) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${o.map((r, i) => `<td width="${100 / o.length}%" align="${T.align}" valign="top" style="padding:${T.align === 'left' ? `6px 0 0 ${i ? 20 : 0}px` : '6px 8px 0'};${i ? `border-left:1px solid ${T.traitNuit}` : ''}"><div class="duo" style="font-family:${T.polices.titre};font-weight:${T.geant.graisse};font-size:62px;line-height:1;letter-spacing:-2px;color:${T.surNuit};white-space:nowrap">−${r.pourcent} %</div>${texte(`dès ${r.minimum} ${V.noms}`, { couleur: T.grisNuit, taille: 15, marge: '12px 0 0' })}</td>`).join('')}</tr></table>` + espace(30) + boutonNuit('Composer mon panier', BOUTIQUE)
      + texte('La réduction s’applique toute seule dans votre panier. Hors frais de livraison, non cumulable avec un code.', { couleur: T.petitNuit, taille: 13, marge: '24px 0 0' }), { fond: T.nuit, marge: '50px 40px 48px' })] : []),
    ...(I.length ? [ligne(points(I), { marge: '24px 40px 22px', align: 'left' })] : []),
    ligne(sousTitre('Pour commencer'), { fond: T.fond, marge: '46px 40px 28px' }), ligne(vitrine(P), { fond: T.fond, marge: '0 40px 14px' }), ligne(bouton(`Voir ${R1.les}`, BOUTIQUE), { fond: T.fond, marge: '0 40px 50px' }),
  ], `${intro}\n\n${o.length ? `${phraseOffres(b.remises)}. Sans code, hors frais de livraison, non cumulable avec un code.\n\n` : ''}${I.map(([t, d]) => `${t}\n${d}`).join('\n\n')}\n\n${liste(P)}\n\n${maj(R1.les)} : ${BOUTIQUE}`, P);
}
function feminin(f, m) { return C.mots.feminin ? f : m; }
// 4. Jour 24 : les moins chers parmi les plus commandés (le plafond annoncé est vérifié sur chaque produit montré)
export function petitsPrix(b) {
  const plafond = b.plafond, P = pair((b.petits ?? []).filter((p) => p.prix < plafond && !p.des)); if (P.length < 2 || !plafond) return null;
  const max = euroRond(plafond), lien = lienVers(C.pages.petits ?? '/collections/all?sort_by=price-ascending'), intro = 'Un anniversaire qui approche, quelqu’un à remercier, ou simplement l’envie de vous faire plaisir.';
  return envoi(b, 'bienvenue', `Nos petits prix, à moins de ${max}`, 'Pour offrir, ou pour vous faire plaisir.', [
    photo('petits', lien), ligne(surtitre(`Moins de ${max}`) + titre('Les petits<br>plaisirs') + texte(intro), TETE),
    ligne(vitrine(P), { marge: '0 40px 14px' }), ligne(bouton('Voir les petits prix', lien), { marge: '0 40px 52px' }),
    ...(C.carteCadeau ? [ligne(sousTitre('Vous hésitez sur le modèle ?') + texte('Offrez la carte cadeau : la personne choisira elle-même.', { marge: '12px 0 22px' }) + lienTexte('Voir la carte cadeau', lienVers(C.carteCadeau)), { fond: T.fond, marge: '44px 40px 46px' })] : []), REPERES(),
  ], `${intro}\n\n${liste(P)}\n\nVoir les petits prix : ${lien}${C.carteCadeau ? `\n\nLa carte cadeau : ${lienVers(C.carteCadeau)}` : ''}`, P);
}
// 5. Jour 31 : un nouveau code, le premier ayant expiré
export function secondeChance(b) {
  const c = b.coupon; if (!c) return null;
  const lien = avecCode(c, PRINCIPAL), P = pair(b.meilleurs), mot = 'Votre code de bienvenue a expiré avant que vous ayez pu vous en servir. Nous vous en avons préparé un nouveau.';
  return envoi(b, 'bienvenue', 'Votre code a expiré, en voici un nouveau', `${c.pourcent} % sur votre première commande, jusqu’au ${jour(c.fin)} inclus.`, [
    photo('code', lien), ligne(surtitre('Seconde chance') + titre('Un nouveau<br>code pour vous') + texte(mot), { fond: T.fond, marge: '44px 40px 46px' }),
    blocCode(c, { sur: SUR, intro: `Valable jusqu’au ${jour(c.fin)} inclus. Il s’applique tout seul si vous passez par ce bouton.`, lien }),
    ...(P.length ? [ligne(sousTitre(`Les plus commandé${V.e}s<br>en ce moment`), { marge: '48px 40px 28px' }), ligne(vitrine(P, c), { marge: '0 40px 22px' })] : []), ligne(reperes(), { fond: T.fond, marge: '34px 24px 36px', classe: '' }),
  ], `${mot}\n\nCode : ${c.code}\n${regle(c)}\n\nUtiliser mon code : ${lien}\n\n${liste(P)}`, P);
}
// 6. Jour 33 : ce code arrive à sa fin. La date est donnée telle quelle, sans compte à rebours.
export function finDuCode(b) {
  const c = b.coupon; if (!c) return null;
  const lien = avecCode(c, PRINCIPAL), intro = `Votre code est valable jusqu’au ${jour(c.fin)} inclus. Après cette date, il ne fonctionnera plus.`;
  return envoi(b, 'bienvenue', `Vos ${c.pourcent} % s’arrêtent le ${jour(c.fin)}`, 'Après cette date, le code ne fonctionnera plus.', [
    blocCode(c, { sur: SUR, intro, lien }), ligne(sousTitre('Encore une question ?'), { marge: '46px 40px 4px' }), ligne(points(QUESTIONS), { marge: '10px 40px 26px', align: 'left' }), ligne(bouton('Utiliser mon code', lien), { marge: '0 40px 52px' }),
  ], `${intro}\n\nCode : ${c.code}\n${regle(c)}\n\nUtiliser mon code : ${lien}\n\n${QUESTIONS.map(([q, r]) => `${q}\n${r}`).join('\n\n')}`);
}
// 7. Jour 42 : les plus commandés du mois, dans l'ordre réel des ventes
export function preferes(b) {
  const P = pair(b.meilleurs); if (P.length < 2) return null;
  const A = choisirAvis(b.avis, 4)[3];   // un autre avis que les trois de l'email 2
  const intro = `Voici, parmi ${V.les} en stock aujourd’hui, les ${P.length === 4 ? 'quatre' : 'deux'} plus commandé${V.e}s de ces 30 derniers jours.`;
  return envoi(b, 'bienvenue', 'Les préférés du moment'.replace('préférés', `préféré${V.e}s`), `Les ${V.noms} en stock les plus commandé${V.e}s ces 30 derniers jours.`, [
    photo('preferes', PREFERES), ligne(surtitre(`Les plus commandé${V.e}s`) + titre(`Les préféré${V.e}s<br>du moment`) + texte(intro), TETE),
    ligne(grille(P.map((p, i) => ({ ...p, sous: h(prixDe(p)), avant: petit(`N°&nbsp;${i + 1}`, T.accent, 18, 4) }))), { marge: '0 40px 12px' }), ligne(bouton('Voir la boutique', PREFERES), { marge: '0 40px 52px' }),
    ...(A ? [ligne(citation(A, 24), { fond: T.fond, marge: '46px 40px 46px' })] : rappelOffres(b.remises)), REPERES(),
  ], `${intro}\n\n${P.map((p, i) => `N° ${i + 1} : ${p.titre}, ${prixDe(p)}\n  ${p.url}`).join('\n')}\n\nVoir la boutique : ${PREFERES}${A ? `\n\n${signe(A)}` : ''}`, P);
}
// 8. Jour 50 : les autres rayons
export function autrement(b) {
  const X = pair(b.parRayon?.[1], 2), Y = pair(b.parRayon?.[2], 2); if (!R2 || !R3 || X.length < 2 || Y.length < 2) return null;
  const intro = `Chez ${C.boutique.nom}, il n’y a pas que ${R1.les}. Voici, dans deux autres rayons, ce que nos clients choisissent le plus en ce moment.`, u2 = SITE + rayon(R2), u3 = SITE + rayon(R3);
  const bloc = (r, P, u, fond) => [ligne(sousTitre(h(r.nom)), { fond, marge: '44px 40px 26px' }), ligne(vitrine(P), { fond, marge: '0 40px 6px' }), ligne(lienTexte(`Voir ${r.les}`, u), { fond, marge: '0 40px 46px' })];
  return envoi(b, 'bienvenue', `Connaissez-vous ${R2.les} et ${R3.les} ?`, `${R2.nom} et ${R3.nom.toLowerCase()} : ce que nos clients choisissent le plus.`, [
    photo('autrement', u2), ligne(surtitre(`${h(R2.nom)} et ${h(R3.nom.toLowerCase())}`) + titre('À découvrir<br>aussi') + texte(intro), { marge: '46px 40px 40px' }), ...bloc(R2, X, u2, T.fond), ...bloc(R3, Y, u3, T.carte), ...rappelOffres(b.remises),
  ], `${intro}\n\n${R2.nom}\n${liste(X)}\nVoir : ${u2}\n\n${R3.nom}\n${liste(Y)}\nVoir : ${u3}`, [...X, ...Y]);
}
// 9. Jour 60 : le dernier de la série, dit simplement
export function aBientot(b) {
  const mot = 'Voilà deux mois que nous vous écrivons, et nous ne voulons pas devenir ces emails que l’on n’ouvre plus. C’est donc le dernier de cette série.', sortie = 'Vous préférez ne plus rien recevoir du tout ? C’est en un clic.';
  return envoi(b, 'bienvenue', 'On se dit à bientôt ?', 'C’est le dernier email de cette série.', [
    photo('aurevoir', BOUTIQUE), ligne(surtitre('Un dernier mot') + titre('À bientôt,<br>peut-être') + texte(mot) + espace(28) + bouton('Revoir la boutique', BOUTIQUE), { marge: '46px 40px 48px' }),
    ...(C.rayons.length > 1 ? [ligne(sousTitre('Un dernier regard ?'), { fond: T.fond, marge: '44px 40px 28px' }), ligne(univers(), { fond: T.fond, marge: '0 40px 46px' })] : []), ...rappelOffres(b.remises, T.carte),
    ligne(texte(sortie, { taille: 15 }) + `<div style="padding-top:12px">${lienTexte('Me désinscrire', b.desinscription, T.gris)}</div>`, { marge: '34px 40px 46px' }),
  ], `${mot}\n\nRevoir la boutique : ${BOUTIQUE}${offres(b.remises).length ? `\n\nEn ce moment, sans code : ${phraseOffres(b.remises)}.` : ''}\n\n${sortie}`);
}
// Jours après l'inscription. Le code des emails 5 et 6 est créé au jour 31, valable 4 jours.
export const FLOW_CONVERSION = [
  { jour: 9, nom: 'Nouveautés', email: nouveautes }, { jour: 13, nom: 'Avis clients', email: avisClients }, { jour: 18, nom: 'À plusieurs', email: ensemble },
  { jour: 24, nom: 'Petits prix', email: petitsPrix }, { jour: 31, nom: 'Nouveau code', email: secondeChance }, { jour: 33, nom: 'Fin du code', email: finDuCode },
  { jour: 42, nom: 'Les préférés', email: preferes }, { jour: 50, nom: 'Autres rayons', email: autrement }, { jour: 60, nom: 'Dernier email', email: aBientot },
];
