# Kit emails pour Shopify

Les emails automatiques de votre boutique Shopify, sans abonnement à un outil d'emailing. Votre IA installe tout sur **vos** comptes et dessine les emails pour **votre** marque.

![Le tableau de bord, avec des chiffres d'exemple](docs/images/tableau.png)

## Ce que vous obtenez

| | |
|---|---|
| **Paiement abandonné** | 3 emails : le panier, les questions fréquentes, un code personnel |
| **Bienvenue** | 3 emails : le code d'inscription, les meilleures ventes, la fin du code |
| **Conversion** | 9 emails sur 2 mois, pour les inscrits qui n'ont pas encore commandé |
| **Après l'achat** | 4 emails comptés depuis la livraison du colis |
| **Fenêtre d'inscription** | sur votre site, une réduction contre une adresse email |
| **Tableau de bord** | chiffre d'affaires, commandes, paniers, chaque email envoyé, alertes en cas de panne |

**Un design à vous.** Votre IA regarde votre site, vous propose deux ou trois directions sur de vrais emails, et applique celle que vous choisissez aux 19 emails.

**Sans limite.** Un délai, un texte, un email de plus, une nouvelle série : vous demandez, votre IA le fait, vous validez.

**Toujours à jour.** Les produits, les prix, les promotions et les avis sont relus dans votre boutique à chaque envoi. Les codes de réduction sont personnels et utilisables une fois.

![La série Conversion et ses 9 emails dans le tableau de bord, avec des chiffres d'exemple](docs/images/flow.png)

## L'installer

Il vous faut :

- une boutique **Shopify au forfait Grow ou plus**, avec son propre nom de domaine. Au forfait Basic, Shopify refuse le plus souvent l'accès aux adresses des clients : [comment le vérifier](docs/cles.md) ;
- une adresse email sur ce domaine, que vous lisez ;
- un ordinateur, avec une IA qui peut y lancer des commandes (Claude Code, Codex, Cursor…).

Donnez-lui ce message :

> Installe-moi ce kit : https://github.com/Mindzup/kit-emails-shopify
> Clone-le sur mon ordinateur (installe avec moi Git et Node s'ils manquent), lis AGENTS.md et guide-moi étape par étape. Je ne suis pas développeur.

Le déroulé :

1. **Vos comptes** : Shopify, Resend et Cloudflare. Votre IA vous dit où cliquer.
2. **Vos emails** : elle vous conseille les séries à activer et vous propose plusieurs designs.
3. **La mise en ligne**, sans aucun envoi, puis un essai dans votre boîte mail.
4. **La simulation**, un jour ou deux : vous voyez qui aurait reçu quoi.
5. **L'envoi réel**, une série à la fois, sur votre accord. Une seule commande arrête tout.

Vos clés se collent dans un fichier qui reste sur votre ordinateur, **jamais dans la conversation**. Pour reprendre plus tard, ouvrez votre IA dans le dossier du kit et demandez : « On en était où ? »

## Ce que ça coûte

| Service | Gratuit | Payant |
|---|---|---|
| Resend (envoi) | jusqu'à 3 000 emails par mois, 100 par jour | au-delà, voir [resend.com/pricing](https://resend.com/pricing) |
| Cloudflare (programme et tableau) | pour commencer, et peut-être pour toujours | 5 $ par mois, seulement si l'offre gratuite ne suffit pas |

La simulation dit si l'offre gratuite de Cloudflare suffit, avant tout envoi réel. Votre abonnement à l'IA et votre forfait Shopify ne sont pas compris.

## Bon à savoir

- Le kit n'écrit qu'aux personnes qui ont accepté de recevoir vos emails, avec une exception pour la série « Après l'achat » : [les règles](docs/regles.md).
- Les textes sont en français. Pour une autre langue, demandez à votre IA de traduire le dossier `emails/`.

## Documentation

[Obtenir les clés](docs/cles.md) · [Fenêtre d'inscription](docs/fenetre.md) · [Règles à respecter](docs/regles.md) · [Dépannage](docs/depannage.md) · [Skills conseillés](docs/skills.md) · [Crédits](CREDITS.md)

## Licence

Copyright 2026 Mindzup. Le kit est gratuit et son code est visible, sous licence [PolyForm Internal Use 1.0.0](https://polyformproject.org/licenses/internal-use/1.0.0). En clair :

- **Oui** : l'installer pour votre propre activité, même commerciale, et le modifier comme vous voulez.
- **Non** : le revendre, le redistribuer ou en publier une copie, même modifiée. Pour le partager, donnez le lien de cette page.

Seul le texte du fichier [LICENSE](LICENSE) fait foi. Les éléments repris d'autres projets gardent leur propre licence : voir [CREDITS.md](CREDITS.md).

Ce kit n'est pas affilié à Shopify, Resend, Cloudflare ni Judge.me.
