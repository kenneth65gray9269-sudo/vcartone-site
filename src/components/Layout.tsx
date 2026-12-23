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
    const isAppRoute = pathname.startsWith("/account") || pathname.startsWith("/ops")

    return (
        <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
            {/* Sticky Pill Navbar (opaque backing prevents overlap/clipping on light app routes) */}
            <header className={isAppRoute ? "vc-nav-wrap vc-nav-wrap--app" : "vc-nav-wrap"}>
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
                            flexShrink: 0,
                        }}
                    >
                        <img
                            src={CONTACT_INFO.logoUrl}
                            alt={CONTACT_INFO.brandName}
                            style={{ width: 32, height: 32, borderRadius: 8, objectFit: "cover" }}
                        />
                        <span style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em" }}>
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

                    {/* Mobile Navbar: Brand Logo + Auth/Hamburger */}
                    <div className="vc-nav-mobile-only">
                        <div className="vc-nav-mobile-row">
                            <Link
                                to="/"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 9,
                                    textDecoration: "none",
                                    color: "#FFFFFF",
                                    minWidth: 0,
                                }}
                            >
                                <img
                                    src={CONTACT_INFO.logoUrl}
                                    alt={CONTACT_INFO.brandName}
                                    style={{ width: 28, height: 28, borderRadius: 7, objectFit: "cover", flexShrink: 0 }}
                                />
                                <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>
                                    {CONTACT_INFO.brandName}
                                </span>
                            </Link>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                                <VcartoneMobileNav
                                    logo={CONTACT_INFO.logoUrl}
                                    brandName={CONTACT_INFO.brandName}
                                />
                            </div>
                        </div>
                    </div>
                </nav>
            </header>

            <main style={{ flex: 1, minWidth: 0 }}>{children}</main>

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
                            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16, fontSize: 13.5, color: "var(--color-muted-dark)" }}>
                                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                                    <a href={`mailto:${CONTACT_INFO.email}`} style={{ textDecoration: "none", color: "#FFFFFF", wordBreak: "break-all" }}>
                                        {CONTACT_INFO.email}
                                    </a>
                                    <a
                                        href={`tel:${CONTACT_INFO.phone.replace(/[^+0-9]/g, "")}`}
                                        aria-label="Call Vcartone"
                                        title="Call Vcartone"
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            width: 30,
                                            height: 30,
                                            borderRadius: 8,
                                            border: "1px solid rgba(255, 255, 255, 0.16)",
                                            color: "#FFFFFF",
                                            background: "rgba(255, 255, 255, 0.04)",
                                            textDecoration: "none",
                                            flexShrink: 0,
                                        }}
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                        </svg>
                                    </a>
                                </div>
                                <div style={{ width: "100%", maxWidth: 280 }}>
                                    <div style={{ borderRadius: 10, overflow: "hidden", border: "1px solid rgba(255, 255, 255, 0.12)", height: 132, background: "#111620" }}>
                                        <iframe
                                            title="Vcartone location map"
                                            src="https://maps.google.com/maps?q=2952+Wilkinson+Court,+Fort+Myers,+FL+33901,+United+States&z=15&output=embed"
                                            width="100%"
                                            height="132"
                                            style={{ border: 0, display: "block" }}
                                            loading="lazy"
                                            referrerPolicy="no-referrer-when-downgrade"
                                        />
                                    </div>
                                    <a
                                        href="https://maps.google.com/?q=2952+Wilkinson+Court,+Fort+Myers,+FL+33901,+United+States"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{ display: "inline-block", marginTop: 6, fontSize: 12, color: "var(--color-muted-dark)", textDecoration: "underline" }}
                                    >
                                        Open in Maps
                                    </a>
                                </div>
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
                        <span>© 2020–2026 {CONTACT_INFO.brandName}. All rights reserved.</span>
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
