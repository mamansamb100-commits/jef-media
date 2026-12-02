(() => {
    const endpoint = "/api/public/content";
    const grid = document.getElementById("videosGrid");
    const status = document.getElementById("videoStatus");
    const count = document.getElementById("videoCount");
    const search = document.getElementById("videoSearch");
    const resetSearch = document.getElementById("videoSearchReset");
    const empty = document.getElementById("videosEmpty");
    const filters = [...document.querySelectorAll("[data-video-filter]")];
    const socialGrid = document.getElementById("socialVideosGrid");
    const socialStatus = document.getElementById("socialVideoStatus");
    const socialEmpty = document.getElementById("socialVideosEmpty");
    let videos = [];
    let activeCategory = "all";
    let activePlayback = null;
    const finder = document.getElementById("matchFinder");
    const finderTitle = document.getElementById("matchFinderTitle");
    const finderInfo = document.getElementById("matchFinderInfo");
    const finderStatus = document.getElementById("matchFinderStatus");
    const finderGrid = document.getElementById("matchFinderGrid");
    const finderFallback = document.getElementById("matchFinderFallback");
    const suggestions = document.getElementById("matchSuggestions");
    const opponents = [
        {"pays":"Afrique du Sud","matchs":9,"derniere_annee":2021,"recherche":["afrique du sud","south africa"]},
        {"pays":"Algérie","matchs":25,"derniere_annee":2023,"recherche":["algeria","algerie"]},
        {"pays":"Angola","matchs":6,"derniere_annee":2013,"recherche":["angola"]},
        {"pays":"Bolivie","matchs":2,"derniere_annee":2022,"recherche":["bolivia","bolivie"]},
        {"pays":"Botswana","matchs":3,"derniere_annee":2025,"recherche":["botswana"]},
        {"pays":"Brésil","matchs":3,"derniere_annee":2025,"recherche":["brazil","bresil"]},
        {"pays":"Burkina Faso","matchs":17,"derniere_annee":2024,"recherche":["burkina faso"]},
        {"pays":"Burundi","matchs":6,"derniere_annee":2024,"recherche":["burundi"]},
        {"pays":"Bénin","matchs":13,"derniere_annee":2025,"recherche":["benin"]},
        {"pays":"Cameroun","matchs":20,"derniere_annee":2024,"recherche":["cameroon","cameroun"]},
        {"pays":"Cap-Vert","matchs":20,"derniere_annee":2022,"recherche":["cabo verde","cap vert","cape verde"]},
        {"pays":"Chine","matchs":2,"derniere_annee":1974,"recherche":["china","chine"]},
        {"pays":"Colombie","matchs":2,"derniere_annee":2018,"recherche":["colombia","colombie"]},
        {"pays":"Comores","matchs":null,"derniere_annee":null,"recherche":["comores","comoros"]},
        {"pays":"Congo","matchs":13,"derniere_annee":2025,"recherche":["congo","congo brazzaville"]},
        {"pays":"Corée du Sud","matchs":4,"derniere_annee":2018,"recherche":["coree du sud","korea","south korea"]},
        {"pays":"Croatie","matchs":1,"derniere_annee":2018,"recherche":["croatia","croatie"]},
        {"pays":"Danemark","matchs":3,"derniere_annee":2010,"recherche":["danemark","denmark"]},
        {"pays":"Eswatini","matchs":4,"derniere_annee":2022,"recherche":["eswatini"]},
        {"pays":"France","matchs":1,"derniere_annee":2002,"recherche":["france"]},
        {"pays":"Gabon","matchs":8,"derniere_annee":2024,"recherche":["gabon"]},
        {"pays":"Gambie","matchs":27,"derniere_annee":2024,"recherche":["gambia","gambie"]},
        {"pays":"Ghana","matchs":19,"derniere_annee":2015,"recherche":["ghana"]},
        {"pays":"Grèce","matchs":1,"derniere_annee":2010,"recherche":["grece","greece"]},
        {"pays":"Guinée","matchs":53,"derniere_annee":2024,"recherche":["guinea","guinee"]},
        {"pays":"Guinée équatoriale","matchs":4,"derniere_annee":2022,"recherche":["equatorial guinea","guinee equatoriale"]},
        {"pays":"Guinée-Bissau","matchs":18,"derniere_annee":2020,"recherche":["guinea bissau","guinee bissau"]},
        {"pays":"Indonésie","matchs":1,"derniere_annee":1982,"recherche":["indonesia","indonesie"]},
        {"pays":"Irak","matchs":null,"derniere_annee":2026,"recherche":["irak","iraq"]},
        {"pays":"Iran","matchs":2,"derniere_annee":2022,"recherche":["iran"]},
        {"pays":"Irlande","matchs":1,"derniere_annee":2025,"recherche":["ireland","irlande"]},
        {"pays":"Japon","matchs":4,"derniere_annee":2018,"recherche":["japan","japon"]},
        {"pays":"Kenya","matchs":5,"derniere_annee":2025,"recherche":["kenya"]},
        {"pays":"Lesotho","matchs":2,"derniere_annee":2003,"recherche":["lesotho"]},
        {"pays":"Liberia","matchs":20,"derniere_annee":2024,"recherche":["liberia"]},
        {"pays":"Libye","matchs":6,"derniere_annee":2017,"recherche":["libya","libye"]},
        {"pays":"Luxembourg","matchs":1,"derniere_annee":2018,"recherche":["luxembourg"]},
        {"pays":"Madagascar","matchs":5,"derniere_annee":2023,"recherche":["madagascar"]},
        {"pays":"Malaisie","matchs":1,"derniere_annee":1982,"recherche":["malaisie","malaysia"]},
        {"pays":"Malawi","matchs":7,"derniere_annee":2024,"recherche":["malawi"]},
        {"pays":"Mali","matchs":44,"derniere_annee":2026,"recherche":["mali"]},
        {"pays":"Maroc","matchs":38,"derniere_annee":2026,"recherche":["maroc","morocco"]},
        {"pays":"Maurice","matchs":2,"derniere_annee":2011,"recherche":["maurice","mauritius"]},
        {"pays":"Mauritanie","matchs":19,"derniere_annee":2025,"recherche":["mauritania","mauritanie"]},
        {"pays":"Mexique","matchs":2,"derniere_annee":2016,"recherche":["mexico","mexique"]},
        {"pays":"Mozambique","matchs":9,"derniere_annee":2023,"recherche":["mozambique"]},
        {"pays":"Namibie","matchs":8,"derniere_annee":2021,"recherche":["namibia","namibie"]},
        {"pays":"Niger","matchs":8,"derniere_annee":2016,"recherche":["niger"]},
        {"pays":"Nigeria","matchs":23,"derniere_annee":2025,"recherche":["nigeria"]},
        {"pays":"Norvège","matchs":1,"derniere_annee":2006,"recherche":["norvege","norway"]},
        {"pays":"Oman","matchs":4,"derniere_annee":2009,"recherche":["oman"]},
        {"pays":"Ouganda","matchs":8,"derniere_annee":2025,"recherche":["ouganda","uganda"]},
        {"pays":"Ouzbékistan","matchs":1,"derniere_annee":2018,"recherche":["ouzbekistan","uzbekistan"]},
        {"pays":"Pays-Bas","matchs":1,"derniere_annee":2022,"recherche":["holland","hollande","netherlands","pays bas"]},
        {"pays":"Pologne","matchs":1,"derniere_annee":2018,"recherche":["poland","pologne"]},
        {"pays":"Pérou","matchs":null,"derniere_annee":null,"recherche":["perou","peru"]},
        {"pays":"Qatar","matchs":1,"derniere_annee":2022,"recherche":["qatar"]},
        {"pays":"RD Congo","matchs":17,"derniere_annee":2025,"recherche":["congo kinshasa","dr congo","drc","rd congo"]},
        {"pays":"Rwanda","matchs":3,"derniere_annee":2023,"recherche":["rwanda"]},
        {"pays":"République centrafricaine","matchs":1,"derniere_annee":1989,"recherche":["centrafrique","central african republic","republique centrafricaine"]},
        {"pays":"Sierra Leone","matchs":20,"derniere_annee":2017,"recherche":["sierra leone"]},
        {"pays":"Singapour","matchs":null,"derniere_annee":null,"recherche":["singapore","singapour"]},
        {"pays":"Soudan","matchs":7,"derniere_annee":2026,"recherche":["soudan","sudan"]},
        {"pays":"Soudan du Sud","matchs":2,"derniere_annee":2025,"recherche":["soudan du sud","south sudan"]},
        {"pays":"Suède","matchs":1,"derniere_annee":2002,"recherche":["suede","sweden"]},
        {"pays":"Tanzanie","matchs":3,"derniere_annee":2019,"recherche":["tanzania","tanzanie"]},
        {"pays":"Togo","matchs":29,"derniere_annee":2025,"recherche":["togo"]},
        {"pays":"Tunisie","matchs":21,"derniere_annee":2019,"recherche":["tunisia","tunisie"]},
        {"pays":"Turquie","matchs":1,"derniere_annee":2002,"recherche":["turkey","turkiye","turquie"]},
        {"pays":"Uruguay","matchs":1,"derniere_annee":2002,"recherche":["uruguay"]},
        {"pays":"Zambie","matchs":14,"derniere_annee":2022,"recherche":["zambia","zambie"]},
        {"pays":"Zimbabwe","matchs":9,"derniere_annee":2022,"recherche":["zimbabwe"]},
        {"pays":"Égypte","matchs":16,"derniere_annee":2026,"recherche":["egypt","egypte"]},
        {"pays":"Émirats arabes unis","matchs":1,"derniere_annee":1994,"recherche":["emirats arabes unis","uae","united arab emirates"]},
        {"pays":"Équateur","matchs":2,"derniere_annee":2022,"recherche":["ecuador","equateur"]},
        {"pays":"Érythrée","matchs":2,"derniere_annee":1999,"recherche":["eritrea","erythree"]},
        {"pays":"Éthiopie","matchs":4,"derniere_annee":1997,"recherche":["ethiopia","ethiopie"]}
    ];
    let finderTimer = 0;
    let finderQuery = "";
    let finderController = null;
    let lastCatalogCount = 0;
    const finderStopWords = new Set(["senegal", "lions", "vs", "v", "contre", "match", "matchs", "x", "et", "face", "a"]);

    const categoryLabels = {
        match: "Match & résumé",
        interview: "Interview",
        entrainement: "Coulisses & entraînement",
        football: "Football",
        analyse: "Analyse",
        actualite: "Actualité",
        autre: "Autre sport"
    };

    function normalize(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/\p{Diacritic}/gu, "")
            .toLocaleLowerCase("fr-FR")
            .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
            .trim();
    }

    function sourceAndSummary(description) {
        const text = String(description || "").trim();
        const match = text.match(/^(FIFA|CAF TV|FSF TV)\s*[—–-]\s*/i);
        const summary = match ? text.slice(match[0].length).trim() : text;
        return {
            source: match ? match[1].toUpperCase() : "SOURCE VIDÉO",
            summary,
            frenchSummary: /^Résumé en français\s*:/i.test(summary)
        };
    }

    function isLocalVideoPath(value) {
        return typeof value === "string"
            && /^\/videos\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:mp4|webm)$/i.test(value)
            && !value.includes("..");
    }

    function watchUrl(value) {
        if (isLocalVideoPath(value)) return String(value);
        try {
            const url = new URL(String(value || ""), window.location.origin);
            if (url.protocol !== "https:") return "";
            if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(url.hostname)) {
                url.searchParams.set("hl", "fr");
            }
            return url.href;
        } catch {
            return "";
        }
    }

    function youtubeVideoId(value) {
        try {
            const url = new URL(String(value || ""));
            if (url.hostname === "youtu.be") {
                const shortId = url.pathname.slice(1).split("/")[0];
                return /^[\w-]{11}$/.test(shortId) ? shortId : "";
            }
            if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) return "";
            const id = url.searchParams.get("v") || url.pathname.match(/^\/embed\/([\w-]{11})/)?.[1] || "";
            return /^[\w-]{11}$/.test(id) ? id : "";
        } catch {
            return "";
        }
    }

    function socialPlatform(video) {
        try {
            const hostname = new URL(String(video.video_url || "")).hostname.toLowerCase();
            if (["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com"].includes(hostname)) return "tiktok";
            if (["instagram.com", "www.instagram.com", "m.instagram.com"].includes(hostname)) return "instagram";
        } catch {}
        const platform = String(video.platform || "").toLocaleLowerCase("fr-FR");
        if (platform === "tiktok") return "tiktok";
        if (["reel", "instagram"].includes(platform)) return "instagram";
        return "";
    }

    function socialEmbedUrl(value) {
        try {
            const url = new URL(String(value || ""));
            const hostname = url.hostname.toLowerCase();
            if (["tiktok.com", "www.tiktok.com", "m.tiktok.com"].includes(hostname)) {
                const id = url.pathname.match(/\/video\/(\d+)/)?.[1];
                return id ? `https://www.tiktok.com/player/v1/${encodeURIComponent(id)}?autoplay=1` : "";
            }
            if (["instagram.com", "www.instagram.com", "m.instagram.com"].includes(hostname)) {
                const match = url.pathname.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
                if (!match) return "";
                const kind = match[1].toLowerCase().startsWith("reel") ? "reel" : "p";
                return `https://www.instagram.com/${kind}/${encodeURIComponent(match[2])}/embed/`;
            }
        } catch {}
        return "";
    }

    function thumbnailUrl(video) {
        const localImage = String(video.image_url || "");
        if (/^\/image\/[A-Za-z0-9/_-]+\.(?:jpe?g|png|webp)$/i.test(localImage) && !localImage.includes("..")) {
            return localImage;
        }
        try {
            const image = new URL(String(video.image_url || ""), window.location.origin);
            if (image.protocol === "https:") return image.href;
        } catch {}

        const url = watchUrl(video.video_url);
        if (!url) return "";
        try {
            const parsed = new URL(url);
            const id = parsed.hostname === "youtu.be"
                ? parsed.pathname.slice(1)
                : parsed.searchParams.get("v");
            return id && /^[\w-]{6,20}$/.test(id) ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : "";
        } catch {
            return "";
        }
    }

    function categoryLabel(category) {
        const key = String(category || "autre").toLocaleLowerCase("fr-FR");
        return categoryLabels[key] || key.replace(/[-_]/g, " ");
    }

    function makePlayButton(video, className, label) {
        if (!watchUrl(video.video_url)) return null;
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = label;
        const accessibleLabel = !label
            ? `Regarder la vidéo : ${video.title}`
            : label === video.title ? label : `${label} : ${video.title}`;
        button.setAttribute("aria-label", accessibleLabel);
        button.addEventListener("click", () => startPlayback(video, button));
        return button;
    }

    function stopActivePlayback() {
        if (!activePlayback) return;
        const { media, player, poster } = activePlayback;
        if (player.tagName === "IFRAME") {
            player.src = "about:blank";
        } else if (player.tagName === "VIDEO") {
            player.pause();
            player.removeAttribute("src");
            player.load();
        }
        media.replaceChildren(...poster.map((node) => node.cloneNode(true)));
        media.classList.remove("is-playing");
        activePlayback = null;
    }

    function startPlayback(video, trigger) {
        const container = trigger.closest(".video-card");
        const media = container?.querySelector(".video-card-media");
        if (!media) return;
        stopActivePlayback();

        const url = String(video.video_url || "");
        let player;
        if (isLocalVideoPath(url)) {
            player = document.createElement("video");
            player.src = url;
            player.controls = true;
            player.playsInline = true;
            player.preload = "metadata";
            player.setAttribute("aria-label", `Lecture locale : ${video.title}`);
        } else {
            const youtubeId = youtubeVideoId(url);
            const socialUrl = socialEmbedUrl(url);
            if (youtubeId) {
                player = document.createElement("iframe");
                player.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&hl=fr&rel=0`;
                player.title = `Lecture vidéo : ${video.title}`;
                player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
                player.referrerPolicy = "strict-origin-when-cross-origin";
                player.allowFullscreen = true;
            } else if (socialUrl) {
                player = document.createElement("iframe");
                player.src = socialUrl;
                player.title = `Média ${socialPlatform(video) === "tiktok" ? "TikTok" : "Instagram"} : ${video.title}`;
                player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
                player.referrerPolicy = "strict-origin-when-cross-origin";
                player.allowFullscreen = true;
            } else {
                const notice = document.createElement("span");
                notice.className = "video-unavailable-message";
                notice.textContent = socialPlatform(video)
                    ? "Ce lien social doit être une URL publique complète et compatible. Le contenu reste hébergé par sa plateforme, il n’est pas lu localement."
                    : "Ce lien ne permet pas une lecture intégrée. Utilisez une source officielle compatible ou un fichier local autorisé.";
                media.replaceChildren(notice);
                return;
            }
        }

        const poster = [...media.childNodes].map((node) => node.cloneNode(true));
        player.className = "video-inline-player";
        media.replaceChildren(player);
        media.classList.add("is-playing");
        activePlayback = { media, player, poster };
        player.focus?.();
    }

    function sourceLabel(video) {
        if (video.badge) return String(video.badge);
        if (isLocalVideoPath(video.video_url)) return "LOCAL";
        const social = socialPlatform(video);
        if (social === "tiktok") return "TIKTOK";
        if (social === "instagram") return "INSTAGRAM";
        return sourceAndSummary(video.description).source;
    }

    function makeCard(video) {
        const card = document.createElement("article");
        card.className = "video-card";
        card.dataset.category = String(video.category || "autre").toLocaleLowerCase("fr-FR");

        const media = makePlayButton(video, "video-card-media", "");
        if (!media) return null;

        const imageUrl = thumbnailUrl(video);
        if (imageUrl) {
            const image = document.createElement("img");
            image.src = imageUrl;
            image.alt = String(video.image_alt || `Vignette : ${video.title}`);
            image.loading = "lazy";
            image.decoding = "async";
            image.addEventListener("error", () => image.remove(), { once: true });
            media.append(image);
        }
        const source = sourceLabel(video);
        const sourceBadge = document.createElement("span");
        sourceBadge.className = "video-source-badge";
        sourceBadge.textContent = source;
        media.append(sourceBadge);

        const playMark = document.createElement("span");
        playMark.className = "video-play-mark";
        playMark.setAttribute("aria-hidden", "true");
        playMark.textContent = "▶";
        media.append(playMark);

        const body = document.createElement("div");
        body.className = "video-card-body";

        const category = document.createElement("span");
        category.className = "video-card-category";
        category.textContent = categoryLabel(video.category);

        const heading = document.createElement("h3");
        heading.className = "video-card-title";
        const titleButton = makePlayButton(video, "video-card-title-button", String(video.title || "Vidéo sportive"));
        if (titleButton) heading.append(titleButton);
        else heading.textContent = String(video.title || "Vidéo sportive");

        const { summary, frenchSummary } = sourceAndSummary(video.description);
        const summaryLabel = document.createElement("span");
        summaryLabel.className = "video-summary-label";
        summaryLabel.textContent = frenchSummary ? "Description en français" : "Description";

        const description = document.createElement("p");
        description.className = "video-card-summary";
        description.textContent = summary || "Retrouvez cette vidéo chez son éditeur.";

        const captionHelp = document.createElement("p");
        captionHelp.className = "video-card-caption-help";
        captionHelp.textContent = socialPlatform(video)
            ? "Lecture intégrée fournie par la plateforme; connexion Internet nécessaire, non locale."
            : "Audio et sous-titres français : disponibilité selon la vidéo et la plateforme.";

        const cta = makePlayButton(video, "video-card-cta", isLocalVideoPath(video.video_url) ? "Lire sur VOTRE MÉDIA ▶" : "Lire ici ▶");
        body.append(category, heading, summaryLabel, description, captionHelp);
        if (cta) body.append(cta);
        card.append(media, body);
        return card;
    }

    function findOpponents(value) {
        const rest = normalize(value).split(" ").filter((token) => token && !finderStopWords.has(token)).join(" ");
        if (rest.length < 3) return [];
        return opponents.filter((opponent) => opponent.recherche.some((key) => key.startsWith(rest) || ` ${rest} `.includes(` ${key} `)));
    }

    function describeOpponents(found) {
        return found.map((opponent) => {
            const played = opponent.matchs === null ? "nombre de matchs non indiqué" : `${opponent.matchs} ${opponent.matchs > 1 ? "matchs recensés" : "match recensé"}`;
            const last = opponent.derniere_annee ? `, dernier en ${opponent.derniere_annee}` : "";
            return `Sénégal – ${opponent.pays} : ${played}${last}.`;
        }).join(" ");
    }

    function youtubeSearchLink(query) {
        const link = document.createElement("a");
        link.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(/s[eé]n[eé]gal/i.test(query) ? query : `Sénégal ${query}`)}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Chercher ce match sur YouTube (s’ouvre dans un nouvel onglet)";
        return link;
    }

    function hideFinder() {
        window.clearTimeout(finderTimer);
        finderController?.abort();
        finderQuery = "";
        if (finder) finder.hidden = true;
        finderGrid?.replaceChildren();
    }

    async function runFinder(rawQuery) {
        const found = findOpponents(rawQuery);
        finderController?.abort();
        finderController = new AbortController();
        const { signal } = finderController;
        finder.hidden = false;
        finderTitle.textContent = `Matchs trouvés pour « ${rawQuery.trim()} »`;
        finderInfo.textContent = describeOpponents(found);
        finderInfo.hidden = found.length === 0;
        finderGrid.replaceChildren();
        finderFallback.hidden = true;
        finderStatus.textContent = "Recherche des matchs en cours…";
        let result = null;
        try {
            const response = await fetch(`/api/public/match-search?q=${encodeURIComponent(rawQuery.trim())}`, { headers: { Accept: "application/json" }, signal });
            if (response.ok) result = await response.json();
        } catch (error) {
            if (error?.name === "AbortError") return;
        }
        if (signal.aborted) return;
        const curated = found.flatMap((opponent) => (matchVideos[opponent.pays] || []).map((video) => ({
            id: video.id, title: video.title, channel: video.source || "", published: "",
            thumbnail: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`
        })));
        const fetched = Array.isArray(result?.items) ? result.items : [];
        const items = [...curated, ...fetched.filter((item) => !curated.some((known) => known.id === item.id))];
        const cards = items.map((item) => makeCard({
            title: item.title,
            description: [item.channel, item.published].filter(Boolean).join(" · "),
            category: "match",
            video_url: `https://www.youtube.com/watch?v=${item.id}`,
            image_url: item.thumbnail,
            badge: "YOUTUBE"
        })).filter(Boolean);
        finderGrid.replaceChildren(...cards);
        if (cards.length) {
            finderStatus.textContent = `${cards.length} ${cards.length === 1 ? "match trouvé" : "matchs trouvés"} · lecture dans cette page`;
        } else {
            const showNothing = lastCatalogCount === 0 || found.length > 0;
            finderStatus.textContent = result?.configured === false
                ? "La recherche étendue n’est pas encore activée sur ce serveur (clé YOUTUBE_API_KEY manquante)."
                : "Aucun match jouable n’a été trouvé pour cette recherche.";
            finderFallback.replaceChildren(youtubeSearchLink(rawQuery));
            finderFallback.hidden = false;
            if (!showNothing) finder.hidden = true;
        }
    }

    function scheduleFinder() {
        const rawQuery = String(search?.value || "").trim();
        const meaningful = normalize(rawQuery).split(" ").filter((token) => token && !finderStopWords.has(token)).join("");
        if (meaningful.length < 3) {
            hideFinder();
            return;
        }
        if (rawQuery === finderQuery) return;
        finderQuery = rawQuery;
        window.clearTimeout(finderTimer);
        finderTimer = window.setTimeout(() => runFinder(rawQuery), 500);
    }

    /* Vidéos à lire dans la page, par adversaire. Pour en ajouter : { id: "IDENTIFIANT_YOUTUBE", title: "Sénégal – Pays (score) : compétition, année" }.
       Le nom du pays doit être écrit comme dans la liste « opponents » ci-dessus. */
    const matchVideos = {
        "Irak": [{ id: "6N2BzwoMrCw", title: "Sénégal – Irak (5–0) : les temps forts du Mondial 2026", source: "FIFA" }]
    };
    const opponentsList = document.getElementById("opponentsList");
    opponentsList?.replaceChildren(...opponents.map((opponent) => {
        const link = document.createElement("a");
        link.className = "opponent-chip";
        link.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(`Sénégal ${opponent.pays} match`)}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", `Regarder les matchs Sénégal – ${opponent.pays} sur YouTube (nouvel onglet)`);
        const name = document.createElement("strong");
        name.textContent = `Sénégal – ${opponent.pays}`;
        const detail = document.createElement("span");
        detail.textContent = opponent.matchs === null ? "—" : String(opponent.matchs);
        link.append(name, detail);
        return link;
    }));

    const popularOpponents = ["Guinée", "Mali", "Maroc", "Gambie", "Togo", "Algérie", "Nigeria", "Égypte"];
    let suggestionIndex = -1;

    function opponentSuggestions(value) {
        const rest = normalize(value).split(" ").filter((token) => token && !finderStopWords.has(token)).join(" ");
        if (!rest) return popularOpponents.map((name) => opponents.find((item) => item.pays === name)).filter(Boolean);
        const starts = opponents.filter((item) => item.recherche.some((key) => key.startsWith(rest)));
        const contains = opponents.filter((item) => !starts.includes(item) && item.recherche.some((key) => key.includes(rest)));
        return [...starts, ...contains].slice(0, 8);
    }

    function hideSuggestions() {
        if (!suggestions) return;
        suggestions.hidden = true;
        suggestionIndex = -1;
        search?.setAttribute("aria-expanded", "false");
    }

    function chooseSuggestion(opponent) {
        search.value = `Sénégal ${opponent.pays}`;
        hideSuggestions();
        render();
        search.focus();
    }

    function showSuggestions() {
        if (!suggestions || !search) return;
        const list = opponentSuggestions(search.value);
        if (!list.length) return hideSuggestions();
        suggestions.replaceChildren(...list.map((opponent, index) => {
            const item = document.createElement("li");
            item.setAttribute("role", "option");
            item.id = `matchSuggestion${index}`;
            const title = document.createElement("strong");
            title.textContent = `Sénégal – ${opponent.pays}`;
            const detail = document.createElement("span");
            detail.textContent = opponent.matchs === null
                ? (opponent.derniere_annee ? `dernier match en ${opponent.derniere_annee}` : "nombre de matchs non indiqué")
                : `${opponent.matchs} ${opponent.matchs > 1 ? "matchs" : "match"}${opponent.derniere_annee ? ` · dernier en ${opponent.derniere_annee}` : ""}`;
            item.append(title, detail);
            item.addEventListener("mousedown", (event) => {
                event.preventDefault();
                chooseSuggestion(opponent);
            });
            return item;
        }));
        suggestions.hidden = false;
        suggestionIndex = -1;
        search.setAttribute("aria-expanded", "true");
    }

    function moveSuggestion(step) {
        const items = [...(suggestions?.children || [])];
        if (!items.length) return;
        suggestionIndex = (suggestionIndex + step + items.length) % items.length;
        items.forEach((item, index) => item.classList.toggle("is-active", index === suggestionIndex));
        search.setAttribute("aria-activedescendant", items[suggestionIndex].id);
    }

    search?.addEventListener("focus", showSuggestions);
    search?.addEventListener("input", showSuggestions);
    search?.addEventListener("blur", hideSuggestions);
    search?.addEventListener("keydown", (event) => {
        if (suggestions?.hidden) return;
        if (event.key === "ArrowDown") { event.preventDefault(); moveSuggestion(1); }
        else if (event.key === "ArrowUp") { event.preventDefault(); moveSuggestion(-1); }
        else if (event.key === "Escape") hideSuggestions();
        else if (event.key === "Enter" && suggestionIndex >= 0) {
            event.preventDefault();
            const list = opponentSuggestions(search.value);
            if (list[suggestionIndex]) chooseSuggestion(list[suggestionIndex]);
        }
    });

    function render() {
        stopActivePlayback();
        const query = normalize(search?.value);
        const queryTokens = query.split(" ").filter(Boolean);
        const playable = videos.filter((video) => watchUrl(video.video_url));
        const matchesCategory = (video) => activeCategory === "all"
            || String(video.category || "").toLocaleLowerCase("fr-FR") === activeCategory;
        const matchesQuery = (video) => {
            const haystack = normalize(`${video.title || ""} ${video.description || ""} ${video.category || ""} ${video.platform || ""} ${video.video_url || ""}`);
            return queryTokens.length === 0 || queryTokens.every((token) => haystack.includes(token));
        };
        const visible = playable.filter((video) => matchesCategory(video) && matchesQuery(video));
        const socialVideos = visible.filter((video) => Boolean(socialPlatform(video)));
        const libraryVideos = visible.filter((video) => !socialPlatform(video));
        const cards = libraryVideos.map(makeCard).filter(Boolean);
        const socialCards = socialVideos.map(makeCard).filter(Boolean);
        grid.replaceChildren(...cards);
        socialGrid.replaceChildren(...socialCards);

        filters.forEach((button) => {
            const filter = button.dataset.videoFilter || "all";
            const matchingCount = filter === "all"
                ? playable.length
                : playable.filter((video) => String(video.category || "").toLocaleLowerCase("fr-FR") === filter).length;
            const countBadge = button.querySelector("[data-filter-count]");
            if (countBadge) countBadge.textContent = String(matchingCount);
        });

        lastCatalogCount = visible.length;
        count.textContent = String(visible.length);
        empty.hidden = visible.length > 0;
        status.textContent = visible.length
            ? `${visible.length} ${visible.length === 1 ? "vidéo disponible" : "vidéos disponibles"} dans le catalogue · lecture intégrée ou fichier local autorisé`
            : "Aucune vidéo du catalogue ne correspond. La recherche ne parcourt pas tout le Web.";

        const socialCatalogCount = playable.filter((video) => Boolean(socialPlatform(video))).length;
        if (socialStatus) {
            socialStatus.textContent = socialVideos.length
                ? `${socialVideos.length} ${socialVideos.length === 1 ? "média social affiché" : "médias sociaux affichés"} · hébergés par leur plateforme`
                : socialCatalogCount
                    ? "Aucun média TikTok/Instagram ne correspond aux filtres ou à la recherche."
                    : "Aucun lien public TikTok ou Instagram n’a encore été ajouté au catalogue.";
        }
        if (socialEmpty) {
            const title = socialEmpty.querySelector("strong");
            const message = socialEmpty.querySelector("span");
            if (socialCatalogCount) {
                if (title) title.textContent = "Aucun média social ne correspond à vos filtres.";
                if (message) message.textContent = "Réinitialisez la recherche ou choisissez « Tout » pour afficher les liens TikTok et Instagram déjà présents dans le catalogue.";
            } else {
                if (title) title.textContent = "Aucun média TikTok ou Instagram n’a encore été ajouté.";
                if (message) message.textContent = "Ajoutez un lien public officiel dans le catalogue pour l’afficher ici. Le lecteur intégré reste hébergé par la plateforme et nécessite une connexion Internet.";
            }
            socialEmpty.hidden = socialVideos.length > 0;
        }
        scheduleFinder();
    }

    filters.forEach((button) => {
        button.addEventListener("click", () => {
            activeCategory = button.dataset.videoFilter || "all";
            filters.forEach((item) => {
                const active = item === button;
                item.classList.toggle("is-active", active);
                item.setAttribute("aria-pressed", String(active));
            });
            render();
        });
    });

    search?.addEventListener("input", render);
    resetSearch?.addEventListener("click", () => {
        if (search) search.value = "";
        hideFinder();
        activeCategory = "all";
        filters.forEach((button) => {
            const active = button.dataset.videoFilter === "all";
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", String(active));
        });
        render();
        search?.focus();
    });

    const menuButton = document.getElementById("menuButton");
    menuButton?.addEventListener("click", () => {
        const expanded = menuButton.getAttribute("aria-expanded") === "true";
        menuButton.setAttribute("aria-expanded", String(!expanded));
    });

    async function loadVideos() {
        try {
            const response = await fetch(endpoint, {
                headers: { Accept: "application/json" },
                cache: "no-store"
            });
            if (!response.ok) throw new Error("La médiathèque ne répond pas.");
            const data = await response.json();
            videos = Array.isArray(data.videos) ? data.videos : [];
            render();
        } catch {
            count.textContent = "0";
            status.textContent = "Les vidéos ne sont pas disponibles pour le moment.";
            empty.hidden = false;
            if (socialStatus) socialStatus.textContent = "Les médias sociaux ne sont pas disponibles pour le moment.";
            if (socialEmpty) socialEmpty.hidden = false;
        }
    }

    loadVideos();
})();
