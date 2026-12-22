import { useState } from "react"

export interface FaqEntry {
    q: string
    a: string
}

export default function FaqAccordion({ items, dark = false }: { items: FaqEntry[]; dark?: boolean }) {
    const [openIdx, setOpenIdx] = useState<number | null>(0)

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {items.map((item, i) => {
                const open = openIdx === i
                return (
                    <div
                        key={i}
                        style={{
                            borderRadius: 18,
                            border: dark
                                ? "1px solid rgba(255, 255, 255, 0.12)"
                                : "1px solid var(--color-line-light)",
                            background: dark ? "var(--color-ink-2)" : "var(--color-white)",
                            overflow: "hidden",
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setOpenIdx(open ? null : i)}
                            aria-expanded={open}
                            style={{
                                width: "100%",
                                border: "none",
                                background: "transparent",
                                padding: "20px 22px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 16,
                                cursor: "pointer",
                                textAlign: "left",
                                fontFamily: "var(--font-sans)",
                                fontSize: 16.5,
                                fontWeight: 700,
                                color: dark ? "#FFFFFF" : "var(--color-text-dark)",
                            }}
                        >
                            <span>{item.q}</span>
                            <span
                                style={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: 999,
                                    background: open
                                        ? "var(--color-electric-blue)"
                                        : dark
                                        ? "rgba(255,255,255,0.08)"
                                        : "var(--color-paper)",
                                    color: open ? "#FFFFFF" : dark ? "#FFFFFF" : "var(--color-text-dark)",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                    fontSize: 18,
                                    lineHeight: 1,
                                }}
                            >
                                {open ? "−" : "+"}
                            </span>
                        </button>
                        {open && (
                            <div
                                style={{
                                    padding: "0 22px 20px 22px",
                                    fontSize: 15,
                                    lineHeight: 1.6,
                                    color: dark ? "var(--color-muted-dark)" : "var(--color-muted-light)",
                                }}
                            >
                                {item.a}
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
