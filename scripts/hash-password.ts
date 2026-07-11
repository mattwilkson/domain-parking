/**
 * Generate an ADMIN_PASSWORD_HASH value for a password.
 *
 *   npm run hash-password -- 'your-password'
 *
 * Paste the output into ADMIN_PASSWORD_HASH (Vercel env / .env.local).
 * The plaintext password is never stored anywhere.
 */
import { hashPassword } from "../lib/credentials";

const password = process.argv[2];
if (!password) {
  console.error("Usage: npm run hash-password -- '<password>'");
  process.exit(1);
}

console.log(hashPassword(password));
