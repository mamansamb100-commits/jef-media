function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function formatArticleDate(value) {
    return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(value));
}

function articleUrl(article) {
    return `article.html?slug=${encodeURIComponent(article.slug)}`;
}

function articleImage(article) {
    const image = document.createElement("img");
    image.src = article.image_url;
    image.alt = article.image_alt;
    image.loading = "lazy";
    const x = Number.isFinite(Number(article.image_x)) ? Number(article.image_x) : 50;
    const y = Number.isFinite(Number(article.image_y)) ? Number(article.image_y) : 50;
    image.style.objectPosition = `${x}% ${y}%`;
    return image;
}

function applySiteSettings(settings) {
    if (settings.siteName) {
        document.querySelectorAll(".logo").forEach((logo) => {
            const [main, ...rest] = settings.siteName.trim().split(/\s+/);
            const mainText = logo.querySelector(".logo-main");
            const subText = logo.querySelector(".logo-sub");
            if (mainText) mainText.textContent = main;
            if (subText) subText.textContent = rest.join(" ");
        });
        document.title = document.title.replace(/VOTRE MÉDIA/g, settings.siteName);
    }
    if (settings.homeHeadline) {
        const headline = document.querySelector(".hero-main-content h1");
        if (headline) headline.textContent = settings.homeHeadline;
    }
    if (settings.tagline) {
        const footerTagline = document.querySelector(".footer-brand p");
        if (footerTagline) footerTagline.textContent = settings.tagline;
    }
    if (settings.maintenanceMessage) {
        const announcement = makeElement("aside", "site-announcement", settings.maintenanceMessage);
        announcement.setAttribute("role", "status");
        document.body.prepend(announcement);
    }
}

function makeFeaturedCard(article, large = false) {
    const card = makeElement("article", `featured-card${large ? " featured-card-large" : ""}`);
    const imageWrap = makeElement("div", "featured-image-wrapper");
    imageWrap.append(articleImage(article));
    imageWrap.append(makeElement("span", "image-category", article.category.toUpperCase()));

    const content = makeElement("div", "featured-card-content");
    content.append(makeElement("span", "article-date", formatArticleDate(article.created_at).toUpperCase()));
    content.append(makeElement("h3", "", article.title));
    content.append(makeElement("p", "", article.summary));
    const link = makeElement("a", "", "Lire l'article →");
    link.href = articleUrl(article);
    content.append(link);
    card.append(imageWrap, content);
    return card;
}

function makeLatestArticle(article) {
    const card = makeElement("article", "latest-article");
    card.append(articleImage(article));
    const content = makeElement("div", "latest-article-content");
    content.append(makeElement("span", "article-category", article.category.toUpperCase()));
    content.append(makeElement("h3", "", article.title));
    content.append(makeElement("p", "", article.summary));
    const meta = makeElement("div", "latest-meta");
    const duration = Math.max(1, Math.ceil(String(article.body).trim().split(/\s+/).length / 200));
    meta.append(makeElement("span", "", formatArticleDate(article.created_at)));
    meta.append(makeElement("span", "", `${duration} min`));
    content.append(meta);
    const link = makeElement("a", "latest-article-link", "Lire l'article");
    link.href = articleUrl(article);
    content.append(link);
    card.append(content);
    return card;
}

function makeSideNewsCard(article) {
    const card = makeElement("article", "side-news-card");
    card.append(articleImage(article));
    const content = makeElement("div", "side-news-content");
    content.append(makeElement("span", "small-category", article.category.toUpperCase()));
    content.append(makeElement("h2", "", article.title));
    content.append(makeElement("span", "news-date", formatArticleDate(article.created_at)));
    const link = makeElement("a", "side-news-link", "Lire l'article");
    link.href = articleUrl(article);
    content.append(link);
    card.append(content);
    return card;
}

function makeInterviewCard(article) {
    const card = makeElement("article", "sidebar-interview");
    card.append(articleImage(article));
    const content = makeElement("div");
    content.append(makeElement("span", "", "INTERVIEW"));
    content.append(makeElement("h3", "", article.title));
    const link = makeElement("a", "", "Lire →");
    link.href = articleUrl(article);
    content.append(link);
    card.append(content);
    return card;
}

