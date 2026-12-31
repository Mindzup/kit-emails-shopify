---
name: gerer-emails
description: Fait vivre les emails automatiques déjà installés avec ce kit - résultats, tableau de bord, activer ou arrêter une série, ajouter un email ou une série, changer un délai, un code ou un texte, comprendre pourquoi un email est parti ou non, réparer une panne, mettre à jour. À utiliser dès que la personne demande « ça marche ? », « combien ça a rapporté ? », « pourquoi untel n'a rien reçu ? », « arrête tout », « change le code », ou signale une alerte, un email en double ou un email en spam.
---

# Gérer les emails au quotidien

Commence par `node outils/kit.mjs etat`, puis `suivi`. `tableau` ouvre le tableau de bord déjà connecté.

## Urgence

Un email faux, en double, ou envoyé à la mauvaise personne : `node outils/kit.mjs arreter` d'abord, chercher ensuite. Les emails manqués ne sont pas rattrapés, c'est sans danger.

## Lire les résultats

- Une commande est attribuée à la dernière série reçue avant l'achat. Une partie de ces clients aurait acheté de toute façon : dis-le, ne gonfle pas.
- Sous une centaine d'envois par email, les pourcentages ne veulent pas dire grand-chose. Attends avant de conclure.
- Le taux d'ouverture n'est pas mesuré : Apple Mail le fausse, et le suivre demande un pistage.
- Seuils : plus de 4 % de rebonds ou plus d'une plainte pour 1 000 emails, on ralentit et on cherche la cause.

## « Pourquoi n'a-t-il rien reçu ? »

`suivi` donne les motifs du dernier passage, et `programme/src/regles.mjs` contient toutes les règles. Causes les plus fréquentes : pas abonné, a commandé entre-temps, un autre email il y a moins de 20 heures, trop tard, produit épuisé, colis pas encore livré.

## Modifier

| Demande | Où |
|---|---|
| Activer, simuler, arrêter une série | `flow <nom> reel --accord`, `simulation`, `arret` |
| Pourcentage, préfixe, série sans code | `reduction` dans `boutique/config.mjs` |
| Délais de livraison, frais, retours | `faits`, dès que le site change : ce sont des promesses |
| Jours et heures d'envoi | `HEURES`, `BIENVENUE`, `CONVERSION`, `ACHAT` dans `programme/src/regles.mjs`, **et** les jours affichés dans le fichier d'email correspondant |
| **Ajouter un email ou une série** | `references/ajouter.md` |
| Textes, couleurs, photos, nouveau style | skill `designer-emails` |
| Fenêtre du site | `docs/fenetre.md` |

Ensuite : `controle`, `npm test`, `apercu` si l'email change d'aspect, puis `deployer`. Une modification de texte visible par les clients se montre avant d'être mise en ligne.

Une série passée en réel ne concerne que les nouveaux départs : personne ne reçoit de rattrapage. Passer de `reel` à `arret` puis à `reel` repart donc de zéro pour les nouvelles personnes.

## Réparer

`docs/depannage.md` associe chaque message à sa cause. Ne montre pas la trace technique à la personne : dis ce qui ne marche pas, l'effet pour ses clients, et ce qu'elle doit faire s'il y a quelque chose à faire.

## Mettre à jour le kit

Le dossier est un clone git. Copie d'abord `boutique/` ailleurs (réglages, style et directions), puis `git stash`, `git pull`, `git stash pop`. En cas de conflit, les réglages de la boutique gagnent dans `boutique/config.mjs`. Puis `npm install`, `npm test`, `controle`, `apercu`, `deployer`.

## Entretien

Une fois par mois : alertes du tableau, quota Resend, faits toujours vrais, photos de saison à retirer. Garder le dossier et `.secrets/` en lieu sûr : sans eux, il faut refaire l'installation.
