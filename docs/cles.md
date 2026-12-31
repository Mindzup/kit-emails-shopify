# Obtenir les clés

Trois services. La personne crée les comptes elle-même. Elle colle les clés dans `.secrets/cles.env`, ouvert par `node outils/kit.mjs cles`, puis enregistre. Jamais dans la conversation.

Les noms des boutons peuvent changer. Si l'écran ne correspond pas, demander ce qu'elle voit plutôt que deviner.

## 1. Shopify

L'application est privée : elle ne sert qu'à cette boutique. Il faut être propriétaire de la boutique, ou avoir le droit de développer des applications.

**Créer l'application**

1. Ouvrir https://dev.shopify.com/dashboard avec le compte de la boutique, puis **Apps** › **Create app** › **Start from Dev Dashboard**. Nom : `Emails`. **Create**.
2. Page **Versions**, remplir :
   - App URL : `https://shopify.dev/apps/default-app-home`
   - Scopes : `read_products,read_orders,read_customers,write_customers,read_discounts,write_discounts`
   - laisser les adresses de redirection vides
3. **Release**.

**Autoriser les données clients** (sans cela, Shopify cache les adresses email)

4. **Settings** › **Access requests** › **Protected customer data access** › **Manage**. Choisir les données clients, avec le nom et l'email, puis **Request access**. Pour une application privée, l'accord est immédiat.

**Installer et copier**

5. Ouvrir l'application › **Install app** › choisir la boutique › **Install**.
6. **Settings** : copier **Client ID** après `SHOPIFY_CLIENT_ID=` et **Client secret** après `SHOPIFY_CLIENT_SECRET=`.

À quoi servent les droits : lire les produits, commandes, clients et promotions ; créer les codes de réduction ; enregistrer une inscription ou une désinscription sur la fiche client.

*Une ancienne application créée dans l'admin fonctionne encore :* coller son jeton `shpat_…` après `SHOPIFY_TOKEN=` et laisser les deux autres lignes vides.

## 2. Resend

1. Créer un compte sur https://resend.com. L'offre gratuite prend **un seul domaine par compte** : si la personne a déjà un compte Resend pour un autre site, en créer un dédié.
2. **API Keys** › **Create API key**. Nom : `Installation`. Permission : **Full access**. **Add**.
3. Coller la clé `re_…` après `RESEND_API_KEY=`. Elle n'est affichée qu'une fois.

Cette clé reste sur l'ordinateur. Elle sert à ajouter le domaine ; l'outil fabrique ensuite une clé limitée à l'envoi pour le programme en ligne.

**Le domaine.** `node outils/kit.mjs domaine` affiche les lignes à ajouter chez l'hébergeur du nom de domaine (Shopify : Paramètres › Domaines › le domaine › Paramètres DNS. Sinon OVH, Gandi, Ionos, Cloudflare…). Trois points :

- **Ne rien supprimer** : les lignes existantes font marcher le site et la boîte mail.
- Beaucoup d'hébergeurs ajoutent le domaine tout seuls : saisir `send`, pas `send.maboutique.fr`.
- Une seule ligne `_dmarc` par domaine : s'il y en a déjà une, la garder.

Puis `node outils/kit.mjs domaine verifier`. Compter de quelques minutes à quelques heures.

L'adresse d'expédition (`boutique.email`) doit être une vraie boîte que quelqu'un lit : les clients répondent aux emails.

## 3. Cloudflare

1. Créer un compte gratuit sur https://dash.cloudflare.com/sign-up et confirmer l'adresse email. Inutile d'y déplacer le site ou le domaine.
2. Ouvrir une fois **Workers & Pages** : cela crée l'adresse `quelquechose.workers.dev`. Ce nom apparaît dans le lien de désinscription, autant choisir celui de la boutique.
3. `node outils/kit.mjs connexion` ouvre le navigateur : **Allow**. Aucune clé à coller. `etat` affiche ensuite le nom du compte : vérifier que c'est bien celui de la personne.

*Si la connexion par navigateur est impossible :* **My Profile** › **API Tokens** › **Create Token** › modèle **Edit Cloudflare Workers**, y ajouter **Account · D1 · Edit**, puis coller le jeton après `CLOUDFLARE_API_TOKEN=`.

**Gratuit ou 5 $ par mois ?** Commencer en gratuit, avec `limites.parPassage` à 10. L'offre gratuite accorde très peu de calcul à chaque passage : si `suivi` ne montre plus de passage récent, ou si Cloudflare affiche « Exceeded CPU », prendre l'offre payante et monter `parPassage` à 100.
