import { mkdir, copyFile, writeFile } from "node:fs/promises";

const webDirectory = new URL("../www/", import.meta.url);
const conditionsUrl = "https://www.hamqsl.com/solarxml.php";
await mkdir(webDirectory, { recursive: true });

for (const filename of ["index.html", "styles.css", "app.js"]) {
  await copyFile(new URL(`../${filename}`, import.meta.url), new URL(filename, webDirectory));
}

const response = await fetch(conditionsUrl, { cache: "no-store" });
if (!response.ok) throw new Error(`HamQSL feed returned ${response.status}`);
const conditions = await response.text();
if (!/<solardata[^>]*>[\s\S]*<\/solardata>/.test(conditions)) {
  throw new Error("HamQSL returned invalid solar-terrestrial data");
}
await writeFile(new URL("conditions.xml", webDirectory), conditions);
