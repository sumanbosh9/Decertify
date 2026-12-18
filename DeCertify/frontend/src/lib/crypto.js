// Browser-side encryption and hashing (Web Crypto API). Nothing here leaves the browser.

export async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return "0x" + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const toB64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const fromB64Url = (s) => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};

/** Encrypts a file with a fresh AES-256-GCM key. Output = 12-byte IV + ciphertext. */
export async function encryptFile(buffer) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, buffer));
  const blob = new Uint8Array(iv.length + cipher.length);
  blob.set(iv);
  blob.set(cipher, iv.length);
  const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", key));
  return { encrypted: blob, keyB64: toB64Url(rawKey) };
}

export async function decryptFile(blob, keyB64) {
  const key = await crypto.subtle.importKey("raw", fromB64Url(keyB64), "AES-GCM", false, ["decrypt"]);
  const bytes = new Uint8Array(blob);
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
}
