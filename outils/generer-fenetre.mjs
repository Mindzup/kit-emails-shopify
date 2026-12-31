// Fabrique programme/src/fenetre.gen.mjs (le script du site, sous forme de texte) à partir de src/fenetre.client.js.
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const source = readFileSync(new URL('../programme/src/fenetre.client.js', import.meta.url), 'utf8');
export const produit = `// Fichier fabriqué par outils/generer-fenetre.mjs : ne pas le modifier à la main.\nexport default ${JSON.stringify(source)};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(new URL('../programme/src/fenetre.gen.mjs', import.meta.url), produit); console.log('fenetre.gen.mjs écrit,', source.length, 'caractères'); }
