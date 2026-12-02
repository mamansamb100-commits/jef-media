import { createServer } from "node:http";
import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createReadStream, existsSync, statSync } from "node:fs";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import { del as deleteBlob, put as putBlob } from "@vercel/blob";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const scrypt = promisify(scryptCallback);
const rootDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.join(rootDir, "frontend");
const uploadDir = path.join(frontendDir, "image", "uploads");
const databaseName = process.env.DB_NAME || "votre_media";
const isVercel = process.env.VERCEL === "1";
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const sessionDuration = 8 * 60 * 60 * 1000;
const maxRequestBytes = 12 * 1024 * 1024;
const roles = {
    owner: ["articles", "featured", "videos", "ads", "settings", "users"],
    admin: ["articles", "featured", "videos", "ads", "settings"],
    editor: ["articles", "featured", "videos"],
    advertiser: ["ads"]
};

if (!isVercel) await mkdir(uploadDir, { recursive: true });
if (isVercel && (!process.env.DB_HOST || ["127.0.0.1", "localhost", "::1"].includes(process.env.DB_HOST))) {
    throw new Error("DB_HOST doit désigner une base MariaDB hébergée et joignable depuis Vercel, pas XAMPP/localhost.");
}
const database = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: databaseName,
    waitForConnections: true,
    connectionLimit: 10,
    charset: "utf8mb4",
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined
});

async function query(sql, values = []) {
    const [rows] = await database.execute(sql, values);
    return rows;
}

async function one(sql, values = []) {
    return (await query(sql, values))[0] || null;
}

async function run(sql, values = []) {
    const [result] = await database.execute(sql, values);
    return result;
}

