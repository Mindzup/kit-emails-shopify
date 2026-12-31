# Ajouter un email ou une série

Rien ne limite le nombre d'emails ni de séries : le code est à la personne. Les seules bornes sont l'offre Resend et la patience des destinataires. Avant d'ajouter, dis ce que l'email apporte de plus que les précédents ; sinon, conseille d'améliorer un email existant.

## Un email de plus

Le plus simple : à la fin de « Conversion » ou d'« Après l'achat ». Exemple pour Conversion :

1. **L'email** : dans `emails/conversion.mjs`, une fonction qui reçoit les mêmes données que ses voisines et rend le même objet. Pars de la plus proche. Elle renvoie `null` quand elle n'a pas sa matière : l'email est alors sauté.
2. **Sa place** : une ligne de plus à la fin de `FLOW_CONVERSION` (`jour`, `nom`, `email`).
3. **Son jour** : la même étape dans `CONVERSION`, dans `programme/src/regles.mjs`. Les deux jours doivent être identiques, un test le vérifie.
4. Adapte le test qui compte les emails de la série.

« Après l'achat » fonctionne pareil : `FLOW_ACHAT` et `ACHAT`. « Paiement abandonné » et « Bienvenue » comptent en heures : `HEURES`, `BIENVENUE`, et le choix de l'email dans `programme/src/worker.mjs`. Pour les paniers, `FENETRE` limite aussi la série à 14 jours.

**Ajoute à la fin, pas au milieu.** Les étapes sont enregistrées par numéro, et certaines ont un rôle : dans Conversion, la 5 crée un code et la 6 le rappelle ; dans Après l'achat, la 3 et la 4. Décaler les numéros enverrait un mauvais email aux personnes déjà en cours de série.

## Une nouvelle série

C'est un vrai développement, à faire seulement si les chiffres le justifient (skill `choisir-flows`). Prends « Après l'achat » comme modèle et suis `achat` partout :

1. `emails/<serie>.mjs` : les emails et leur liste.
2. `programme/src/regles.mjs` : les jours et la fonction qui décide. Elle doit s'arrêter à la désinscription et à la commande, et respecter l'écart entre deux emails.
3. `programme/src/shopify.mjs` : ce qu'il faut lire. Aucun droit Shopify nouveau sans l'expliquer à la personne.
4. `programme/src/worker.mjs` : l'appel dans `passage`, avec son propre mode, et ses erreurs isolées pour ne jamais arrêter les autres séries.
5. `outils/kit.mjs` et `outils/controle.mjs` : le nom de la série, son mode et ses emails.
6. `tableau/src/worker.mjs`, `donnees.mjs` et `veille.mjs` : la ligne dans le tableau et les alertes.
7. Des tests : qui reçoit, qui ne reçoit pas, jamais deux fois le même email.

## Dans tous les cas

`controle`, `npm test`, `apercu` montré à la personne, puis `deployer`. Une nouvelle série passe par la simulation. Un email ajouté à une série déjà active part vraiment dès qu'une personne atteint son jour : demande son accord avant de déployer.
