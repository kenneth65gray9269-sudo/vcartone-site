import { useState } from "react"
import { Link } from "react-router-dom"
import { ARTICLES, type ArticleItem } from "../data/articles"

const CATEGORIES: Array<"All" | ArticleItem["category"]> = ["All", "Product", "Guides", "Security", "Company"]

export default function BlogPage() {
    const [activeCategory, setActiveCategory] = useState<"All" | ArticleItem["category"]>("All")

    const filtered = activeCategory === "All"
        ? ARTICLES
        : ARTICLES.filter((a) => a.category === activeCategory)

    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 72, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 740 }}>
                    <div
                        className="vc-badge"
                        style={{ background: "rgba(210, 255, 58, 0.14)", color: "var(--color-lime)", marginBottom: 14 }}
                    >
                        Blog
                    </div>
                    <h1 style={{ fontSize: "clamp(38px, 6vw, 68px)", lineHeight: 1.02, letterSpacing: "-0.03em", margin: "0 0 14px" }}>
                        Stories, guides &{" "}
                        <span className="vc-serif-italic" style={{ color: "var(--color-ice-blue)", fontWeight: 400 }}>
                            updates.
                        </span>
                    </h1>
                    <p style={{ fontSize: 18, color: "var(--color-muted-dark)", margin: 0 }}>
                        Product announcements, global payment guides, and security best practices from the Vcartone team.
                    </p>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 36 }}>
                        {CATEGORIES.map((cat) => {
                            const active = activeCategory === cat
                            return (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setActiveCategory(cat)}
                                    style={{
                                        borderRadius: 999,
                                        padding: "10px 18px",
                                        fontSize: 14,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        border: active ? "1px solid var(--color-electric-blue)" : "1px solid var(--color-line-light)",
                                        background: active ? "var(--color-electric-blue)" : "var(--color-white)",
                                        color: active ? "#FFFFFF" : "var(--color-text-dark)",
                                    }}
                                >
                                    {cat}
                                </button>
                            )
                        })}
                    </div>

                    <div className="vc-grid-3">
                        {filtered.map((art) => (
                            <Link
                                key={art.id}
                                to={`/blog/${art.slug}`}
                                className="vc-card-light"
                                style={{ display: "flex", flexDirection: "column", gap: 14 }}
                            >
                                <span className="vc-badge" style={{ alignSelf: "flex-start" }}>{art.category}</span>
                                <h2 style={{ fontSize: 22, margin: 0, letterSpacing: "-0.02em", color: "var(--color-text-dark)" }}>
                                    {art.title}
                                </h2>
                                <p style={{ fontSize: 15, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.6 }}>
                                    {art.excerpt}
                                </p>
                                <div style={{ marginTop: "auto", paddingTop: 12, fontSize: 13, color: "var(--color-muted-light)" }}>
                                    {art.author} · {art.dateLabel} · {art.readTime}
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    )
}
