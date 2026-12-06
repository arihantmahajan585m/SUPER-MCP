export function canEnableDemoOperatorLogin(
  environment: string,
  password: string | undefined
): boolean {
  return environment !== "production" && Boolean(password?.trim());
}
