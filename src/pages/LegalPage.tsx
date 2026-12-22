import { LEGAL_DOCS } from "../data/siteContent"

export type LegalDocKey = keyof typeof LEGAL_DOCS

export default function LegalPage({ docKey }: { docKey: LegalDocKey }) {
    const doc = LEGAL_DOCS[docKey]

    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 68 }}>
                <div className="vc-container" style={{ maxWidth: 800 }}>
                    <div
                        className="vc-badge"
                        style={{ background: "rgba(97, 141, 237, 0.2)", color: "var(--color-ice-blue)", marginBottom: 14 }}
                    >
                        Legal
                    </div>
                    <h1 style={{ fontSize: "clamp(34px, 5vw, 58px)", lineHeight: 1.06, letterSpacing: "-0.03em", margin: "0 0 12px" }}>
                        {doc.title}
                    </h1>
                    <div style={{ fontSize: 14, color: "var(--color-muted-dark)" }}>{doc.updated}</div>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container" style={{ maxWidth: 800 }}>
                    <p style={{ fontSize: 18, lineHeight: 1.65, color: "#232836", marginTop: 0, marginBottom: 32 }}>
                        {doc.intro}
                    </p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
                        {doc.sections.map((section) => (
                            <section key={section.heading}>
                                <h2 style={{ fontSize: 24, margin: "0 0 10px", letterSpacing: "-0.02em", color: "var(--color-text-dark)" }}>
                                    {section.heading}
                                </h2>
                                {section.body.map((para, idx) => (
                                    <p key={idx} style={{ fontSize: 16, lineHeight: 1.7, color: "var(--color-muted-light)", margin: "0 0 12px" }}>
                                        {para}
                                    </p>
                                ))}
                            </section>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    )
}
