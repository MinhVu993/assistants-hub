import "server-only";
import pino from "pino";

const REDACT_PATHS = [
  "password",
  "token",
  "authorization",
  "cookie",
  "secret",
  "signedUrl",
  "*.password",
  "*.token",
  "*.authorization",
  "*.cookie",
  "*.secret",
  "*.signedUrl",
  "req.headers.authorization",
  "req.headers.cookie",
];

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
  base: {
    service: "factory-employee-information-hub",
  },
});
