# Obtenir les clés

Trois services. La personne crée les comptes elle-même. Elle colle les clés dans `.secrets/cles.env`, ouvert par `node outils/kit.mjs cles`, puis enregistre. Jamais dans la conversation.

Les noms des boutons peuvent changer. Si l'écran ne correspond pas, demander ce qu'elle voit plutôt que deviner.

## 1. Shopify

L'application est privée : elle ne sert qu'à cette boutique. Il faut être propriétaire de la boutique, ou avoir le droit de développer des applications.

**Le forfait, à vérifier en premier** (admin Shopify › **Paramètres** › **Forfait**). Shopify ne donne les adresses email des clients à une application privée qu'à partir du forfait **Grow** ([source](https://help.shopify.com/en/manual/apps/about-apps#custom-level2-pii-app)). Sans elles, le kit ne peut écrire à personne.

- Grow, Advanced ou Plus : tout va bien.
- Basic : le plus souvent bloqué. Quelques boutiques anciennes gardent l'accès : faire les étapes ci-dessous, `etat` répond tout de suite (« Adresses des clients lisibles »), avant d'ouvrir les autres comptes. Si c'est bloqué, le dire franchement : changer de forfait seulement pour ce kit coûte souvent plus cher que ce qu'il économise. **Shopify Messaging**, l'outil d'emails de Shopify, est alors le bon choix.

**Créer l'application**

1. Ouvrir https://dev.shopify.com/dashboard avec le compte de la boutique, puis **Apps** › **Create app** › **Start from Dev Dashboard**. Nom : `Emails`. **Create**.
2. Page **Versions**, remplir :
   - App URL : `https://shopify.dev/apps/default-app-home`
   - Scopes : `read_products,read_orders,read_customers,write_customers,read_discounts,write_discounts`
   - laisser les adresses de redirection vides
3. **Release**.

**Autoriser les données clients** (sans cela, Shopify cache les adresses email)

4. **Settings** › **Access requests** › **Protected customer data access** › **Manage**. Choisir **Customer data**, puis les quatre champs **name, email, phone, address**, et **Request access**. Pour une application privée, l'accord est immédiat. Si la page affiche **Included by default**, il n'y a rien à faire.

   Pourquoi quatre, alors que le kit n'écrit que par email : depuis le 1er janvier 2027, Shopify les exige tous pour donner le lien qui rouvre un paiement abandonné. Le kit ne lit ni le téléphone ni l'adresse postale.

**Installer et copier**

5. Ouvrir l'application › **Install app** › choisir la boutique › **Install**.
6. **Settings** : copier **Client ID** après `SHOPIFY_CLIENT_ID=` et **Client secret** après `SHOPIFY_CLIENT_SECRET=`.

À quoi servent les droits : lire les produits, commandes, clients et promotions ; créer les codes de réduction ; enregistrer une inscription ou une désinscription sur la fiche client.

*Une ancienne application créée dans l'admin fonctionne encore :* coller son jeton `shpat_…` après `SHOPIFY_TOKEN=` et laisser les deux autres lignes vides.

## 2. Resend

1. Créer un compte sur https://resend.com. Si la personne a déjà un compte Resend pour un autre site, en créer un réservé à cette boutique : les 100 emails par jour sont partagés par tout le compte, et l'offre gratuite n'accepte qu'un seul retour d'information (« webhook »), dont le kit a besoin.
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

**Gratuit ou 5 $ par mois ?** Commencer en gratuit. La seule limite qui compte est le calcul : 10 millisecondes par passage du programme, et il en utilise à peu près autant (13 à 15 relevées sur une vraie boutique). Cloudflare tolère de petits dépassements, mais peut couper un programme qui dépasse souvent. La taille de la boutique y change peu : seul l'essai le dit, et la simulation fait presque le même travail que l'envoi réel.

Après une journée complète de simulation, `suivi` compare les passages terminés aux passages attendus :

- **« L'offre Cloudflare actuelle suffit »** : rester en gratuit. Relancer `suivi` deux ou trois jours après chaque mise en envoi réel.
- **« Il en manque »** : dans Cloudflare, **Workers & Pages** › le programme › **Metrics** › **Errors by outcome**. Si « Exceeded CPU limit » y figure, prendre l'offre payante (**Workers Paid**, 5 $ par mois pour tout le compte), mettre `limites.parPassage: 100` dans `boutique/config.mjs`, puis `deployer`. Sinon, la cause est ailleurs : `docs/depannage.md`.

Une fois en envoi réel, des passages coupés donnent des emails en retard, ou pas du tout. Le tableau de bord envoie une alerte après 30 minutes sans aucun passage.
