import type { ServerResponse } from "node:http";
export function sendJson(
  response: ServerResponse,
  status: number,
  data: unknown,
) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(data));
}
export function sendError(
  response: ServerResponse,
  status: number,
  error: string,
  field: string,
) {
  sendJson(response, status, { error, field });
}
