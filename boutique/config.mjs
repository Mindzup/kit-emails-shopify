// Les réglages de la boutique : tout ce que les emails, le programme et le tableau ont besoin de savoir d'elle.
// La boutique ci-dessous est inventée. L'IA remplace chaque valeur pendant l'installation (skill « installer-emails »).
// Aucune clé ici : elles vivent dans .secrets/cles.env. Après une modification : node outils/kit.mjs controle, puis deployer.
export default {
  exemple: true,   // à retirer quand les vraies valeurs sont en place (le déploiement est refusé tant que la ligne est là)

  boutique: {
    nom: 'Maison Exemple',
    site: 'https://boutique.example',              // adresse publique, sans / à la fin
    shopify: 'maison-exemple.myshopify.com',       // adresse technique de la boutique
    email: 'contact@boutique.example',             // expéditeur et adresse de réponse : son domaine doit être validé chez Resend
    alertes: 'contact@boutique.example',           // où le tableau de bord écrit si quelque chose tombe en panne
    langue: 'fr-FR', devise: 'EUR', fuseau: 'Europe/Paris',
  },

  // Un mot vrai pour TOUT ce que vend la boutique, sans article ; feminin accorde les phrases (« arrivée »). Que des lampes : « lampe ». Des bougies et des photophores :
  // « objet », « article » ou « création ». Les mots précis vont dans rayons.
  mots: { un: 'objet', des: 'objets', feminin: false },

  // L'allure de la composition « classique ». Avec un autre style ou une direction dessinée pour la boutique (boutique/style.mjs, skill « designer-emails »),
  // les couleurs et polices se règlent dans le fichier de la direction ; seul le logo se règle toujours ici. themes : galerie, net, doux, vif.
  design: {
    theme: 'galerie',
    couleurs: {},                                  // encre, gris, fond, carte, trait, accent, nuit, surNuit, grisNuit, petitNuit, traitNuit, accentNuit, bouton, surBouton
    polices: {},                                   // titre, texte
    titre: {}, geant: {}, arrondi: {},             // titre : graisse, espace, casse, taille · geant (le grand « −10 % ») : graisse, espace · arrondi : bouton, image (en px)
    logo: null,                                    // { url, largeur: 180 } ; null : le nom écrit dans la police des titres
  },

  // Photos en tête d'email : { url, alt }. Une photo absente est remplacée par « accueil », puis par rien.
  // Clés : accueil, detail, nouveautes, avis, duo, petits, code, preferes, autrement, aurevoir, merci.
  photos: {},

  // 1 à 3 rayons, le principal d'abord. collection : le handle Shopify (/collections/<handle>).
  // un, des, feminin : comme « mots », pour ce rayon · conseils et conseilsTitre (facultatifs) : remplacent ceux du bas quand la commande ne contient que ce rayon · mot (facultatif) : une phrase sur ce qui va avec, pour l'email « À associer ».
  rayons: [
    { cle: 'vases', nom: 'Vases', un: 'vase', des: 'vases', feminin: false, collection: 'vases', photo: null, mot: 'Un vase attire le regard. Une bougie ou un plateau à ses côtés, et la table est prête.' },
    { cle: 'bougies', nom: 'Bougies', un: 'bougie', des: 'bougies', feminin: true, collection: 'bougies', photo: null, mot: 'Une bougie donne l’ambiance. Un vase ou un plateau lui répondent.' },
    { cle: 'plateaux', nom: 'Plateaux', un: 'plateau', des: 'plateaux', feminin: false, collection: 'plateaux', photo: null, mot: 'Un plateau rassemble. Il ne lui manque qu’une bougie et un vase.' },
  ],

  // Les faits affichés dans les emails. Ils doivent être mot pour mot vrais : les recopier des politiques du site.
  faits: {
    livraison: { zone: 'en France métropolitaine', preparation: '1 à 2 jours ouvrés', transport: '2 à 4 jours', frais: '4,90 €', offerteDes: 50, transporteur: null },   // preparation et transport : la durée seule (« 48 h ») · transporteur : « Colis Exemple en point relais » · offerteDes : montant, 0 (toujours offerte) ou null (jamais)
    // conditions complète « La commande est à renvoyer… » : « dans son état d’origine », « non utilisée ». frais et exclusions : des phrases entières.
    retours: { jours: 14, conditions: 'dans son état d’origine', frais: 'Les frais de retour sont à votre charge.', exclusions: 'Les objets personnalisés ne sont pas repris.', produitsExclus: 'personnalis|grav' },   // produitsExclus : mots du titre qui écartent toute promesse de retour
  },

  reduction: { pourcent: 10, prefixe: 'MERCI', paniers: true, conversion: true, merci: true },   // false : ce flow n'envoie pas de code, l'email correspondant est sauté

  // Facultatif : une liste vide ou null retire la partie concernée.
  conseils: [                                       // email « Bien arrivé ? » : deux ou trois conseils, vrais pour TOUS les produits. Propres à un rayon : dans ce rayon
    ['À l’abri du soleil', 'Une exposition directe et prolongée finit par ternir les couleurs.'],
    ['Un chiffon doux suffit', 'Sec ou à peine humide, sans produit abrasif.'],
  ],
  conseilsTitre: null,                              // null : « Pour le garder longtemps ». Pour un café ou une bougie : 'Pour bien en profiter'
  idees: [['Trois hauteurs', 'Un grand, un moyen, un petit : l’ensemble paraît posé là depuis toujours.'], ['Le même, pour deux', 'Un objet partagé avec quelqu’un qui compte.']],
  guides: [],                                       // [{ si: 'laiton', nom: 'le laiton', page: '/blogs/…' }] : lien proposé quand la matière du produit correspond
  matiere: 'custom.matiere',                        // métachamp du produit qui donne sa matière, ou null
  petitPrix: 25,                                    // plafond de l'email « petits prix », ou null
  carteCadeau: null,                                // '/products/carte-cadeau'
  avis: 'judgeme',                                  // 'judgeme' ou null (l'email des avis est alors sauté)

  pages: { nouveautes: '/collections/all?sort_by=created-descending', preferes: '/collections/all?sort_by=best-selling', petits: '/collections/all?sort_by=price-ascending', avis: null, confidentialite: '/policies/privacy-policy', mentions: '/policies/legal-notice' },

  fenetre: { delai: 25, photo: null, coin: 'gauche' },   // fenêtre d'inscription du site : secondes avant ouverture, photo, côté du petit onglet

  // Resend gratuit : 100 emails par jour et 3 000 par mois. parPassage : 10 avec Cloudflare gratuit, 100 avec l'offre payante.
  limites: { parJour: 90, parMois: 3000, parPassage: 10 },

  // Mots que la boutique n'a pas le droit d'écrire (en plus de la liste commune d'outils/controle.mjs). Exemple : ['hypoallergénique', 'artisanal'].
  interdits: [],
};