await database.query(`
    CREATE TABLE IF NOT EXISTS admins (
        id CHAR(36) PRIMARY KEY,
        email VARCHAR(254) NOT NULL UNIQUE,
        password_hash CHAR(128) NOT NULL,
        salt CHAR(32) NOT NULL,
        role ENUM('owner', 'admin', 'editor', 'advertiser') NOT NULL,
        active TINYINT(1) NOT NULL DEFAULT 1,
        created_at VARCHAR(32) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);
await database.query(`
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash CHAR(64) PRIMARY KEY,
        admin_id CHAR(36) NOT NULL,
        expires_at BIGINT NOT NULL,
        CONSTRAINT sessions_admin_fk FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE,
        INDEX sessions_expiry_idx (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);
await database.query(`
    CREATE TABLE IF NOT EXISTS articles (
        id CHAR(36) PRIMARY KEY,
        slug VARCHAR(120) NOT NULL UNIQUE,
        title VARCHAR(160) NOT NULL,
        summary VARCHAR(320) NOT NULL,
        body TEXT NOT NULL,
        category VARCHAR(40) NOT NULL,
        image_url VARCHAR(400) NOT NULL,
        image_alt VARCHAR(240) NOT NULL,
        image_x TINYINT UNSIGNED NOT NULL DEFAULT 50,
        image_y TINYINT UNSIGNED NOT NULL DEFAULT 50,
        status ENUM('draft', 'published') NOT NULL,
        featured TINYINT(1) NOT NULL DEFAULT 0,
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL,
        INDEX articles_public_idx (status, created_at),
        INDEX articles_updated_idx (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);
await database.query(`
    CREATE TABLE IF NOT EXISTS ads (
        id CHAR(36) PRIMARY KEY,
        title VARCHAR(120) NOT NULL,
        description VARCHAR(300) NOT NULL,
        target_url VARCHAR(1000) NOT NULL,
        image_url VARCHAR(400) NOT NULL DEFAULT '',
        image_alt VARCHAR(240) NOT NULL DEFAULT '',
        image_x TINYINT UNSIGNED NOT NULL DEFAULT 50,
        image_y TINYINT UNSIGNED NOT NULL DEFAULT 50,
        placement ENUM('home', 'articles', 'both') NOT NULL,
        status ENUM('draft', 'active') NOT NULL,
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL,
        INDEX ads_status_idx (status, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);
await database.query(`
    CREATE TABLE IF NOT EXISTS videos (
        id CHAR(36) PRIMARY KEY,
        title VARCHAR(160) NOT NULL,
        description VARCHAR(320) NOT NULL,
        category VARCHAR(40) NOT NULL,
        platform ENUM('youtube', 'tiktok', 'reel', 'other') NOT NULL,
        video_url VARCHAR(1000) NOT NULL,
        duration VARCHAR(12) NOT NULL DEFAULT '',
        image_url VARCHAR(400) NOT NULL,
        image_alt VARCHAR(240) NOT NULL,
        image_x TINYINT UNSIGNED NOT NULL DEFAULT 50,
        image_y TINYINT UNSIGNED NOT NULL DEFAULT 50,
        status ENUM('draft', 'published') NOT NULL,
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL,
        INDEX videos_public_idx (status, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);
await database.query(`
    CREATE TABLE IF NOT EXISTS settings (
        setting_key VARCHAR(60) PRIMARY KEY,
        value LONGTEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);
await database.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
        migration_id VARCHAR(120) PRIMARY KEY,
        applied_at VARCHAR(32) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);

const defaultSettings = {
    siteName: "VOTRE MÉDIA",
    tagline: "L'information autrement.",
    homeHeadline: "Le football sénégalais entre dans une nouvelle ère",
    maintenanceMessage: ""
};

const insertSetting = "INSERT IGNORE INTO settings (setting_key, value) VALUES (?, ?)";
for (const [key, value] of Object.entries(defaultSettings)) {
    await run(insertSetting, [key, JSON.stringify(value)]);
}
await run("DELETE FROM sessions WHERE expires_at <= ?", [Date.now()]);

const seedArticles = [
    ["grandes-questions-lions", "Les grandes questions autour de la nouvelle génération des Lions", "football", "Une nouvelle génération de joueurs commence à prendre une place importante dans le football sénégalais.", "/image/ib.jpg", "Joueur sénégalais portant le maillot blanc des Lions", 1],
    ["senegal-nouvelle-etape", "Le Sénégal prépare une nouvelle étape dans son développement sportif", "actualite", "Les différents acteurs du sport sénégalais réfléchissent aux moyens de préparer l'avenir.", "/image/2.jpg", "Trois joueurs sénégalais réunis sur le terrain", 0],
    ["acteur-football-parcours", "Un acteur du football raconte son parcours et ses ambitions", "interview", "Dans cette interview exclusive, il revient sur son parcours, ses difficultés et ses ambitions.", "/image/jac.jpg", "Deux joueurs sénégalais posent avec le trophée", 1],
    ["enseignements-derniers-matchs", "Ce que les derniers matchs nous ont réellement appris", "analyse", "Notre rédaction analyse les performances, les choix tactiques et les enseignements des dernières rencontres.", "/image/final.jpg", "Un joueur sénégalais célébré par son équipe", 0],
    ["championnat-local-retour", "Le championnat local prépare déjà son grand retour", "championnat", "Les clubs poursuivent leur préparation avant le début de la nouvelle saison.", "/image/kk.jpg", "Les joueurs sénégalais se dirigent vers le terrain", 0],
    ["jeunes-talents-regards", "Ces jeunes talents qui attirent déjà les regards", "football", "Plusieurs jeunes joueurs commencent à se faire remarquer sur les terrains sénégalais et internationaux.", "/image/ib2.jpg", "Un joueur sénégalais célèbre sa médaille", 0],
    ["tendances-sport-senegalais", "Les nouvelles tendances du sport sénégalais", "actualite", "Le paysage sportif évolue et de nouvelles pratiques commencent à s'imposer.", "/image/gana.jpg", "Le drapeau du Sénégal porté dans le stade", 0],
    ["acteurs-terrain-parole", "Les acteurs du terrain prennent la parole", "interview", "Entraîneurs, joueurs, dirigeants et éducateurs racontent leur quotidien.", "/image/edu.jpg", "Les Lions célèbrent leur victoire avec le trophée", 0],
    ["football-africain-change", "Pourquoi le football africain est en train de changer", "analyse", "Une analyse des transformations qui touchent le football africain.", "/image/cup.jpg", "Un joueur sénégalais brandit la Coupe d'Afrique", 0],
    ["prochaines-echeances-lions", "Les prochaines échéances des Lions du Sénégal", "football", "Calendrier, enjeux et joueurs à suivre avant les prochaines grandes échéances.", "/image/sn.jpg", "Les joueurs sénégalais réunis en cercle avant le match", 0]
];

if ((await one("SELECT COUNT(*) AS count FROM articles")).count === 0) {
    const now = new Date().toISOString();
    const insertArticle = `
        INSERT INTO articles
        (id, slug, title, summary, body, category, image_url, image_alt, image_x, image_y, status, featured, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 50, 50, 'published', ?, ?, ?)
    `;
    for (const [slug, title, category, summary, image, alt, featured] of seedArticles) {
        await run(insertArticle, [randomUUID(), slug, title, summary, summary, category, image, alt, featured, now, now]);
    }
}

const officialVideoSeedMigration = "2026-11-videos-official-catalog-v1";
const migrationLockName = `jefmedia:migration:${createHash("sha256").update(`${databaseName}:${officialVideoSeedMigration}`).digest("hex").slice(0, 40)}`;
const migrationConnection = await database.getConnection();
let migrationLockAcquired = false;
try {
    const [lockResult] = await migrationConnection.query("SELECT GET_LOCK(?, 60) AS acquired", [migrationLockName]);
    migrationLockAcquired = Number(lockResult[0]?.acquired) === 1;
    if (!migrationLockAcquired) throw new Error("Impossible d’obtenir le verrou MySQL de migration vidéo après 60 secondes.");

    const [appliedMigrations] = await migrationConnection.execute(
        "SELECT migration_id FROM schema_migrations WHERE migration_id = ?",
        [officialVideoSeedMigration]
    );
    if (appliedMigrations.length === 0) {
        const officialVideoSeeds = [
            ["Sénégal – Maroc : la finale de la CAN 2025", "CAF TV — Résumé en français : les temps forts de la finale de la CAN 2025 entre le Sénégal et le Maroc, publiée par le diffuseur officiel.", "match", "https://www.youtube.com/watch?v=chuhAI45g70", "https://i.ytimg.com/vi/chuhAI45g70/hqdefault.jpg", "Vignette CAF TV de la finale Sénégal Maroc de la CAN 2025"],
            ["Sénégal – RD Congo : les temps forts de la CAN 2025", "CAF TV — Résumé en français : les principales actions du match Sénégal–RD Congo à la CAN 2025, publié par le diffuseur officiel.", "match", "https://www.youtube.com/watch?v=iP5ZQ8Pw8Lo", "https://i.ytimg.com/vi/iP5ZQ8Pw8Lo/hqdefault.jpg", "Vignette CAF TV du match Sénégal RD Congo"],
            ["Mali – Sénégal : le résumé du quart de finale", "CAF TV — Résumé en français : les moments décisifs du quart de finale Mali–Sénégal à la CAN 2025.", "match", "https://www.youtube.com/watch?v=sGyzkaN5gSs", "https://i.ytimg.com/vi/sGyzkaN5gSs/hqdefault.jpg", "Vignette CAF TV du quart de finale Mali Sénégal"],
            ["Lions du Sénégal : entretien long format avec Patrick Vieira", "FSF TV — Résumé en français : entretien long format publié par la Fédération sénégalaise de football. La page source peut proposer des pistes audio ou des sous-titres selon la disponibilité.", "interview", "https://www.youtube.com/watch?v=xJdN1jBO0Eg", "https://i.ytimg.com/vi/xJdN1jBO0Eg/hqdefault.jpg", "Vignette de l’entretien publié par FSF TV"],
            ["Dans les coulisses : une séance des Lions", "FSF TV — Résumé en français : images d’une séance de préparation des Lions publiées sur la chaîne de la Fédération sénégalaise de football.", "entrainement", "https://www.youtube.com/watch?v=V5lF-d7d_Pg", "https://i.ytimg.com/vi/V5lF-d7d_Pg/hqdefault.jpg", "Vignette FSF TV d’une séance d’entraînement des Lions"],
            ["France – Sénégal (0–1) : le choc du Mondial 2002", "FIFA — Résumé en français : retour sur la victoire du Sénégal contre la France lors du match d’ouverture de la Coupe du monde 2002.", "match", "https://www.youtube.com/watch?v=RdkGf_mpFCY", "https://i.ytimg.com/vi/RdkGf_mpFCY/hqdefault.jpg", "Vignette FIFA du match France Sénégal au Mondial 2002"],
            ["Suède – Sénégal (1–2) : les Lions au Mondial 2002", "FIFA — Résumé en français : les temps forts du huitième de finale remporté par le Sénégal face à la Suède après prolongation en 2002.", "match", "https://www.youtube.com/watch?v=QrFr0G4s7yI", "https://i.ytimg.com/vi/QrFr0G4s7yI/hqdefault.jpg", "Vignette FIFA du huitième de finale Suède Sénégal en 2002"],
            ["Pologne – Sénégal (1–2) : les temps forts de 2018", "FIFA — Résumé en français : les temps forts de la victoire du Sénégal contre la Pologne en phase de groupes de la Coupe du monde 2018.", "match", "https://www.youtube.com/watch?v=SXkg_12ukOk", "https://i.ytimg.com/vi/SXkg_12ukOk/hqdefault.jpg", "Vignette FIFA du match Pologne Sénégal au Mondial 2018"],
            ["Sénégal – Égypte : la finale de la CAN 2021", "CAF TV — Résumé en français : la finale Sénégal–Égypte de la CAN 2021, premier titre continental du Sénégal, avec les tirs au but décisifs.", "match", "https://www.youtube.com/watch?v=RXFuWOd1hkA", "https://i.ytimg.com/vi/RXFuWOd1hkA/hqdefault.jpg", "Vignette CAF TV de la finale Sénégal Égypte de la CAN 2021"],
            ["Angleterre – Sénégal : le huitième de finale du Mondial 2022", "FIFA — Résumé en français : les temps forts du huitième de finale Angleterre–Sénégal à la Coupe du monde 2022 au Qatar.", "match", "https://www.youtube.com/watch?v=lICZ6mQv4BM", "https://i.ytimg.com/vi/lICZ6mQv4BM/hqdefault.jpg", "Vignette FIFA du huitième de finale Angleterre Sénégal en 2022"],
            ["Sénégal – Égypte : la demi-finale de la CAN 2025", "CAF TV — Résumé en français : les temps forts de la demi-finale Sénégal–Égypte à la CAN 2025, publiée par le diffuseur officiel.", "match", "https://www.youtube.com/watch?v=Kd1CQx0Fu7M", "https://i.ytimg.com/vi/Kd1CQx0Fu7M/hqdefault.jpg", "Vignette CAF TV de la demi-finale Sénégal Égypte de la CAN 2025"]
        ];
        for (const [index, video] of officialVideoSeeds.entries()) {
            const [title, description, category, videoUrl, imageUrl, imageAlt] = video;
            const [existingVideos] = await migrationConnection.execute("SELECT id FROM videos WHERE video_url = ? LIMIT 1", [videoUrl]);
            if (existingVideos.length > 0) continue;
            const createdAt = new Date(Date.now() - index * 1000).toISOString();
            await migrationConnection.execute(`INSERT INTO videos (id, title, description, category, platform, video_url, duration, image_url, image_alt, image_x, image_y, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'youtube', ?, '', ?, ?, 50, 50, 'published', ?, ?)`,
            [randomUUID(), title, description, category, videoUrl, imageUrl, imageAlt, createdAt, createdAt]);
        }
        await migrationConnection.execute("INSERT IGNORE INTO schema_migrations (migration_id, applied_at) VALUES (?, ?)", [officialVideoSeedMigration, new Date().toISOString()]);
    }
} finally {
    try {
        if (migrationLockAcquired) await migrationConnection.query("SELECT RELEASE_LOCK(?)", [migrationLockName]);
    } finally {
        migrationConnection.release();
    }
}

function json(response, status, value, extraHeaders = {}) {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...extraHeaders
    });
    response.end(JSON.stringify(value));
}

const additionalVideoSeedMigration = "2026-11-videos-match-expansion-v1";
const additionalMigrationLockName = `jefmedia:migration:${createHash("sha256").update(`${databaseName}:${additionalVideoSeedMigration}`).digest("hex").slice(0, 40)}`;
const additionalMigrationConnection = await database.getConnection();
let additionalMigrationLockAcquired = false;
try {
    const [lockResult] = await additionalMigrationConnection.query("SELECT GET_LOCK(?, 60) AS acquired", [additionalMigrationLockName]);
    additionalMigrationLockAcquired = Number(lockResult[0]?.acquired) === 1;
    if (!additionalMigrationLockAcquired) throw new Error("Impossible d’obtenir le verrou MySQL de l’extension vidéo après 60 secondes.");

    const [appliedMigrations] = await additionalMigrationConnection.execute(
        "SELECT migration_id FROM schema_migrations WHERE migration_id = ?",
        [additionalVideoSeedMigration]
    );
    if (appliedMigrations.length === 0) {
        const additionalVideoSeeds = [
            ["Sénégal–Uruguay (3–3) : le retour des Lions au Mondial 2002", "FIFA — Résumé en français : mené de trois buts, le Sénégal revient au score contre l’Uruguay et arrache le nul 3–3. Ce résultat envoie les Lions en huitièmes de finale de leur première Coupe du monde. Audio et sous-titres dépendent des options proposées sur YouTube.", "match", "https://www.youtube.com/watch?v=yBDRLIZfRdk", "https://i.ytimg.com/vi/yBDRLIZfRdk/hqdefault.jpg", "Vignette FIFA du Sénégal–Uruguay au Mondial 2002"],
            ["Sénégal–Algérie (0–1) : la finale de la CAN 2019", "CAF TV — Résumé en français : l’Algérie inscrit l’unique but de la finale dès les premières minutes. Malgré plusieurs tentatives, le Sénégal ne parvient pas à revenir dans cette rencontre décisive de la CAN 2019.", "match", "https://www.youtube.com/watch?v=jYSAoLG1G_8", "https://i.ytimg.com/vi/jYSAoLG1G_8/hqdefault.jpg", "Vignette CAF TV de la finale Sénégal–Algérie de la CAN 2019"],
            ["Sénégal–Tunisie (1–0 a.p.) : la demi-finale de la CAN 2019", "CAF TV — Résumé en français : après un score nul au terme du temps réglementaire, le Sénégal se qualifie en prolongation grâce à un but contre son camp de Dylan Bronn. Les Lions rejoignent ainsi la finale.", "match", "https://www.youtube.com/watch?v=qkYvVcJ8wa8", "https://i.ytimg.com/vi/qkYvVcJ8wa8/hqdefault.jpg", "Vignette CAF TV de la demi-finale Sénégal–Tunisie en 2019"],
            ["Sénégal–Pays-Bas (0–2) : les temps forts du Mondial 2022", "FIFA — Résumé en français : le Sénégal résiste longtemps aux Pays-Bas, qui font la différence avec deux buts tardifs. Retour sur le match d’ouverture des Lions dans le groupe A de la Coupe du monde 2022.", "match", "https://www.youtube.com/watch?v=3Toik58vJp4", "https://i.ytimg.com/vi/3Toik58vJp4/hqdefault.jpg", "Vignette FIFA du match Sénégal–Pays-Bas au Mondial 2022"],
            ["Équateur–Sénégal (1–2) : Koulibaly envoie les Lions en huitièmes", "FIFA — Résumé en français : Ismaïla Sarr ouvre le score sur penalty avant l’égalisation équatorienne. Kalidou Koulibaly marque ensuite le but décisif et envoie le Sénégal en huitièmes de finale.", "match", "https://www.youtube.com/watch?v=Wj3NBjXB3AE", "https://i.ytimg.com/vi/Wj3NBjXB3AE/hqdefault.jpg", "Vignette FIFA d’Équateur–Sénégal au Mondial 2022"],
            ["Sénégal–Côte d’Ivoire (1–1) : le huitième de finale de la CAN 2023", "CAF TV — Résumé en français : Habib Diallo ouvre le score, puis Franck Kessié égalise sur penalty en fin de match. Après la prolongation, la Côte d’Ivoire se qualifie aux tirs au but.", "match", "https://www.youtube.com/watch?v=UWjs3LM9yuU", "https://i.ytimg.com/vi/UWjs3LM9yuU/hqdefault.jpg", "Vignette CAF TV du huitième Sénégal–Côte d’Ivoire"],
            ["Sénégal–Burkina Faso (3–1) : la demi-finale de la CAN 2021", "CAF TV — Résumé en français : le Sénégal marque trois fois après la pause et bat le Burkina Faso 3–1 en demi-finale. Cette victoire qualifie les Lions pour la finale de la CAN 2021.", "match", "https://www.youtube.com/watch?v=n-JDXzJLqLk", "https://i.ytimg.com/vi/n-JDXzJLqLk/hqdefault.jpg", "Vignette CAF TV de la demi-finale Sénégal–Burkina Faso"]
        ];
        for (const [index, video] of additionalVideoSeeds.entries()) {
            const [title, description, category, videoUrl, imageUrl, imageAlt] = video;
            const [existingVideos] = await additionalMigrationConnection.execute("SELECT id FROM videos WHERE video_url = ? LIMIT 1", [videoUrl]);
            if (existingVideos.length > 0) continue;
            const createdAt = new Date(Date.now() - index * 1000).toISOString();
            await additionalMigrationConnection.execute(`INSERT INTO videos (id, title, description, category, platform, video_url, duration, image_url, image_alt, image_x, image_y, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'youtube', ?, '', ?, ?, 50, 50, 'published', ?, ?)`,
            [randomUUID(), title, description, category, videoUrl, imageUrl, imageAlt, createdAt, createdAt]);
        }
        await additionalMigrationConnection.execute("INSERT IGNORE INTO schema_migrations (migration_id, applied_at) VALUES (?, ?)", [additionalVideoSeedMigration, new Date().toISOString()]);
    }
} finally {
    try {
        if (additionalMigrationLockAcquired) await additionalMigrationConnection.query("SELECT RELEASE_LOCK(?)", [additionalMigrationLockName]);
    } finally {
        additionalMigrationConnection.release();
    }
}

const senegalIraqVideoMigration = "2026-11-videos-senegal-iraq-v1";
const senegalIraqVideoLockName = `jefmedia:migration:${createHash("sha256").update(`${databaseName}:${senegalIraqVideoMigration}`).digest("hex").slice(0, 40)}`;
const senegalIraqVideoConnection = await database.getConnection();
let senegalIraqVideoLockAcquired = false;
try {
    const [lockResult] = await senegalIraqVideoConnection.query("SELECT GET_LOCK(?, 60) AS acquired", [senegalIraqVideoLockName]);
    senegalIraqVideoLockAcquired = Number(lockResult[0]?.acquired) === 1;
    if (!senegalIraqVideoLockAcquired) throw new Error("Impossible d’obtenir le verrou MySQL d’ajout Sénégal–Irak après 60 secondes.");

    const [appliedMigrations] = await senegalIraqVideoConnection.execute(
        "SELECT migration_id FROM schema_migrations WHERE migration_id = ?",
        [senegalIraqVideoMigration]
    );
    if (appliedMigrations.length === 0) {
        const senegalIraqVideo = [
            "Sénégal – Irak (5–0) : les temps forts du Mondial 2026",
            "FIFA — Résumé en français : le Sénégal bat l’Irak (Iraq) 5–0 dans le groupe I de la Coupe du monde 2026. Retrouvez les cinq buts et les temps forts de la rencontre disputée à Toronto le 26 juin 2026. L’audio et les sous-titres dépendent des options proposées sur YouTube.",
            "match",
            "https://www.youtube.com/watch?v=6N2BzwoMrCw",
            "https://i.ytimg.com/vi/6N2BzwoMrCw/hqdefault.jpg",
            "Vignette FIFA du match Sénégal–Irak 5–0 au Mondial 2026"
        ];
        const [existingVideos] = await senegalIraqVideoConnection.execute(
            "SELECT id FROM videos WHERE video_url = ? LIMIT 1",
            [senegalIraqVideo[3]]
        );
        if (existingVideos.length === 0) {
            const createdAt = new Date().toISOString();
            await senegalIraqVideoConnection.execute(`INSERT INTO videos (id, title, description, category, platform, video_url, duration, image_url, image_alt, image_x, image_y, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'youtube', ?, '', ?, ?, 50, 50, 'published', ?, ?)`,
            [randomUUID(), senegalIraqVideo[0], senegalIraqVideo[1], senegalIraqVideo[2], senegalIraqVideo[3], senegalIraqVideo[4], senegalIraqVideo[5], createdAt, createdAt]);
        }
        await senegalIraqVideoConnection.execute("INSERT IGNORE INTO schema_migrations (migration_id, applied_at) VALUES (?, ?)", [senegalIraqVideoMigration, new Date().toISOString()]);
    }
} finally {
    try {
        if (senegalIraqVideoLockAcquired) await senegalIraqVideoConnection.query("SELECT RELEASE_LOCK(?)", [senegalIraqVideoLockName]);
    } finally {
        senegalIraqVideoConnection.release();
    }
}

function fail(status, message) {
    const error = new Error(message);
    error.status = status;
    throw error;
}

async function readJson(request) {
    const chunks = [];
    let length = 0;
    for await (const chunk of request) {
        length += chunk.length;
        if (length > maxRequestBytes) fail(413, "Fichier trop volumineux.");
        chunks.push(chunk);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        fail(400, "Corps JSON invalide.");
    }
}

function cookieValue(request, name) {
    const cookies = (request.headers.cookie || "").split(";");
    const entry = cookies.find((cookie) => cookie.trim().startsWith(`${name}=`));
    return entry ? decodeURIComponent(entry.trim().slice(name.length + 1)) : "";
}

async function sessionAdmin(request) {
    const token = cookieValue(request, "site_admin_session");
    if (!token) return null;
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const session = await one(`
        SELECT admins.id, admins.email, admins.role, admins.active
        FROM sessions JOIN admins ON admins.id = sessions.admin_id
        WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    `, [tokenHash, Date.now()]);
    return session?.active ? session : null;
}

async function requirePermission(request, permission) {
    const admin = await sessionAdmin(request);
    if (!admin) fail(401, "Connexion requise.");
    if (!roles[admin.role]?.includes(permission)) fail(403, "Cette action n'est pas autorisée pour votre rôle.");
    return admin;
}

function verifyOrigin(request) {
    const origin = request.headers.origin;
    if (!origin) return;
    try {
        if (new URL(origin).host !== request.headers.host) fail(403, "Origine non autorisée.");
    } catch {
        fail(403, "Origine non autorisée.");
    }
}

function cleanText(value, maxLength) {
    return String(value ?? "").trim().slice(0, maxLength);
}

function requiredText(value, field, maxLength) {
    const text = cleanText(value, maxLength);
    if (!text) fail(400, `${field} est obligatoire.`);
    return text;
}

function safeImagePosition(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 50;
    return Math.round(Math.max(0, Math.min(100, number)));
}

function slugify(value) {
    return value.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 100) || randomUUID();
}

