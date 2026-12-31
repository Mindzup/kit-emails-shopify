-- Plusieurs flows dans la même table. Pour « bienvenue », la colonne panier vaut « b » + identifiant du client.
ALTER TABLE envois ADD COLUMN flow TEXT NOT NULL DEFAULT 'checkout';
