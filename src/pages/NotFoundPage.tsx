import { Link } from "react-router-dom"

export default function NotFoundPage() {
    return (
        <section
            className="vc-section-dark vc-grid-bg"
            style={{
                paddingTop: 160,
                paddingBottom: 140,
                minHeight: "calc(100vh - 180px)",
                display: "flex",
                alignItems: "center",
                textAlign: "center",
            }}
        >
            <div className="vc-container" style={{ maxWidth: 620 }}>
                <div style={{ fontSize: "clamp(72px, 12vw, 140px)", fontWeight: 700, lineHeight: 1, color: "var(--color-lime)", marginBottom: 16 }}>
                    404
                </div>
                <h1 style={{ fontSize: "clamp(28px, 4vw, 44px)", margin: "0 0 14px", letterSpacing: "-0.03em" }}>
                    Page not found
                </h1>
                <p style={{ fontSize: 17, color: "var(--color-muted-dark)", margin: "0 auto 32px", lineHeight: 1.6 }}>
                    The page you’re looking for doesn’t exist or may have moved. Head back home to continue.
                </p>
                <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
                    <Link to="/" className="vc-btn vc-btn-lime">
                        Go Home
                    </Link>
                    <Link to="/help" className="vc-btn vc-btn-ghost-dark">
                        Help center
                    </Link>
                </div>
            </div>
        </section>
    )
}
