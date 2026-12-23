import { Suspense, lazy, useEffect } from "react"
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom"
import Layout from "./components/Layout"
import HomePage from "./pages/HomePage"
import PricingPage from "./pages/PricingPage"
import AboutPage from "./pages/AboutPage"
import BlogPage from "./pages/BlogPage"
import ArticlePage from "./pages/ArticlePage"
import HelpPage from "./pages/HelpPage"
import SecurityPage from "./pages/SecurityPage"
import ContactPage from "./pages/ContactPage"
import LegalPage from "./pages/LegalPage"
import NotFoundPage from "./pages/NotFoundPage"
import { ARTICLES } from "./data/articles"

const AuthPage = lazy(() => import("./pages/AuthPage"))
const AccountPage = lazy(() => import("./pages/AccountPage"))
const OperatorPage = lazy(() => import("./pages/OperatorPage"))

const ROUTE_TITLES: Record<string, string> = {
    "/": "Vcartone — Move money like a message",
    "/pricing": "Card Plans & Crypto Pricing — Vcartone",
    "/login": "Sign In or Create Account — Vcartone",
    "/waitlist": "Sign In or Create Account — Vcartone",
    "/account": "My Account & Cards — Vcartone",
    "/ops": "Operator Console — Vcartone",
    "/about": "About Us — Vcartone",
    "/blog": "Blog & Product Updates — Vcartone",
    "/help": "Help Center — Vcartone",
    "/security": "Security & Compliance — Vcartone",
    "/contact": "Contact Support — Vcartone",
    "/terms": "Terms of Service — Vcartone",
    "/privacy": "Privacy Policy — Vcartone",
    "/refund": "Refund Policy — Vcartone",
}

function ScrollAndMetaManager() {
    const { pathname, hash } = useLocation()

    useEffect(() => {
        const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "")
        const canonicalPath = normalizedPath === "/waitlist" ? "/login" : normalizedPath
        const canonicalUrl = `https://vcartone.com${canonicalPath === "/" ? "/" : canonicalPath}`

        let pageTitle = ROUTE_TITLES[normalizedPath]
        if (!pageTitle && normalizedPath.startsWith("/blog/")) {
            const slug = normalizedPath.slice("/blog/".length)
            const article = ARTICLES.find((a) => a.slug === slug)
            if (article) {
                pageTitle = `${article.title} — Vcartone Blog`
            }
        }
        if (!pageTitle) {
            pageTitle = "Vcartone — Global Virtual & Physical Cards"
        }

        document.title = pageTitle

        const canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
        if (canonicalLink) {
            canonicalLink.href = canonicalUrl
        }
        const ogUrl = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null
        if (ogUrl) {
            ogUrl.content = canonicalUrl
        }
        const ogTitle = document.querySelector('meta[property="og:title"]') as HTMLMetaElement | null
        if (ogTitle) {
            ogTitle.content = pageTitle
        }

        const isPrivateRoute =
            normalizedPath.startsWith("/account") ||
            normalizedPath.startsWith("/ops") ||
            normalizedPath === "/login" ||
            normalizedPath === "/waitlist"

        let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null
        if (!robotsMeta) {
            robotsMeta = document.createElement("meta")
            robotsMeta.name = "robots"
            document.head.appendChild(robotsMeta)
        }
        robotsMeta.content = isPrivateRoute ? "noindex, nofollow" : "index, follow"

        if (hash && hash.length > 1) {
            try {
                const targetId = decodeURIComponent(hash.slice(1))
                const target = document.getElementById(targetId)
                if (target) {
                    target.scrollIntoView({ behavior: "smooth" })
                    return
                }
            } catch {
                // Ignore malformed URL hash fragments safely
            }
        }
        window.scrollTo({ top: 0, behavior: "auto" })
    }, [pathname, hash])

    return null
}

function RouteFallback() {
    return (
        <div
            style={{
                minHeight: "55dvh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#64748B",
                fontSize: 14,
                fontFamily: "var(--font-sans)",
            }}
        >
            Loading…
        </div>
    )
}

export default function App() {
    return (
        <BrowserRouter>
            <ScrollAndMetaManager />
            <Layout>
                <Suspense fallback={<RouteFallback />}>
                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/waitlist" element={<AuthPage />} />
                        <Route path="/login" element={<AuthPage />} />
                        <Route path="/account" element={<AccountPage />} />
                        <Route path="/ops" element={<OperatorPage />} />
                        <Route path="/pricing" element={<PricingPage />} />
                        <Route path="/about" element={<AboutPage />} />
                        <Route path="/blog" element={<BlogPage />} />
                        <Route path="/blog/:slug" element={<ArticlePage />} />
                        <Route path="/help" element={<HelpPage />} />
                        <Route path="/security" element={<SecurityPage />} />
                        <Route path="/contact" element={<ContactPage />} />
                        <Route path="/terms" element={<LegalPage docKey="terms" />} />
                        <Route path="/privacy" element={<LegalPage docKey="privacy" />} />
                        <Route path="/refund" element={<LegalPage docKey="refund" />} />
                        <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                </Suspense>
            </Layout>
        </BrowserRouter>
    )
}
