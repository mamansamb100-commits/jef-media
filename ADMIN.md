# Espace d'administration

## Prérequis

Node.js 24 ou supérieur, XAMPP démarré avec MySQL. Le serveur utilise MariaDB/MySQL via `mysql2`.

## Base XAMPP

La configuration locale utilise `127.0.0.1:3306`, l'utilisateur `root` sans mot de passe et la base `votre_media`, comme sur une installation XAMPP neuve. Créer la base une seule fois dans phpMyAdmin ou dans la console MySQL :

```sql
CREATE DATABASE votre_media CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Au démarrage, le serveur crée les tables nécessaires et importe les 10 articles de démonstration si la table est vide. Pour une installation avec mot de passe root, définir `DB_PASSWORD` dans l'environnement avant de lancer Node.

## Premier démarrage

Depuis la racine du projet, créer le compte propriétaire dans MariaDB. Le mot de passe doit contenir au moins 12 caractères et n'est pas enregistré en clair. Saisir les réponses directement dans le terminal interactif, sans les passer par un pipeline.

```powershell
node server.mjs create-admin
```

Pour créer à la place le compte de démonstration local :

```powershell
node server.mjs create-test-admin
```

Identifiant : `admin@votremedia.local`. Mot de passe temporaire : `AdminTest2026!`. Ce compte propriétaire n'est créé que par cette commande explicite, uniquement si la base cible est locale; change son mot de passe et supprime ce compte avant une mise en production.

Démarrer ensuite le site et son API :

```powershell
node server.mjs
```

Ouvrir `http://127.0.0.1:4173/admin`. Les autres comptes se créent depuis « Comptes et rôles ».

## Rôles

- Propriétaire : articles, publicités, réglages et comptes.
- Administrateur : articles, sélection À la une, vidéos, publicités et réglages.
- Éditeur : articles, sélection À la une et vidéos.
- Publicité : campagnes publicitaires.

Les autorisations sont vérifiées par l'API. Les mots de passe sont hachés avec scrypt et les sessions utilisent un cookie HttpOnly.

## Sauvegardes et mise en ligne

La base est `votre_media` dans MariaDB; les images téléversées sont dans `frontend/image/uploads/`. Exporter la base depuis phpMyAdmin et sauvegarder les images ensemble. Le serveur écoute uniquement sur `127.0.0.1` par défaut : ne pas l'exposer directement sur Internet. Une mise en production nécessite HTTPS, un utilisateur MariaDB dédié et une politique de sauvegarde.

## Déploiement Vercel

Le dépôt fournit une sortie statique (`frontend`) et une fonction serverless pour `/api/*`. Dans Vercel, garder la racine du dépôt comme **Root Directory**; `vercel.json` configure le build et le routage.

Vercel ne peut pas joindre le MySQL de XAMPP sur ton ordinateur. Avant d'activer le dashboard en production, crée une base MariaDB/MySQL hébergée, puis ajoute ces variables dans **Project Settings → Environment Variables** :

- `DB_HOST` : hôte de la base hébergée, jamais `localhost` ni `127.0.0.1`.
- `DB_PORT` : port communiqué par l'hébergeur.
- `DB_NAME` : base du site.
- `DB_USER` et `DB_PASSWORD` : identifiants dédiés au site.
- `DB_SSL=true` si le fournisseur MariaDB impose TLS.
- `BLOB_READ_WRITE_TOKEN` : jeton créé en connectant Vercel Blob au projet.

Redéploie après avoir ajouté les variables. Sans elles, le build statique peut réussir, mais l'API/admin et les téléversements ne seront pas opérationnels. Ne mets pas ces valeurs dans Git.