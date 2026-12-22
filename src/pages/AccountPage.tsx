import VcartoneDashboard from "../components/vcartone/VcartoneDashboard"

export default function AccountPage() {
    return (
        <section
            className="vc-section-dark vc-grid-bg"
            style={{ paddingTop: 112, paddingBottom: 72, minHeight: "calc(100vh - 180px)" }}
        >
            <div className="vc-container" style={{ maxWidth: 1180 }}>
                <VcartoneDashboard />
            </div>
        </section>
    )
}
