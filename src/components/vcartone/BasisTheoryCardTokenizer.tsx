import { useEffect, useRef, useState } from "react"
import { createScopedBasisTheory, normalizeCardBrand } from "./basisTheory"
import type { BasisTheorySDK, CardElement, CardElementChangeEventDetail } from "@basis-theory/web-elements"

export interface TokenizedCardMeta {
    btTokenId: string
    brand: "Visa" | "Mastercard"
    binFirst6?: string
    last4?: string
}

interface BasisTheoryCardTokenizerProps {
    tokenId: string
    onTokenized: (meta: TokenizedCardMeta) => void
    onClear: () => void
}

export function BasisTheoryCardTokenizer({ tokenId, onTokenized, onClear }: BasisTheoryCardTokenizerProps) {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const btRef = useRef<BasisTheorySDK | null>(null)
    const cardElRef = useRef<CardElement | null>(null)
    const metaRef = useRef<{ brand?: string; bin?: string | null; last4?: string | null }>({})

    const [ready, setReady] = useState(false)
    const [valid, setValid] = useState(false)
    const [tokenizing, setTokenizing] = useState(false)
    const [error, setError] = useState("")
    const [expanded, setExpanded] = useState(Boolean(tokenId))

    useEffect(() => {
        if (!expanded || tokenId) return
        let cancelled = false
        let unsubscribeChange: (() => void) | undefined
        let unsubscribeReady: (() => void) | undefined
        let unsubscribeError: (() => void) | undefined

        const mountElement = async () => {
            try {
                setError("")
                setReady(false)
                setValid(false)
                const bt = createScopedBasisTheory()
                btRef.current = bt

                const el = bt.createElement("card", {
                    layout: "auto",
                    stackAt: 340,
                    placeholder: {
                        cardNumber: "Card number (stored in vault)",
                        expiryDate: "MM/YY",
                        cvc: "CVV",
                    },
                    style: {
                        base: {
                            fontSize: "13px",
                            color: "#0F172A",
                        },
                    },
                })
                cardElRef.current = el

                unsubscribeReady = el.on("ready", () => {
                    if (!cancelled) setReady(true)
                })
                unsubscribeChange = el.on("change", (event) => {
                    if (cancelled) return
                    const detail = event.detail as CardElementChangeEventDetail
                    setValid(Boolean(detail?.isValid))
                    metaRef.current = {
                        brand: detail?.cardBrand || metaRef.current.brand,
                        bin: detail?.bin ? String(detail.bin).replace(/\D/g, "").slice(0, 6) : metaRef.current.bin,
                        last4: detail?.last4 ? String(detail.last4).replace(/\D/g, "").slice(-4) : metaRef.current.last4,
                    }
                })
                unsubscribeError = el.on("error", (event) => {
                    if (cancelled) return
                    const detail = event.detail as { message?: string }
                    if (detail?.message) setError(detail.message)
                })

                if (containerRef.current && !cancelled) {
                    await el.mount(containerRef.current)
                }
            } catch {
                if (!cancelled) {
                    setError("Could not initialize Basis Theory Elements. Check CSP or network connection.")
                }
            }
        }

        void mountElement()

        return () => {
            cancelled = true
            unsubscribeReady?.()
            unsubscribeChange?.()
            unsubscribeError?.()
            try {
                cardElRef.current?.unmount()
            } catch {}
            cardElRef.current = null
            if (btRef.current) {
                void btRef.current.destroy().catch(() => {})
                btRef.current = null
            }
        }
    }, [expanded, tokenId])

    const handleTokenize = async () => {
        if (!btRef.current || !cardElRef.current) return
        setError("")
        setTokenizing(true)
        try {
            const el = cardElRef.current
            const token = await btRef.current.tokens.create({
                type: "card",
                data: {
                    number: el.number,
                    expiration_month: el.expiryDate.month(),
                    expiration_year: el.expiryDate.year(),
                    cvc: el.cvc,
                },
            })
            if (!token?.id) {
                setError("Tokenization did not return a token ID.")
                return
            }
            const brand = normalizeCardBrand(token.brand || metaRef.current.brand)
            onTokenized({
                btTokenId: token.id,
                brand,
                binFirst6: metaRef.current.bin && metaRef.current.bin.length === 6 ? metaRef.current.bin : undefined,
                last4: metaRef.current.last4 && metaRef.current.last4.length === 4 ? metaRef.current.last4 : undefined,
            })
        } catch {
            setError("Failed to tokenize card in Basis Theory. Verify card number, expiry, and CVV.")
        } finally {
            setTokenizing(false)
        }
    }

    return (
        <div
            style={{
                borderRadius: 12,
                border: tokenId ? "1px solid #86EFAC" : "1px solid #BFDBFE",
                background: tokenId ? "#F0FDF4" : "#EFF6FF",
                padding: 12,
                display: "flex",
                flexDirection: "column",
                gap: 8,
            }}
        >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: tokenId ? "#166534" : "#1E3A8A" }}>
                        {tokenId ? "✓ Secured in Basis Theory Vault" : "Secure Card Vault (Basis Theory) — Optional"}
                    </div>
                    <div style={{ fontSize: 11, color: tokenId ? "#15803D" : "#3B82F6", marginTop: 2 }}>
                        {tokenId
                            ? `Token saved (${tokenId.slice(0, 12)}…). Raw PAN & CVV never hit Vcartone servers or D1.`
                            : "Enter full card details inside isolated PCI iframes to enable inline eye-icon reveal."}
                    </div>
                </div>
                {tokenId ? (
                    <button
                        type="button"
                        onClick={() => {
                            onClear()
                            setExpanded(true)
                        }}
                        style={{
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: "1px solid #BBF7D0",
                            background: "#FFFFFF",
                            color: "#166534",
                            fontSize: 11.5,
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                        }}
                    >
                        Replace
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => setExpanded((v) => !v)}
                        style={{
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: "1px solid #BFDBFE",
                            background: "#FFFFFF",
                            color: "#1D4ED8",
                            fontSize: 11.5,
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                        }}
                    >
                        {expanded ? "Hide" : "Tokenize Card"}
                    </button>
                )}
            </div>

            {expanded && !tokenId && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 2 }}>
                    <div
                        ref={containerRef}
                        style={{
                            minHeight: 44,
                            borderRadius: 9,
                            border: "1px solid #CBD5E1",
                            background: "#FFFFFF",
                            padding: "4px 8px",
                        }}
                    />
                    {error && (
                        <div style={{ fontSize: 11.5, color: "#B91C1C", fontWeight: 600 }}>
                            {error}
                        </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "#475569" }}>
                            {!ready ? "Loading isolated PCI iframe…" : valid ? "Card looks valid — ready to tokenize." : "Type card number, expiry, and CVV."}
                        </span>
                        <button
                            type="button"
                            disabled={!ready || !valid || tokenizing}
                            onClick={() => void handleTokenize()}
                            style={{
                                padding: "6px 12px",
                                borderRadius: 8,
                                border: "none",
                                background: !ready || !valid || tokenizing ? "#94A3B8" : "#1E6BF1",
                                color: "#FFFFFF",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: !ready || !valid || tokenizing ? "not-allowed" : "pointer",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {tokenizing ? "Tokenizing…" : "Tokenize & Fill Metadata"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
