const PBKDF2_ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BITS = 256

function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

function hexToBytes(hex: string): Uint8Array {
    if (hex.length % 2 !== 0) return new Uint8Array(0)
    const out = new Uint8Array(hex.length / 2)
    for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    }
    return out
}

export function randomHex(byteLength: number): string {
    const buf = new Uint8Array(byteLength)
    crypto.getRandomValues(buf)
    return bytesToHex(buf)
}

export function generateId(prefix: string): string {
    return `${prefix}_${randomHex(12)}`
}

export function generateSixDigitCode(): string {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return String(buf[0] % 1_000_000).padStart(6, "0")
}

export async function sha256Hex(value: string): Promise<string> {
    const data = new TextEncoder().encode(value)
    const digest = await crypto.subtle.digest("SHA-256", data)
    return bytesToHex(new Uint8Array(digest))
}

export async function hashPassword(password: string, existingSaltHex?: string): Promise<{ hash: string; salt: string }> {
    const saltBytes = existingSaltHex ? hexToBytes(existingSaltHex) : crypto.getRandomValues(new Uint8Array(SALT_BYTES))
    const keyMaterial = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    )
    const bits = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: saltBytes,
            iterations: PBKDF2_ITERATIONS,
            hash: "SHA-256",
        },
        keyMaterial,
        HASH_BITS
    )
    return {
        hash: bytesToHex(new Uint8Array(bits)),
        salt: bytesToHex(saltBytes),
    }
}

export function timingSafeEqualHex(a: string, b: string): boolean {
    if (a.length !== b.length) return false
    let diff = 0
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
    }
    return diff === 0
}

export async function verifyPassword(password: string, expectedHash: string, saltHex: string): Promise<boolean> {
    const { hash } = await hashPassword(password, saltHex)
    return timingSafeEqualHex(hash, expectedHash)
}
