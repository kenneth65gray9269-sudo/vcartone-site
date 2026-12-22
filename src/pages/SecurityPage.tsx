import { Link } from "react-router-dom"
import { SECURITY_FEATURES, CONTACT_INFO } from "../data/siteContent"

export default function SecurityPage() {
    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 84, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 760 }}>
                    <div
                        className="vc-badge"
                        style={{ background: "rgba(210, 255, 58, 0.14)", color: "var(--color-lime)", marginBottom: 14 }}
                    >
                        Security & compliance
                    </div>
                    <h1 style={{ fontSize: "clamp(38px, 6vw, 68px)", lineHeight: 1.02, letterSpacing: "-0.03em", margin: "0 0 16px" }}>
                        Protected at every{" "}
                        <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                            layer.
                        </span>
                    </h1>
                    <p style={{ fontSize: 18, color: "var(--color-muted-dark)", lineHeight: 1.6, margin: 0 }}>
                        From AES-256 encryption and biometric locks to 24/7 fraud monitoring and segregated funds, your money stays under your control.
                    </p>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <div className="vc-grid-3">
                        {SECURITY_FEATURES.map((feat) => (
                            <div key={feat.title} className="vc-card-light">
                                <div
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: 12,
                                        background: "rgba(56, 113, 235, 0.1)",
                                        color: "var(--color-electric-blue)",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        fontWeight: 700,
                                        marginBottom: 14,
                                    }}
                                >
                                    ✓
                                </div>
                                <h2 style={{ fontSize: 22, margin: "0 0 8px" }}>{feat.title}</h2>
                                <p style={{ fontSize: 15, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.6 }}>
                                    {feat.description}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div
                        className="vc-card-dark"
                        style={{
                            marginTop: 48,
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 20,
                        }}
                    >
                        <div style={{ maxWidth: 560 }}>
                            <h3 style={{ fontSize: 26, margin: "0 0 8px", color: "#FFFFFF" }}>
                                Notice suspicious activity?
                            </h3>
                            <p style={{ fontSize: 15, color: "var(--color-muted-dark)", margin: 0, lineHeight: 1.6 }}>
                                Freeze your card immediately or contact our security desk at{" "}
                                <strong style={{ color: "#FFFFFF" }}>{CONTACT_INFO.email}</strong>.
                            </p>
                        </div>
                        <Link to="/contact" className="vc-btn vc-btn-lime">
                            Report an issue
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    )
}
