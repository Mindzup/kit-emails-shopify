-- Retours de Resend sur chaque e-mail (reçus par /resend, appel signé) : remis à la boîte, rebond, plainte pour spam.
ALTER TABLE envois ADD COLUMN recu TEXT;           -- date de remise à la boîte du destinataire
ALTER TABLE envois ADD COLUMN retour TEXT;         -- 'rebond', 'plainte' ou 'echec' (jamais parti de chez Resend)
ALTER TABLE envois ADD COLUMN retour_le TEXT;
ALTER TABLE envois ADD COLUMN retour_motif TEXT;
CREATE INDEX envois_resend ON envois (resend_id);
-- desinscrits.motif : vide = par le lien de désinscription · 'plainte' = signalé comme spam · 'rebond' = adresse qui n'existe pas. Dans les trois cas on n'écrit plus.
ALTER TABLE desinscrits ADD COLUMN motif TEXT;
-- Alertes envoyées par le tableau de bord : une ligne par sujet, pour ne pas écrire deux fois la même dans la journée.
CREATE TABLE alertes (nom TEXT PRIMARY KEY, le TEXT NOT NULL, texte TEXT NOT NULL);
