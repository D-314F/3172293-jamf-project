import crypto from "crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

function getEncryptionKey() {
  const material = process.env.JWT_SECRET;
  if (!material) {
    throw new Error("JWT_SECRET requerido para cifrado de secretos 2FA.");
  }
  return crypto.createHash("sha256").update(material).digest();
}

export function encryptSecret(plainText) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plainText), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload) {
  if (!payload) return "";
  const parts = String(payload).split(":");
  if (parts.length !== 3) {
    throw new Error("Formato de secreto cifrado inválido.");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32Str) {
  const cleaned = String(base32Str || "")
    .toUpperCase()
    .replace(/=+$/g, "")
    .replace(/\s+/g, "");

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error("Carácter Base32 inválido en secreto TOTP.");
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function generateTotpSecret(byteLength = 20) {
  return encodeBase32(crypto.randomBytes(byteLength));
}

export function generateTotpToken(base32Secret, timestampMs = Date.now()) {
  const counter = Math.floor(timestampMs / 1000 / TOTP_STEP_SECONDS);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const key = decodeBase32(base32Secret);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();

  const offset = hmac[hmac.length - 1] & 0x0f;
  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const mod = 10 ** TOTP_DIGITS;
  return String(binaryCode % mod).padStart(TOTP_DIGITS, "0");
}

export function verifyTotpToken(
  base32Secret,
  candidateCode,
  windowSteps = 1,
  timestampMs = Date.now()
) {
  const cleanCode = String(candidateCode ?? "").trim();
  if (!/^\d{6}$/.test(cleanCode) || !base32Secret) {
    return false;
  }

  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const expected = generateTotpToken(
      base32Secret,
      timestampMs + delta * TOTP_STEP_SECONDS * 1000
    );
    const expectedBuf = Buffer.from(expected, "utf8");
    const candidateBuf = Buffer.from(cleanCode, "utf8");
    if (
      expectedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(expectedBuf, candidateBuf)
    ) {
      return true;
    }
  }

  return false;
}

let cachedOffsetMs = 0;
let lastSyncAtMs = 0;
const CLOCK_SYNC_TTL_MS = 10 * 60 * 1000;

/**
 * Sincroniza el desfase contra relojes UTC confiables de internet para que
 * los tokens TOTP coincidan incluso si el reloj local de Windows del POS está desajustado.
 */
export async function getAccurateUtcMs() {
  const now = Date.now();
  if (lastSyncAtMs > 0 && now - lastSyncAtMs < CLOCK_SYNC_TTL_MS) {
    return now + cachedOffsetMs;
  }

  for (const url of ["https://www.google.com", "https://cloudflare.com"]) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(url, {
        method: "HEAD",
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const dateHeader = res.headers.get("date");
      if (dateHeader) {
        const serverMs = new Date(dateHeader).getTime();
        if (Number.isFinite(serverMs)) {
          cachedOffsetMs = serverMs - Date.now();
          lastSyncAtMs = Date.now();
          return serverMs;
        }
      }
    } catch {
      // Si no hay internet o falla este host, prueba el siguiente o usa el reloj local
    }
  }

  return Date.now() + cachedOffsetMs;
}

export async function verifyTotpTokenAccurate(
  base32Secret,
  candidateCode,
  windowSteps = 2
) {
  const accurateMs = await getAccurateUtcMs();
  if (verifyTotpToken(base32Secret, candidateCode, windowSteps, accurateMs)) {
    return true;
  }
  // Respaldo con reloj local por si el usuario también generó el código en la misma máquina offline
  return verifyTotpToken(base32Secret, candidateCode, windowSteps, Date.now());
}

export function buildOtpAuthUrl({
  secret,
  accountEmail,
  issuer = "RESTAURANTE JAMF",
}) {
  const safeIssuer = String(issuer || "JAMF").trim();
  const safeAccount = String(accountEmail || "").trim();
  const label = encodeURIComponent(`${safeIssuer}:${safeAccount}`);
  const params = new URLSearchParams({
    secret,
    issuer: safeIssuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
