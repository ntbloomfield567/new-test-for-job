import { config } from "dotenv";
import path from "node:path";

const REQUIRED_ENV_VARS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "COOKIE_SECRET",
  "CRON_SECRET",
  "ADMIN_SETUP_SECRET",
] as const;

export function loadStandaloneEnv(
  requiredVariables: readonly string[] = ["DATABASE_URL"],
  envFilePath = ".env.local",
  override = false,
): void {
  const result = config({
    path: path.isAbsolute(envFilePath)
      ? envFilePath
      : path.resolve(process.cwd(), envFilePath),
    override,
    quiet: true,
  });

  if (result.error) {
    throw new Error("Unable to load the configured environment file.");
  }

  const missing = requiredVariables.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

export function missingApplicationEnv(): string[] {
  return REQUIRED_ENV_VARS.filter((name) => !process.env[name]?.trim());
}

export function safeErrorMessage(error: unknown): string {
  let message = error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";
  for (const [name, value] of Object.entries(process.env)) {
    if (value && /DATABASE_URL|SECRET|PASSWORD|TOKEN|API_KEY/i.test(name)) {
      message = message.replaceAll(value, "[REDACTED]");
    }
  }
  return message;
}
