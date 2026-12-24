// Draws every icon and picture of the app from its own shapes and pages, so there is one
// place to change them: app/icon.svg, lib/cards.ts and lib/palette.ts.
//
// Start the app, then: npm run pictures

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

import { SUITS } from "../lib/cards.ts";
import { HOUSE_CLOTH } from "../lib/palette.ts";

const SITE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const inRepo = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const LOGO = readFileSync(inRepo("web/app/icon.svg"), "utf8");

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL });
const page = await browser.newPage();

/** A square picture of an SVG, as PNG. On a cloth it fills only its `share` of the square,
 *  and the corners can be `round`. */
async function draw(svg, size, { cloth = "none", share = 1, round = 0 } = {}) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <style>
      body { margin: 0 }
      div { height: 100vh; display: grid; place-items: center; background: ${cloth}; border-radius: ${100 * round}% }
      svg { width: ${100 * share}vw }
    </style><div>${svg}</div>`);
  // The App Store refuses an icon that could be transparent.
  return page.screenshot({ omitBackground: cloth === "none" || round > 0 });
}

/** An .ico file is a few PNGs behind a table of contents. */
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(1, 2); // it holds icons
  head.writeUInt16LE(pngs.length, 4);
  let at = head.length;
  pngs.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    head.writeUInt8(size, entry);
    head.writeUInt8(size, entry + 1);
    head.writeUInt16LE(1, entry + 4); // color planes
    head.writeUInt16LE(32, entry + 6); // bits per pixel
    head.writeUInt32LE(png.length, entry + 8);
    head.writeUInt32LE(at, entry + 12);
    at += png.length;
  });
  return Buffer.concat([head, ...pngs.map(({ png }) => png)]);
}

// --- Icons -------------------------------------------------------------------------------

const app = { cloth: HOUSE_CLOTH.background, share: 0.74 };

for (const [path, size, options] of [
  ["web/public/icon-192.png", 192, { ...app, round: 0.22 }],
  ["web/public/icon-512.png", 512, { ...app, round: 0.22 }],
  // Phones and stores cut out a shape of their own, Android the smallest one.
  ["web/public/icon-maskable-512.png", 512, { ...app, share: 0.62 }],
  ["web/public/apple-touch-icon.png", 180, app],
  ["store-assets/icon-1024.png", 1024, app],
  ["backend/app/assets/logo.png", 192],
]) {
  writeFileSync(inRepo(path), await draw(LOGO, size, options));
}

const favicon = [];
for (const size of [16, 32, 48]) favicon.push({ size, png: await draw(LOGO, size) });
writeFileSync(inRepo("web/app/favicon.ico"), ico(favicon));

// The API draws the shared pictures of hands with these.
for (const { name, path } of Object.values(SUITS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  writeFileSync(inRepo(`backend/app/assets/${name}.png`), await draw(svg, 192));
}

// --- The top of the landing page, for a link in a chat and for the app stores ------------

for (const [path, width, height] of [
  ["web/public/link-preview.jpg", 1200, 630],
  ["store-assets/feature-graphic-1024x500.png", 1024, 500],
]) {
  await page.setViewportSize({ width, height });
  await page.goto(SITE, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    // Nobody can press a button on a picture. The last one is a badge of `next dev`.
    const extras = "a, main, footer, nextjs-portal";
    for (const element of document.querySelectorAll(extras)) element.remove();
  });
  await page.screenshot({ path: inRepo(path), ...(path.endsWith(".jpg") && { quality: 88 }) });
}

await browser.close();
