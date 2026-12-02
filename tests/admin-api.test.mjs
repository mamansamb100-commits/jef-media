import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";
import { test } from "node:test";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mysqlConfig = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || ""
};

async function createTestDatabase(name) {
    const connection = await mysql.createConnection(mysqlConfig);
    await connection.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.end();
}

async function dropTestDatabase(name) {
    const connection = await mysql.createConnection(mysqlConfig);
    await connection.query(`DROP DATABASE IF EXISTS \`${name}\``);
    await connection.end();
}

function testEnvironment(databaseName, port) {
    const { SITE_DATA_DIR, ...environment } = process.env;
    return { ...environment, DB_NAME: databaseName, PORT: String(port), HOST: "127.0.0.1" };
}

test("API admin : rôles, contenus, images et réglages", async () => {
    const bootstrapDb = `jef_bootstrap_${randomUUID().replaceAll("-", "")}`;
    const pipedSecret = `Test-${randomBytes(20).toString("hex")}`;
    try {
        await createTestDatabase(bootstrapDb);
        const bootstrap = spawnSync(process.execPath, ["server.mjs", "create-admin"], {
            cwd: rootDir,
            env: testEnvironment(bootstrapDb, 0),
            input: `owner@example.test\n${pipedSecret}\n${pipedSecret}\n`,
            encoding: "utf8"
        });
        assert.equal(bootstrap.status, 1);
        assert.match(bootstrap.stderr, /terminal interactif/);
        assert.equal(`${bootstrap.stdout}${bootstrap.stderr}`.includes(pipedSecret), false);
    } finally {
        await dropTestDatabase(bootstrapDb);
    }

    const databaseName = `jef_admin_${randomUUID().replaceAll("-", "")}`;
    const port = 43000 + Math.floor(Math.random() * 1000);
    const baseUrl = `http://127.0.0.1:${port}`;
    const password = `Test-${randomBytes(20).toString("hex")}`;
    const editorPassword = `Editor-${randomBytes(20).toString("hex")}`;
    await createTestDatabase(databaseName);
    const server = spawn(process.execPath, ["server.mjs"], {
        cwd: rootDir,
        env: testEnvironment(databaseName, port),
        stdio: "ignore"
    });

    try {
        let ready = false;
        for (let attempt = 0; attempt < 100; attempt++) {
            try {
                ready = (await fetch(`${baseUrl}/api/session`)).ok;
                if (ready) break;
            } catch {}
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        assert.equal(ready, true, "le serveur doit démarrer");
        const cssResponse = await fetch(`${baseUrl}/css/site-content.css`);
        assert.match(cssResponse.headers.get("cache-control"), /no-cache/);

        const database = await mysql.createConnection({ ...mysqlConfig, database: databaseName });
        const salt = randomBytes(16).toString("hex");
        const hash = scryptSync(password, salt, 64).toString("hex");
        await database.execute("INSERT INTO admins (id, email, password_hash, salt, role, active, created_at) VALUES (?, ?, ?, ?, 'owner', 1, ?)",
            [randomUUID(), "owner@example.test", hash, salt, new Date().toISOString()]);
        await database.end();

        const login = await fetch(`${baseUrl}/api/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "owner@example.test", password })
        });
        assert.equal(login.status, 200);
        const ownerCookie = login.headers.get("set-cookie").split(";")[0];

        const call = (url, method = "GET", body, cookie = ownerCookie) => fetch(`${baseUrl}${url}`, {
            method,
            headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
            ...(body ? { body: JSON.stringify(body) } : {})
        });

        const initialArticles = await (await call("/api/admin/articles")).json();
        assert.equal(initialArticles.length, 10, "les articles actuels doivent être gérables");
        const availableForFeatured = initialArticles.filter((article) => !article.featured);
        const featuredUpdate = await call(`/api/admin/featured/${availableForFeatured[0].id}`, "PUT", { featured: true });
        assert.equal(featuredUpdate.status, 200);
        const featuredLimit = await call(`/api/admin/featured/${availableForFeatured[1].id}`, "PUT", { featured: true });
        assert.equal(featuredLimit.status, 409, "la une doit rester limitée à trois articles");
        assert.equal((await call(`/api/admin/featured/${availableForFeatured[0].id}`, "PUT", { featured: false })).status, 200);

        const imageBytes = await readFile(path.join(rootDir, "frontend", "image", "sadio.jpg"));
        const upload = await call("/api/admin/media", "POST", { data: `data:image/jpeg;base64,${imageBytes.toString("base64")}` });
        assert.equal(upload.status, 201);
        const uploadedImage = (await upload.json()).image_url;

        const createdArticleResponse = await call("/api/admin/articles", "POST", {
            title: "Article de test API",
            category: "football",
            status: "published",
            summary: "Résumé de test pour vérifier la publication.",
            body: "Contenu du test d'intégration.",
            featured: true,
            image_url: uploadedImage,
            image_alt: "Photo de test",
            image_x: 0,
            image_y: 100
        });
        assert.equal(createdArticleResponse.status, 201);
        const createdArticle = await createdArticleResponse.json();
        const publicContent = await (await call("/api/public/content", "GET", undefined, "")).json();
        assert.ok(publicContent.articles.some((article) => article.id === createdArticle.id));
        assert.equal(publicContent.articles.find((article) => article.id === createdArticle.id).image_x, 0);

        const createdAd = await call("/api/admin/ads", "POST", {
            title: "Campagne de test",
            description: "Message publicitaire de test.",
            target_url: "https://example.test/campagne",
            placement: "both",
            status: "active"
        });
        assert.equal(createdAd.status, 201);
        const ad = await createdAd.json();
        const publicWithAd = await (await call("/api/public/content", "GET", undefined, "")).json();
        assert.ok(publicWithAd.ads.some((item) => item.id === ad.id));

        const videoResponse = await call("/api/admin/videos", "POST", {
            title: "Vidéo de test",
            description: "Description de la vidéo de test.",
            category: "football",
            platform: "youtube",
            video_url: "https://example.test/video",
            duration: "01:25",
            status: "published",
            image_url: uploadedImage,
            image_alt: "Vignette de test",
            image_x: 100,
            image_y: 0
        });
        assert.equal(videoResponse.status, 201);
        const video = await videoResponse.json();
        const publicWithVideo = await (await call("/api/public/content", "GET", undefined, "")).json();
        assert.ok(publicWithVideo.videos.some((item) => item.id === video.id));
        assert.equal(publicWithVideo.videos.find((item) => item.id === video.id).image_y, 0);

        const settings = await call("/api/admin/settings", "PUT", {
            siteName: "JEf Média",
            tagline: "Informer autrement.",
            homeHeadline: "Un titre de test",
            maintenanceMessage: ""
        });
        assert.equal(settings.status, 200);
        assert.equal((await (await call("/api/public/content", "GET", undefined, "")).json()).settings.siteName, "JEf Média");

        const createEditor = await call("/api/admin/users", "POST", {
            email: "editor@example.test",
            password: editorPassword,
            role: "editor"
        });
        assert.equal(createEditor.status, 201);

        const editorLogin = await fetch(`${baseUrl}/api/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "editor@example.test", password: editorPassword })
        });
        assert.equal(editorLogin.status, 200);
        const editorCookie = editorLogin.headers.get("set-cookie").split(";")[0];
        assert.equal((await call("/api/admin/articles", "GET", undefined, editorCookie)).status, 200);
        assert.equal((await call("/api/admin/videos", "GET", undefined, editorCookie)).status, 200);
        assert.equal((await call("/api/admin/ads", "GET", undefined, editorCookie)).status, 403);

        assert.equal((await call(`/api/admin/articles/${createdArticle.id}`, "DELETE")).status, 200);
        assert.equal((await call(`/api/admin/videos/${video.id}`, "DELETE")).status, 200);
        assert.equal((await call(`/api/admin/ads/${ad.id}`, "DELETE")).status, 200);
        assert.equal((await call("/api/admin/users", "GET", undefined, editorCookie)).status, 403);
        const protectedPage = await call("/pages/admin-dashboard.html", "GET", undefined, "");
        assert.equal(protectedPage.status, 200);
        assert.ok(protectedPage.url.endsWith("/pages/admin.html"));
    } finally {
        if (server.exitCode === null) {
            await new Promise((resolve) => {
                server.once("exit", resolve);
                server.kill();
            });
        }
        await dropTestDatabase(databaseName);
    }
});