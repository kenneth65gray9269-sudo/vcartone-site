import { Link, useLocation } from "react-router-dom"
import type { ReactNode } from "react"
import VcartoneNavButton from "./vcartone/VcartoneNavButton"
import VcartoneMobileNav from "./vcartone/VcartoneMobileNav"
import VcartoneNewsletterForm from "./vcartone/VcartoneNewsletterForm"
import { CONTACT_INFO } from "../data/siteContent"

const NAV_ITEMS = [
    { label: "Features", to: "/#how-it-works" },
    { label: "Pricing", to: "/pricing" },
    { label: "About", to: "/about" },
    { label: "Blog", to: "/blog" },
    { label: "Help", to: "/help" },
]

export default function Layout({ children }: { children: ReactNode }) {
    const { pathname } = useLocation()

    return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
            {/* Sticky Pill Navbar */}
            <header className="vc-nav-wrap">
                <nav className="vc-nav-pill" aria-label="Primary navigation">
                    {/* Desktop Navbar */}
                    <Link
                        to="/"
                        className="vc-nav-desktop-only"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 10,
                            textDecoration: "none",
                            color: "#FFFFFF",
                        }}
                    >
                        <img
                            src={CONTACT_INFO.logoUrl}
                            alt={CONTACT_INFO.brandName}
                            style={{ width: 34, height: 34, borderRadius: 8, objectFit: "cover" }}
                        />
                        <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.03em" }}>
                            {CONTACT_INFO.brandName}
                        </span>
                    </Link>

                    <div className="vc-nav-desktop-links vc-nav-desktop-only">
                        {NAV_ITEMS.map((item) => (
                            <Link
                                key={item.to}
                                to={item.to}
                                className={`vc-nav-link ${pathname === item.to ? "active" : ""}`}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </div>

                    <div className="vc-nav-desktop-only" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <VcartoneNavButton loginPath="/waitlist" />
                    </div>

                    {/* Mobile Navbar (verbatim Framer code component) */}
                    <div className="vc-nav-mobile-only">
                        <VcartoneMobileNav
                            logo={CONTACT_INFO.logoUrl}
                            brandName={CONTACT_INFO.brandName}
                        />
                    </div>
                </nav>
            </header>

            <main style={{ flex: 1 }}>{children}</main>

            {/* Footer */}
            <footer className="vc-footer">
                <div className="vc-container">
                    <div className="vc-footer-grid">
                        <div>
                            <Link
                                to="/"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 10,
                                    textDecoration: "none",
                                    color: "#FFFFFF",
                                    marginBottom: 14,
                                }}
                            >
                                <img
                                    src={CONTACT_INFO.logoUrl}
                                    alt={CONTACT_INFO.brandName}
                                    style={{ width: 36, height: 36, borderRadius: 9, objectFit: "cover" }}
                                />
                                <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.03em" }}>
                                    {CONTACT_INFO.brandName}
                                </span>
                            </Link>
                            <p style={{ color: "var(--color-muted-dark)", fontSize: 14, lineHeight: 1.6, maxWidth: 300 }}>
                                Move money like a message — secure and instant global transfers with virtual cards.
                            </p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 16, fontSize: 13.5, color: "var(--color-muted-dark)" }}>
                                <a href={`mailto:${CONTACT_INFO.email}`} style={{ textDecoration: "none", color: "#FFFFFF" }}>
                                    {CONTACT_INFO.email}
                                </a>
                                <a href={`tel:${CONTACT_INFO.phone.replace(/\s+/g, "")}`} style={{ textDecoration: "none" }}>
                                    {CONTACT_INFO.phone}
                                </a>
                                <span>{CONTACT_INFO.address}</span>
                            </div>
                        </div>

                        <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", marginBottom: 14 }}>
                                Quick links
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14, color: "var(--color-muted-dark)" }}>
                                <Link to="/#how-it-works" className="vc-nav-link">Features</Link>
                                <Link to="/pricing" className="vc-nav-link">Pricing</Link>
                                <Link to="/about" className="vc-nav-link">About us</Link>
                                <Link to="/blog" className="vc-nav-link">Blog</Link>
                                <Link to="/contact" className="vc-nav-link">Contact</Link>
                                <Link to="/waitlist" className="vc-nav-link">Sign In</Link>
                            </div>
                        </div>

                        <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", marginBottom: 14 }}>
                                Support
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14, color: "var(--color-muted-dark)" }}>
                                <Link to="/help" className="vc-nav-link">Help center</Link>
                                <Link to="/security" className="vc-nav-link">Security & compliance</Link>
                                <Link to="/terms" className="vc-nav-link">Terms of service</Link>
                                <Link to="/privacy" className="vc-nav-link">Privacy policy</Link>
                                <Link to="/refund" className="vc-nav-link">Refund policy</Link>
                            </div>
                        </div>

                        <div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: "#FFFFFF", marginBottom: 6 }}>
                                Subscribe to our newsletter
                            </div>
                            <p style={{ margin: "0 0 14px 0", fontSize: 13.5, color: "var(--color-muted-dark)" }}>
                                Product news, features and offers. No spam.
                            </p>
                            <VcartoneNewsletterForm placeholder="Enter your email" />
                        </div>
                    </div>

                    <div
                        style={{
                            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                            paddingTop: 20,
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            gap: 12,
                            fontSize: 13,
                            color: "var(--color-muted-dark)",
                        }}
                    >
                        <span>© 2026 {CONTACT_INFO.brandName}. All rights reserved.</span>
                        <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
                            <Link to="/privacy" className="vc-nav-link">Privacy policy</Link>
                            <Link to="/refund" className="vc-nav-link">Refund policy</Link>
                        </div>
                    </div>

                    <div className="vc-footer-wordmark" aria-hidden="true">
                        Vcartone
                    </div>
                </div>
            </footer>
        </div>
    )
}
