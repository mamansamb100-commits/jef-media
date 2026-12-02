const state = {
    admin: null,
    permissions: [],
    articles: [],
    videos: [],
    ads: [],
    users: [],
    settings: {},
    view: "overview"
};

const roleNames = {
    owner: "Propriétaire",
    admin: "Administrateur",
    editor: "Éditeur",
    advertiser: "Publicité"
};

const viewNames = {
    overview: "Vue générale",
    articles: "Articles",
    featured: "À la une",
    videos: "Vidéos",
    ads: "Publicités",
    users: "Comptes et rôles",
    settings: "Réglages du site"
};

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

async function api(path, options = {}) {
    const response = await fetch(path, {
        credentials: "same-origin",
        headers: options.body ? { "Content-Type": "application/json" } : {},
        ...options,
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Une erreur est survenue.");
    return result;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    })[character]);
}

function dateLabel(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function imagePosition(item) {
    const x = Number.isFinite(Number(item.image_x)) ? Number(item.image_x) : 50;
    const y = Number.isFinite(Number(item.image_y)) ? Number(item.image_y) : 50;
    return `object-position:${x}% ${y}%`;
}

function toast(message, error = false) {
    const element = $("#dashboardToast");
    element.textContent = message;
    element.classList.toggle("error", error);
    element.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("visible"), 3200);
}

function can(permission) {
    return state.permissions.includes(permission);
}

function setView(view) {
    if (view !== "overview" && !can(view)) return;
    state.view = view;
    $$(".dashboard-nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
    $$(".dashboard-view").forEach((panel) => {
        const active = panel.dataset.panel === view;
        panel.hidden = !active;
        panel.classList.toggle("active", active);
    });
    $("#viewTitle").textContent = viewNames[view];
    const action = $("#primaryAction");
    const actionLabels = { articles: "Nouvel article", videos: "Ajouter une vidéo", ads: "Ajouter une publicité", users: "Ajouter un compte" };
    action.hidden = !actionLabels[view];
    action.textContent = actionLabels[view] || "Ajouter";
}

function renderOverview() {
    const published = state.articles.filter((article) => article.status === "published").length;
    $("#publishedCount").textContent = published;
    $("#draftCount").textContent = state.articles.length - published;
    $("#activeAdCount").textContent = state.ads.filter((ad) => ad.status === "active").length;
    $("#publishedVideoCount").textContent = state.videos.filter((video) => video.status === "published").length;
    $("#activeUserCount").textContent = state.users.filter((user) => user.active).length;

    const recent = [...state.articles].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);
    $("#recentArticles").innerHTML = recent.map((article) => `
        <tr>
            <td><div class="table-primary"><img src="${escapeHTML(article.image_url)}" alt="" style="${imagePosition(article)}"><strong>${escapeHTML(article.title)}</strong></div></td>
            <td>${escapeHTML(article.category)}</td>
            <td><span class="status-pill ${article.status}">${article.status === "published" ? "Publié" : "Brouillon"}</span></td>
            <td>${dateLabel(article.updated_at)}</td>
        </tr>
    `).join("") || '<tr><td colspan="4">Aucun article enregistré.</td></tr>';
}

function renderArticles() {
    const query = $("#articleFilter").value.trim().toLocaleLowerCase("fr");
    const status = $("#articleStatusFilter").value;
    const filtered = state.articles.filter((article) => {
        const matchesQuery = `${article.title} ${article.category}`.toLocaleLowerCase("fr").includes(query);
        return matchesQuery && (status === "all" || article.status === status);
    });
    $("#articlesEmpty").hidden = filtered.length > 0;
    $("#articlesTable").innerHTML = filtered.map((article) => `
        <tr>
            <td><div class="table-primary"><img src="${escapeHTML(article.image_url)}" alt="" style="${imagePosition(article)}"><strong>${escapeHTML(article.title)}</strong></div></td>
            <td>${escapeHTML(article.category)}</td>
            <td><span class="status-pill ${article.status}">${article.status === "published" ? "Publié" : "Brouillon"}</span></td>
            <td>${article.featured ? "Oui" : "—"}</td>
            <td>${dateLabel(article.updated_at)}</td>
            <td><div class="row-actions"><button class="row-action" type="button" data-action="edit-article" data-id="${article.id}">Modifier</button><button class="row-action danger" type="button" data-action="delete-article" data-id="${article.id}">Supprimer</button></div></td>
        </tr>
    `).join("");
}