function articleFromRow(row) {
    return { ...row, featured: Boolean(row.featured) };
}

function publicAdmin(admin) {
    return { id: admin.id, email: admin.email, role: admin.role, active: Boolean(admin.active), created_at: admin.created_at };
}

function createPassword(password) {
    const salt = randomBytes(16).toString("hex");
    return scrypt(password, salt, 64).then((hash) => ({ salt, hash: hash.toString("hex") }));
}

async function passwordMatches(password, salt, expectedHash) {
    const actualHash = await scrypt(password, salt, 64);
    const expected = Buffer.from(expectedHash, "hex");
    return actualHash.length === expected.length && timingSafeEqual(actualHash, expected);
}

const loginFailures = new Map();

async function login(request, response) {
    const ip = request.socket.remoteAddress || "unknown";
    const failures = (loginFailures.get(ip) || []).filter((time) => time > Date.now() - 15 * 60 * 1000);
    if (failures.length >= 10) fail(429, "Trop de tentatives. Réessayez dans quelques minutes.");

    const body = await readJson(request);
    const email = cleanText(body.email, 254).toLowerCase();
    const password = String(body.password ?? "");
    const admin = await one("SELECT * FROM admins WHERE email = ?", [email]);
    const valid = admin && admin.active && await passwordMatches(password, admin.salt, admin.password_hash);
    if (!valid) {
        failures.push(Date.now());
        loginFailures.set(ip, failures);
        fail(401, "Adresse e-mail ou mot de passe incorrect.");
    }

    loginFailures.delete(ip);
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = Date.now() + sessionDuration;
    await run("INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)", [tokenHash, admin.id, expiresAt]);
    const secure = isVercel || request.socket.encrypted ? "; Secure" : "";
    json(response, 200, { admin: publicAdmin(admin), permissions: roles[admin.role] }, {
        "Set-Cookie": `site_admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionDuration / 1000}${secure}`
    });
}

