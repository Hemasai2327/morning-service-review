import http from "node:http";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { apiRoutes } from "./routes";
import { sendError } from "./http-errors";
const read = (file: string) =>
  readFileSync(new URL("../" + file, import.meta.url));
export function createApp() {
  const api = apiRoutes(JSON.parse(read("data/service-usage.json").toString()));
  const files = new Map([
    ["/", ["index.html", "text/html"]],
    ["/app.js", ["dist/app.js", "text/javascript"]],
    ["/app.css", ["dist/app.css", "text/css"]],
  ]);
  return http.createServer((request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      if (request.method !== "GET")
        return sendError(response, 405, "GET required", "method");
      if (url.pathname.startsWith("/api/")) return api(url, response);
      const file = files.get(url.pathname);
      if (!file) return sendError(response, 404, "Unknown path", "path");
      const body = read(file[0]);
      response.writeHead(200, { "Content-Type": file[1] });
      response.end(body);
    } catch (error) {
      console.error(error);
      sendError(response, 500, "Internal server error", "server");
    }
  });
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const server = createApp();
  const host = process.env.HOST ?? "127.0.0.1";
  server.listen(Number(process.env.PORT ?? 4173), host, () => {
    const address = server.address();
    if (address && typeof address !== "string")
      console.log(
        "Morning Service Review at http://" + host + ":" + address.port,
      );
  });
}
