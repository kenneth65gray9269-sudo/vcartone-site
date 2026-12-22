import { Link } from "react-router-dom"
import {
    HOME_STATS,
    HOME_FEATURES,
    HOW_IT_WORKS,
    TESTIMONIALS,
    HOME_FAQS,
} from "../data/siteContent"
import { ARTICLES } from "../data/articles"
import FaqAccordion from "../components/FaqAccordion"

export default function HomePage() {
    const latestArticles = ARTICLES.slice(0, 3)

    return (
        <div>
            {/* Hero */}
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 96, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 920 }}>
                    <Link
                        to="/blog/introducing-zero-foreign-fees-on-every-transfer"
                        className="vc-badge-pill"
                        style={{ marginBottom: 28 }}
                    >
                        <span
                            style={{
                                background: "var(--color-lime)",
                                color: "var(--color-ink)",
                                borderRadius: 999,
                                padding: "2px 9px",
                                fontSize: 11,
                                fontWeight: 700,
                                letterSpacing: "0.04em",
                            }}
                        >
                            NEW
                        </span>
                        <span>Zero-fee transfers to 150+ countries</span>
                        <span aria-hidden="true">→</span>
                    </Link>

                    <h1
                        style={{
                            fontSize: "clamp(48px, 8vw, 104px)",
                            lineHeight: 0.94,
                            letterSpacing: "-0.04em",
                            fontWeight: 700,
                            margin: "0 auto 24px",
                            color: "#FFFFFF",
                        }}
                    >
                        Move money
                        <br />
                        like a{" "}
                        <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                            message.
                        </span>
                    </h1>

                    <p
                        style={{
                            fontSize: "clamp(16px, 2vw, 20px)",
                            lineHeight: 1.55,
                            color: "var(--color-muted-dark)",
                            maxWidth: 620,
                            margin: "0 auto 36px",
                        }}
                    >
                        Send and receive money in seconds — stress-free, reliable and protected by bank-grade security.
                        Vcartone makes global payments feel like texting a friend.
                    </p>

                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, marginBottom: 42 }}>
                        <Link to="/waitlist" className="vc-btn vc-btn-primary">
                            Send Money Now
                            <span
                                style={{
                                    width: 30,
                                    height: 30,
                                    borderRadius: 999,
                                    background: "var(--color-electric-blue)",
                                    color: "#FFFFFF",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: 14,
                                    marginRight: -6,
                                }}
                            >
                                ↗
                            </span>
                        </Link>
                        <a href="#how-it-works" className="vc-btn vc-btn-ghost-dark">
                            See how it works
                        </a>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
                        <div style={{ display: "flex" }}>
                            {[
                                { label: "J", bg: "#E88D67" },
                                { label: "P", bg: "#9EC5FE" },
                                { label: "T", bg: "#B2F2BB" },
                                { label: "A", bg: "#FFE066" },
                            ].map((av, idx) => (
                                <span
                                    key={av.label}
                                    style={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: 999,
                                        background: av.bg,
                                        color: "#0A0C12",
                                        fontWeight: 700,
                                        fontSize: 13,
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        border: "2px solid var(--color-ink)",
                                        marginLeft: idx === 0 ? 0 : -10,
                                    }}
                                >
                                    {av.label}
                                </span>
                            ))}
                        </div>
                        <span style={{ color: "var(--color-lime)", fontSize: 15, letterSpacing: 1 }}>★★★★★</span>
                        <span style={{ fontSize: 14, color: "var(--color-muted-dark)" }}>
                            Loved by 2M+ people · 4.9 rating
                        </span>
                    </div>
                </div>
            </section>

            {/* Stats */}
            <section className="vc-section-light" style={{ padding: "56px 0" }}>
                <div className="vc-container">
                    <div className="vc-grid-4">
                        {HOME_STATS.map((stat) => (
                            <div key={stat.label} className="vc-card-light" style={{ textAlign: "center", padding: "28px 20px" }}>
                                <div
                                    style={{
                                        fontSize: "clamp(32px, 4vw, 44px)",
                                        fontWeight: 700,
                                        letterSpacing: "-0.03em",
                                        color: "var(--color-text-dark)",
                                        marginBottom: 6,
                                    }}
                                >
                                    {stat.value}
                                </div>
                                <div style={{ fontSize: 14, color: "var(--color-muted-light)" }}>{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="vc-section vc-section-light" style={{ paddingTop: 40 }}>
                <div className="vc-container">
                    <div style={{ maxWidth: 680, marginBottom: 44 }}>
                        <div className="vc-badge" style={{ marginBottom: 14 }}>Features</div>
                        <h2
                            style={{
                                fontSize: "clamp(34px, 5vw, 60px)",
                                lineHeight: 1.02,
                                letterSpacing: "-0.03em",
                                margin: "0 0 14px",
                            }}
                        >
                            Everything your money{" "}
                            <span className="vc-serif-italic" style={{ color: "var(--color-brand-blue)", fontWeight: 400 }}>
                                deserves.
                            </span>
                        </h2>
                        <p style={{ fontSize: 18, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.55 }}>
                            Built for speed, clarity and peace of mind — whether you’re paying a friend or running a global team.
                        </p>
                    </div>

                    <div className="vc-grid-3">
                        {HOME_FEATURES.map((feat, idx) => (
                            <div
                                key={feat.title}
                                className="vc-card-light"
                                style={{
                                    gridColumn: idx === 0 ? "span 1" : undefined,
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 12,
                                }}
                            >
                                <span className="vc-badge" style={{ alignSelf: "flex-start" }}>{feat.badge}</span>
                                <h3 style={{ fontSize: 22, margin: 0, letterSpacing: "-0.02em" }}>{feat.title}</h3>
                                <p style={{ fontSize: 15, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.6 }}>
                                    {feat.description}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How it works */}
            <section id="how-it-works" className="vc-section vc-section-dark vc-grid-bg">
                <div className="vc-container">
                    <div style={{ maxWidth: 680, marginBottom: 44 }}>
                        <div
                            className="vc-badge"
                            style={{
                                background: "rgba(210, 255, 58, 0.14)",
                                color: "var(--color-lime)",
                                marginBottom: 14,
                            }}
                        >
                            How it works
                        </div>
                        <h2
                            style={{
                                fontSize: "clamp(34px, 5vw, 60px)",
                                lineHeight: 1.02,
                                letterSpacing: "-0.03em",
                                margin: "0 0 14px",
                                color: "#FFFFFF",
                            }}
                        >
                            Up and running in{" "}
                            <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                                minutes.
                            </span>
                        </h2>
                        <p style={{ fontSize: 18, color: "var(--color-muted-dark)", margin: 0, lineHeight: 1.55 }}>
                            No branch visits, no paperwork, no waiting around for approvals.
                        </p>
                    </div>

                    <div className="vc-grid-3">
                        {HOW_IT_WORKS.map((step) => (
                            <div key={step.num} className="vc-card-dark" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--color-lime)", letterSpacing: "0.08em" }}>
                                    STEP {step.num}
                                </div>
                                <h3 style={{ fontSize: 26, margin: 0, color: "#FFFFFF", letterSpacing: "-0.02em" }}>
                                    {step.title}
                                </h3>
                                <ul style={{ margin: 0, paddingLeft: 18, color: "var(--color-muted-dark)", lineHeight: 1.7, fontSize: 15 }}>
                                    {step.steps.map((s) => (
                                        <li key={s} style={{ marginBottom: 6 }}>{s}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Testimonials */}
            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <div style={{ maxWidth: 640, marginBottom: 44 }}>
                        <div className="vc-badge" style={{ marginBottom: 14 }}>Testimonials</div>
                        <h2
                            style={{
                                fontSize: "clamp(34px, 5vw, 56px)",
                                lineHeight: 1.04,
                                letterSpacing: "-0.03em",
                                margin: 0,
                            }}
                        >
                            Trusted by people{" "}
                            <span className="vc-serif-italic" style={{ color: "var(--color-brand-blue)", fontWeight: 400 }}>
                                everywhere.
                            </span>
                        </h2>
                    </div>

                    <div className="vc-grid-3">
                        {TESTIMONIALS.map((t) => (
                            <div key={t.name} className="vc-card-light" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
                                <p style={{ fontSize: 16, lineHeight: 1.6, margin: 0, color: "var(--color-text-dark)" }}>
                                    “{t.quote}”
                                </p>
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <span
                                        style={{
                                            width: 40,
                                            height: 40,
                                            borderRadius: 999,
                                            background: "var(--color-electric-blue)",
                                            color: "#FFFFFF",
                                            fontWeight: 700,
                                            fontSize: 13,
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            flexShrink: 0,
                                        }}
                                    >
                                        {t.initials}
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: 15, color: "var(--color-text-dark)" }}>{t.name}</div>
                                        <div style={{ fontSize: 13, color: "var(--color-muted-light)" }}>{t.role}</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Latest Blog */}
            <section className="vc-section vc-section-light" style={{ paddingTop: 0 }}>
                <div className="vc-container">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
                        <div>
                            <div className="vc-badge" style={{ marginBottom: 12 }}>From the blog</div>
                            <h2 style={{ fontSize: "clamp(30px, 4vw, 46px)", margin: 0, letterSpacing: "-0.03em" }}>
                                Latest updates
                            </h2>
                        </div>
                        <Link to="/blog" className="vc-btn vc-btn-ghost">
                            View all articles →
                        </Link>
                    </div>
                    <div className="vc-grid-3">
                        {latestArticles.map((art) => (
                            <Link
                                key={art.id}
                                to={`/blog/${art.slug}`}
                                className="vc-card-light"
                                style={{ display: "flex", flexDirection: "column", gap: 12 }}
                            >
                                <span className="vc-badge" style={{ alignSelf: "flex-start" }}>{art.category}</span>
                                <h3 style={{ fontSize: 20, margin: 0, letterSpacing: "-0.02em", color: "var(--color-text-dark)" }}>
                                    {art.title}
                                </h3>
                                <p style={{ fontSize: 14.5, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.55 }}>
                                    {art.excerpt}
                                </p>
                                <div style={{ fontSize: 12.5, color: "var(--color-muted-light)", marginTop: "auto", paddingTop: 8 }}>
                                    {art.dateLabel} · {art.readTime}
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section className="vc-section vc-section-light" style={{ paddingTop: 12 }}>
                <div className="vc-container" style={{ maxWidth: 860 }}>
                    <div style={{ textAlign: "center", marginBottom: 40 }}>
                        <div className="vc-badge" style={{ marginBottom: 12 }}>FAQ</div>
                        <h2 style={{ fontSize: "clamp(32px, 4.5vw, 52px)", margin: 0, letterSpacing: "-0.03em" }}>
                            Frequently asked questions
                        </h2>
                    </div>
                    <FaqAccordion items={HOME_FAQS} />
                </div>
            </section>

            {/* Final CTA */}
            <section className="vc-section vc-section-dark vc-grid-bg" style={{ textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 740 }}>
                    <h2
                        style={{
                            fontSize: "clamp(36px, 5vw, 64px)",
                            lineHeight: 1.02,
                            letterSpacing: "-0.03em",
                            margin: "0 0 18px",
                            color: "#FFFFFF",
                        }}
                    >
                        Ready to move money{" "}
                        <span className="vc-serif-italic" style={{ color: "var(--color-lime)", fontWeight: 400 }}>
                            faster?
                        </span>
                    </h2>
                    <p style={{ fontSize: 18, color: "var(--color-muted-dark)", margin: "0 auto 32px", maxWidth: 540 }}>
                        Sign in to your Vcartone account or apply for a new virtual card account today.
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
                        <Link to="/waitlist" className="vc-btn vc-btn-lime">
                            Open Account / Sign In
                        </Link>
                        <Link to="/pricing" className="vc-btn vc-btn-ghost-dark">
                            View Pricing
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    )
}
