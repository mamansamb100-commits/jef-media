# Ajouter une vidéo locale autorisée

Le catalogue livré contient des liens d’éditeurs officiels (FIFA, CAF TV, FSF TV), pas les fichiers vidéo des matchs. Le site ne télécharge ni ne copie ces contenus. La lecture locale n’est possible que pour un fichier MP4 ou WebM que vous possédez et que vous êtes autorisé à héberger et diffuser.

## Procédure

1. Placez le fichier dans `frontend/videos/`, avec un nom simple sans espace, par exemple `senegal-match-autorise.mp4`.
2. Démarrez JEF Média avec le serveur Node.js et vérifiez que le fichier répond à `http://localhost:4173/videos/senegal-match-autorise.mp4`.
3. Dans l’administration, créez ou modifiez sa fiche. Pour le champ « Lien ou fichier de lecture », indiquez exactement `/videos/senegal-match-autorise.mp4`. Choisissez la catégorie « Matchs & résumés », ajoutez une vignette et publiez la fiche.
4. Sur la page Vidéos, le lecteur HTML natif démarre dans la carte et ne redirige pas le visiteur vers YouTube. Les requêtes HTTP Range sont prises en charge pour le chargement progressif et le déplacement dans la vidéo.

Dans PowerShell, depuis le dossier du projet, vous pouvez préparer le répertoire et copier un fichier que vous êtes autorisé à diffuser ainsi :

```powershell
cd C:\xampp\jefMedia
New-Item -ItemType Directory -Force .\frontend\videos
Copy-Item "C:\chemin\vers\mon-match-autorise.mp4" .\frontend\videos\senegal-match-autorise.mp4
npm.cmd run dev
```

Laissez le serveur tourner pendant vos essais, puis ouvrez `http://localhost:4173/pages/videos.html`. `C:\chemin\vers\mon-match-autorise.mp4` est à remplacer par le véritable emplacement du fichier fourni avec les droits nécessaires. Pour que la vidéo apparaisse dans le catalogue, ajoutez aussi sa fiche dans l’administration avec `/videos/senegal-match-autorise.mp4` comme lien de lecture.

Les seules extensions locales acceptées sont `.mp4` et `.webm`, avec un nom de fichier limité aux lettres ASCII, chiffres, points, traits d’union et soulignés. L’URL locale doit commencer par `/videos/`. Pour les fichiers très volumineux en production, configurez un hébergement/CDN vidéo autorisé plutôt que de déployer des fichiers lourds avec le code source.

## Mode vidéo officielle intégrée

Pour une URL YouTube officielle en HTTPS, le clic sur la vignette, le titre ou le bouton « Lire ici » affiche un lecteur intégré dans la carte. La page du site ne navigue pas vers youtube.com. Le flux reste néanmoins chargé depuis YouTube et nécessite une connexion Internet; le navigateur peut aussi afficher les contrôles ou liens propres à YouTube. Une piste audio française ou des sous-titres ne sont disponibles que si l’éditeur les fournit.

**Ne publiez pas de séquences de matchs dont vous ne détenez pas les droits de diffusion.** L’intégration d’un lecteur externe n’équivaut pas à une autorisation de télécharger puis réhéberger son fichier.

## Recherche de matchs (Sénégal contre n’importe quel adversaire)

- La barre de recherche propose les adversaires (76 du PDF + Irak) du fichier `frontend/js/videos-page.js` (constante `opponents`, issue du répertoire PDF) et affiche, pour chaque adversaire reconnu, le nombre de matchs recensés et la dernière année.
- Pour **trouver et lire des matchs qui ne sont pas dans le catalogue**, le serveur interroge l’API officielle YouTube Data (`/api/public/match-search`) et la page lit les résultats **dans la page** (lecteur intégré, sans quitter le site). Il faut pour cela une clé gratuite :
  1. Google Cloud Console → créer un projet → activer « YouTube Data API v3 » → créer une clé API.
  2. En local (PowerShell) : `$env:YOUTUBE_API_KEY="votre_cle"; npm.cmd run dev`. Sur Vercel : variable d’environnement `YOUTUBE_API_KEY`.
- Sans clé, la page affiche un message et un lien « Chercher ce match sur YouTube » qui s’ouvre dans un nouvel onglet.
- Les vidéos lues en **vraiment local** restent celles que vous placez dans `frontend/videos/` (voir plus haut).

## Ajouter la vidéo d’un match à un adversaire

Dans `frontend/js/videos-page.js`, complétez la constante `matchVideos` : `"Ghana": [{ id: "IDENTIFIANT_YOUTUBE", title: "Sénégal – Ghana (2–1) : CAN 2008" }]`. L’identifiant est la fin du lien YouTube après `v=`. La vidéo apparaît dans « Matchs trouvés » quand on tape ou clique ce pays, et se lit dans la page. Pour un fichier réellement local, voir la procédure plus haut.