function renderFeatured() {
    const featured = state.articles.filter((article) => article.featured && article.status === "published");
    $("#featuredCount").textContent = `${featured.length} / 3`;
    const publishedArticles = state.articles.filter((article) => article.status === "published");
    $("#featuredEmpty").hidden = publishedArticles.length > 0;
    $("#featuredTable").innerHTML = publishedArticles.map((article) => {
        const position = featured.findIndex((item) => item.id === article.id);
        const disabled = !article.featured && featured.length >= 3;
        return `
            <tr>
                <td><div class="table-primary"><img src="${escapeHTML(article.image_url)}" alt="" style="${imagePosition(article)}"><strong>${escapeHTML(article.title)}</strong></div></td>
                <td>${escapeHTML(article.category)}</td>
                <td><span class="status-pill published">Publié</span></td>
                <td>${position >= 0 ? `À la une ${position + 1}` : "Non sélectionné"}</td>
                <td><button class="row-action ${article.featured ? "danger" : ""}" type="button" data-action="toggle-featured" data-id="${article.id}" data-featured="${article.featured}" ${disabled ? "disabled" : ""}>${article.featured ? "Retirer" : "Ajouter"}</button></td>
            </tr>
        `;
    }).join("");
}

function renderVideos() {
    const query = $("#videoFilter").value.trim().toLocaleLowerCase("fr");
    const status = $("#videoStatusFilter").value;
    const filtered = state.videos.filter((video) => `${video.title} ${video.category} ${video.platform}`.toLocaleLowerCase("fr").includes(query)
        && (status === "all" || video.status === status));
    $("#videosEmpty").hidden = state.videos.length > 0;
    $("#videosTable").innerHTML = filtered.map((video) => `
        <tr>
            <td><div class="table-primary"><img src="${escapeHTML(video.image_url)}" alt="" style="${imagePosition(video)}"><strong>${escapeHTML(video.title)}</strong></div></td>
            <td>${{ youtube: "YouTube", tiktok: "TikTok", reel: "Reel", other: "Autre" }[video.platform]}</td>
            <td><span class="status-pill ${video.status}">${video.status === "published" ? "Publiée" : "Brouillon"}</span></td>
            <td>${escapeHTML(video.duration || "—")}</td>
            <td>${dateLabel(video.updated_at)}</td>
            <td><div class="row-actions"><button class="row-action" type="button" data-action="edit-video" data-id="${video.id}">Modifier</button><button class="row-action danger" type="button" data-action="delete-video" data-id="${video.id}">Supprimer</button></div></td>
        </tr>
    `).join("");
    if (filtered.length === 0 && state.videos.length > 0) $("#videosEmpty").hidden = false;
}

function renderAds() {
    $("#adsEmpty").hidden = state.ads.length > 0;
    $("#adsTable").innerHTML = state.ads.map((ad) => `
        <tr>
            <td><div class="table-primary">${ad.image_url ? `<img src="${escapeHTML(ad.image_url)}" alt="" style="${imagePosition(ad)}">` : ""}<strong>${escapeHTML(ad.title)}</strong></div></td>
            <td>${{ home: "Accueil", articles: "Actualités", both: "Accueil et actualités" }[ad.placement]}</td>
            <td><span class="status-pill ${ad.status}">${ad.status === "active" ? "Active" : "Brouillon"}</span></td>
            <td>${dateLabel(ad.updated_at)}</td>
            <td><div class="row-actions"><button class="row-action" type="button" data-action="edit-ad" data-id="${ad.id}">Modifier</button><button class="row-action danger" type="button" data-action="delete-ad" data-id="${ad.id}">Supprimer</button></div></td>
        </tr>
    `).join("");
}

