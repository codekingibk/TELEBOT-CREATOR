import fs from "fs";
import http from "http";
import path from "path";
import express, { type NextFunction, type Request, type Response } from "express";
import { attachUser } from "./auth";
import { config } from "./config";
import { HttpError } from "./errors";
import { startOfficialBot, stopOfficialBot } from "./official-bot";
import { attachRealtime, closeRealtime } from "./realtime";
import { createApiRouter } from "./routes";
import { resumeProjects, shutdownAllBots } from "./runner";
import { initStore } from "./store";

async function main(): Promise<void> {
  await initStore();

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(
    express.json({
      limit: "1mb",
      // Keep the exact bytes so the Paystack webhook can verify x-paystack-signature.
      verify: (req, _res, buf) => {
        (req as any).rawBody = Buffer.from(buf);
      },
    })
  );

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  const allowedOrigins = new Set([
    config.websiteUrl,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5000",
    "http://127.0.0.1:5000",
  ]);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  app.use(attachUser);
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use("/api", createApiRouter());

  const publicDir = path.resolve(process.cwd(), "dist", "public");
  const indexFile = path.join(publicDir, "index.html");
  if (fs.existsSync(indexFile)) {
    app.use(
      express.static(publicDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/\.(js|css|woff2?|png|jpg|jpeg|svg|webp|ico)$/.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/ws")) {
        next();
        return;
      }
      if (/\.[a-zA-Z0-9]+$/.test(req.path) && !req.path.endsWith(".html")) {
        res.status(404).type("text/plain").send("Not found");
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexFile);
    });
  } else {
    app.get("/", (_req, res) => {
      res.json({ ok: true, service: "telebot-creator-api", website: config.websiteUrl, health: "/api/health" });
    });
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Endpoint not found." });
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    let status = 500;
    let message = "Something went wrong on the server.";
    if (err instanceof HttpError) {
      status = err.status;
      message = err.message;
    } else if (err?.type === "entity.too.large") {
      status = 413;
      message = "Request body is too large.";
    } else if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      status = 400;
      message = "Invalid JSON request body.";
    } else if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
      status = err.status;
      message = err.message || "Bad request.";
    }
    if (status >= 500 && !(err instanceof HttpError)) {
      console.error("[api] unhandled error:", err?.message || err);
    }
    if (res.headersSent) return;
    res.status(status).json({ error: message });
  });

  const server = http.createServer(app);
  attachRealtime(server);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, "0.0.0.0", () => {
      server.off("error", reject);
      resolve();
    });
  });
  console.log(`[server] TeleBot Creator API listening on port ${config.port} (${config.isProd ? "production" : "development"})`);
  console.log(`[server] website: ${config.websiteUrl} | official bot: @${config.officialBotUsername}`);

  resumeProjects().catch((error) => console.error("[runner] resume failed:", error.message));
  startOfficialBot();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] ${signal} received — shutting down`);
    stopOfficialBot();
    closeRealtime();
    await shutdownAllBots().catch(() => {});
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error) => {
  console.error("[server] fatal startup error:", error);
  process.exit(1);
});
