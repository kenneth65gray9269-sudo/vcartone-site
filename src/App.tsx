import { useEffect } from "react"
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom"
import Layout from "./components/Layout"
import HomePage from "./pages/HomePage"
import AuthPage from "./pages/AuthPage"
import AccountPage from "./pages/AccountPage"
import OperatorPage from "./pages/OperatorPage"
import PricingPage from "./pages/PricingPage"
import AboutPage from "./pages/AboutPage"
import BlogPage from "./pages/BlogPage"
import ArticlePage from "./pages/ArticlePage"
import HelpPage from "./pages/HelpPage"
import SecurityPage from "./pages/SecurityPage"
import ContactPage from "./pages/ContactPage"
import LegalPage from "./pages/LegalPage"
import NotFoundPage from "./pages/NotFoundPage"

function ScrollManager() {
    const { pathname, hash } = useLocation()

    useEffect(() => {
        if (hash) {
            const target = document.querySelector(hash)
            if (target) {
                target.scrollIntoView({ behavior: "smooth" })
                return
            }
        }
        window.scrollTo({ top: 0, behavior: "auto" })
    }, [pathname, hash])

    return null
}

export default function App() {
    return (
        <BrowserRouter>
            <ScrollManager />
            <Layout>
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
            </Layout>
        </BrowserRouter>
    )
}
