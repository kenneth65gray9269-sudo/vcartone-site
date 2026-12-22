import VcartoneAuth from "../components/vcartone/VcartoneAuth"

export default function AuthPage() {
    return (
        <section
            className="vc-section-dark vc-grid-bg"
            style={{ paddingTop: 120, paddingBottom: 80, minHeight: "calc(100vh - 180px)" }}
        >
            <div className="vc-container" style={{ maxWidth: 960 }}>
                <VcartoneAuth />
            </div>
        </section>
    )
}
