import { access, copyFile } from "node:fs/promises";

const requiredFiles = [
    "frontend/pages/index.html",
    "frontend/pages/articles.html",
    "frontend/pages/admin.html",
    "frontend/pages/admin-dashboard.html",
    "api/[...path].mjs"
];

for (const file of requiredFiles) {
    await access(new URL(`../${file}`, import.meta.url));
}

await copyFile(
    new URL("../js/articles.js", import.meta.url),
    new URL("../frontend/js/articles.js", import.meta.url)
);
await access(new URL("../frontend/js/articles.js", import.meta.url));

console.log("Build Vercel prêt : pages statiques et fonction API présentes.");