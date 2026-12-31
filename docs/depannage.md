# Dépannage

Toujours commencer par `node outils/kit.mjs etat`, puis `suivi`. Toutes les commandes peuvent être relancées sans risque.

| Ce qu'on voit | Pourquoi | Quoi faire |
|---|---|---|
| `shop_not_permitted` | l'application et la boutique ne sont pas dans la même organisation Shopify | recréer l'application en étant connecté avec le compte propriétaire de la boutique |
| `app_not_installed` | l'application n'est pas installée | docs/cles.md, étape 5 |
| `application_cannot_be_found`, `invalid_client` | identifiant ou secret mal copié | recopier les deux valeurs, sans espace |
| `not approved to access the Customer object`, `Access denied`, ou des adresses vides | données clients non autorisées, ou forfait Shopify Basic | docs/cles.md, étape 4, puis « Le forfait » |
| « Lien de paiement refusé par Shopify » | il manque un des quatre champs (nom, email, téléphone, adresse) | rien d'urgent : le kit recompose le panier. Pour le vrai lien : docs/cles.md, étape 4 |
| Rayons introuvables | le nom de collection ne correspond pas à la fin de l'adresse `/collections/…` | corriger `rayons[].collection` dans `boutique/config.mjs` |
| Mauvais compte Cloudflare | une autre session était ouverte sur l'ordinateur | `npx wrangler logout`, puis `node outils/kit.mjs connexion` |
| Droits manquants | la version de l'application n'a pas tous les droits | nouvelle version avec tous les droits, **Release**, puis accepter la mise à jour dans l'admin Shopify |
| Resend refuse la clé | clé limitée à l'envoi | créer une clé **Full access** |
| Resend refuse le webhook ou le domaine | compte déjà utilisé pour un autre site | un compte Resend réservé à la boutique |
| `npm` annonce des failles (« high severity ») | elles viennent de `wrangler`, l'outil de Cloudflare, qui ne tourne que sur cet ordinateur | rien. Ne pas lancer `npm audit fix --force` : il installerait une vieille version incompatible |
| Les clients reçoivent deux relances | l'email automatique de Shopify, ou l'ancien outil, est encore actif | skill « installer-emails », étape 8 |
| Le domaine reste en attente | ligne DNS mal recopiée, ou propagation en cours | comparer chaque ligne avec `domaine` ; vérifier que l'hébergeur n'a pas doublé le nom du domaine |
| Plusieurs comptes Cloudflare | le choix est ambigu | mettre `CLOUDFLARE_ACCOUNT_ID=` dans le fichier des clés |
| `workers.dev` absent | sous-domaine jamais créé | ouvrir une fois **Workers & Pages** dans Cloudflare |
| 404 juste après la mise en ligne | Cloudflare se met à jour | attendre 30 secondes |
| « Il en manque » dans `suivi`, « Exceeded CPU », ou plus de passage récent | le plus souvent, l'offre gratuite de Cloudflare coupe le programme | vérifier la cause puis changer d'offre : `docs/cles.md`, « Gratuit ou 5 $ par mois » |
| Aucun email dans « Conversion » en simulation | la série commence 9 jours après la bienvenue | normal : la juger avec `apercu` |
| Aucun email « Après l'achat » | Shopify ne connaît pas la date de livraison | `boutique` donne la part des commandes avec date. Il faut un transporteur suivi par Shopify |
| « trop tard », « avant la mise en route » dans `suivi` | personnes plus anciennes que le démarrage | normal : aucun rattrapage n'est envoyé |
| Un email est « sauté » | pas assez de produits, pas d'avis, ou code désactivé | normal : jamais d'email creux |
| Les emails arrivent en « Promotions » | classement normal de Gmail | rien à faire |
| Les emails arrivent en spam | domaine récent ou DNS incomplet | dans l'ordre : `domaine verifier`, ligne `_dmarc` présente, démarrer par une seule série et laisser le volume monter, puis tester un envoi sur mail-tester.com |
| `directions` signale « illisible », « bouton de … px » ou « des messageries l'ignorent » | une brique redessinée ne passerait pas partout | corriger la direction : `.claude/skills/designer-emails/references/briques.md`, dernière partie |
| « n'est pas une brique » | nom mal écrit dans une direction | le message donne la liste des noms possibles |
| La fenêtre n'apparaît pas | cache de 5 minutes, ligne absente du thème, déjà fermée dans ce navigateur | ouvrir `?fenetre=essai` |

## Tout arrêter

`node outils/kit.mjs arreter` : plus aucun email ne part, et la fenêtre disparaît. La ligne du thème devient inactive.

## Changer d'ordinateur

Copier le dossier entier, avec `.secrets/` et `boutique/etat.json`. Sans ces deux éléments, l'outil croit que tout est à l'arrêt et le remettrait à l'arrêt au prochain `deployer`.

## Tout supprimer

Arrêter, retirer la ligne du thème, puis supprimer dans Cloudflare les deux Workers et la base D1, dans Resend le domaine et les clés, dans Shopify l'application. Ce sont des suppressions définitives : la personne les fait elle-même.
