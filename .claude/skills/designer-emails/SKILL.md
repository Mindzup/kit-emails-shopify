---
name: designer-emails
description: Dessine des emails de niveau professionnel pour la boutique - propose deux ou trois directions vraiment différentes, puis habille les 19 emails, la fenêtre d'inscription et les pages du kit avec celle qui est choisie. À utiliser dès que la personne parle de design, de style, de couleurs, de logo, de photos, trouve les emails basiques, moches, froids ou « faits par une IA », veut « plus pro », « plus beau », « plus moderne », « comme mon site », demande d'autres propositions, ou veut changer un texte d'email.
---

# Designer les emails

Un bon email de marque se reconnaît sans lire l'expéditeur. Le kit s'occupe de ce qui ne se voit pas (produits, codes, désinscription, règles d'envoi). Le dessin, lui, est entièrement à toi : chaque bloc peut être redessiné sans risque pour le reste.

Le piège est le résultat moyen : tout centré, un gris, une couleur d'accent, un gros bouton. Il est correct et personne ne s'en souvient. Prends un parti et tiens-le jusqu'au bout.

## 1. Regarder la marque

Ouvre l'accueil, une fiche produit et la page « à propos ». Relève :

- les couleurs réelles (le CSS du thème donne les valeurs exactes), la nature des titres, les angles des boutons, la place du vide ;
- le ton : comment la boutique parle-t-elle à ses clients ?
- ce que ce site a et qu'aucun concurrent n'a : une couleur, une matière, une façon de photographier, un mot. C'est cela qu'il faut amplifier.
- la qualité des photos, honnêtement. Elle décide de la suite.

Une seule question à la personne, si elle n'y a pas déjà répondu : « Y a-t-il une marque dont vous aimez les emails ou le site ? » On s'en inspire pour l'esprit, on ne la copie pas.

## 2. Voir ce que le kit sait faire

`node outils/kit.mjs directions --styles` montre les sept styles fournis, avec les produits de la boutique dès que les clés Shopify sont là. Leurs couleurs sont des exemples.

| Style | L'esprit | Quand |
|---|---|---|
| `magazine` | page de revue, titres à empattements, photo sous le titre | une marque qui a des choses à raconter |
| `affiche` | une couleur partout, titres énormes | une couleur à soi, ou pas de bonnes photos |
| `epure` | colonne étroite, petits titres, boutons au trait | produits chers ou très dessinés |
| `lettre` | un message écrit, presque sans décor | on connaît la personne derrière la marque |
| `lookbook` | fond sombre, photos géantes | photos superbes, sinon jamais |
| `complice` | blocs de couleur, contours épais | humour, enfants, animaux, gourmandises |
| `classique` | centré, calme, un grand bloc pour le code | base neutre à personnaliser par `config.design` |

## 3. Dessiner deux ou trois directions

Écris-les dans `boutique/directions/a-….mjs`, `b-….mjs`, `c-….mjs`. `references/briques.md` explique le format et donne un exemple : lis-le avant d'écrire la première.

Elles doivent donner un vrai choix. Trois fois la même page en changeant la couleur n'est pas un choix :

- **A, la fidèle** : le site, transposé en email.
- **B, l'audacieuse** : ce que la marque a de plus singulier, poussé à fond.
- **C, l'autre chemin** : une composition différente, qui répond à une autre envie (plus intime, plus calme, plus visuelle).

Pars du style le plus proche et transforme-le : les couleurs et polices de la marque d'abord, puis deux ou trois blocs qui font sa signature (l'en-tête, le bloc du code, la grille de produits). Une direction qui garde toutes les briques d'un style fourni n'est pas finie.

Pour chacune, décide avant d'écrire, et résume-le dans `idee` :

1. **La place de la couleur.** Retenue (neutres et une touche), engagée (un tiers à deux tiers de la surface) ou totale (la couleur est la surface). Choisis d'abord cela, la teinte ensuite.
2. **La voix des titres** : police, taille, graisse. L'écart avec le texte doit être franc.
3. **Le geste** : la chose dont on se souviendra. Un seul.

Ajoute à chaque direction **sa voix** : avec `textes`, réécris au moins les titres et la première phrase des emails comparés, comme la boutique parlerait. Une marque drôle avec des phrases de service client reste anonyme. Mêmes règles que le reste : rien d'inventé, pas de fausse urgence.

