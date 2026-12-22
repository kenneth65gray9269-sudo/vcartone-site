import BasisTheory, { type BasisTheorySDK } from "@basis-theory/web-elements"

// Public client key (safe for browser). Private key lives strictly in Cloudflare Pages Secrets.
const envPublicKey =
    (import.meta as unknown as { env?: { VITE_BASIS_THEORY_PUBLIC_KEY?: string } }).env?.VITE_BASIS_THEORY_PUBLIC_KEY?.trim()

export const BASIS_THEORY_PUBLIC_KEY: string =
    envPublicKey || "key_test_us_pub_HyAx9zAcoSbgRRAHvwvFdQ"

let cachedInstance: BasisTheorySDK | null = null

export function getBasisTheory(): BasisTheorySDK {
    if (!cachedInstance) {
        cachedInstance = BasisTheory(BASIS_THEORY_PUBLIC_KEY, {
            apiBaseUrl: "https://api.basistheory.com",
        })
    }
    return cachedInstance
}

export function createScopedBasisTheory(sessionAuthorizationUrl?: string): BasisTheorySDK {
    return BasisTheory(BASIS_THEORY_PUBLIC_KEY, {
        apiBaseUrl: "https://api.basistheory.com",
        ...(sessionAuthorizationUrl ? { sessionAuthorizationUrl } : {}),
    })
}

export function normalizeCardBrand(raw?: string | null): "Visa" | "Mastercard" {
    const val = String(raw || "").toLowerCase()
    if (val.includes("master")) return "Mastercard"
    return "Visa"
}