function makeVideoCard(video) {
    const card = makeElement("article", "video-card");
    const thumbnail = makeElement("div", "video-thumbnail");
    const image = document.createElement("img");
    image.src = video.image_url;
    image.alt = video.image_alt;
    image.loading = "lazy";
    const x = Number.isFinite(Number(video.image_x)) ? Number(video.image_x) : 50;
    const y = Number.isFinite(Number(video.image_y)) ? Number(video.image_y) : 50;
    image.style.objectPosition = `${x}% ${y}%`;
    thumbnail.append(image);

    const play = makeElement("a", "play-button", "▶");
    play.href = video.video_url;
    play.target = "_blank";
    play.rel = "noopener noreferrer";
    play.setAttribute("aria-label", `Lire la vidéo : ${video.title}`);
    thumbnail.append(play);

    const platformNames = { youtube: "YOUTUBE", tiktok: "TIKTOK", reel: "REEL", other: "VIDÉO" };
    thumbnail.append(makeElement("span", "video-platform", platformNames[video.platform] || "VIDÉO"));
    const content = makeElement("div", "video-content");
    content.append(makeElement("span", "video-category", video.category.toUpperCase()));
    content.append(makeElement("h3", "", video.title));
    if (video.duration) content.append(makeElement("span", "video-duration", video.duration));
    card.append(thumbnail, content);
    return card;
}

function renderVideos(videos) {
    const grid = document.querySelector(".videos-grid");
    if (!grid) return;
    if (videos.length) {
        grid.replaceChildren(...videos.map(makeVideoCard));
    } else {
        grid.replaceChildren(makeElement("p", "videos-empty", "Aucune vidéo publiée pour le moment."));
    }
}

function makeArticleListCard(article) {
    const card = makeElement("article", "article-list-card");
    card.dataset.category = article.category;
    card.dataset.title = article.title;
    const imageWrap = makeElement("div", "article-list-image");
    imageWrap.append(articleImage(article));
    imageWrap.append(makeElement("span", "article-list-category", article.category.toUpperCase()));

    const content = makeElement("div", "article-list-content");
    const meta = makeElement("div", "article-list-meta");
    const duration = Math.max(1, Math.ceil(String(article.body).trim().split(/\s+/).length / 200));
    meta.append(makeElement("span", "", formatArticleDate(article.created_at).toUpperCase()));
    meta.append(makeElement("span", "", `${duration} MIN`));
    content.append(meta, makeElement("h2", "", article.title), makeElement("p", "", article.summary));
    const link = makeElement("a", "read-article", "Lire l'article →");
    link.href = articleUrl(article);
    content.append(link);
    card.append(imageWrap, content);
    return card;
}

function renderArticleDetail(articles) {
    const detail = document.querySelector(".article-detail");
    if (!detail) return;
    const slug = new URLSearchParams(location.search).get("slug");
    const article = articles.find((item) => item.slug === slug);
    if (!article) {
        detail.replaceChildren(makeElement("h1", "", "Article introuvable"), makeElement("p", "", "Cet article n'existe pas ou n'est plus publié."));
        return;
    }
    const image = articleImage(article);
    image.className = "article-detail-image";
    const body = makeElement("div", "article-detail-body", article.body);
    detail.replaceChildren(
        makeElement("span", "section-kicker", article.category.toUpperCase()),
        makeElement("h1", "", article.title),
        makeElement("p", "article-detail-summary", article.summary),
        makeElement("p", "article-detail-date", formatArticleDate(article.created_at)),
        image,
        body
    );
}

function renderArticlesPage(articles) {
    const container = document.querySelector(".articles-list-container");
    if (!container) return;
    const noResults = document.getElementById("noResults");
    const pagination = document.getElementById("articlesPagination");
    container.replaceChildren(...articles.map(makeArticleListCard));
    if (noResults) container.append(noResults);
    if (pagination) container.append(pagination);
    document.dispatchEvent(new CustomEvent("managed-content-updated"));
}

function renderInterviewSidebar(articles) {
    const widget = [...document.querySelectorAll(".articles-widget")].find((item) =>
        item.querySelector(".articles-widget-title")?.textContent.toLocaleLowerCase("fr").includes("interviews")
    );
    if (!widget) return;
    widget.querySelectorAll(".sidebar-interview").forEach((card) => card.remove());
    widget.append(...articles.filter((article) => article.category === "interview").slice(0, 3).map(makeInterviewCard));
}