function validateArticle(body, existing = {}) {
    const title = requiredText(body.title, "Le titre", 160);
    const category = requiredText(body.category, "La catégorie", 40).toLowerCase();
    const summary = requiredText(body.summary, "Le résumé", 320);
    const imageUrl = requiredText(body.image_url, "La photo", 400);
    if (!imageUrl.startsWith("/image/")) fail(400, "La photo doit être hébergée dans la médiathèque du site.");
    const status = body.status === "published" ? "published" : "draft";
    const slug = slugify(body.slug || title);
    return {
        slug,
        title,
        summary,
        body: requiredText(body.body, "Le contenu", 30000),
        category,
        image_url: imageUrl,
        image_alt: requiredText(body.image_alt, "La description de la photo", 240),
        image_x: safeImagePosition(body.image_x),
        image_y: safeImagePosition(body.image_y),
        status,
        featured: body.featured ? 1 : 0,
        id: existing.id || randomUUID()
    };
}

function validateAd(body, existing = {}) {
    const placement = ["home", "articles", "both"].includes(body.placement) ? body.placement : "home";
    const targetUrl = requiredText(body.target_url, "Le lien", 1000);
    try {
        const parsed = new URL(targetUrl, "http://local.test");
        if (!["http:", "https:"].includes(parsed.protocol)) fail(400, "Le lien publicitaire doit utiliser HTTP ou HTTPS.");
    } catch {
        fail(400, "Le lien publicitaire est invalide.");
    }
    const imageUrl = cleanText(body.image_url, 400);
    if (imageUrl && !imageUrl.startsWith("/image/")) fail(400, "L'image doit venir de la médiathèque du site.");
    return {
        id: existing.id || randomUUID(),
        title: requiredText(body.title, "Le nom de la publicité", 120),
        description: requiredText(body.description, "Le texte", 300),
        target_url: targetUrl,
        image_url: imageUrl,
        image_alt: cleanText(body.image_alt, 240),
        image_x: safeImagePosition(body.image_x),
        image_y: safeImagePosition(body.image_y),
        placement,
        status: body.status === "active" ? "active" : "draft"
    };
}

