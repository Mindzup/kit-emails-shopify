---
name: installer-emails
description: Installe de bout en bout les emails automatiques d'une boutique Shopify avec ce kit (clés Shopify, Resend et Cloudflare, réglages, domaine, mise en ligne, simulation, envoi réel). À utiliser dès que la personne dit « installe », « mets-moi ça en place », « on commence », « on en était où », donne le lien du dépôt, ou parle de quitter Klaviyo, Mailchimp ou un autre outil d'emailing, même si elle ne nomme pas le kit.
---

# Installer les emails

But : une boutique dont les emails partent, avec une personne qui a compris et validé chaque chose visible par ses clients. Compter une séance de travail, plus l'attente du domaine.

`node outils/kit.mjs etat` est ta boussole : relance-le après chaque étape et suis la prochaine étape qu'il indique. Il permet de reprendre des jours plus tard sans rien redemander.

## Avant de commencer

`npm install`, puis explique en quelques lignes : trois comptes à ouvrir, des clés à coller dans un fichier local, rien n'est envoyé avant son accord. Demande seulement :

1. son **forfait Shopify** (admin : Paramètres › Forfait). Au forfait Basic, Shopify refuse le plus souvent les adresses des clients : lis « Le forfait » dans `docs/cles.md` et préviens-la maintenant. Fais alors l'étape 1 en entier avant tout autre compte, car c'est `etat` qui tranche ;
2. l'adresse `nom.myshopify.com` (dans l'admin : Paramètres › Domaines) et l'adresse publique du site ;
3. l'adresse email d'expédition, sur le domaine de la boutique et réellement lue ;
4. si un autre outil envoie déjà des emails, y compris ceux de Shopify (Messaging, relance de paiement).

Mets les deux adresses dans `boutique/config.mjs`.

## 1. Shopify

Ouvre le fichier des clés avec `node outils/kit.mjs cles`, puis guide avec la partie Shopify de `docs/cles.md`, deux ou trois clics à la fois. L'étape « données clients protégées » est la plus souvent oubliée : sans elle, Shopify refuse les adresses. Vérifie avec `etat` : la ligne « Adresses des clients lisibles » doit être cochée. Sinon, inutile de continuer, rien ne pourrait partir.

## 2. Connaître la boutique

Avant de demander quoi que ce soit, cherche toi-même :

- `node outils/kit.mjs boutique` : chiffres, rayons, meilleures ventes, promos, avis, volume prévu (détail dans `boutique/diagnostic.json`) ;
- le site : accueil, une fiche produit, `/policies/shipping-policy`, `/policies/refund-policy`, `/policies/privacy-policy`, `/policies/legal-notice`.

Si le volume prévu dépasse 3 000 emails par mois ou 100 par jour, annonce-le maintenant : c'est un coût.

## 3. Remplir `boutique/config.mjs`

Remplis tout le fichier d'après ce que tu as lu ; chaque ligne y est expliquée. Points d'attention :

- `mots` : un mot vrai pour **tout** ce que vend la boutique, avec son genre. Une boutique qui ne vend que des lampes écrit « lampe ». Une boutique de bougies et de photophores écrit « objet », « création » ou « article », sinon elle annoncera « votre bougie » à l'acheteur d'un photophore.
- `rayons` : un à trois rayons qui vendent vraiment, le principal d'abord, distincts les uns des autres. Évite « Nouveautés » ou « Promotions ». C'est ici que vont les mots précis (`un`, `des`, `feminin`), utilisés quand on sait ce que la personne a acheté.
- `faits` : recopiés des politiques du site. Si le site se contredit, demande.
- `conseils` et `idees` : utiles et vrais pour ces produits. Un conseil qui ne vaut que pour un rayon (couper la mèche) va dans les `conseils` de ce rayon ; ceux du bas doivent valoir pour tous. Dans le doute, liste vide.
- `matiere` et `guides` : seulement si la boutique a ce métachamp et ces pages.
- `avis` : `'judgeme'` si `boutique` a trouvé des avis, sinon `null`.
- `interdits` : les mots sensibles du métier.

