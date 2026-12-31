-- Un e-mail par ligne. On garde l'identifiant client Shopify, jamais l'adresse e-mail.
CREATE TABLE envois (
  id INTEGER PRIMARY KEY, mode TEXT NOT NULL, client TEXT NOT NULL, panier TEXT NOT NULL, etape INTEGER NOT NULL,
  statut TEXT NOT NULL, essais INTEGER NOT NULL DEFAULT 1, code TEXT, code_fin TEXT, resend_id TEXT, erreur TEXT,
  le TEXT NOT NULL, commande TEXT, montant REAL, UNIQUE (mode, panier, etape)
);
CREATE INDEX envois_client ON envois (mode, client, le);
CREATE TABLE desinscrits (client TEXT PRIMARY KEY, le TEXT NOT NULL);
CREATE TABLE passages (id INTEGER PRIMARY KEY CHECK (id = 1), le TEXT NOT NULL, bilan TEXT NOT NULL);
