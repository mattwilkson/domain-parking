import { randomInt } from "crypto";

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

/**
 * URL-safe random id (~124 bits). Uses randomInt for unbiased sampling over
 * the alphabet — no modulo bias, so every character is equally likely.
 */
export function createId(): string {
  let out = "";
  for (let i = 0; i < 24; i++) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}
