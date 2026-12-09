import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// The cover portrait is the home page's Largest Contentful Paint image. Its
// 2400px originals were 1.8 MB for a frame ~245 CSS px wide, and nothing
// failed: the page just took 25 seconds to paint on a throttled phone. A
// replacement photo should be resized the same way before it lands here.
it("keeps the cover portrait files small enough for the LCP budget", () => {
  const dir = path.resolve(process.cwd(), "src/assets");
  const files = readdirSync(dir).filter((f) => f.startsWith("portrait"));
  expect(files.sort()).toEqual(["portrait-shades.webp", "portrait.webp"]);
  for (const file of files) {
    expect(statSync(path.join(dir, file)).size, file).toBeLessThan(80 * 1024);
  }
});