Montre à la personne un court récapitulatif des faits (délais, frais, retours, réduction) et fais-le confirmer : ce sont des promesses faites à ses clients. Ensuite seulement, retire la ligne `exemple: true`, puis lance `controle`.

## 4. Le design et le choix des séries

Cette étape ne demande que le site public : si la personne attend une clé ou la validation du domaine, ou si elle est impatiente de voir, fais-la en premier, avec l'aperçu en produits inventés.

Suis le skill `designer-emails` : il fait proposer deux ou trois directions dessinées pour cette boutique, et la personne choisit. Ne lui livre pas un style fourni tel quel. Puis `choisir-flows`. Termine par `node outils/kit.mjs apercu`, qui montre les 19 emails avec les vrais produits. Relis-les tous toi-même avant de les montrer : accords, produits, photos.

## 5. Resend et le domaine

`docs/cles.md`, partie Resend. Fais-le tôt, car la validation du domaine peut prendre quelques heures ; continue le reste en attendant. `node outils/kit.mjs domaine`, puis `domaine verifier`.

## 6. Cloudflare et la mise en ligne

`node outils/kit.mjs connexion`, puis `etat` : il affiche le **nom du compte Cloudflare**. Fais-le confirmer, car une session déjà ouverte sur l'ordinateur peut appartenir à quelqu'un d'autre. Annonce le coût : on commence en gratuit, et la simulation dira s'il faut l'offre à 5 $ par mois (`docs/cles.md`, « Gratuit ou 5 $ »). Ne fais pas payer d'avance. Ensuite `deployer`. Tout est en ligne, à l'arrêt. `tableau` ouvre le tableau de bord ; propose de l'ajouter à l'écran d'accueil du téléphone.

Propose un email d'essai vers son adresse : `node outils/kit.mjs essai <adresse> bienvenue 1`. C'est un envoi : elle doit l'avoir demandé et avoir donné l'adresse.

## 7. Simulation

`node outils/kit.mjs flow <nom> simulation` pour les séries choisies. Laisse passer au moins une journée, puis lis `suivi` et le tableau avec elle : qui aurait reçu quoi, et qui a été écarté et pourquoi. « Conversion » reste vide au début, puisqu'elle commence 9 jours après la bienvenue.

`suivi` compte aussi les passages terminés sur les 24 dernières heures : c'est là que tu vois si l'offre gratuite de Cloudflare suffit. Attends une journée complète avant de conclure.

## 8. Envoi réel, une série à la fois

Avant la première série, vérifie avec la personne :

- **La même série est coupée ailleurs**, sinon les clients reçoivent tout en double. Dans l'ancien outil, et **chez Shopify**, qui a sa propre relance de paiement, souvent active sans qu'on le sache : application **Messaging** › **Automatisations** › paiement abandonné, ou **Paramètres** › **Paiement** › « Paiements abandonnés » sur les boutiques plus anciennes. Même chose pour un email de bienvenue.
- **Les désinscrits de l'ancien outil** le sont aussi dans Shopify. Exporter leur liste avant de résilier : elle disparaît avec l'abonnement.
- **La case d'inscription du paiement n'est pas cochée d'avance**, et la politique de confidentialité parle de ces emails (`docs/regles.md`).
- **L'offre Cloudflare** : `suivi` annonce qu'elle suffit, sur une journée complète. S'il manque des passages, suis `docs/cles.md`, « Gratuit ou 5 $ », avant tout envoi réel. Refais ce contrôle deux ou trois jours après.
- **L'email d'essai est bien arrivé**, et quelqu'un lit l'adresse d'expédition.

Demande clairement, par exemple : « Je mets Bienvenue en envoi réel : chaque nouvel inscrit recevra ces 3 emails. D'accord ? » Après son oui : `flow bienvenue reel --accord`. Commence par une série, regarde deux ou trois jours, puis la suivante.

La fenêtre du site vient en dernier : `docs/fenetre.md`.

## 9. Pour finir

Résume en quelques lignes : ce qui est actif, ce qui est prévu, ce que ça coûte, comment tout arrêter (`arreter`), où regarder (`tableau`), et que le dossier du kit est à garder, avec son fichier de clés.
