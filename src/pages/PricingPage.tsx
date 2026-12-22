import VcartonePricing from "../components/vcartone/VcartonePricing"
import FaqAccordion from "../components/FaqAccordion"
import { PRICING_FAQS } from "../data/siteContent"

export default function PricingPage() {
    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 130, paddingBottom: 72 }}>
                <div className="vc-container">
                    <div style={{ textAlign: "center", maxWidth: 720, margin: "0 auto 40px" }}>
                        <div
                            className="vc-badge"
                            style={{
                                background: "rgba(210, 255, 58, 0.14)",
                                color: "var(--color-lime)",
                                marginBottom: 14,
                            }}
                        >
                            Pricing & Virtual Cards
                        </div>
                        <h1
                            style={{
                                fontSize: "clamp(38px, 6vw, 68px)",
                                lineHeight: 1.02,
                                letterSpacing: "-0.03em",
                                margin: "0 0 14px",
                                color: "#FFFFFF",
                            }}
                        >
                            Transparent plans for{" "}
                            <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                                global spending.
                            </span>
                        </h1>
                        <p style={{ fontSize: 18, color: "var(--color-muted-dark)", margin: 0 }}>
                            Choose a virtual card plan and top up securely using supported crypto networks.
                        </p>
                    </div>
                    <VcartonePricing />
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container" style={{ maxWidth: 860 }}>
                    <div style={{ textAlign: "center", marginBottom: 36 }}>
                        <div className="vc-badge" style={{ marginBottom: 12 }}>Pricing FAQ</div>
                        <h2 style={{ fontSize: "clamp(30px, 4vw, 48px)", margin: 0, letterSpacing: "-0.03em" }}>
                            Common billing questions
                        </h2>
                    </div>
                    <FaqAccordion items={PRICING_FAQS} />
                </div>
            </section>
        </div>
    )
}