function renderUsers() {
    $("#usersTable").innerHTML = state.users.map((user) => `
        <tr>
            <td><div class="table-primary"><strong>${escapeHTML(user.email)}${user.id === state.admin.id ? " (vous)" : ""}</strong></div></td>
            <td><select class="user-role-select" data-user-role="${user.id}" aria-label="Rôle de ${escapeHTML(user.email)}" ${user.role === "owner" ? "disabled" : ""}><option value="editor" ${user.role === "editor" ? "selected" : ""}>Éditeur</option><option value="advertiser" ${user.role === "advertiser" ? "selected" : ""}>Publicité</option><option value="admin" ${user.role === "admin" ? "selected" : ""}>Administrateur</option>${user.role === "owner" ? '<option value="owner" selected>Propriétaire</option>' : ""}</select></td>
            <td><span class="status-pill ${user.active ? "active" : "inactive"}">${user.active ? "Actif" : "Désactivé"}</span></td>
            <td>${dateLabel(user.created_at)}</td>
            <td><div class="row-actions">${user.id !== state.admin.id ? `<button class="row-action" type="button" data-action="toggle-user" data-id="${user.id}" data-active="${user.active}">${user.active ? "Désactiver" : "Activer"}</button><button class="row-action danger" type="button" data-action="delete-user" data-id="${user.id}">Supprimer</button>` : ""}</div></td>
        </tr>
    `).join("");
}

function renderAll() {
    renderOverview();
    renderArticles();
    renderFeatured();
    renderVideos();
    renderAds();
    if (can("users")) renderUsers();
}

async function refreshData() {
    const [articles, videos, ads, users, settings] = await Promise.all([
        can("articles") ? api("/api/admin/articles") : Promise.resolve([]),
        can("videos") ? api("/api/admin/videos") : Promise.resolve([]),
        can("ads") ? api("/api/admin/ads") : Promise.resolve([]),
        can("users") ? api("/api/admin/users") : Promise.resolve([]),
        can("settings") ? api("/api/admin/settings") : Promise.resolve({})
    ]);
    state.articles = articles;
    state.videos = videos;
    state.ads = ads;
    state.users = users;
    state.settings = settings;
    renderAll();
    if (can("settings")) {
        const form = $("#settingsForm");
        for (const [name, value] of Object.entries(settings)) {
            if (form.elements[name]) form.elements[name].value = value;
        }
    }
}

function updateCropPreview(prefix) {
    const x = Number($(`#${prefix}ImageX`).value);
    const y = Number($(`#${prefix}ImageY`).value);
    $(`#${prefix}ImagePreview`).style.objectPosition = `${x}% ${y}%`;
    $(`#${prefix}XOutput`).value = `${x}%`;
    $(`#${prefix}YOutput`).value = `${y}%`;
    $(`#${prefix}XOutput`).textContent = `${x}%`;
    $(`#${prefix}YOutput`).textContent = `${y}%`;
}

function configureCrop(prefix) {
    $(`#${prefix}ImageX`).addEventListener("input", () => updateCropPreview(prefix));
    $(`#${prefix}ImageY`).addEventListener("input", () => updateCropPreview(prefix));
    $(`#${prefix}ImageFile`).addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (!file) return;
        $(`#${prefix}ImagePreview`).src = URL.createObjectURL(file);
        $(`#${prefix}ImagePreview`).parentElement.hidden = false;
    });
}

function showDialog(dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
}

function closeDialog(dialog) {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
}

