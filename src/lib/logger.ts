import { getEnv } from "./env";

export type LogLevel = "debug" | "info" | "warn" | "error";
export interface LogContext {
  correlationId?: string;
  workspaceId?: string;
  taskId?: string;
  jobId?: string;
  [key: string]: unknown;
}

const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const secretKey = /(secret|token|password|authorization|cookie|api[_-]?key)/i;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        secretKey.test(key) ? "[REDACTED]" : redact(item),
      ]),
    );
  }
  return value;
}

export function log(level: LogLevel, message: string, context: LogContext = {}): void {
  if (order[level] < order[getEnv().LOG_LEVEL]) return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(redact(context) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (message: string, context?: LogContext) => log("debug", message, context),
  info: (message: string, context?: LogContext) => log("info", message, context),
  warn: (message: string, context?: LogContext) => log("warn", message, context),
  error: (message: string, context?: LogContext) => log("error", message, context),
};