function validateVideo(body, existing = {}) {
    const videoUrl = requiredText(body.video_url, "Le lien de la vidéo", 1000);
    if (!isSafeLocalVideoPath(videoUrl)) {
        let parsedVideoUrl;
        try {
            parsedVideoUrl = new URL(videoUrl);
        } catch {
            fail(400, "Le lien de la vidéo doit être une URL HTTPS ou un fichier local /videos/ en MP4/WebM.");
        }
        if (parsedVideoUrl.protocol !== "https:") fail(400, "Le lien de la vidéo doit utiliser HTTPS.");
    }
    const imageUrl = requiredText(body.image_url, "La vignette", 400);
    if (!imageUrl.startsWith("/image/")) fail(400, "La vignette doit venir de la médiathèque du site.");
    const platform = ["youtube", "tiktok", "reel", "other"].includes(body.platform) ? body.platform : "other";
    const duration = cleanText(body.duration, 12);
    if (duration && !/^\d{1,3}:\d{2}(?::\d{2})?$/.test(duration)) fail(400, "La durée doit être au format 01:25.");
    return {
        id: existing.id || randomUUID(),
        title: requiredText(body.title, "Le titre", 160),
        description: requiredText(body.description, "La description", 320),
        category: requiredText(body.category, "La catégorie", 40).toLowerCase(),
        platform,
        video_url: videoUrl,
        duration,
        image_url: imageUrl,
        image_alt: requiredText(body.image_alt, "La description de la vignette", 240),
        image_x: safeImagePosition(body.image_x),
        image_y: safeImagePosition(body.image_y),
        status: body.status === "published" ? "published" : "draft"
    };
}

async function saveUploadedImage(body) {
    const dataUrl = String(body.data ?? "");
    const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) fail(400, "Formats acceptés : JPG, PNG et WebP.");
    const buffer = Buffer.from(match[2], "base64");
    if (!buffer.length || buffer.length > 8 * 1024 * 1024) fail(413, "La photo doit faire moins de 8 Mo.");
    const signatureMatches = {
        jpeg: buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
        png: buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        webp: buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP"
    };
    if (!signatureMatches[match[1]]) fail(400, "Le contenu du fichier ne correspond pas à son format.");
    const extension = match[1] === "jpeg" ? "jpg" : match[1];
    const filename = `${randomUUID()}.${extension}`;
    if (isVercel) {
        if (!process.env.BLOB_READ_WRITE_TOKEN) fail(503, "Configurez BLOB_READ_WRITE_TOKEN dans les variables Vercel pour téléverser des images.");
        const contentType = `image/${match[1]}`;
        const blob = await putBlob(filename, buffer, { access: "public", contentType });
        return blob.url;
    }
    await writeFile(path.join(uploadDir, filename), buffer, { flag: "wx" });
    return `/image/uploads/${filename}`;
}

async function removeUnusedUpload(imageUrl) {
    const isLocalUpload = imageUrl?.startsWith("/image/uploads/");
    let isVercelBlob = false;
    if (isVercel && imageUrl) {
        try {
            isVercelBlob = new URL(imageUrl).hostname.endsWith(".blob.vercel-storage.com");
        } catch {}
    }
    if (!isLocalUpload && !isVercelBlob) return;
    const usedByArticle = await one("SELECT 1 FROM articles WHERE image_url = ? LIMIT 1", [imageUrl]);
    const usedByAd = await one("SELECT 1 FROM ads WHERE image_url = ? LIMIT 1", [imageUrl]);
    const usedByVideo = await one("SELECT 1 FROM videos WHERE image_url = ? LIMIT 1", [imageUrl]);
    if (!usedByArticle && !usedByAd && !usedByVideo) {
        if (isVercelBlob) {
            await deleteBlob(imageUrl).catch(() => {});
        } else {
            const filename = path.basename(imageUrl);
            await unlink(path.join(uploadDir, filename)).catch(() => {});
        }
    }
}

async function settingsObject() {
    const rows = await query("SELECT setting_key AS `key`, value FROM settings");
    return Object.fromEntries(rows.map(({ key, value }) => [key, JSON.parse(value)]));
}

function setHeaders(response, contentType, urlPath = "") {
	const socialVideoFrames = urlPath === "/pages/videos.html" ? " https://www.tiktok.com https://www.instagram.com" : "";
	const youtubeThumbnails = urlPath === "/pages/videos.html" ? " https://i.ytimg.com" : "";
	response.setHeader("Content-Type", contentType);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Content-Security-Policy", `default-src 'self'; img-src 'self' data: blob:${youtubeThumbnails}; media-src 'self' blob:; frame-src 'self' https://www.youtube-nocookie.com${socialVideoFrames}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'`);
}

function isSafeLocalVideoPath(value) {
    return typeof value === "string"
        && /^\/videos\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:mp4|webm)$/i.test(value)
        && !value.includes("..");
}

const mimeTypes = {
    ".json": "application/json; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".mp4": "video/mp4",
    ".webm": "video/webm"
};

async function serveStatic(urlPath, request, response) {
    if (request.method !== "GET" && request.method !== "HEAD") return false;
    if (urlPath === "/admin") {
        response.writeHead(302, { Location: "/pages/admin.html", "Cache-Control": "no-store" });
        response.end();
        return true;
    }
    if (urlPath === "/admin/dashboard") {
        response.writeHead(302, { Location: "/pages/admin-dashboard.html", "Cache-Control": "no-store" });
        response.end();
        return true;
    }
    if (urlPath === "/") urlPath = "/pages/index.html";
    if (urlPath === "/js/articles.js") {
        const legacyScript = path.join(rootDir, "js", "articles.js");
        setHeaders(response, mimeTypes[".js"]);
        createReadStream(legacyScript).pipe(response);
        return true;
    }
    if (!/^\/(pages|css|js|image)\//.test(urlPath) && !isSafeLocalVideoPath(urlPath)) return false;
    if (urlPath === "/pages/admin-dashboard.html" && !(await sessionAdmin(request))) {
        response.writeHead(302, { Location: "/pages/admin.html", "Cache-Control": "no-store" });
        response.end();
        return true;
    }

    let decodedPath;
    try {
        decodedPath = decodeURIComponent(urlPath);
    } catch {
        return false;
    }
    if (urlPath.startsWith("/videos/") && !isSafeLocalVideoPath(decodedPath)) return false;
    const filePath = path.resolve(frontendDir, `.${decodedPath}`);
    if (!filePath.startsWith(`${frontendDir}${path.sep}`) || !existsSync(filePath)) return false;
    const extension = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[extension];
    if (!contentType) return false;
    setHeaders(response, contentType, urlPath);
    const cachePolicy = [".html", ".css", ".js"].includes(extension) ? "no-cache" : "public, max-age=3600";
    response.setHeader("Cache-Control", cachePolicy);
    if (urlPath.startsWith("/videos/")) {
        const size = statSync(filePath).size;
        response.setHeader("Accept-Ranges", "bytes");
        const range = request.headers.range;
        if (range) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(range);
            if (!match || (!match[1] && !match[2])) {
                response.writeHead(416, { "Content-Range": `bytes */${size}` });
                response.end();
                return true;
            }
            let start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
            let end = match[2] && match[1] ? Math.min(Number(match[2]), size - 1) : size - 1;
            if (start >= size || end < start) {
                response.writeHead(416, { "Content-Range": `bytes */${size}` });
                response.end();
                return true;
            }
            response.writeHead(206, {
                "Content-Range": `bytes ${start}-${end}/${size}`,
                "Content-Length": end - start + 1,
                "Content-Type": contentType,
                "Accept-Ranges": "bytes",
                "Cache-Control": cachePolicy,
                "X-Content-Type-Options": "nosniff"
            });
            if (request.method === "HEAD") response.end();
            else createReadStream(filePath, { start, end }).pipe(response);
            return true;
        }
        response.setHeader("Content-Length", size);
    }
    if (request.method === "HEAD") {
        response.end();
    } else {
        createReadStream(filePath).pipe(response);
    }
    return true;
}