function openArticleEditor(article = null) {
    const form = $("#articleForm");
    form.reset();
    form.elements.id.value = article?.id || "";
    $("#articleDialogTitle").textContent = article ? "Modifier l'article" : "Nouvel article";
    form.elements.title.value = article?.title || "";
    form.elements.category.value = article?.category || "football";
    form.elements.status.value = article?.status || "draft";
    form.elements.summary.value = article?.summary || "";
    form.elements.body.value = article?.body || "";
    form.elements.featured.checked = Boolean(article?.featured);
    form.elements.image_alt.value = article?.image_alt || "";
    form.elements.image_x.value = article?.image_x ?? 50;
    form.elements.image_y.value = article?.image_y ?? 50;
    $("#articleImageFile").value = "";
    $("#articleImagePreview").src = article?.image_url || "";
    $("#articleImagePreview").parentElement.hidden = !article?.image_url;
    $("#articleImagePreview").dataset.savedUrl = article?.image_url || "";
    updateCropPreview("article");
    showDialog($("#articleDialog"));
}

function openAdEditor(ad = null) {
    const form = $("#adForm");
    form.reset();
    form.elements.id.value = ad?.id || "";
    $("#adDialogTitle").textContent = ad ? "Modifier la publicité" : "Nouvelle publicité";
    form.elements.title.value = ad?.title || "";
    form.elements.description.value = ad?.description || "";
    form.elements.target_url.value = ad?.target_url || "";
    form.elements.placement.value = ad?.placement || "home";
    form.elements.status.value = ad?.status || "draft";
    form.elements.image_alt.value = ad?.image_alt || "";
    form.elements.image_x.value = ad?.image_x ?? 50;
    form.elements.image_y.value = ad?.image_y ?? 50;
    $("#adImageFile").value = "";
    $("#adImagePreview").src = ad?.image_url || "";
    $("#adImagePreview").parentElement.hidden = !ad?.image_url;
    $("#adImagePreview").dataset.savedUrl = ad?.image_url || "";
    updateCropPreview("ad");
    showDialog($("#adDialog"));
}

function openVideoEditor(video = null) {
    const form = $("#videoForm");
    form.reset();
    form.elements.id.value = video?.id || "";
    $("#videoDialogTitle").textContent = video ? "Modifier la vidéo" : "Nouvelle vidéo";
    form.elements.title.value = video?.title || "";
    form.elements.description.value = video?.description || "";
    form.elements.category.value = video?.category || "football";
    form.elements.platform.value = video?.platform || "youtube";
    form.elements.video_url.value = video?.video_url || "";
    form.elements.duration.value = video?.duration || "";
    form.elements.status.value = video?.status || "draft";
    form.elements.image_alt.value = video?.image_alt || "";
    form.elements.image_x.value = video?.image_x ?? 50;
    form.elements.image_y.value = video?.image_y ?? 50;
    $("#videoImageFile").value = "";
    $("#videoImagePreview").src = video?.image_url || "";
    $("#videoImagePreview").parentElement.hidden = !video?.image_url;
    $("#videoImagePreview").dataset.savedUrl = video?.image_url || "";
    updateCropPreview("video");
    showDialog($("#videoDialog"));
}

async function fileAsWebP(file) {
    if (file.size > 12 * 1024 * 1024) throw new Error("Choisissez une image de moins de 12 Mo.");
    if (!file.type.startsWith("image/")) throw new Error("Le fichier choisi n'est pas une image.");
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Impossible de traiter cette image.")), "image/webp", 0.86));
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Impossible de lire cette image."));
        reader.readAsDataURL(blob);
    });
}

async function uploadIfChanged(fileInput, preview) {
    const file = fileInput.files[0];
    if (!file) return preview.dataset.savedUrl || "";
    const data = await fileAsWebP(file);
    const result = await api("/api/admin/media", { method: "POST", body: { data } });
    preview.dataset.savedUrl = result.image_url;
    return result.image_url;
}

async function saveArticle(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
        const imageUrl = await uploadIfChanged($("#articleImageFile"), $("#articleImagePreview"));
        if (!imageUrl) throw new Error("Ajoutez une photo de couverture.");
        const payload = {
            title: form.elements.title.value,
            category: form.elements.category.value,
            status: form.elements.status.value,
            summary: form.elements.summary.value,
            body: form.elements.body.value,
            featured: form.elements.featured.checked,
            image_url: imageUrl,
            image_alt: form.elements.image_alt.value,
            image_x: Number(form.elements.image_x.value),
            image_y: Number(form.elements.image_y.value)
        };
        const id = form.elements.id.value;
        await api(id ? `/api/admin/articles/${id}` : "/api/admin/articles", { method: id ? "PUT" : "POST", body: payload });
        closeDialog($("#articleDialog"));
        await refreshData();
        toast(id ? "Article mis à jour." : "Article créé.");
    } catch (error) {
        toast(error.message, true);
    } finally {
        submit.disabled = false;
    }
}

