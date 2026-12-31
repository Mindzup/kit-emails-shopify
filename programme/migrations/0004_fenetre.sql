-- Fenêtre d'inscription du site.
-- inscriptions : preuve de l'accord (qui, quand, quel texte était affiché). cas : nouveau, retour (fiche existante non abonnée), deja (déjà abonné).
CREATE TABLE inscriptions (id INTEGER PRIMARY KEY, client TEXT NOT NULL, le TEXT NOT NULL, cas TEXT NOT NULL, texte TEXT NOT NULL);
CREATE INDEX inscriptions_le ON inscriptions (le);
-- compteurs : affichages de la fenêtre par jour (aucune donnée personnelle). limites : anti-abus, clé hachée, effacée après 2 jours.
CREATE TABLE compteurs (nom TEXT NOT NULL, jour TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (nom, jour));
CREATE TABLE limites (cle TEXT NOT NULL, jour TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (cle, jour));
