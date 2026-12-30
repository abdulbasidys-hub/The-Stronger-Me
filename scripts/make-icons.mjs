import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const svg = await readFile("public/icon.svg", "utf8");
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  await page.screenshot({
    path:
      size === 180 ? "public/apple-touch-icon.png" : `public/icon-${size}.png`,
    omitBackground: false,
  });
}
await browser.close();