const matchSearchCache = new Map();
const matchSearchHits = new Map();

async function searchMatchVideos(request, response, url) {
    const rawQuery = String(url.searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (rawQuery.length < 3) return json(response, 400, { error: "Saisissez au moins 3 caractères." });
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) return json(response, 200, { configured: false, items: [] }, { "Cache-Control": "no-store" });

    const client = String(request.headers["x-forwarded-for"] || request.socket?.remoteAddress || "local").split(",")[0].trim();
    const now = Date.now();
    const recent = (matchSearchHits.get(client) || []).filter((time) => now - time < 60_000);
    if (recent.length >= 20) return json(response, 429, { error: "Trop de recherches, réessayez dans une minute." });
    matchSearchHits.set(client, [...recent, now]);

    const normalizedQuery = rawQuery.toLocaleLowerCase("fr-FR");
    const cached = matchSearchCache.get(normalizedQuery);
    if (cached && now - cached.time < 10 * 60_000) {
        return json(response, 200, { configured: true, items: cached.items }, { "Cache-Control": "public, max-age=300" });
    }

    const hasTeam = /s[eé]n[eé]gal|lions/i.test(rawQuery);
    const searchUrl = new URL("https://www.googleapis.com/youtube/v3/search");
    searchUrl.search = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoEmbeddable: "true",
        safeSearch: "strict",
        maxResults: "8",
        relevanceLanguage: "fr",
        q: `${hasTeam ? "" : "Sénégal "}${rawQuery} match résumé`,
        key: apiKey
    }).toString();
    const upstream = await fetch(searchUrl, { signal: AbortSignal.timeout(8000) });
    if (!upstream.ok) return json(response, 502, { error: "La recherche de matchs est momentanément indisponible." });
    const payload = await upstream.json();
    const items = (payload.items || [])
        .filter((item) => /^[\w-]{11}$/.test(item?.id?.videoId || ""))
        .map((item) => ({
            id: item.id.videoId,
            title: String(item.snippet?.title || "Match du Sénégal").replace(/&#39;|&amp;|&quot;/g, (entity) => ({ "&#39;": "’", "&amp;": "&", "&quot;": "\"" })[entity]).slice(0, 160),
            channel: String(item.snippet?.channelTitle || "").slice(0, 80),
            published: String(item.snippet?.publishedAt || "").slice(0, 10),
            thumbnail: `https://i.ytimg.com/vi/${item.id.videoId}/hqdefault.jpg`
        }));
    if (matchSearchCache.size > 300) matchSearchCache.clear();
    matchSearchCache.set(normalizedQuery, { time: now, items });
    return json(response, 200, { configured: true, items }, { "Cache-Control": "public, max-age=300" });
}

