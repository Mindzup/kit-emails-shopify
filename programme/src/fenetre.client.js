// Fenêtre d'inscription du site : une réduction contre une inscription aux emails. Servie par le programme à /fenetre.js (le thème ne contient qu'une ligne qui la charge).
// Après une modification : node outils/kit.mjs deployer. Les réglages (mode, couleurs, pourcentage…) sont injectés par le programme à la ligne « const C » : ils viennent de boutique/config.mjs.
(() => {
  'use strict';
  const C = __CONFIG__;
  if (window.__kitFenetre || window.Shopify?.designMode) return; window.__kitFenetre = true;
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const q = new URLSearchParams(location.search), force = q.get('fenetre') === 'essai';
  if (force) { ecrire('kit_essai', 1); ecrire('kit_fenetre', {}); }
  if (q.get('fenetre') === 'fin') ecrire('kit_essai', 0);
  if (C.mode !== 'active' && !(C.mode === 'essai' && lire('kit_essai') === 1)) return;
  if (/^\/(checkouts?|account|policies|tools|\d+\/checkouts)/.test(location.pathname)) return;
  if (window.__st?.cid) return;   // client connecté à son compte
  const J = 864e5, etat = lire('kit_fenetre') ?? {}, noter = (o) => ecrire('kit_fenetre', Object.assign(etat, o));
  const codeValable = () => Boolean(etat.code) && Date.parse(etat.fin) > Date.now();
  if (etat.inscrit && !codeValable()) return;   // déjà inscrit, plus rien à montrer

  const S = C.style, rond = Math.min(S.rond, 26), cote = C.coin === 'droite' ? 'right' : 'left';
  const el = (t, a = {}, ...e) => { const n = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k.startsWith('on')) n[k] = v; else n.setAttribute(k, v === true ? '' : v); } n.append(...e.flat().filter((x) => x != null)); return n; };
  const hote = el('div', { id: 'kit-fenetre' }), racine = hote.attachShadow({ mode: 'open' });
  racine.append(el('style', {}, `
:host{all:initial}
*{box-sizing:border-box;margin:0;padding:0}
.voile,.onglet{font-family:${S.corps};color:${S.encre};-webkit-font-smoothing:antialiased}
.voile{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:24px;opacity:0;transition:opacity .22s ease}
.voile.la{opacity:1}
.boite{position:relative;background:${S.carte};width:min(780px,100%);max-height:calc(100vh - 48px);display:grid;grid-template-columns:320px 1fr;box-shadow:0 30px 80px rgba(0,0,0,.3);border-radius:${Math.min(S.rond, 16)}px;transform:translateY(14px);transition:transform .26s cubic-bezier(.2,.7,.2,1);overflow:auto}
.voile.la .boite{transform:none}
.sansphoto{width:min(460px,100%);grid-template-columns:1fr}.sansphoto .photo{display:none}
.photo{background:${S.fond} center/cover no-repeat;min-height:440px}
.contenu{padding:52px 44px 40px;display:flex;flex-direction:column;justify-content:center}
.sur{font-size:14px;font-weight:600;color:${S.gris};margin-bottom:12px}
h2{font-family:${S.titre};font-weight:${S.graisse};text-transform:${S.casse};font-size:56px;line-height:1.05;letter-spacing:-.01em;margin-bottom:14px}
h2.dit{font-size:36px;line-height:1.12}
h2 small{display:block;font-size:23px;line-height:1.25;letter-spacing:0;margin-top:8px}
p{font-size:16px;line-height:1.55;color:${S.gris}}
form{margin-top:24px;display:grid;gap:10px}
label{font-size:14px;color:${S.gris}}
input[type=email]{width:100%;height:52px;border:1px solid ${S.gris};border-radius:${rond}px;padding:0 16px;font:inherit;font-size:16px;color:${S.encre};background:${S.carte}}
input::placeholder{color:${S.gris};opacity:1}
input[type=email]:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid ${S.encre};outline-offset:2px}
.piege{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.go{height:54px;border:0;border-radius:${rond}px;background:${S.bouton};color:${S.surBouton};font:inherit;font-size:16px;font-weight:600;cursor:pointer}
.go:hover{opacity:.88}.go[disabled]{opacity:.6;cursor:default}
.alerte{font-size:14px;color:${S.alerte};min-height:0}
.petit{font-size:12.5px;line-height:1.5;color:${S.gris};margin-top:16px}
.petit a{color:inherit;text-decoration:underline}
.non{margin-top:14px;align-self:flex-start;border:0;background:none;font:inherit;font-size:14px;color:${S.gris};text-decoration:underline;cursor:pointer;padding:6px 0;min-height:44px}
.fermer{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;background:none;cursor:pointer;display:grid;place-items:center;color:${S.encre};z-index:1}
.fermer svg{width:16px;height:16px}
.code{margin:22px 0 8px;border:1px solid ${S.encre};border-radius:${rond}px;padding:18px 16px;text-align:center;font-size:22px;font-weight:500;letter-spacing:.14em;user-select:all;overflow-wrap:anywhere}
.suite{margin-top:18px;display:grid;gap:10px}
.clair{height:50px;border:1px solid ${S.encre};border-radius:${rond}px;background:${S.carte};color:${S.encre};font:inherit;font-size:15px;cursor:pointer}
.onglet{position:fixed;${cote}:16px;bottom:16px;z-index:2147482000;height:38px;padding:0 11px 0 13px;border:0;border-radius:${rond}px;background:${S.nuit};color:${S.surNuit};display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.2)}
.onglet::after{content:"";position:absolute;inset:-4px}
.cadeau{width:17px;height:17px;color:${S.accent};transform-origin:50% 90%;animation:coucou 9s ease-in-out 4s infinite}
@keyframes coucou{0%,90%,100%{transform:none}93%{transform:rotate(-12deg)}96%{transform:rotate(9deg)}98%{transform:rotate(-4deg)}}
[hidden]{display:none!important}
@media(max-width:760px){
 .voile{align-items:flex-end;padding:0}
 .boite{grid-template-columns:1fr;width:100%;max-height:88vh;border-radius:16px 16px 0 0;transform:translateY(40px)}
 .photo{display:none}
 .contenu{padding:44px 22px calc(22px + env(safe-area-inset-bottom))}
 h2{font-size:46px}h2.dit{font-size:30px}h2 small{font-size:20px}
 .onglet{${cote}:12px;bottom:12px}
}
@media(prefers-reduced-motion:reduce){.voile,.boite,.onglet,.cadeau{transition:none;animation:none}}
`));
  const dessin = (t, a = {}, ...e) => { const n = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); n.append(...e); return n; };
  const croix = () => dessin('svg', { viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'aria-hidden': 'true' }, dessin('path', { d: 'M2 2l10 10M12 2 2 12' }));
  const cadeau = () => dessin('svg', { class: 'cadeau', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    dessin('path', { d: 'M4.5 11.5V20.5H19.5V11.5M3 7.5H21V11.5H3ZM12 7.5V20.5M12 7.5C10.8 4.6 9.3 3 7.8 3 6.6 3 5.8 3.9 5.8 5 5.8 6.4 7 7.5 8.6 7.5M12 7.5C13.2 4.6 14.7 3 16.2 3 17.4 3 18.2 3.9 18.2 5 18.2 6.4 17 7.5 15.4 7.5' }));
  const jour = (d) => new Intl.DateTimeFormat(C.langue, { day: 'numeric', month: 'long', timeZone: C.fuseau }).format(new Date(d)).replace(/^1(?=\s)/, '1er');
  const contenu = el('div', { class: 'contenu' }), boite = el('div', { class: C.photo ? 'boite' : 'boite sansphoto', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'kit-t', tabindex: '-1' },
    el('button', { class: 'fermer', type: 'button', 'aria-label': 'Fermer', onclick: () => fermer() }, croix()), el('div', { class: 'photo' }), contenu);
  const voile = el('div', { class: 'voile', hidden: true, onclick: (e) => { if (e.target === voile) fermer(); } }, boite);
  const onglet = el('button', { class: 'onglet', type: 'button', hidden: true, onclick: () => ouvrir(false) }, el('span', {}, `−${C.pourcent}%`), cadeau());
  racine.append(voile, onglet);
  let avant = null;

  function formulaire() {
    const champ = el('input', { type: 'email', id: 'kit-e', name: 'email', autocomplete: 'email', inputmode: 'email', required: true, placeholder: 'votre@email.fr', 'aria-describedby': 'kit-a' });
    const piege = el('input', { class: 'piege', type: 'text', name: 'site', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
    const alerte = el('p', { class: 'alerte', id: 'kit-a', role: 'alert' }), bouton = el('button', { class: 'go', type: 'submit' }, `Recevoir mes ${C.pourcent} %`);
    const form = el('form', { novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); const email = champ.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email)) { alerte.textContent = 'Cette adresse email ne semble pas complète.'; champ.focus(); return; }
      bouton.disabled = true; bouton.textContent = 'Un instant…'; alerte.textContent = '';
      try {
        const r = await fetch(C.api + '/inscription', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ email, site: piege.value, page: location.pathname }) }), d = await r.json().catch(() => ({}));
        if (r.ok && d.etat) return resultat(d);
        alerte.textContent = r.status === 400 ? 'Cette adresse email ne semble pas valide.' : r.status === 429 ? 'Trop d’essais pour aujourd’hui. Réessayez demain.' : 'Un souci technique de notre côté. Réessayez dans un instant.';
      } catch { alerte.textContent = 'Connexion interrompue. Réessayez dans un instant.'; }
      bouton.disabled = false; bouton.textContent = `Recevoir mes ${C.pourcent} %`;
    } }, el('label', { for: 'kit-e' }, 'Votre adresse email'), champ, piege, alerte, bouton);
    contenu.replaceChildren(el('h2', { id: 'kit-t' }, `−${C.pourcent} %`, el('small', {}, 'sur votre première commande')),
      el('p', {}, 'Recevez votre code.'), form,
      // Texte d'accord : toute modification change la version TEXTE dans worker.mjs (preuve de ce que la personne a lu).
      el('p', { class: 'petit' }, 'En vous inscrivant, vous acceptez de recevoir nos offres par email (désinscription en un clic). Code valable 7 jours, non cumulable. ', el('a', { href: C.confidentialite, target: '_blank', rel: 'noopener' }, 'Confidentialité'), '.'),
      el('button', { class: 'non', type: 'button', onclick: () => fermer() }, 'Non merci'));
    return champ;
  }
  async function resultat(d) {
    if (d.etat === 'code') {
      noter({ inscrit: Date.now(), code: d.code, fin: d.fin, note: String(d.note ?? '') });
      let applique = false; try { applique = (await fetch('/discount/' + encodeURIComponent(d.code) + '?redirect=/cart.js', { credentials: 'same-origin' })).ok; } catch {}
      noter({ applique }); return montrerCode(true);
    }
    noter({ inscrit: Date.now() });
    contenu.replaceChildren(el('div', { class: 'sur' }, C.nom), el('h2', { id: 'kit-t', class: 'dit' }, d.etat === 'deja' ? 'Vous êtes déjà parmi nous' : 'C’est noté'),
      el('p', {}, d.etat === 'deja' ? 'Cette adresse est déjà inscrite à nos emails. Le code de bienvenue est réservé à la première inscription.' : 'Merci pour votre inscription. Votre code arrive par email dans quelques minutes.'),
      el('div', { class: 'suite' }, el('button', { class: 'go', type: 'button', onclick: () => fermer() }, 'Continuer mes achats')));
  }
  function montrerCode(neuf) {
    const copier = el('button', { class: 'clair', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(etat.code); copier.textContent = 'Code copié'; } catch { copier.textContent = 'Sélectionnez le code pour le copier'; } } }, 'Copier le code');
    contenu.replaceChildren(el('div', { class: 'sur' }, neuf ? 'Merci pour votre inscription' : 'Votre réduction de bienvenue'), el('h2', { id: 'kit-t', class: 'dit' }, 'Voici votre code'), el('div', { class: 'code' }, etat.code),
      el('p', {}, `${etat.applique ? 'Il est déjà appliqué à votre panier : la réduction s’affichera au paiement. ' : `Saisissez-le au paiement pour obtenir ${C.pourcent} % de réduction. `}Valable jusqu’au ${jour(etat.fin)} inclus, sur votre première commande.`),
      el('p', { class: 'petit' }, `${neuf ? 'Nous vous l’envoyons aussi par email. ' : ''}Une seule utilisation, hors frais de livraison. ${etat.note || 'Non cumulable avec d’autres réductions.'}`),
      el('div', { class: 'suite' }, el('button', { class: 'go', type: 'button', onclick: () => fermer() }, 'Continuer mes achats'), copier));
  }

  function ouvrir(auto) {
    if (!voile.hidden) return;
    avant = document.activeElement; onglet.hidden = true;
    const champ = codeValable() ? (montrerCode(false), null) : formulaire();
    voile.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => voile.classList.add('la')));
    (champ && matchMedia('(min-width:761px)').matches ? champ : boite).focus({ preventScroll: true });
    if (auto) fetch(C.api + '/fenetre/vue', { method: 'POST', keepalive: true }).catch(() => {});
  }
  function fermer() {
    if (voile.hidden) return;
    voile.classList.remove('la'); setTimeout(() => { voile.hidden = true; }, 240);
    if (!etat.inscrit) noter({ ferme: Date.now() });
    if (!etat.inscrit || codeValable()) montrerOnglet();
    try { avant?.focus?.({ preventScroll: true }); } catch {}
  }
  function montrerOnglet() { onglet.setAttribute('aria-label', codeValable() ? `Mon code −${C.pourcent} % : l’afficher` : `−${C.pourcent} % de bienvenue : voir l’offre`); onglet.hidden = false; }
  hote.addEventListener('keydown', (e) => {
    if (voile.hidden) return;
    if (e.key === 'Escape') return fermer();
    if (e.key !== 'Tab') return;
    const f = [...boite.querySelectorAll('button,input:not(.piege),a[href]')].filter((x) => !x.disabled && x.offsetParent !== null), i = f.indexOf(racine.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });

  // Un autre élément occupe déjà l'écran (bandeau cookies, panier, menu, recherche) : on attend qu'il soit parti.
  const dessous = (x, y) => { let e = document.elementFromPoint(x, y); for (let i = 0; e?.shadowRoot && i < 5; i++) { const d = e.shadowRoot.elementFromPoint(x, y); if (!d || d === e) break; e = d; } return e; };   // entre aussi dans les bandeaux isolés (shadow DOM)
  const fixe = (x, y) => { for (let e = dessous(x, y); e && e !== document.body && e !== document.documentElement; e = e.parentElement ?? e.getRootNode().host) { if (e === hote) return false; if (getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height > 120) return true; } return false; };
  const occupe = () => Boolean(document.querySelector('dialog[open]')) || fixe(innerWidth / 2, innerHeight - 40) || fixe(innerWidth / 2, innerHeight / 2) || fixe(innerWidth - 40, innerHeight / 2) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');

  const demarrer = () => {
    document.body.append(hote); if (C.photo) boite.querySelector('.photo').style.backgroundImage = `url("${encodeURI(decodeURI(C.photo))}${C.photo.includes('?') ? '&' : '?'}width=640&height=880&crop=center")`;
    if (force) return setTimeout(() => ouvrir(true), 1500);
    if (codeValable() || (etat.ferme && Date.now() - etat.ferme < 7 * J)) return montrerOnglet();
    // Le temps compte sur tout le site, pas page par page, et seulement quand l'onglet est à l'écran.
    let t = 0; try { t = Number(sessionStorage.getItem('kit_t')) || 0; } catch {}
    const i = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      t++; try { sessionStorage.setItem('kit_t', t); } catch {}
      if (t >= C.delai && !occupe()) { clearInterval(i); ouvrir(true); }
    }, 1000);
  };
  document.body ? demarrer() : addEventListener('DOMContentLoaded', demarrer);
})();
