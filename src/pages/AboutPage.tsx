import { Link } from "react-router-dom"
import { ABOUT_VALUES, ABOUT_TIMELINE, ABOUT_TEAM } from "../data/siteContent"

export default function AboutPage() {
    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 88, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 780 }}>
                    <div
                        className="vc-badge"
                        style={{ background: "rgba(210, 255, 58, 0.14)", color: "var(--color-lime)", marginBottom: 16 }}
                    >
                        About Vcartone
                    </div>
                    <h1 style={{ fontSize: "clamp(38px, 6vw, 72px)", lineHeight: 1.02, letterSpacing: "-0.03em", margin: "0 0 18px" }}>
                        Making money move like a{" "}
                        <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                            message.
                        </span>
                    </h1>
                    <p style={{ fontSize: 19, color: "var(--color-muted-dark)", lineHeight: 1.6, margin: 0 }}>
                        Founded in 2020, Vcartone replaces slow wires and hidden FX markups with instant global accounts and virtual cards.
                    </p>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <div style={{ marginBottom: 36 }}>
                        <div className="vc-badge" style={{ marginBottom: 12 }}>Our values</div>
                        <h2 style={{ fontSize: "clamp(30px, 4vw, 48px)", margin: 0, letterSpacing: "-0.03em" }}>
                            What guides every decision
                        </h2>
                    </div>
                    <div className="vc-grid-4">
                        {ABOUT_VALUES.map((v) => (
                            <div key={v.title} className="vc-card-light">
                                <h3 style={{ fontSize: 20, margin: "0 0 10px" }}>{v.title}</h3>
                                <p style={{ fontSize: 14.5, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.6 }}>
                                    {v.description}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="vc-section vc-section-dark vc-grid-bg">
                <div className="vc-container">
                    <div style={{ marginBottom: 36 }}>
                        <div
                            className="vc-badge"
                            style={{ background: "rgba(97, 141, 237, 0.2)", color: "var(--color-ice-blue)", marginBottom: 12 }}
                        >
                            Timeline
                        </div>
                        <h2 style={{ fontSize: "clamp(30px, 4vw, 48px)", margin: 0, letterSpacing: "-0.03em" }}>
                            Our journey so far
                        </h2>
                    </div>
                    <div className="vc-grid-3">
                        {ABOUT_TIMELINE.map((item) => (
                            <div key={item.year} className="vc-card-dark">
                                <div style={{ color: "var(--color-lime)", fontWeight: 700, fontSize: 14, marginBottom: 8 }}>
                                    {item.year}
                                </div>
                                <h3 style={{ fontSize: 22, margin: "0 0 8px", color: "#FFFFFF" }}>{item.title}</h3>
                                <p style={{ fontSize: 14.5, color: "var(--color-muted-dark)", margin: 0, lineHeight: 1.6 }}>
                                    {item.description}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <div style={{ marginBottom: 36 }}>
                        <div className="vc-badge" style={{ marginBottom: 12 }}>Team</div>
                        <h2 style={{ fontSize: "clamp(30px, 4vw, 48px)", margin: 0, letterSpacing: "-0.03em" }}>
                            Meet the builders
                        </h2>
                    </div>
                    <div className="vc-grid-4">
                        {ABOUT_TEAM.map((m) => (
                            <div key={m.name} className="vc-card-light" style={{ textAlign: "center" }}>
                                <div
                                    style={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: 999,
                                        background: "var(--color-electric-blue)",
                                        color: "#FFFFFF",
                                        fontWeight: 700,
                                        fontSize: 18,
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        marginBottom: 14,
                                    }}
                                >
                                    {m.initials}
                                </div>
                                <div style={{ fontWeight: 700, fontSize: 16 }}>{m.name}</div>
                                <div style={{ fontSize: 13.5, color: "var(--color-muted-light)", marginTop: 4 }}>{m.role}</div>
                            </div>
                        ))}
                    </div>
                    <div style={{ textAlign: "center", marginTop: 48 }}>
                        <Link to="/contact" className="vc-btn vc-btn-blue">
                            Get in touch
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    )
}
