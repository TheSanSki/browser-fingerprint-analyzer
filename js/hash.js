// cyrb128: a fast, non-cryptographic 128-bit hash, returned as 32 hex characters.
// Good enough to tell fingerprints apart; NOT suitable for anything secret.
export function hashStr(str) {
  let h1 = 1779033703, h2 = 3024733165, h3 = 336245433, h4 = 50249325;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  const hex = n => ('00000000' + (n >>> 0).toString(16)).slice(-8);
  return hex(h1) + hex(h2) + hex(h3) + hex(h4);
}
