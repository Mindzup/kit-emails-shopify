# Kit emails pour Shopify

Les emails automatiques d'une boutique Shopify, sans abonnement à un outil d'emailing. Votre IA installe tout sur **vos** comptes, dessine les emails pour **votre** marque, et vous pose les questions une par une.

![Cinq des styles fournis avec le kit](docs/images/emails.png)

## L'installer

Il faut un ordinateur, une boutique Shopify avec son propre nom de domaine, et une IA qui peut lancer des commandes sur votre ordinateur (Claude Code, Codex, Cursor…). Donnez-lui ce message :

> Installe-moi ce kit : https://github.com/Mindzup/kit-emails-shopify
> Clone-le sur mon ordinateur, lis AGENTS.md et guide-moi étape par étape. Je ne suis pas développeur.

Elle vous demandera d'ouvrir ou de créer trois comptes (Shopify, Resend, Cloudflare) et de coller vos clés dans un fichier qui reste sur votre ordinateur. **Ne collez jamais une clé dans la conversation.**

## Ce que vous obtenez

| | |
|---|---|
| **Paiement abandonné** | 3 emails : le panier, les questions fréquentes, un code personnel |
| **Bienvenue** | 3 emails : le code d'inscription, les meilleures ventes, la fin du code |
| **Conversion** | 9 emails sur 2 mois, pour les inscrits qui n'ont pas encore commandé |
| **Après l'achat** | 4 emails comptés depuis la livraison du colis |
| **Fenêtre d'inscription** | sur votre site, une réduction contre une adresse email |
| **Tableau de bord** | chiffre d'affaires, commandes, paniers, chaque email envoyé, alertes en cas de panne |

### Un design à vous

Le kit ne donne pas la même mise en page à tout le monde. Votre IA regarde votre site, vous propose deux ou trois directions sur de vrais emails, et applique celle que vous choisissez aux 19 emails. Elle part de sept styles complets et d'un guide de design intégré, et un contrôle automatique vérifie la lisibilité et le rendu dans Gmail et Outlook.

### Toujours à jour

Les produits, les prix, les promotions et les avis sont relus dans votre boutique à chaque envoi. Les codes de réduction sont personnels, utilisables une fois, et créés dans Shopify.

![Le tableau de bord, avec des chiffres d'exemple](docs/images/tableau.png)

## Ce que ça coûte

| Service | Gratuit jusqu'à | Ensuite |
|---|---|---|
| Resend (envoi) | 3 000 emails par mois, 100 par jour | offre payante, voir resend.com/pricing |
| Cloudflare (programme et tableau) | suffit souvent à une petite boutique | 5 $ par mois |

Votre IA calcule votre volume avant de commencer.

## Rien ne part sans vous

Tout démarre à l'arrêt, puis en simulation : vous voyez qui aurait reçu quoi, sans qu'aucun email ne parte. Chaque série passe en envoi réel seulement quand vous le dites, et une seule commande arrête tout.

Le kit n'écrit qu'aux personnes qui ont accepté de recevoir vos emails, avec une exception que votre IA vous expliquera pour la série « Après l'achat » : voir [docs/regles.md](docs/regles.md).

Les textes sont en français. Pour une autre langue, demandez à votre IA de traduire les fichiers du dossier `emails/`.

## Documentation

[Obtenir les clés](docs/cles.md) · [Fenêtre d'inscription](docs/fenetre.md) · [Règles à respecter](docs/regles.md) · [Dépannage](docs/depannage.md) · [Crédits](CREDITS.md)

## Licence

Copyright 2026 Mindzup. Le kit est gratuit et son code est visible, sous licence [PolyForm Internal Use 1.0.0](https://polyformproject.org/licenses/internal-use/1.0.0). En clair :

- **Oui** : l'installer pour votre propre activité, même commerciale, et le modifier comme vous voulez.
- **Non** : le revendre, le redistribuer ou en publier une copie, même modifiée. Pour le partager, donnez le lien de cette page.

Seul le texte du fichier [LICENSE](LICENSE) fait foi. Les éléments repris d'autres projets gardent leur propre licence : voir [CREDITS.md](CREDITS.md).

Ce kit n'est pas affilié à Shopify, Resend, Cloudflare ni Judge.me.
