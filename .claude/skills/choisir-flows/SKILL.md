---
name: choisir-flows
description: Recommande les séries d'emails automatiques (flows) à activer pour une boutique Shopify, dans quel ordre et avec quelle réduction, à partir de ses vrais chiffres. À utiliser dès que la personne demande quels emails ou quels flows mettre en place, par quoi commencer, si une série vaut le coup, combien d'emails partiront, quelle réduction offrir, ou parle de relancer ses clients, ses paniers ou ses inscrits.
---

# Choisir les séries

Recommande, ne récite pas la liste. La personne attend un avis argumenté par ses chiffres, avec un ordre.

## Partir des chiffres

`node outils/kit.mjs boutique`. Regarde surtout les paiements abandonnés **joignables**, les nouveaux abonnés **sans commande**, la part des commandes avec une date de livraison, les promos automatiques, les avis et le panier moyen.

| Série | Vaut le coup si | Sinon |
|---|---|---|
| **Paiement abandonné** (1 h, 24 h, 72 h) | presque toujours : la personne allait payer | si moins d'une personne sur quatre est joignable, le frein est le nombre d'abonnés : la garder, mais mettre Bienvenue puis la fenêtre d'inscription en premier |
| **Bienvenue** (tout de suite, 2 jours, 5 jours) | la boutique gagne des inscrits, ou va installer la fenêtre | peu d'effet sans moyen de s'inscrire |
| **Conversion** (jour 9 à 60) | une bonne part des inscrits n'achète pas, et le catalogue a de quoi remplir 9 emails | catalogue de moins de 8 produits : s'arrêter à Bienvenue |
| **Après l'achat** (1, 14, 30, 35 jours après livraison) | la plupart des commandes ont une date de livraison, et on peut acheter une deuxième fois | sans date de livraison, rien ne part |

Ordre habituel : Paiement abandonné et Bienvenue, puis Après l'achat, puis Conversion (qui a besoin de Bienvenue). La fenêtre du site vient une fois Bienvenue en réel.

## Choisir la réduction

`reduction.pourcent` et, série par série, `paniers`, `conversion`, `merci`.

- 10 % convient à la plupart des boutiques. Demande la marge avant de proposer plus.
- Une promo automatique déjà active (« 15 % dès 2 articles ») s'applique à la place du code quand elle est plus forte. Le kit le dit dans l'email.
- Livraison offerte dès un montant : vérifie avec la personne si Shopify compare ce montant avant ou après réduction. Un code peut faire repasser un panier sous le seuil, et le client paierait la livraison.
- Marge faible, ou marque qui ne fait jamais de promotion : mets les trois à `false`, les emails à code sont sautés. La série Bienvenue et la fenêtre, elles, reposent sur un code : sans réduction, ne pas les activer.
- Un même client n'a jamais deux codes en cours.

## Demande d'avis, retour en stock, abandon de navigation

- **Avis** : laisser l'outil d'avis (Judge.me…) envoyer sa demande, seule à donner un avis « vérifié ». Conseiller de la caler autour de 7 à 10 jours après la livraison, pour ne pas tomber le même jour que les emails du kit.
- **Autres séries** : le kit ne les fournit pas toutes faites, mais tu peux les construire (skill `gerer-emails`, `references/ajouter.md`). Vérifie d'abord l'intérêt dans les chiffres. L'abandon de navigation demande de suivre les visiteurs, donc un consentement aux cookies : rarement rentable pour une petite boutique.

## Présenter le choix

Court : la série conseillée en premier et pourquoi (un chiffre), les suivantes, celle à laisser de côté et pourquoi, le volume prévu et le coût. Ne promets pas de chiffre d'affaires : tu ne peux pas le savoir. Termine par une seule question : « On part là-dessus ? »
