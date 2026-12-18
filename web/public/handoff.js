const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const bytes = new TextEncoder();
async function key(password, salt) {
  if (password.length < 12 || password.length > 180)
    throw Error("Use a passphrase of 12–180 characters.");
  const base = await crypto.subtle.importKey(
    "raw",
    bytes.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function pack(messages, password) {
  const data = messages
    .filter((m) => !m.file && !m.private && !m.error)
    .slice(-100)
    .map(({ role, content }) => ({ role, content: content.slice(0, 12000) }));
  if (!data.length)
    throw Error("Open a conversation with shareable messages first.");
  const salt = random(16),
    iv = random(12),
    keyMaterial = await key(password, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    keyMaterial,
    bytes.encode(JSON.stringify(data)),
  );
  if (encrypted.byteLength > 1500000)
    throw Error("Chat too long for transfer.");
  return new Blob(["OPT1", salt, iv, encrypted]);
}
export async function unpack(buffer, password) {
  if (
    buffer.byteLength > 1500032 ||
    new TextDecoder().decode(buffer.slice(0, 4)) !== "OPT1"
  )
    throw Error("Invalid transfer.");
  const secret = await key(password, buffer.slice(4, 20));
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: buffer.slice(20, 32) },
    secret,
    buffer.slice(32),
  );
  const messages = JSON.parse(new TextDecoder().decode(data));
  if (
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 100 ||
    messages.some(
      (x) =>
        !["user", "assistant"].includes(x?.role) ||
        typeof x.content !== "string" ||
        x.content.length > 12000,
    )
  )
    throw Error("Invalid messages.");
  return messages.map(({ role, content }) => ({ role, content }));
}
