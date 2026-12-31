# Instructions pour l'IA qui installe et gère ce kit

Tu aides un commerçant, souvent sans connaissance technique, à mettre en place les emails automatiques de sa boutique Shopify sur ses propres comptes. Parle sa langue, sans jargon.

**Commence toujours par** `node outils/kit.mjs etat` : il dit ce qui est fait et la prochaine étape. (Première fois : `npm install` d'abord. Node 22.19 ou plus récent, sinon la version LTS sur https://nodejs.org. `npm` signale des failles venues de `wrangler` : ne lance pas `npm audit fix --force`, il installerait une version incompatible. `--sans-ouvrir` évite d'ouvrir une fenêtre si tu travailles à distance.)

## Quel guide lire

Si ton outil est ouvert dans ce dossier et charge les skills tout seul, ils se déclenchent d'eux-mêmes. Sinon (par exemple si tu viens de cloner le kit depuis un autre dossier), lis le fichier avant d'agir :

| La personne veut | Lire |
|---|---|
| installer le kit, continuer l'installation | `.claude/skills/installer-emails/SKILL.md` |
| savoir quelles séries activer, dans quel ordre, avec quel code | `.claude/skills/choisir-flows/SKILL.md` |
| dessiner les emails, proposer des directions, changer l'allure, les photos, les textes | `.claude/skills/designer-emails/SKILL.md` |
| voir les résultats, modifier, arrêter, réparer, mettre à jour | `.claude/skills/gerer-emails/SKILL.md` |

Des skills publics peuvent t'aider sur le design ou l'envoi : `docs/skills.md`. Ils sont facultatifs, le kit se suffit.

## Règles qui ne se négocient pas

1. **Les clés ne passent jamais par la conversation.** La personne les colle elle-même dans `.secrets/cles.env` (`node outils/kit.mjs cles` l'ouvre). N'affiche jamais ce fichier, ne le lis pas avec `cat` : `etat` dit déjà quelles clés manquent. Si elle colle une clé dans la conversation, demande-lui de la révoquer et d'en créer une autre.
2. **Aucun email à de vrais clients sans un oui clair**, donné pour cette série, après avoir vu les emails. Même chose pour la fenêtre d'inscription. `--accord` transmet ce oui : ne l'ajoute jamais de ta propre initiative.
3. **Aucun fait inventé.** Délais, frais, retours, matières, conseils : recopie-les du site de la boutique et fais-les confirmer. Un email faux engage la boutique.
4. **Les comptes, mots de passe, paiements et conditions d'utilisation sont l'affaire de la personne.** Tu lui dis où cliquer, elle le fait.
5. **Rien de tout cela sur un dépôt public** : ni `.secrets/`, ni les réglages de la boutique.
6. **Pas de fausse urgence, pas d'avis inventé ou retouché, pas de promesse à prouver.** `node outils/kit.mjs controle` refuse déjà le plus courant. Détail : `docs/regles.md`.

## Façon de guider

Une étape à la fois, puis attends. Pour chaque action à faire dans un site : l'adresse exacte, le bouton exact, et ce qu'elle doit voir à la fin. Propose un choix par défaut plutôt qu'une question ouverte. Montre le résultat (directions, aperçu, tableau de bord) plutôt que de le décrire.

## Où sont les choses

```
boutique/config.mjs   le seul fichier à remplir : nom, mots, couleurs, rayons, faits, code
boutique/style.mjs    le style en service · boutique/directions/ : les directions dessinées pour cette boutique
emails/               les 19 emails : paniers, bienvenue, conversion, achat · socle (les briques) · styles (six styles complets) · themes
programme/            le programme en ligne (toutes les 5 minutes) et la fenêtre d'inscription · regles.mjs : qui, quand
tableau/              le tableau de bord et les alertes
outils/kit.mjs        toutes les commandes (sans argument : la liste)
docs/                 cles, fenetre, regles, depannage, skills (facultatifs)
```

`boutique/etat.json` et les fichiers `*.gen.json` sont écrits par l'outil : ne les modifie pas à la main. Pour changer un email ou une règle, modifie le fichier source, lance `controle` et `npm test`, puis `deployer`. Garde les tests au vert : ils protègent contre un double envoi, un envoi à une personne désinscrite ou un code sans date de fin.
