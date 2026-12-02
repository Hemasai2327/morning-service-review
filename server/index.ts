import http from "node:http";
import { readFileSync } from "node:fs";
import { normalize } from "../core/clean";
import { review } from "../core/brief";
const read = (name: string) =>
  readFileSync(new URL("../" + name, import.meta.url));
const rows = normalize(
  JSON.parse(read("data/service-usage.json").toString("utf8")),
);
const assets = new Map([
  ["/", { type: "text/html", body: read("index.html") }],
  ["/app.js", { type: "text/javascript", body: read("dist/app.js") }],
  ["/app.css", { type: "text/css", body: read("dist/app.css") }],
]);
http
  .createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const asset = assets.get(url.pathname);
    if (asset) {
      res.setHeader("Content-Type", asset.type);
      return res.end(asset.body);
    }
    if (url.pathname === "/api/review") {
      const filter = url.searchParams.get("service");
      res.setHeader("Content-Type", "application/json");
      if (filter && !rows.some((r) => r.service === filter)) {
        res.statusCode = 400;
        return res.end('{"error":"Unknown service"}');
      }
      return res.end(JSON.stringify(review(rows, filter)));
    }
    res.writeHead(404).end();
  })
  .listen(Number(process.env.PORT || 4173), "127.0.0.1", function () {
    console.log(
      "Morning Service Review at http://127.0.0.1:" +
        (process.env.PORT || 4173),
    );
  });
