import VcartoneDashboard from "../components/vcartone/VcartoneDashboard"

export default function AccountPage() {
    return (
        <section
            style={{
                background: "#F6F8FC",
                minHeight: "calc(100vh - 76px)",
                paddingTop: 88,
            }}
        >
            <VcartoneDashboard />
        </section>
    )
}
