// Boutique inventée pour les tests : ils ne dépendent ni des réglages de la vraie boutique, ni de son mot (« objet », « bougie »…). À importer en premier.
globalThis.__BOUTIQUE = {
  boutique: { nom: 'Maison Exemple', site: 'https://boutique.example', shopify: 'maison-exemple.myshopify.com', email: 'contact@boutique.example', alertes: 'alerte@boutique.example', langue: 'fr-FR', devise: 'EUR', fuseau: 'Europe/Paris' },
  mots: { un: 'objet', des: 'objets', feminin: false }, design: { theme: 'galerie', couleurs: {}, polices: {}, logo: null }, photos: {},
  rayons: [['vases', 'Vases', 'vase', false], ['bougies', 'Bougies', 'bougie', true], ['plateaux', 'Plateaux', 'plateau', false]].map(([cle, nom, un, feminin]) => ({ cle, nom, un, des: cle, feminin, collection: cle, photo: null, mot: '' })),
  faits: { livraison: { zone: 'en France métropolitaine', preparation: '1 à 2 jours ouvrés', transport: '2 à 4 jours', frais: '4,90 €', offerteDes: 50 }, retours: { jours: 14, conditions: 'dans son état d’origine', frais: 'Les frais de retour sont à votre charge.', exclusions: 'Les objets personnalisés ne sont pas repris.', produitsExclus: 'personnalis|grav' } },
  reduction: { pourcent: 10, prefixe: 'CODE', paniers: true, conversion: true, merci: true }, conseils: [['Un chiffon doux suffit', 'Sec ou à peine humide.']], idees: [['Trois hauteurs', 'Un grand, un moyen, un petit.']],
  guides: [{ si: 'laiton', nom: 'le laiton', page: '/blogs/guides/laiton' }], matiere: 'custom.matiere', petitPrix: 25, carteCadeau: null, avis: 'judgeme',
  pages: { nouveautes: '/collections/all?sort_by=created-descending', preferes: '/collections/all?sort_by=best-selling', avis: null, confidentialite: '/policies/privacy-policy', mentions: '/policies/legal-notice' },
  fenetre: { delai: 25, photo: null, coin: 'gauche' }, limites: { parJour: 90, parMois: 3000, parPassage: 1000 }, interdits: [],
};
