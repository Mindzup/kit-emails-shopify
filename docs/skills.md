# Skills conseillés

Un skill est un guide que votre IA lit avant d'agir. **Le kit contient déjà les siens** (installer, choisir les séries, dessiner, gérer) : rien d'autre n'est nécessaire.

Ceux-ci sont publics, gratuits et facultatifs. Ils servent à aller plus loin sur un point précis.

| Skill | Pour quoi | Installer |
|---|---|---|
| [email-design](https://github.com/CosmoBlk/email-design) | d'autres idées de mise en page, si aucune direction ne plaît | `npx skills add CosmoBlk/email-design` |
| [impeccable](https://github.com/pbakaus/impeccable) | l'œil d'un directeur artistique : critique et finition d'un design | `npx impeccable install` |
| [resend-skills](https://github.com/resend/resend-skills) | `email-best-practices` : arriver en boîte de réception, accessibilité | `npx skills add resend/resend-skills` |

## Pour l'IA

- Demande l'accord de la personne avant d'installer : ces outils viennent d'autres auteurs et peuvent changer.
- Pour le design, commence par `designer-emails`. Ajoute un de ces skills seulement si la personne reste déçue après deux tours.
- Ils parlent souvent de pages web. Dans un email, `.claude/skills/designer-emails/references/briques.md` a le dernier mot : pas de grille CSS, pas de police à télécharger, pas d'animation indispensable. `node outils/kit.mjs directions` et `controle` refusent ce qui ne passerait pas.
- Ne les laisse jamais remplacer les règles d'envoi, le lien de désinscription ou les faits de la boutique.
