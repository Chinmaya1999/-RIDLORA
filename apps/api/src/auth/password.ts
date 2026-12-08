const COMMON = ['password', 'passw0rd', '12345678', '123456789', '1234567890', 'qwerty', 'iloveyou', '11111111', 'abc12345', 'welcome1', 'admin123', 'letmein1', 'ridlora', 'morvika'];

/** Returns why a new password is too weak, or null if it is acceptable. */
export function weakPassword(password: string, email: string): string | null {
  const lower = password.toLowerCase();
  const name = email.split('@')[0]!.toLowerCase();
  if (new Set(lower).size < 5) return 'Use a password with more different characters';
  if (/^\d+$/.test(password)) return 'Use letters as well as numbers';
  if (COMMON.some((c) => lower === c || (lower.startsWith(c) && lower.length < c.length + 5))) return 'That password is too common';
  if (name.length >= 4 && lower.includes(name)) return 'Do not use your email in your password';
  return null;
}
