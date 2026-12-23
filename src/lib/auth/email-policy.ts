/** The only emails that may sign in. An empty list means there is no email restriction. */
export function getAllowedEmails(env: Record<string, string | undefined> = process.env): string[] {
  return (env.DEVONE_ALLOWED_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email: string | null, allowed: string[]): boolean {
  return allowed.length === 0 || (email !== null && allowed.includes(email.toLowerCase()));
}
