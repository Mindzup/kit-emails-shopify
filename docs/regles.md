# Règles à respecter

Repères pour la France et l'Union européenne, pas un avis juridique. En cas de doute, ou pour vendre ailleurs, la personne se renseigne auprès d'un professionnel.

## À qui on écrit

| Série | Destinataires |
|---|---|
| Paiement abandonné, Bienvenue, Conversion | seulement les personnes marquées « abonnées » aux emails dans Shopify |
| Après l'achat | les abonnés **et** les clients qui n'ont rien dit, jamais ceux qui se sont désinscrits |

« Après l'achat » s'appuie sur l'exception du client existant (en France, article L.34-5 du code des postes et des communications électroniques) : on peut écrire à un client pour des produits semblables à ceux qu'il a achetés, s'il a pu s'y opposer simplement lors de la commande et peut le faire dans chaque email. Expliquer ce choix à la personne. Si elle préfère n'écrire qu'aux abonnés, ou si elle vend dans un pays où cette exception n'existe pas : ajouter `'NOT_SUBSCRIBED'` à la liste `REFUS` dans `programme/src/regles.mjs`, puis `deployer`.

La politique de confidentialité du site doit parler de ces emails et citer les prestataires (Resend pour l'envoi, Cloudflare pour l'hébergement).

La case « recevoir des offres » de la page de paiement ne doit pas être cochée d'avance : l'accord doit être un geste (Shopify › Paramètres › Paiement).

## Se désinscrire

Lien dans chaque email, une confirmation, effet immédiat, fiche client Shopify mise à jour. Une plainte pour spam désabonne aussi la personne. Ne jamais retirer ce lien, ni réimporter des désinscrits.

**En quittant un ancien outil**, vérifier avant tout envoi réel que ses désinscrits le sont aussi dans Shopify.

## Ce qu'on écrit

- Un code a une vraie date de fin, et s'arrête vraiment à cette date. Pas de compte à rebours, de « dernière chance » ni de stock limité inventé.
- Des avis réels, au mot près, avec leur source. Le kit prend ceux de Judge.me marqués « achat vérifié », et indique la note moyenne de tous les avis.
- Les faits (délai, frais, retours) tels qu'ils figurent dans les politiques du site. Un produit exclu du retour ne reçoit pas de promesse de retour (`produitsExclus`).
- Pas de promesse de santé, d'« hypoallergénique », de « naturel », d'« artisanal » ou de « fabriqué en France » sans preuve. Ajouter les mots sensibles du métier dans `interdits`.

## Combien

Un email toutes les 20 heures au plus par personne, toutes séries confondues. Une commande arrête les relances. Un panier abandonné passe avant le reste.

## Les données

Les adresses des clients restent dans Shopify et Resend. Le tableau de bord les masque. La base ne garde que l'identifiant du client, l'historique des envois et une copie des emails pendant 90 jours, dans l'Union européenne si le fuseau de la boutique est en Europe.