async function saveAd(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
        const imageUrl = await uploadIfChanged($("#adImageFile"), $("#adImagePreview"));
        const payload = {
            title: form.elements.title.value,
            description: form.elements.description.value,
            target_url: form.elements.target_url.value,
            placement: form.elements.placement.value,
            status: form.elements.status.value,
            image_url: imageUrl,
            image_alt: form.elements.image_alt.value,
            image_x: Number(form.elements.image_x.value),
            image_y: Number(form.elements.image_y.value)
        };
        const id = form.elements.id.value;
        await api(id ? `/api/admin/ads/${id}` : "/api/admin/ads", { method: id ? "PUT" : "POST", body: payload });
        closeDialog($("#adDialog"));
        await refreshData();
        toast(id ? "Publicité mise à jour." : "Publicité créée.");
    } catch (error) {
        toast(error.message, true);
    } finally {
        submit.disabled = false;
    }
}

async function saveVideo(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
        const imageUrl = await uploadIfChanged($("#videoImageFile"), $("#videoImagePreview"));
        if (!imageUrl) throw new Error("Ajoutez une vignette à la vidéo.");
        const payload = {
            title: form.elements.title.value,
            description: form.elements.description.value,
            category: form.elements.category.value,
            platform: form.elements.platform.value,
            video_url: form.elements.video_url.value,
            duration: form.elements.duration.value,
            status: form.elements.status.value,
            image_url: imageUrl,
            image_alt: form.elements.image_alt.value,
            image_x: Number(form.elements.image_x.value),
            image_y: Number(form.elements.image_y.value)
        };
        const id = form.elements.id.value;
        await api(id ? `/api/admin/videos/${id}` : "/api/admin/videos", { method: id ? "PUT" : "POST", body: payload });
        closeDialog($("#videoDialog"));
        await refreshData();
        toast(id ? "Vidéo mise à jour." : "Vidéo créée.");
    } catch (error) {
        toast(error.message, true);
    } finally {
        submit.disabled = false;
    }
}

async function saveUser(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
        await api("/api/admin/users", {
            method: "POST",
            body: { email: form.elements.email.value, password: form.elements.password.value, role: form.elements.role.value }
        });
        closeDialog($("#userDialog"));
        form.reset();
        await refreshData();
        toast("Compte créé. Communiquez son mot de passe temporaire de manière sécurisée.");
    } catch (error) {
        toast(error.message, true);
    } finally {
        submit.disabled = false;
    }
}

async function handleTableAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    try {
        if (action === "edit-article") openArticleEditor(state.articles.find((item) => item.id === id));
        if (action === "toggle-featured") {
            await api(`/api/admin/featured/${id}`, { method: "PUT", body: { featured: button.dataset.featured !== "true" } });
            await refreshData();
            toast(button.dataset.featured === "true" ? "Article retiré de la une." : "Article ajouté à la une.");
        }
        if (action === "edit-video") openVideoEditor(state.videos.find((item) => item.id === id));
        if (action === "delete-video" && confirm("Supprimer cette vidéo ? Cette action est définitive.")) {
            await api(`/api/admin/videos/${id}`, { method: "DELETE" });
            await refreshData();
            toast("Vidéo supprimée.");
        }
        if (action === "edit-ad") openAdEditor(state.ads.find((item) => item.id === id));
        if (action === "delete-article" && confirm("Supprimer cet article ? Cette action est définitive.")) {
            await api(`/api/admin/articles/${id}`, { method: "DELETE" });
            await refreshData();
            toast("Article supprimé.");
        }
        if (action === "delete-ad" && confirm("Supprimer cette publicité ? Cette action est définitive.")) {
            await api(`/api/admin/ads/${id}`, { method: "DELETE" });
            await refreshData();
            toast("Publicité supprimée.");
        }
        if (action === "toggle-user") {
            await api(`/api/admin/users/${id}`, { method: "PUT", body: { role: state.users.find((user) => user.id === id).role, active: button.dataset.active !== "true" } });
            await refreshData();
            toast("État du compte modifié.");
        }
        if (action === "delete-user" && confirm("Supprimer ce compte d'administration ?")) {
            await api(`/api/admin/users/${id}`, { method: "DELETE" });
            await refreshData();
            toast("Compte supprimé.");
        }
    } catch (error) {
        toast(error.message, true);
    }
}

