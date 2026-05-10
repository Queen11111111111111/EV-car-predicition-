import fs from "node:fs";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const data = fs.readFileSync(new URL("./data.js", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("./app.js", import.meta.url), "utf8");
const stationImage = fs.readFileSync(new URL("./assets/station-growth.jpeg", import.meta.url)).toString("base64");
const salesImage = fs.readFileSync(new URL("./assets/ev-sales.jpeg", import.meta.url)).toString("base64");

const standalone = html
  .replace('<link rel="stylesheet" href="./styles.css">', `<style>\n${css}\n</style>`)
  .replace('src="./assets/station-growth.jpeg"', `src="data:image/jpeg;base64,${stationImage}"`)
  .replace('src="./assets/ev-sales.jpeg"', `src="data:image/jpeg;base64,${salesImage}"`)
  .replace('    <script src="./data.js"></script>\n    <script src="./app.js"></script>', `    <script>\n${data}\n</script>\n    <script>\n${app}\n</script>`);

fs.writeFileSync(new URL("./EV_Dashboard.html", import.meta.url), standalone, "utf8");
console.log("Wrote EV_Dashboard.html");
