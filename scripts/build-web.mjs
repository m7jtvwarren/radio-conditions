import { createHash } from "node:crypto";
import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";

const webDirectory = new URL("../www/", import.meta.url);
const conditionsUrl = "https://www.hamqsl.com/solarxml.php";
await mkdir(webDirectory, { recursive: true });

for (const filename of ["styles.css", "app.js"]) {
  await copyFile(new URL(`../${filename}`, import.meta.url), new URL(filename, webDirectory));
}

const sourceIndex = await readFile(new URL("../index.html", import.meta.url), "utf8");
if (!sourceIndex.includes('href="styles.css"') || !sourceIndex.includes('src="app.js"')) {
  throw new Error("Could not find the stylesheet and application script in index.html");
}
const buildVersion = createHash("sha256")
  .update(sourceIndex)
  .update(await readFile(new URL("../styles.css", import.meta.url)))
  .update(await readFile(new URL("../app.js", import.meta.url)))
  .digest("hex")
  .slice(0, 12);
const versionedIndex = sourceIndex
  .replace('href="styles.css"', `href="styles.css?v=${buildVersion}"`)
  .replace('src="app.js"', `src="app.js?v=${buildVersion}"`);
await writeFile(new URL("index.html", webDirectory), versionedIndex);

const response = await fetch(conditionsUrl, { cache: "no-store" });
if (!response.ok) throw new Error(`HamQSL feed returned ${response.status}`);
const conditions = await response.text();
if (!/<solardata[^>]*>[\s\S]*<\/solardata>/.test(conditions)) {
  throw new Error("HamQSL returned invalid solar-terrestrial data");
}
await writeFile(new URL("conditions.xml", webDirectory), conditions);
