import VcartoneOperator from "../components/vcartone/VcartoneOperator"

export default function OperatorPage() {
    return (
        <section
            style={{
                background: "#F6F8FC",
                minHeight: "calc(100vh - 76px)",
                paddingTop: 88,
            }}
        >
            <VcartoneOperator />
        </section>
    )
}
