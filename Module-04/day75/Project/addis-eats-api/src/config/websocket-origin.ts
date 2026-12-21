/**
 * Socket.IO evaluates its CORS callback outside Nest's dependency-injection
 * lifecycle.  This runtime environment read inside the config folder;
 * the required values are validated by ConfigModule before the application
 * starts accepting connections.
 */
export function isAllowedWebSocketOrigin(origin: string | undefined): boolean {
  if (origin === undefined) {
    return true;
  }

  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  return configuredOrigins.includes(origin);
}