function renderAdvertisements(ads) {
    const homeAd = ads.find((ad) => ad.placement === "home" || ad.placement === "both");
    const articleAd = ads.find((ad) => ad.placement === "articles" || ad.placement === "both");

    if (homeAd) {
        const banner = document.querySelector(".advertisement-banner");
        if (banner) {
            const label = makeElement("span", "advertisement-label", "PUBLICITÉ");
            const content = makeElement("div", "advertisement-content");
            content.append(makeElement("strong", "", homeAd.title), makeElement("span", "", homeAd.description));
            const link = makeElement("a", "advertisement-button", "Découvrir");
            link.href = homeAd.target_url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            if (homeAd.image_url) {
                const image = document.createElement("img");
                image.src = homeAd.image_url;
                image.alt = homeAd.image_alt;
                const x = Number.isFinite(Number(homeAd.image_x)) ? Number(homeAd.image_x) : 50;
                const y = Number.isFinite(Number(homeAd.image_y)) ? Number(homeAd.image_y) : 50;
                image.style.objectPosition = `${x}% ${y}%`;
                image.className = "managed-ad-image";
                banner.replaceChildren(label, image, content, link);
            } else {
                banner.replaceChildren(label, content, link);
            }
        }
    }

    if (articleAd) {
        const box = document.querySelector(".articles-sidebar-ad");
        if (box) {
            box.replaceChildren(
                makeElement("span", "", "PUBLICITÉ"),
                makeElement("strong", "", articleAd.title),
                makeElement("p", "", articleAd.description)
            );
            const link = makeElement("a", "", "Découvrir →");
            link.href = articleAd.target_url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            box.append(link);
            if (articleAd.image_url) {
                const image = document.createElement("img");
                image.src = articleAd.image_url;
                image.alt = articleAd.image_alt;
                const x = Number.isFinite(Number(articleAd.image_x)) ? Number(articleAd.image_x) : 50;
                const y = Number.isFinite(Number(articleAd.image_y)) ? Number(articleAd.image_y) : 50;
                image.style.objectPosition = `${x}% ${y}%`;
                box.prepend(image);
            }
        }
    }
}

async function loadManagedContent() {
    try {
        const response = await fetch("/api/public/content", { cache: "no-store" });
        if (!response.ok) return;
        const { articles, ads, videos, settings } = await response.json();
        applySiteSettings(settings);

        const heroArticle = articles.find((article) => article.featured) || articles[0];
        if (heroArticle) {
            const heroImage = document.querySelector(".hero-main-image");
            if (heroImage) {
                heroImage.src = heroArticle.image_url;
                heroImage.alt = heroArticle.image_alt;
                const x = Number.isFinite(Number(heroArticle.image_x)) ? Number(heroArticle.image_x) : 50;
                const y = Number.isFinite(Number(heroArticle.image_y)) ? Number(heroArticle.image_y) : 50;
                heroImage.style.objectPosition = `${x}% ${y}%`;
            }
            const heroCopy = document.querySelector(".hero-main-content p");
            if (heroCopy) heroCopy.textContent = heroArticle.summary;
            const heroLink = document.querySelector(".hero-main-content .primary-button");
            if (heroLink) heroLink.href = articleUrl(heroArticle);
            const meta = document.querySelectorAll(".hero-main-content .article-meta span");
            if (meta.length > 2) {
                meta[0].textContent = formatArticleDate(heroArticle.created_at);
                const minutes = Math.max(1, Math.ceil(String(heroArticle.body).trim().split(/\s+/).length / 200));
                meta[2].textContent = `${minutes} min de lecture`;
            }
        }

        const heroSide = document.querySelector(".hero-side");
        if (heroSide) heroSide.replaceChildren(...articles.filter((article) => !article.featured).slice(0, 3).map(makeSideNewsCard));

        const homeArticles = document.querySelector(".featured-grid");
        if (homeArticles) {
            const featured = articles.filter((article) => article.featured);
            const selected = [...featured, ...articles.filter((article) => !article.featured)].slice(0, 3);
            homeArticles.replaceChildren(...selected.map((article, index) => makeFeaturedCard(article, index === 0)));
        }

        const latestArticles = document.querySelector(".latest-list");
        if (latestArticles) latestArticles.replaceChildren(...articles.slice(0, 4).map(makeLatestArticle));

        renderArticlesPage(articles);
        renderInterviewSidebar(articles);
        renderVideos(videos);
        renderArticleDetail(articles);
        renderAdvertisements(ads);
    } catch (error) {
        console.error("Impossible de charger les contenus publiés.", error);
    }
}

loadManagedContent();