async function initDashboard() {
    try {
        const session = await api("/api/session");
        if (!session.admin) {
            location.replace("/pages/admin.html");
            return;
        }
        state.admin = session.admin;
        state.permissions = session.permissions;
        $("#adminIdentity").textContent = session.admin.email;
        $("#welcomeName").textContent = session.admin.email.split("@")[0];
        $("#adminRole").textContent = roleNames[session.admin.role] || session.admin.role;
        $("#adminAvatar").textContent = session.admin.email[0].toUpperCase();

        $$(".dashboard-nav-link[data-permission]").forEach((button) => {
            button.hidden = !can(button.dataset.permission);
        });

        await refreshData();
    } catch (error) {
        toast(error.message, true);
    }
}

$("#primaryAction").addEventListener("click", () => {
    if (state.view === "articles") openArticleEditor();
    if (state.view === "videos") openVideoEditor();
    if (state.view === "ads") openAdEditor();
    if (state.view === "users") showDialog($("#userDialog"));
});

$$('[data-section-action="ads"]').forEach((button) => button.addEventListener("click", () => openAdEditor()));

$$(".dashboard-nav-link").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
$$('[data-open-view]').forEach((button) => button.addEventListener("click", () => setView(button.dataset.openView)));
$$('[data-close-dialog]').forEach((button) => button.addEventListener("click", () => closeDialog(button.closest("dialog"))));

$("#articleFilter").addEventListener("input", renderArticles);
$("#articleStatusFilter").addEventListener("change", renderArticles);
$("#videoFilter").addEventListener("input", renderVideos);
$("#videoStatusFilter").addEventListener("change", renderVideos);
$("#articlesTable").addEventListener("click", handleTableAction);
$("#featuredTable").addEventListener("click", handleTableAction);
$("#videosTable").addEventListener("click", handleTableAction);
$("#adsTable").addEventListener("click", handleTableAction);
$("#usersTable").addEventListener("click", handleTableAction);
$("#usersTable").addEventListener("change", async (event) => {
    const select = event.target.closest("[data-user-role]");
    if (!select) return;
    const user = state.users.find((item) => item.id === select.dataset.userRole);
    try {
        await api(`/api/admin/users/${user.id}`, { method: "PUT", body: { role: select.value, active: Boolean(user.active) } });
        await refreshData();
        toast("Rôle mis à jour.");
    } catch (error) {
        toast(error.message, true);
        select.value = user.role;
    }
});

$("#articleForm").addEventListener("submit", saveArticle);
$("#adForm").addEventListener("submit", saveAd);
$("#videoForm").addEventListener("submit", saveVideo);
$("#userForm").addEventListener("submit", saveUser);
configureCrop("article");
configureCrop("ad");
configureCrop("video");

$("#settingsForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
        state.settings = await api("/api/admin/settings", {
            method: "PUT",
            body: Object.fromEntries(new FormData(form).entries())
        });
        toast("Réglages enregistrés.");
    } catch (error) {
        toast(error.message, true);
    }
});

$("#logoutButton").addEventListener("click", async () => {
    try {
        await api("/api/logout", { method: "POST" });
        location.replace("/pages/admin.html");
    } catch (error) {
        toast(error.message, true);
    }
});

initDashboard();