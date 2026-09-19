import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const port = Number(process.env.PORT || 8080);
const distRoot = resolve(process.cwd(), "dist");
const indexPath = join(distRoot, "index.html");

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".pdf", "application/pdf"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

function applySecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
}

function sendFile(request, response, filePath) {
  const extension = extname(filePath).toLowerCase();
  const isEntryPoint = filePath === indexPath;
  response.statusCode = 200;
  response.setHeader("Content-Type", contentTypes.get(extension) || "application/octet-stream");
  response.setHeader(
    "Cache-Control",
    isEntryPoint ? "no-cache, no-store, must-revalidate" : "public, max-age=31536000, immutable",
  );

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  createReadStream(filePath).pipe(response);
}

const server = createServer((request, response) => {
  applySecurityHeaders(response);

  if (request.url === "/health" || request.url === "/health/live") {
    response.statusCode = 200;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    response.end(JSON.stringify({ status: "ok", service: "onconexo-validation-web" }));
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.statusCode = 405;
    response.setHeader("Allow", "GET, HEAD");
    response.end("Method Not Allowed");
    return;
  }

  const pathname = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname);
  const relativePath = normalize(pathname).replace(/^([/\\])+/, "");
  const candidatePath = resolve(distRoot, relativePath);
  const isInsideDist = candidatePath === distRoot || candidatePath.startsWith(`${distRoot}\\`) || candidatePath.startsWith(`${distRoot}/`);
  const isFile = isInsideDist && existsSync(candidatePath) && statSync(candidatePath).isFile();

  sendFile(request, response, isFile ? candidatePath : indexPath);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`OncoNexo validation web listening on port ${port}`);
});

