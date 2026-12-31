# Écrire une direction

Une direction est un fichier de `boutique/directions/` qui part d'un style fourni et redessine ce qu'il faut. Les emails appellent toujours les mêmes briques : en redessiner une la change partout.

```js
// boutique/directions/b-argile.mjs
import base from '../../emails/styles/magazine.mjs';
export default {
  nom: 'Argile',
  idee: 'La couleur du four partout, et le prix écrit comme sur une étiquette d’atelier.',
  design: { ...base.design, couleurs: { ...base.design.couleurs, carte: '#F3E3D6', fond: '#EAD2BF', nuit: '#7A2E17', accent: '#8A3315' }, titre: { graisse: 400, espace: '-1px', taille: 52 } },
  // La voix : phrases exactes du kit, remplacées partout (dessin, texte brut, objet). <br> compris quand le titre en contient un.
  textes: { 'Votre panier<br>vous attend': 'On a gardé<br>votre panier' },
  briques: (K) => {
    const { T, h } = K, B = base.briques(K);
    return { ...B,
      surtitre: (t, couleur = T.accent) => `<div style="font-family:${T.polices.texte};font-size:15px;line-height:1.4;color:${couleur};padding-bottom:10px">${t}</div>`,
    };
  },
};
```

Pour partir de la composition classique : pas d'import, `design: { theme: 'galerie', … }`, et seulement les briques redessinées. Lis le fichier du style dont tu pars (`emails/styles/`), et `emails/socle.mjs` pour les briques de base : ce sont les meilleurs modèles.

## `design`

| Clé | Contenu |
|---|---|
| `theme` | base des valeurs manquantes : `galerie`, `net`, `doux`, `vif` |
| `align` | `'left'` ou `'center'` |
| `couleurs` | `encre` titres · `gris` texte · `fond` bandes douces · `page` autour de l'email sur un ordinateur (sinon `fond`) · `carte` fond de l'email · `trait` · `accent` surtitres et étoiles · `bouton`, `surBouton` · pour le grand bloc et le pied : `nuit` le fond, `surNuit` texte fort, `grisNuit` texte, `petitNuit` mentions, `traitNuit`, `accentNuit` |
| `polices` | `titre`, `texte` |
| `titre`, `geant`, `arrondi` | `graisse`, `espace`, `casse`, `taille` · `graisse`, `espace` · `bouton`, `image` (px) |

Remplis toutes les couleurs, sinon il reste des teintes du thème de départ. Écris-les en `#RRGGBB`. Une direction passe avant `config.design` ; seul `design.logo` se règle dans la config.

## Les briques

Garde les mêmes paramètres et renvoie du HTML. Le texte reçu est déjà protégé, sauf celui marqué ⚠ : passe-le dans `h()`.

| Brique | Reçoit | Rend |
|---|---|---|
| `entete()` | | une ou plusieurs lignes `<tr>` avec `logo() ?? h(C.boutique.nom)` |
| `photo(cle, url)` | nom de la photo, lien ⚠ | une ligne `<tr>`, ou `''` si `trouverPhoto(cle)` est vide |
| `ligne(contenu, { fond, marge, classe, align })` | HTML ; `marge` en syntaxe CSS | une ligne `<tr><td>` |
| `titre(t, { taille, couleur, marge })` | | le `<h1>` |
| `sousTitre(t, couleur)`, `surtitre(t, couleur)`, `petit(t, couleur, taille, bas)`, `texte(t, { couleur, taille, marge })` | | un bloc |
| `bouton(t, url, { fond, encre })`, `boutonNuit(t, url)`, `lienTexte(t, url, couleur)` | texte et lien ⚠ | bouton, bouton sur `nuit`, lien |
| `grille(L)` | `[{ titre ⚠, url ⚠, image ⚠, sous, avant }]`, 1, 2 ou 4 produits (jusqu'à plusieurs dans un panier) | les produits |
| `legende(haut ⚠, bas)` | | titre et prix sous un produit |
| `colonnes(R)` | `[[chiffre, explication]]`, 2 ou 3 | les repères livraison et retours |
| `points(L)` | `[[titre ⚠, texte ⚠]]` | questions et conseils |
| `univers(lien)` | fonction page → adresse | les rayons (`C.rayons`) |
| `geant(t, { taille, couleur })` | `t` : « −10 % », mais aussi « 4,8 / 5 » dans l'email des avis | un très grand chiffre, lisible dans les deux cas |
| `cadreCode(c, encre, trait)` | | le code |
| `blocCode(c, { sur, intro, lien, action, mention })` | `c.code` absent : promo automatique, rien à saisir | la ligne complète du code |
| `pied({ raison ⚠, desinscription ⚠ })` | | dernière ligne, avec `liensPied(desinscription, couleur)` |
| `ordre(lignes)` | les lignes de l'email | les mêmes, réordonnées. La photo de tête commence par `<!--photo-->` |
| `css()` | | des règles `@media` ajoutées à la feuille |

`K` donne aussi `C` (réglages), `T` (design), `V` (le mot de la boutique, accordé), `SITE`, `h`, `euros`, `vignette(url, largeur, '&height=…&crop=center')`, `espace(n)`, `regle(c)` (la mention légale du code) et `base` (les briques d'origine, pour les reprendre en les modifiant).

Ce qui ne se retire pas : le lien de désinscription, la date de fin et `mention` dans `blocCode`, `sous` et `avant` dans la grille (prix, options, rang). `controle` compare l'email dessiné à sa version texte : un code, une date, un prix ou une réponse qui disparaît est refusé.

## Ce que les messageries acceptent

- Des tableaux `role="presentation"` et des styles écrits dans les balises. Pas de `flex`, `grid`, `position`, `transform`, image de fond, dégradé, ombre, `opacity`, marge négative, `calc()`.
- Une case colorée porte `bgcolor` **et** `background`, sinon Outlook la laisse blanche.
- Un tableau aligné à gauche : pas d'attribut `align`. `align="left"` le fait flotter et le texte suivant se colle à côté.
- Un bouton est une case colorée avec un lien en `display:inline-block`, d'au moins 44 px de haut.
- Une image porte `width`, `alt`, `display:block`. Passe par `vignette()` : elle sert l'image depuis le site de la boutique, ce que les filtres antispam préfèrent.
- 600 px de large au plus. Chaque ligne en `classe: 'cote'` réduit ses marges sur téléphone.
- Sur téléphone, les tailles se corrigent dans `css()` avec une classe et `!important` (`.titre`, `.geant`, `.duo` et `.chiffre` existent déjà). Vérifie à 320 px : un grand pourcentage déborde vite, et le contrôle ne mesure que la largeur sur ordinateur. Prévois un second palier sous 375 px.
- Certaines messageries ignorent `@media` et `border-radius` : l'email doit rester bon sans eux.
- L'email entier pèse moins de 100 ko, sinon Gmail le coupe.
