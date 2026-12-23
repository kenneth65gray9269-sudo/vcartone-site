import VcartoneDashboard from "../components/vcartone/VcartoneDashboard"

export default function AccountPage() {
    return (
        <section
            style={{
                background: "#F6F8FC",
                minHeight: "calc(100dvh - 80px)",
                width: "100%",
            }}
        >
            <VcartoneDashboard />
        </section>
    )
}
