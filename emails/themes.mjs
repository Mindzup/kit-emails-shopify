// Quatre allures de départ. Ce sont des points de départ : l'IA y pose ensuite les couleurs et les polices de la boutique (skill « designer-emails »).
// Polices : seulement celles déjà présentes sur les téléphones et ordinateurs. Rien à télécharger, donc un rendu fiable dans toutes les messageries.
// Couleurs : encre (texte fort) · gris (texte) · fond (page et bandes douces) · carte (fond de l'email) · trait · accent (surtitres, étoiles)
//            nuit (grands blocs et pied) · surNuit (texte fort dessus) · grisNuit (texte dessus) · petitNuit (mentions) · traitNuit · accentNuit
// Les contrastes de ces couleurs sont mesurés par « node outils/kit.mjs controle ».
const SERIF = "'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif";
const SANS = "'Helvetica Neue',Helvetica,'Segoe UI',Roboto,Arial,sans-serif";
const ROND = "'Avenir Next',Avenir,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const THEMES = {
  // Calme, éditorial, beaucoup d'air : décoration, papeterie, thé, cosmétique.
  galerie: { couleurs: { encre: '#1E2B24', gris: '#5B655F', fond: '#EFF2ED', carte: '#FFFFFF', trait: '#D8DFD6', accent: '#4B6A56', nuit: '#22332A', surNuit: '#F2F5F0', grisNuit: '#C5D0C8', petitNuit: '#A4B3A9', traitNuit: '#4C6155', accentNuit: '#B9CDA8' },
    polices: { titre: SERIF, texte: ROND }, titre: { graisse: 400, espace: '-.3px', casse: 'none', taille: 42 }, geant: { graisse: 400, espace: '-4px' }, arrondi: { bouton: 2, image: 0 } },
  // Net, noir et blanc, une seule touche de couleur : mode, accessoires, technologie.
  net: { couleurs: { encre: '#0F0F10', gris: '#5A5A60', fond: '#F4F4F5', carte: '#FFFFFF', trait: '#E1E1E4', accent: '#B4380F', nuit: '#0F0F10', surNuit: '#FFFFFF', grisNuit: '#C9C9CE', petitNuit: '#A2A2A9', traitNuit: '#48484D', accentNuit: '#FF9A6B' },
    polices: { titre: SANS, texte: SANS }, titre: { graisse: 600, espace: '-1.2px', casse: 'none', taille: 42 }, geant: { graisse: 600, espace: '-7px' }, arrondi: { bouton: 6, image: 0 } },
  // Rond, chaleureux : enfants, bien-être, gourmandises, animaux.
  doux: { couleurs: { encre: '#3A2140', gris: '#6B5870', fond: '#F7F0F8', carte: '#FFFFFF', trait: '#E7DAEA', accent: '#99418A', nuit: '#452A4D', surNuit: '#FFFFFF', grisNuit: '#DCCBE0', petitNuit: '#BFA9C5', traitNuit: '#6E5276', accentNuit: '#F2B8DD' },
    polices: { titre: ROND, texte: ROND }, titre: { graisse: 600, espace: '-.6px', casse: 'none', taille: 40 }, geant: { graisse: 600, espace: '-4px' }, arrondi: { bouton: 28, image: 14 } },
  // Franc, sportif, gros titres : sport, plein air, jeux, bricolage.
  vif: { couleurs: { encre: '#0B1B4D', gris: '#4E5876', fond: '#EDF2FF', carte: '#FFFFFF', trait: '#D3DDF7', accent: '#2146C7', nuit: '#1B3BB3', surNuit: '#FFFFFF', grisNuit: '#D5DEFF', petitNuit: '#BAC8FA', traitNuit: '#6C86E3', accentNuit: '#FFE066' },
    polices: { titre: SANS, texte: SANS }, titre: { graisse: 800, espace: '-1px', casse: 'none', taille: 44 }, geant: { graisse: 800, espace: '-6px' }, arrondi: { bouton: 10, image: 8 } },
};
