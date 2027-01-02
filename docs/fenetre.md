# La fenêtre d'inscription du site

Elle propose la réduction de bienvenue contre une adresse email. À l'inscription, le code s'affiche et part aussitôt par email. Elle reprend les couleurs de `boutique/config.mjs`, et un petit onglet la rouvre.

## La mettre en place

1. `deployer` affiche une ligne `<script src="https://…/fenetre.js" defer></script>`. La copier.
2. Dans Shopify : **Boutique en ligne** › **Thèmes** › **⋯** › **Dupliquer** (une copie de secours), puis **⋯** › **Modifier le code**.
3. Ouvrir `layout/theme.liquid`, chercher `</body>`, coller la ligne juste au-dessus, enregistrer.

Tant que la fenêtre est à l'arrêt, cette ligne ne fait rien.

## La montrer d'abord à la personne

4. `node outils/kit.mjs fenetre essai`, attendre 5 minutes, puis ouvrir `https://la-boutique/?fenetre=essai`. Elle seule la voit. `?fenetre=fin` pour en sortir. La regarder aussi sur un téléphone.
5. Après un oui clair : `node outils/kit.mjs fenetre active --accord`. Le flow Bienvenue doit déjà être en réel, puisque la fenêtre promet un code.

## Bon à savoir

- **Une seule fenêtre par site.** Couper celle de l'ancien outil d'emailing avant d'activer celle-ci.
- Elle ne s'ouvre ni au paiement, ni sur les pages légales, ni pour un client connecté, ni pour une personne déjà inscrite.
- Les fausses adresses sont refusées : le domaine après le `@` doit pouvoir recevoir des emails (`example.com` ou `gmail.con` ne passent pas). Seul ce domaine est vérifié, dans le registre public d'internet.
- Réglages : `fenetre` dans `boutique/config.mjs` (`delai` en secondes, `photo`, `coin`). Puis `deployer`.
- Google peut pénaliser les fenêtres qui couvrent l'écran dès l'arrivée sur téléphone : garder un délai d'au moins 15 secondes.
- Pour la retirer : `fenetre arret`, puis enlever la ligne du thème.
