import { useState } from "react"
import { Link } from "react-router-dom"
import { HELP_TOPICS, HOME_FAQS } from "../data/siteContent"
import FaqAccordion from "../components/FaqAccordion"

const TOPIC_KEYWORDS: Record<string, string> = {
    "Getting started": "account",
    "Sending & receiving": "transfer",
    "Virtual cards": "card",
    "Account & security": "security",
    "Fees & exchange rates": "fee",
    "Business accounts": "limit",
}

export default function HelpPage() {
    const [query, setQuery] = useState("")
    const q = query.trim().toLowerCase()

    const filteredTopics = q
        ? HELP_TOPICS.filter(
              (t) =>
                  t.title.toLowerCase().includes(q) ||
                  t.description.toLowerCase().includes(q) ||
                  (TOPIC_KEYWORDS[t.title] || "").includes(q)
          )
        : HELP_TOPICS

    const filteredFaqs = q
        ? HOME_FAQS.filter(
              (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
          )
        : HOME_FAQS

    const handleTopicSelect = (title: string) => {
        const keyword = TOPIC_KEYWORDS[title] || title
        setQuery((prev) => (prev.toLowerCase() === keyword.toLowerCase() ? "" : keyword))
        const faqEl = document.getElementById("help-faq-section")
        if (faqEl) {
            faqEl.scrollIntoView({ behavior: "smooth" })
        }
    }

    return (
        <div>
            <section className="vc-section-dark vc-grid-bg" style={{ paddingTop: 140, paddingBottom: 76, textAlign: "center" }}>
                <div className="vc-container" style={{ maxWidth: 720 }}>
                    <div
                        className="vc-badge"
                        style={{ background: "rgba(210, 255, 58, 0.14)", color: "var(--color-lime)", marginBottom: 14 }}
                    >
                        Help center
                    </div>
                    <h1 style={{ fontSize: "clamp(38px, 6vw, 64px)", lineHeight: 1.04, letterSpacing: "-0.03em", margin: "0 0 20px" }}>
                        How can we help?
                    </h1>
                    <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search topics or questions (e.g., virtual card, fees, security)..."
                            style={{
                                width: "100%",
                                maxWidth: 540,
                                padding: "16px 20px",
                                borderRadius: 999,
                                border: "1px solid rgba(255,255,255,0.18)",
                                background: "rgba(255,255,255,0.08)",
                                color: "#FFFFFF",
                                fontSize: 15,
                                fontFamily: "var(--font-sans)",
                                outline: "none",
                            }}
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                className="vc-btn vc-btn-ghost-dark"
                                style={{ padding: "12px 18px" }}
                            >
                                Reset filter
                            </button>
                        )}
                    </div>
                </div>
            </section>

            <section className="vc-section vc-section-light">
                <div className="vc-container">
                    <h2 style={{ fontSize: 30, margin: "0 0 24px", letterSpacing: "-0.02em" }}>Browse topics</h2>
                    {filteredTopics.length === 0 ? (
                        <p style={{ color: "var(--color-muted-light)" }}>No matching topics found.</p>
                    ) : (
                        <div className="vc-grid-3">
                            {filteredTopics.map((topic) => {
                                const kw = TOPIC_KEYWORDS[topic.title] || topic.title
                                const isSelected = q === kw.toLowerCase()
                                return (
                                    <button
                                        key={topic.title}
                                        type="button"
                                        onClick={() => handleTopicSelect(topic.title)}
                                        className="vc-card-light"
                                        style={{
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: 10,
                                            textAlign: "left",
                                            cursor: "pointer",
                                            fontFamily: "var(--font-sans)",
                                            outline: isSelected ? "2px solid var(--color-brand-blue)" : "none",
                                        }}
                                    >
                                        <h3 style={{ fontSize: 20, margin: 0, color: "var(--color-text-dark)" }}>{topic.title}</h3>
                                        <p style={{ fontSize: 14.5, color: "var(--color-muted-light)", margin: 0, lineHeight: 1.55 }}>
                                            {topic.description}
                                        </p>
                                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--color-brand-blue)", marginTop: "auto", paddingTop: 8 }}>
                                            {isSelected ? "Showing matching FAQs ↓" : `${topic.count} →`}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>
            </section>

            <section id="help-faq-section" className="vc-section vc-section-light" style={{ paddingTop: 0 }}>
                <div className="vc-container" style={{ maxWidth: 860 }}>
                    <h2 style={{ fontSize: 30, margin: "0 0 24px", letterSpacing: "-0.02em" }}>Popular questions</h2>
                    {filteredFaqs.length === 0 ? (
                        <p style={{ color: "var(--color-muted-light)" }}>
                            No matching questions found.{" "}
                            <Link to="/contact" style={{ color: "var(--color-brand-blue)", fontWeight: 700 }}>
                                Contact support →
                            </Link>
                        </p>
                    ) : (
                        <FaqAccordion items={filteredFaqs} />
                    )}
                </div>
            </section>
        </div>
    )
}