`references/gout.md` donne les repères de composition et les réflexes à éviter. Lis-le aussi avant de dessiner.

## 4. Comparer, corriger, montrer

1. `node outils/kit.mjs directions` compose cinq emails dans chaque direction et signale les défauts (textes illisibles, blocs que Gmail ignore, boutons trop petits). Corrige tout avant de montrer.
2. Regarde toi-même, avec des captures si tu peux (`directions --html` écrit chaque email dans `apercu/directions/`), à 390 px **et** à 640 px, puis à 320 px pour vérifier que rien ne déborde. Sans les clés Shopify, les produits sont des cases « Votre produit » : dis-le à la personne. C'est là que se voient les vrais problèmes : photo mal coupée, titre sur quatre lignes, deux blocs collés, vide trop grand.
3. Montre la page à la personne. Une phrase par direction, ton avis argumenté, puis : « Laquelle vous ressemble le plus, et qu'est-ce qui vous gêne dedans ? » Mélanger deux directions est une bonne réponse.

Si tu ne peux pas regarder le rendu, dis-le et demande à la personne une capture de ce qu'elle voit.

## 5. Habiller tout le reste

1. `node outils/kit.mjs directions choisir <nom>`. Les 19 emails, la fenêtre d'inscription et la page de désinscription suivent.
2. Photos et logo dans `boutique/config.mjs` (ci-dessous).
3. `controle`, puis `apercu` : regarde les 19 emails, pas seulement les cinq de la comparaison.
4. Si le kit est déjà en ligne : `deployer`, après l'accord de la personne. Ses clients verront le changement.

## Quand elle dit…

| Elle dit | Le plus souvent | Faire |
|---|---|---|
| « c'est basique » | parti trop timide | plus de couleur, titres plus grands, un vrai geste ; pas des décorations en plus |
| « ça fait IA » | palette attendue, photos banales ou phrases creuses | trouver lequel des trois, ne corriger que celui-là |
| « trop chargé » | plusieurs éléments crient ensemble | en garder un, baisser les autres |
| « trop froid » | pas de photo portée, ton de service client | photo en situation, phrases plus simples |
| « ça ne me ressemble pas » | mauvaise direction | revenir à l'étape 3 plutôt que retoucher |

## Photos et logo

Les photos font la moitié du résultat.

- Prends celles **de la boutique**, larges, avec un seul sujet : bannières, images de rayon, produits en situation. `boutique/diagnostic.json` donne celles des rayons. Regarde chaque image : pas de texte incrusté, pas de promo périmée, rien d'important au bord.
- Une photo différente aux emails qui comptent : `accueil`, `code`, `merci`, `preferes`. Pour les rayons, une photo à chacun ou à aucun.
- Pas de bonne photo ? N'en mets pas, et choisis une direction qui vit sans (`affiche`, `lettre`). Jamais d'image de banque ni d'image fabriquée qui montrerait un produit que la boutique ne vend pas.
- `alt` décrit l'image en quelques mots : beaucoup de messageries bloquent les images à l'ouverture.
- `logo` : `{ url, largeur }`, sur un fond opaque de la même couleur que l'en-tête, car Gmail inverse les fonds en mode sombre. Un logo peu lisible à 180 px est moins bon que le nom écrit : laisse `null`.

## Les textes

Les phrases sont dans `emails/paniers.mjs`, `bienvenue.mjs`, `conversion.mjs` et `achat.mjs`. Règle d'abord `mots`, `rayons`, `conseils` et `idees`, cela change déjà beaucoup. Pour quelques phrases, le champ `textes` de la direction suffit : il change le dessin, le texte brut et l'objet d'un coup, et survit aux mises à jour du kit. Pour changer tout le ton (tutoiement, langue), modifie les phrases elles-mêmes, dans **tous** les emails, version HTML et version texte.

Une marque forte se reconnaît d'abord à sa voix. Écris comme la boutique parle : court, concret, une idée et un bouton principal par email, l'objet en 60 signes au plus. Évite le superlatif, les emojis en série et les tirets longs. Pas d'urgence inventée : voir `docs/regles.md`. Montre chaque phrase changée avant la mise en ligne.
