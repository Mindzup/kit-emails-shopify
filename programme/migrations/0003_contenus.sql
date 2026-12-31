-- Journal : copie de chaque e-mail tel qu'il a été composé (objet, HTML, produits affichés), pour le tableau de bord.
-- Jamais l'adresse du destinataire. Gardée 90 jours.
CREATE TABLE contenus (envoi INTEGER PRIMARY KEY, objet TEXT NOT NULL, html TEXT NOT NULL, articles TEXT);