async function api(request, response, url) {
    const { pathname } = url;
    if (request.method === "GET" && pathname === "/api/session") {
        const admin = await sessionAdmin(request);
        return json(response, 200, { admin: admin ? publicAdmin(admin) : null, permissions: admin ? roles[admin.role] : [] });
    }
    if (request.method === "POST" && pathname === "/api/login") return login(request, response);
    if (request.method === "POST" && pathname === "/api/logout") {
        verifyOrigin(request);
        const token = cookieValue(request, "site_admin_session");
        if (token) await run("DELETE FROM sessions WHERE token_hash = ?", [createHash("sha256").update(token).digest("hex")]);
        return json(response, 200, { ok: true }, { "Set-Cookie": "site_admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
    }
    if (request.method === "GET" && pathname === "/api/public/match-search") return searchMatchVideos(request, response, url);
    if (request.method === "GET" && pathname === "/api/public/content") {
        const articles = (await query("SELECT * FROM articles WHERE status = 'published' ORDER BY created_at DESC")).map(articleFromRow);
        const ads = await query("SELECT * FROM ads WHERE status = 'active' ORDER BY created_at DESC");
        const videos = await query("SELECT * FROM videos WHERE status = 'published' ORDER BY created_at DESC");
        return json(response, 200, { articles, ads, videos, settings: await settingsObject() }, { "Cache-Control": "no-store" });
    }

    if (pathname === "/api/admin/featured" && request.method === "GET") {
        await requirePermission(request, "featured");
        return json(response, 200, await query("SELECT id, title, category, summary, image_url, image_alt, image_x, image_y, status, featured, updated_at FROM articles ORDER BY featured DESC, updated_at DESC"));
    }

    const featuredRoute = pathname.match(/^\/api\/admin\/featured\/([a-f\d-]+)$/i);
    if (featuredRoute && request.method === "PUT") {
        await requirePermission(request, "featured");
        verifyOrigin(request);
        const article = await one("SELECT id, status, featured FROM articles WHERE id = ?", [featuredRoute[1]]);
        if (!article) fail(404, "Article introuvable.");
        const body = await readJson(request);
        const featured = Boolean(body.featured);
        if (featured && article.status !== "published") fail(400, "Publiez d'abord cet article avant de le mettre à la une.");
        if (featured && !article.featured) {
            const count = (await one("SELECT COUNT(*) AS count FROM articles WHERE featured = 1 AND status = 'published'")).count;
            if (count >= 3) fail(409, "La une affiche au maximum trois articles. Retirez-en un avant d'en ajouter un autre.");
        }
        await run("UPDATE articles SET featured = ?, updated_at = ? WHERE id = ?", [featured ? 1 : 0, new Date().toISOString(), article.id]);
        return json(response, 200, { ok: true, featured });
    }

    const articleRoute = pathname.match(/^\/api\/admin\/articles(?:\/([a-f\d-]+))?$/i);
    if (articleRoute) {
        await requirePermission(request, "articles");
        if (request.method === "GET" && !articleRoute[1]) {
            const rows = await query("SELECT * FROM articles ORDER BY updated_at DESC");
            return json(response, 200, rows.map(articleFromRow));
        }
        if (request.method === "POST" && !articleRoute[1]) {
            verifyOrigin(request);
            const article = validateArticle(await readJson(request));
            if (article.featured && (await one("SELECT COUNT(*) AS count FROM articles WHERE featured = 1 AND status = 'published'")).count >= 3) {
                fail(409, "La une affiche au maximum trois articles.");
            }
            const now = new Date().toISOString();
            const existingSlug = await one("SELECT id FROM articles WHERE slug = ?", [article.slug]);
            if (existingSlug) article.slug = `${article.slug}-${article.id.slice(0, 6)}`;
            await run(`
                INSERT INTO articles (id, slug, title, summary, body, category, image_url, image_alt, image_x, image_y, status, featured, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [article.id, article.slug, article.title, article.summary, article.body, article.category, article.image_url, article.image_alt, article.image_x, article.image_y, article.status, article.featured, now, now]);
            return json(response, 201, { ...article, created_at: now, updated_at: now });
        }
        if (articleRoute[1] && request.method === "PUT") {
            verifyOrigin(request);
            const previous = await one("SELECT * FROM articles WHERE id = ?", [articleRoute[1]]);
            if (!previous) fail(404, "Article introuvable.");
            const article = validateArticle(await readJson(request), previous);
            if (article.featured && !previous.featured && (await one("SELECT COUNT(*) AS count FROM articles WHERE featured = 1 AND status = 'published' AND id != ?", [previous.id])).count >= 3) {
                fail(409, "La une affiche au maximum trois articles.");
            }
            const duplicate = await one("SELECT id FROM articles WHERE slug = ? AND id != ?", [article.slug, previous.id]);
            if (duplicate) article.slug = `${article.slug}-${article.id.slice(0, 6)}`;
            const now = new Date().toISOString();
            await run(`
                UPDATE articles SET slug=?, title=?, summary=?, body=?, category=?, image_url=?, image_alt=?, image_x=?, image_y=?, status=?, featured=?, updated_at=? WHERE id=?
            `, [article.slug, article.title, article.summary, article.body, article.category, article.image_url, article.image_alt, article.image_x, article.image_y, article.status, article.featured, now, previous.id]);
            await removeUnusedUpload(previous.image_url);
            return json(response, 200, { ...article, created_at: previous.created_at, updated_at: now });
        }
        if (articleRoute[1] && request.method === "DELETE") {
            verifyOrigin(request);
            const previous = await one("SELECT image_url FROM articles WHERE id = ?", [articleRoute[1]]);
            if (!previous) fail(404, "Article introuvable.");
            await run("DELETE FROM articles WHERE id = ?", [articleRoute[1]]);
            await removeUnusedUpload(previous.image_url);
            return json(response, 200, { ok: true });
        }
    }

    const adRoute = pathname.match(/^\/api\/admin\/ads(?:\/([a-f\d-]+))?$/i);
    if (adRoute) {
        await requirePermission(request, "ads");
        if (request.method === "GET" && !adRoute[1]) return json(response, 200, await query("SELECT * FROM ads ORDER BY updated_at DESC"));
        if (request.method === "POST" && !adRoute[1]) {
            verifyOrigin(request);
            const ad = validateAd(await readJson(request));
            const now = new Date().toISOString();
            await run(`INSERT INTO ads (id, title, description, target_url, image_url, image_alt, image_x, image_y, placement, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [ad.id, ad.title, ad.description, ad.target_url, ad.image_url, ad.image_alt, ad.image_x, ad.image_y, ad.placement, ad.status, now, now]);
            return json(response, 201, { ...ad, created_at: now, updated_at: now });
        }
        if (adRoute[1] && request.method === "PUT") {
            verifyOrigin(request);
            const previous = await one("SELECT * FROM ads WHERE id = ?", [adRoute[1]]);
            if (!previous) fail(404, "Publicité introuvable.");
            const ad = validateAd(await readJson(request), previous);
            const now = new Date().toISOString();
            await run(`UPDATE ads SET title=?, description=?, target_url=?, image_url=?, image_alt=?, image_x=?, image_y=?, placement=?, status=?, updated_at=? WHERE id=?`,
                [ad.title, ad.description, ad.target_url, ad.image_url, ad.image_alt, ad.image_x, ad.image_y, ad.placement, ad.status, now, ad.id]);
            await removeUnusedUpload(previous.image_url);
            return json(response, 200, { ...ad, created_at: previous.created_at, updated_at: now });
        }
        if (adRoute[1] && request.method === "DELETE") {
            verifyOrigin(request);
            const previous = await one("SELECT image_url FROM ads WHERE id = ?", [adRoute[1]]);
            if (!previous) fail(404, "Publicité introuvable.");
            await run("DELETE FROM ads WHERE id = ?", [adRoute[1]]);
            await removeUnusedUpload(previous.image_url);
            return json(response, 200, { ok: true });
        }
    }

    const videoRoute = pathname.match(/^\/api\/admin\/videos(?:\/([a-f\d-]+))?$/i);
    if (videoRoute) {
        await requirePermission(request, "videos");
        if (request.method === "GET" && !videoRoute[1]) return json(response, 200, await query("SELECT * FROM videos ORDER BY updated_at DESC"));
        if (request.method === "POST" && !videoRoute[1]) {
            verifyOrigin(request);
            const video = validateVideo(await readJson(request));
            const now = new Date().toISOString();
            await run(`INSERT INTO videos (id, title, description, category, platform, video_url, duration, image_url, image_alt, image_x, image_y, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [video.id, video.title, video.description, video.category, video.platform, video.video_url, video.duration, video.image_url, video.image_alt, video.image_x, video.image_y, video.status, now, now]);
            return json(response, 201, { ...video, created_at: now, updated_at: now });
        }
        if (videoRoute[1] && request.method === "PUT") {
            verifyOrigin(request);
            const previous = await one("SELECT * FROM videos WHERE id = ?", [videoRoute[1]]);
            if (!previous) fail(404, "Vidéo introuvable.");
            const video = validateVideo(await readJson(request), previous);
            const now = new Date().toISOString();
            await run(`UPDATE videos SET title=?, description=?, category=?, platform=?, video_url=?, duration=?, image_url=?, image_alt=?, image_x=?, image_y=?, status=?, updated_at=? WHERE id=?`,
                [video.title, video.description, video.category, video.platform, video.video_url, video.duration, video.image_url, video.image_alt, video.image_x, video.image_y, video.status, now, video.id]);
            await removeUnusedUpload(previous.image_url);
            return json(response, 200, { ...video, created_at: previous.created_at, updated_at: now });
        }
        if (videoRoute[1] && request.method === "DELETE") {
            verifyOrigin(request);
            const previous = await one("SELECT image_url FROM videos WHERE id = ?", [videoRoute[1]]);
            if (!previous) fail(404, "Vidéo introuvable.");
            await run("DELETE FROM videos WHERE id = ?", [videoRoute[1]]);
            await removeUnusedUpload(previous.image_url);
            return json(response, 200, { ok: true });
        }
    }

    if (pathname === "/api/admin/users") {
        await requirePermission(request, "users");
        if (request.method === "GET") return json(response, 200, (await query("SELECT id, email, role, active, created_at FROM admins ORDER BY created_at")).map(publicAdmin));
        if (request.method === "POST") {
            verifyOrigin(request);
            const body = await readJson(request);
            const email = requiredText(body.email, "L'e-mail", 254).toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Adresse e-mail invalide.");
            if (!["admin", "editor", "advertiser"].includes(body.role)) fail(400, "Rôle invalide.");
            if (String(body.password || "").length < 12) fail(400, "Le mot de passe doit contenir au moins 12 caractères.");
            const password = await createPassword(body.password);
            const admin = { id: randomUUID(), email, role: body.role, active: 1, created_at: new Date().toISOString() };
            try {
                await run("INSERT INTO admins (id, email, password_hash, salt, role, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)",
                    [admin.id, email, password.hash, password.salt, body.role, admin.created_at]);
            } catch (error) {
                if (String(error.message).includes("UNIQUE")) fail(409, "Un compte utilise déjà cette adresse e-mail.");
                throw error;
            }
            return json(response, 201, publicAdmin(admin));
        }
    }

    const userRoute = pathname.match(/^\/api\/admin\/users\/([a-f\d-]+)$/i);
    if (userRoute) {
        const currentAdmin = await requirePermission(request, "users");
        const target = await one("SELECT id, email, role, active, created_at FROM admins WHERE id = ?", [userRoute[1]]);
        if (!target) fail(404, "Compte introuvable.");
        if (request.method === "PUT") {
            verifyOrigin(request);
            const body = await readJson(request);
            if (target.role === "owner" && body.active === false) {
                const ownerCount = (await one("SELECT COUNT(*) AS count FROM admins WHERE role = 'owner' AND active = 1")).count;
                if (ownerCount <= 1) fail(400, "Le dernier compte propriétaire doit rester actif.");
            }
            if (target.id === currentAdmin.id && body.active === false) fail(400, "Vous ne pouvez pas désactiver votre propre compte.");
            if (!["admin", "editor", "advertiser"].includes(body.role) && !(body.role === "owner" && target.role === "owner")) fail(400, "Rôle invalide.");
            await run("UPDATE admins SET role = ?, active = ? WHERE id = ?", [body.role, body.active === false ? 0 : 1, target.id]);
            return json(response, 200, publicAdmin(await one("SELECT id, email, role, active, created_at FROM admins WHERE id = ?", [target.id])));
        }
        if (request.method === "DELETE") {
            verifyOrigin(request);
            if (target.id === currentAdmin.id) fail(400, "Vous ne pouvez pas supprimer votre propre compte.");
            if (target.role === "owner") {
                const ownerCount = (await one("SELECT COUNT(*) AS count FROM admins WHERE role = 'owner' AND active = 1")).count;
                if (ownerCount <= 1) fail(400, "Le dernier compte propriétaire ne peut pas être supprimé.");
            }
            await run("DELETE FROM admins WHERE id = ?", [target.id]);
            return json(response, 200, { ok: true });
        }
    }

    if (pathname === "/api/admin/settings") {
        await requirePermission(request, "settings");
        if (request.method === "GET") return json(response, 200, await settingsObject());
        if (request.method === "PUT") {
            verifyOrigin(request);
            const body = await readJson(request);
            const nextSettings = {
                siteName: requiredText(body.siteName, "Le nom du site", 60),
                tagline: requiredText(body.tagline, "La signature", 160),
                homeHeadline: requiredText(body.homeHeadline, "Le titre d'accueil", 180),
                maintenanceMessage: cleanText(body.maintenanceMessage, 300)
            };
            const update = "INSERT INTO settings (setting_key, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)";
            for (const [key, value] of Object.entries(nextSettings)) await run(update, [key, JSON.stringify(value)]);
            return json(response, 200, nextSettings);
        }
    }

    if (request.method === "POST" && pathname === "/api/admin/media") {
        const admin = await sessionAdmin(request);
        if (!admin) fail(401, "Connexion requise.");
        if (!roles[admin.role].includes("articles") && !roles[admin.role].includes("ads")) fail(403, "Cette action n'est pas autorisée pour votre rôle.");
        verifyOrigin(request);
        const body = await readJson(request);
        return json(response, 201, { image_url: await saveUploadedImage(body) });
    }

    return json(response, 404, { error: "Route introuvable." });
}

async function createInitialAdmin() {
    if (!stdin.isTTY) throw new Error("Création refusée sans terminal interactif. Relancez node server.mjs create-admin dans un terminal.");
    if ((await one("SELECT COUNT(*) AS count FROM admins")).count > 0) {
        console.error("Un compte existe déjà. Ajoutez les autres comptes depuis l'espace propriétaire.");
        process.exitCode = 1;
        return;
    }
    const terminal = createInterface({ input: stdin, output: stdout });
    const email = (await terminal.question("E-mail du propriétaire : ")).trim().toLowerCase();
    let password;
    let confirmation;
    if (stdin.isTTY && typeof stdin.setRawMode === "function") {
        terminal.close();
        password = await promptSecret("Mot de passe (12 caractères minimum) : ");
        confirmation = await promptSecret("Confirmer le mot de passe : ");
    } else {
        password = await terminal.question("Mot de passe (12 caractères minimum) : ");
        confirmation = await terminal.question("Confirmer le mot de passe : ");
        terminal.close();
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Adresse e-mail invalide.");
    if (password.length < 12) throw new Error("Le mot de passe doit contenir au moins 12 caractères.");
    if (password !== confirmation) throw new Error("Les mots de passe ne correspondent pas.");
    const credentials = await createPassword(password);
    await run("INSERT INTO admins (id, email, password_hash, salt, role, active, created_at) VALUES (?, ?, ?, ?, 'owner', 1, ?)",
        [randomUUID(), email, credentials.hash, credentials.salt, new Date().toISOString()]);
    console.log("Compte propriétaire créé. Démarrez ensuite le serveur avec : node server.mjs");
}

async function createTestAdmin() {
    const databaseHost = process.env.DB_HOST || "127.0.0.1";
    if (!["127.0.0.1", "localhost", "::1"].includes(databaseHost)) {
        throw new Error("Le compte de test ne peut être créé que sur une base locale.");
    }
    const email = "admin@votremedia.local";
    const password = "AdminTest2026!";
    if (await one("SELECT id FROM admins WHERE email = ?", [email])) {
        throw new Error("Le compte de test existe déjà. Aucun mot de passe n'a été modifié.");
    }
    const credentials = await createPassword(password);
    await run("INSERT INTO admins (id, email, password_hash, salt, role, active, created_at) VALUES (?, ?, ?, ?, 'owner', 1, ?)",
        [randomUUID(), email, credentials.hash, credentials.salt, new Date().toISOString()]);
    console.log(`Compte propriétaire de test créé pour ${email}. Mot de passe temporaire : ${password}`);
    console.log("Ce compte est réservé au développement local. Changez son mot de passe avant toute mise en ligne.");
}

function promptSecret(label) {
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    return new Promise((resolve, reject) => {
        let value = "";
        const finish = (error) => {
            stdin.removeListener("data", onData);
            stdin.setRawMode(false);
            stdout.write("\n");
            if (error) reject(error);
            else resolve(value);
        };
        const onData = (chunk) => {
            for (const character of chunk.toString("utf8")) {
                if (character === "\u0003") return finish(new Error("Création annulée."));
                if (character === "\r" || character === "\n") return finish();
                if (character === "\u007f" || character === "\b") {
                    value = value.slice(0, -1);
                    stdout.write("\b \b");
                } else if (character >= " ") {
                    value += character;
                    stdout.write("*");
                }
            }
        };
        stdin.on("data", onData);
    });
}

export async function handleRequest(request, response) {
    try {
        const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
        if (url.pathname.startsWith("/api/")) {
            await api(request, response, url);
            return;
        }
        if (await serveStatic(url.pathname, request, response)) return;
        json(response, 404, { error: "Page introuvable." });
    } catch (error) {
        if (response.headersSent) {
            response.destroy();
            return;
        }
        json(response, error.status || 500, { error: error.status ? error.message : "Erreur interne du serveur." });
        if (!error.status) console.error(error);
    }
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule && process.argv[2] === "create-test-admin") {
    try {
        await createTestAdmin();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await database.end();
    }
} else if (isMainModule && process.argv[2] === "create-admin") {
    try {
        await createInitialAdmin();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await database.end();
    }
} else if (isMainModule) {
    const server = createServer(handleRequest);
    server.listen(port, host, async () => {
        console.log(`Site et administration disponibles sur http://${host}:${port}/`);
        if ((await one("SELECT COUNT(*) AS count FROM admins")).count === 0) {
            console.log("Premier démarrage : exécutez node server.mjs create-admin pour créer le compte propriétaire.");
        }
    });
}

export default handleRequest;
