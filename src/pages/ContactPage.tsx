import VcartoneContactForm from "../components/vcartone/VcartoneContactForm"
import { CONTACT_INFO } from "../data/siteContent"

export default function ContactPage() {
    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 72, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 720 }}>
                    <div
                        className="vc-badge"
                        style={{ background: "rgba(210, 255, 58, 0.14)", color: "var(--color-lime)", marginBottom: 14 }}
                    >
                        Contact us
                    </div>
                    <h1 style={{ fontSize: "clamp(38px, 6vw, 66px)", lineHeight: 1.04, letterSpacing: "-0.03em", margin: "0 0 14px" }}>
                        We’re here to{" "}
                        <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                            help.
                        </span>
                    </h1>
                    <p style={{ fontSize: 18, color: "var(--color-muted-dark)", margin: 0 }}>
                        Questions about virtual cards, transfers, or account approval? Send us a message anytime.
                    </p>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <div className="vc-grid-2" style={{ alignItems: "start", gap: 36 }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                            <div className="vc-card-light">
                                <div className="vc-badge" style={{ marginBottom: 10 }}>Email</div>
                                <a href={`mailto:${CONTACT_INFO.email}`} style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text-dark)" }}>
                                    {CONTACT_INFO.email}
                                </a>
                                <p style={{ fontSize: 14, color: "var(--color-muted-light)", margin: "6px 0 0" }}>
                                    Typical reply time: under 24 hours.
                                </p>
                            </div>
                            <div className="vc-card-light">
                                <div className="vc-badge" style={{ marginBottom: 10 }}>Phone</div>
                                <a href={`tel:${CONTACT_INFO.phone.replace(/\s+/g, "")}`} style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text-dark)" }}>
                                    {CONTACT_INFO.phone}
                                </a>
                                <p style={{ fontSize: 14, color: "var(--color-muted-light)", margin: "6px 0 0" }}>
                                    Monday to Friday, 9:00 AM – 6:00 PM EST.
                                </p>
                            </div>
                            <div className="vc-card-light">
                                <div className="vc-badge" style={{ marginBottom: 10 }}>Office</div>
                                <div style={{ fontSize: 17, fontWeight: 700, color: "var(--color-text-dark)", lineHeight: 1.5 }}>
                                    {CONTACT_INFO.address}
                                </div>
                            </div>
                        </div>

                        <div className="vc-card-light" style={{ padding: 28 }}>
                            <h2 style={{ fontSize: 26, margin: "0 0 18px", letterSpacing: "-0.02em" }}>
                                Send a message
                            </h2>
                            <VcartoneContactForm />
                        </div>
                    </div>
                </div>
            </section>
        </div>
    )
}
