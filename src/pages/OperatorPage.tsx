import VcartoneOperator from "../components/vcartone/VcartoneOperator"

export default function OperatorPage() {
    return (
        <section
            style={{
                background: "#F6F8FC",
                minHeight: "calc(100dvh - 80px)",
                width: "100%",
            }}
        >
            <VcartoneOperator />
        </section>
    )
}
