import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("La page Vidéos reprend le style d’origine et lit les sources dans la page", async () => {
  const html = await read("../frontend/pages/videos.html");
  const css = await read("../frontend/css/videos-page.css");
  const js = await read("../frontend/js/videos-page.js");

  assert.match(html, /\.\.\/css\/style\.css/);
  assert.match(html, /\.\.\/css\/videos-page\.css/);
  assert.match(html, /\.\.\/js\/videos-page\.js/);
  assert.equal([...html.matchAll(/class="logo-main">VOTRE<\/span>/g)].length, 2);
  assert.equal([...html.matchAll(/class="logo-sub">MÉDIA<\/span>/g)].length, 2);
  assert.match(html, /VOTRE MÉDIA · VIDÉOS DU SÉNÉGAL/);
  assert.doesNotMatch(html, /\bJEF\b/i);
  assert.match(html, /Traduire automatiquement/);
  assert.match(html, /l’audio original peut être dans une autre langue/);
  assert.match(html, /id="videosGrid"/);
  assert.match(html, /id="videoSearchReset"/);
  assert.match(html, /data-filter-count/);
  assert.match(html, /Médias TikTok &amp; Instagram/);
  assert.match(html, /pas d’une recherche sur tout le Web/);
  assert.doesNotMatch(html, /<iframe|playerFrame/i);
  assert.match(js, /\/api\/public\/content/);
  assert.match(js, /youtube-nocookie\.com\/embed/);
  assert.doesNotMatch(js, /window\.open/);
  assert.match(js, /ne permet pas une lecture intégrée/);
  assert.match(js, /document\.createElement\("iframe"\)/);
  assert.match(js, /document\.createElement\("video"\)/);
  assert.match(js, /function isLocalVideoPath/);
	assert.match(js, /function stopActivePlayback\(\)/);
	assert.match(js, /socialEmbedUrl/);
	assert.match(js, /videoSearchReset/);
	assert.match(js, /matchingCount/);
  assert.match(js, /searchParams\.set\("hl", "fr"\)/);
  assert.match(js, /Description en français/);
  assert.match(js, /const playable = videos\.filter\(\(video\) => watchUrl\(video\.video_url\)\);/);
  assert.match(css, /\.videos-page \.videos-grid/);
  assert.match(css, /\.videos-page \.videos-grid \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(css, /\.video-inline-player/);
  assert.match(css, /@media \(max-width: 700px\)/);
});

test("La recherche vidéo retrouve les équipes malgré les accents et les séparateurs", async () => {
  const js = await read("../frontend/js/videos-page.js");
  const normalizeSource = js.match(/function normalize\(value\) \{[\s\S]*?\n    \}/)?.[0];
  assert.ok(normalizeSource, "normalisation de recherche absente");
  const normalize = vm.runInNewContext(`(() => { ${normalizeSource}; return normalize; })()`);
  const videoText = normalize("Sénégal – Irak (Iraq) (5–0) : résumé de la Coupe du monde");
  const queryTokens = normalize("senegal iraq").split(" ").filter(Boolean);
  assert.ok(queryTokens.every((token) => videoText.includes(token)));
  assert.match(js, /queryTokens\.every\(\(token\) => haystack\.includes\(token\)\)/);
});

test("Le serveur conserve les 18 fiches vidéo et ajoute le résumé Sénégal–Irak par migration additive", async () => {
  const server = await read("../server.mjs");
  for (const id of ["chuhAI45g70", "iP5ZQ8Pw8Lo", "sGyzkaN5gSs", "xJdN1jBO0Eg", "V5lF-d7d_Pg", "RdkGf_mpFCY", "QrFr0G4s7yI", "SXkg_12ukOk", "RXFuWOd1hkA", "lICZ6mQv4BM", "Kd1CQx0Fu7M", "yBDRLIZfRdk", "jYSAoLG1G_8", "qkYvVcJ8wa8", "3Toik58vJp4", "Wj3NBjXB3AE", "UWjs3LM9yuU", "n-JDXzJLqLk"]) {
    assert.ok(server.includes(id), `vidéo de démonstration absente : ${id}`);
  }
  const seedBlocks = [...server.matchAll(/const \w*VideoSeeds = (\[[\s\S]*?\n\s*\]);/g)];
  const seeds = seedBlocks.flatMap((match) => vm.runInNewContext(`(${match[1]})`));
  assert.equal(seeds.length, 18);
  const additionalSeeds = vm.runInNewContext(`(${seedBlocks.at(-1)[1]})`);
  assert.ok(seeds.every(([, description, category, url]) => description.length <= 320 && Boolean(category) && url.startsWith("https://www.youtube.com/watch?v=")));
  assert.ok(additionalSeeds.every(([, , category]) => category === "match"));
  assert.ok(server.includes("6N2BzwoMrCw"), "résumé officiel Sénégal–Irak absent");
  assert.match(server, /2026-11-videos-senegal-iraq-v1/);
  assert.match(server, /CREATE TABLE IF NOT EXISTS schema_migrations/);
  assert.match(server, /2026-11-videos-official-catalog-v1/);
  assert.match(server, /2026-11-videos-match-expansion-v1/);
  assert.match(server, /SELECT id FROM videos WHERE video_url = \? LIMIT 1/);
  assert.match(server, /INSERT INTO videos/);
  assert.match(server, /parsedVideoUrl\.protocol !== "https:"/);
  assert.match(server, /Le lien de la vidéo doit utiliser HTTPS/);
  assert.match(server, /isSafeLocalVideoPath/);
  assert.match(server, /Accept-Ranges/);
  assert.match(server, /video\/mp4/);
  assert.match(server, /frame-src 'self' https:\/\/www\.youtube-nocookie\.com/);
  assert.match(server, /urlPath === "\/pages\/videos\.html"/);
  assert.match(server, /https:\/\/www\.tiktok\.com https:\/\/www\.instagram\.com/);
  const headerFunction = server.match(/function setHeaders\(response, contentType, urlPath = ""\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(headerFunction, "fonction d’en-têtes absente");
  const setHeaders = vm.runInNewContext(`(() => { ${headerFunction}; return setHeaders; })()`);
  const cspFor = (path) => {
    const headers = new Map();
    setHeaders({ setHeader: (name, value) => headers.set(name, value) }, "text/html; charset=utf-8", path);
    return headers.get("Content-Security-Policy");
  };
  assert.match(cspFor("/pages/videos.html"), /https:\/\/www\.tiktok\.com.*https:\/\/www\.instagram\.com/);
  assert.doesNotMatch(cspFor("/pages/index.html"), /tiktok\.com|instagram\.com/);
  assert.match(server, /database\.getConnection\(\)/);
  assert.match(server, /SELECT GET_LOCK\(\?, 60\)/);
  assert.match(server, /SELECT RELEASE_LOCK\(\?\)/);
  assert.match(server, /migrationConnection\.execute\(\s*"SELECT migration_id FROM schema_migrations/);
  assert.match(server, /migrationConnection\.release\(\)/);
});

test("Les fichiers locaux autorisés utilisent un chemin /videos/ MP4 ou WebM sans traversée", async () => {
  const server = await read("../server.mjs");
  const helper = server.match(/function isSafeLocalVideoPath\(value\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(helper, "validation locale absente côté serveur");
  const isSafeLocalVideoPath = vm.runInNewContext(`(() => { ${helper}; return isSafeLocalVideoPath; })()`);
  assert.equal(isSafeLocalVideoPath("/videos/senegal-match.mp4"), true);
  assert.equal(isSafeLocalVideoPath("/videos/resume-2021.WEBM"), true);
  assert.equal(isSafeLocalVideoPath("/videos/../image/final.jpg"), false);
  assert.equal(isSafeLocalVideoPath("https://youtube.com/watch?v=abcdefghijk"), false);
  assert.equal(isSafeLocalVideoPath("/videos/match.avi"), false);
  const admin = await read("../frontend/pages/admin-dashboard.html");
  assert.match(admin, /name="video_url" type="text"/);
  assert.match(admin, /frontend\/videos/);
});

test("Les liens Vidéos de l’accueil ouvrent la route réelle depuis la racine", async () => {
  const home = await read("../frontend/pages/index.html");
  const links = [...home.matchAll(/href="([^"]+)"/g)]
    .map(([, href]) => href)
    .filter((href) => /videos\.html$/.test(href));

  assert.deepEqual(links, ["/pages/videos.html", "/pages/videos.html", "/pages/videos.html", "/pages/videos.html"]);
  assert.equal(new URL(links[0], "https://jefmedia.example/").pathname, "/pages/videos.html");
  assert.match(await read("../frontend/pages/videos.html"), /<title>Vidéos sportives du Sénégal/);
});

test("La recherche de matchs couvre les adversaires du CSV et lit les résultats dans la page", async () => {
  const js = await read("../frontend/js/videos-page.js");
  const html = await read("../frontend/pages/videos.html");
  const css = await read("../frontend/css/videos-page.css");
  const server = await read("../server.mjs");
  const data = { adversaires: vm.runInNewContext(`(${js.match(/const opponents = (\[[\s\S]*?\n    \]);/)[1]})`) };

  assert.equal(data.adversaires.length, 77);
  assert.ok(data.adversaires.some((item) => item.pays === "Irak"));
  assert.ok(data.adversaires.some((item) => item.pays === "Ghana" && item.matchs === 19));
  assert.match(html, /id="matchFinder"/);
  assert.match(html, /id="matchSuggestions"/);
  assert.match(js, /function opponentSuggestions/);
  assert.match(js, /\/api\/public\/match-search/);
  assert.match(js, /function findOpponents/);
  assert.match(html, /id="opponentsList"/);
  assert.match(js, /const matchVideos/);
  assert.doesNotMatch(js, /window\.open/);
  assert.match(server, /pathname === "\/api\/public\/match-search"/);
  assert.match(server, /videoEmbeddable: "true"/);
  assert.match(server, /YOUTUBE_API_KEY/);
  assert.match(server, /https:\/\/i\.ytimg\.com/);
  assert.match(css, /\.match-finder/);
  assert.match(css, /\.videos-page \.videos-grid \{[\s\S]*?gap: 64px 48px;/);

  const source = js.match(/function normalize\(value\) \{[\s\S]*?\n    \}/)[0] + "\n" + js.match(/function findOpponents\(value\) \{[\s\S]*?\n    \}/)[0];
  const run = (query) => vm.runInNewContext(`(() => { const finderStopWords = new Set(["senegal","lions","vs","v","contre","match","matchs","x","et","face","a"]); const opponents = ${JSON.stringify(data.adversaires)}; ${source}; return JSON.stringify(findOpponents(${JSON.stringify(query)}).map((item) => item.pays)); })()`);
  const pays = (query) => JSON.parse(run(query));
  assert.deepEqual(pays("Sénégal Ghana"), ["Ghana"]);
  assert.deepEqual(pays("senegal vs morocco"), ["Maroc"]);
  assert.deepEqual(pays("Sénégal – Côte"), []);
  assert.ok(pays("guinee").includes("Guinée-Bissau"));
});
