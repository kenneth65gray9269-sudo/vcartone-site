import { Link, useParams } from "react-router-dom"
import { ARTICLES } from "../data/articles"

export default function ArticlePage() {
    const { slug } = useParams<{ slug: string }>()
    const article = ARTICLES.find((a) => a.slug === slug)

    if (!article) {
        return (
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 150, paddingBottom: 120, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 620 }}>
                    <h1 style={{ fontSize: 44, margin: "0 0 14px" }}>Article not found</h1>
                    <p style={{ color: "var(--color-muted-dark)", marginBottom: 28 }}>
                        The article you’re looking for doesn’t exist or may have been moved.
                    </p>
                    <Link to="/blog" className="vc-btn vc-btn-lime">
                        ← Back to Blog
                    </Link>
                </div>
            </section>
        )
    }

    const related = ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 2)

    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 136, paddingBottom: 68 }}>
                <div className="vc-container" style={{ maxWidth: 800 }}>
                    <Link to="/blog" style={{ color: "var(--color-ice-blue)", fontSize: 14, fontWeight: 700, display: "inline-block", marginBottom: 24 }}>
                        ← Back to Blog
                    </Link>
                    <div style={{ marginBottom: 14 }}>
                        <span className="vc-badge" style={{ background: "rgba(210, 255, 58, 0.14)", color: "var(--color-lime)" }}>
                            {article.category}
                        </span>
                    </div>
                    <h1 style={{ fontSize: "clamp(32px, 5vw, 54px)", lineHeight: 1.08, letterSpacing: "-0.03em", margin: "0 0 18px" }}>
                        {article.title}
                    </h1>
                    <p style={{ fontSize: 19, color: "var(--color-muted-dark)", lineHeight: 1.55, margin: "0 0 22px" }}>
                        {article.excerpt}
                    </p>
                    <div style={{ fontSize: 14, color: "var(--color-muted-dark)" }}>
                        By <strong style={{ color: "#FFFFFF" }}>{article.author}</strong> · {article.dateLabel} · {article.readTime}
                    </div>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <article className="vc-container" style={{ maxWidth: 760 }}>
                    {article.body.map((block, i) =>
                        block.tag === "h2" ? (
                            <h2
                                key={i}
                                style={{
                                    fontSize: "clamp(24px, 3vw, 30px)",
                                    lineHeight: 1.25,
                                    letterSpacing: "-0.02em",
                                    margin: "34px 0 12px",
                                    color: "var(--color-text-dark)",
                                }}
                            >
                                {block.text}
                            </h2>
                        ) : (
                            <p
                                key={i}
                                style={{
                                    fontSize: 18,
                                    lineHeight: 1.72,
                                    color: "#232836",
                                    margin: "0 0 20px",
                                }}
                            >
                                {block.text}
                            </p>
                        )
                    )}

                    <div
                        style={{
                            marginTop: 52,
                            paddingTop: 32,
                            borderTop: "1px solid var(--color-line-light)",
                        }}
                    >
                        <h3 style={{ fontSize: 22, margin: "0 0 20px" }}>More from Vcartone</h3>
                        <div className="vc-grid-2">
                            {related.map((r) => (
                                <Link key={r.id} to={`/blog/${r.slug}`} className="vc-card-light">
                                    <span className="vc-badge" style={{ marginBottom: 10 }}>{r.category}</span>
                                    <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>{r.title}</div>
                                    <div style={{ fontSize: 13, color: "var(--color-muted-light)" }}>
                                        {r.dateLabel} · {r.readTime}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </article>
            </section>
        </div>
    )
}
