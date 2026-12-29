import "server-only";
import { z } from "zod";

const DEV_SESSION_SECRET = "dev-session-secret-change-in-production-32chars";

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_APP_NAME: z.string().default("Factory Employee Information Hub"),
    NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
    APP_TIMEZONE: z.string().min(1).default("Asia/Ho_Chi_Minh"),
    DEFAULT_LOCALE: z.string().min(1).default("vi-VN"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

    AUTH_PROVIDER: z.enum(["oidc", "saml", "mock"]).default("mock"),
    AUTH_ISSUER_URL: optionalString(),
    AUTH_CLIENT_ID: optionalString(),
    AUTH_CLIENT_SECRET: optionalString(),
    AUTH_CALLBACK_URL: optionalString(),
    SESSION_SECRET: z
      .string()
      .min(16, "SESSION_SECRET must be at least 16 characters")
      .default(DEV_SESSION_SECRET),

    OBJECT_STORAGE_ENDPOINT: optionalString(),
    OBJECT_STORAGE_REGION: z.string().default("us-east-1"),
    OBJECT_STORAGE_BUCKET: z.string().default("employee-hub"),
    OBJECT_STORAGE_ACCESS_KEY: optionalString(),
    OBJECT_STORAGE_SECRET_KEY: optionalString(),
    OBJECT_STORAGE_FORCE_PATH_STYLE: z
      .preprocess((val) => {
        if (typeof val === "boolean") return val;
        if (typeof val === "string") return val.toLowerCase() === "true";
        return true;
      }, z.boolean())
      .default(true),

    REDIS_URL: optionalString(),
    QUEUE_PREFIX: z.string().default("employee-hub"),

    WEB_PUSH_PUBLIC_KEY: optionalString(),
    WEB_PUSH_PRIVATE_KEY: optionalString(),
    WEB_PUSH_SUBJECT: optionalString(),

    EMAIL_SMTP_HOST: optionalString(),
    EMAIL_SMTP_PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().positive().optional(),
    ),
    EMAIL_SMTP_USER: optionalString(),
    EMAIL_SMTP_PASSWORD: optionalString(),
    EMAIL_FROM: optionalString(),

    HRIS_API_BASE_URL: optionalString(),
    HRIS_API_TOKEN: optionalString(),

    ATTENDANCE_APP_URL: optionalString(),
    MEAL_APP_URL: optionalString(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production" && data.AUTH_PROVIDER === "mock") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_PROVIDER"],
        message: "Security error: AUTH_PROVIDER=mock is forbidden when NODE_ENV=production",
      });
    }
    if (data.NODE_ENV === "production" && data.SESSION_SECRET === DEV_SESSION_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SESSION_SECRET"],
        message: "Security error: SESSION_SECRET must be explicitly set to a strong non-default secret when NODE_ENV=production",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return result.data;
}

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}
