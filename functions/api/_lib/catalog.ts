export interface CatalogPlan {
    id: string
    name: string
    issuanceFeeUsd: number
    topUpFeePct: number
}

export interface CatalogNetwork {
    id: string
    label: string
    walletAddress: string
}

export const CATALOG_PLANS: Record<string, CatalogPlan> = {
    virtual_basic: { id: "virtual_basic", name: "Virtual Basic", issuanceFeeUsd: 15, topUpFeePct: 5 },
    virtual_ai_ads: { id: "virtual_ai_ads", name: "Virtual AI & Ads", issuanceFeeUsd: 25, topUpFeePct: 3.5 },
    virtual_travel_pro: { id: "virtual_travel_pro", name: "Virtual Travel Pro", issuanceFeeUsd: 49, topUpFeePct: 2 },
    vcartone_plus: { id: "vcartone_plus", name: "Vcartone Plus (Virtual + Wallet)", issuanceFeeUsd: 99, topUpFeePct: 1 },
    physical_standard: { id: "physical_standard", name: "Physical Standard Card", issuanceFeeUsd: 129, topUpFeePct: 2 },
    physical_metal: { id: "physical_metal", name: "Physical Titanium / Metal", issuanceFeeUsd: 299, topUpFeePct: 0.5 },
    corporate_business: { id: "corporate_business", name: "Corporate Business Expense", issuanceFeeUsd: 499, topUpFeePct: 0 },
    black_elite_vip: { id: "black_elite_vip", name: "Black Elite / Private VIP", issuanceFeeUsd: 1200, topUpFeePct: 0 },
}

export const CATALOG_NETWORKS: Record<string, CatalogNetwork> = {
    usdt_trc20: { id: "usdt_trc20", label: "USDT (Tron TRC-20)", walletAddress: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB" },
    trx: { id: "trx", label: "TRX (Tron)", walletAddress: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB" },
    sol: { id: "sol", label: "SOL (Solana)", walletAddress: "E5QTCyEaqakYkWQNmn2BFpgJL9rvkCCV11XdZVm9GEp8" },
    eth_erc20: { id: "eth_erc20", label: "ETH (Ethereum ERC-20)", walletAddress: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12" },
    bnb_bep20: { id: "bnb_bep20", label: "BNB (BSC BEP-20)", walletAddress: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12" },
    btc: { id: "btc", label: "BTC (Bitcoin Native SegWit)", walletAddress: "bc1qfca0la8737zka20vhtf29fcfjd6ud8ws0xhcyn" },
    ada: { id: "ada", label: "ADA (Cardano)", walletAddress: "addr1q9qgavfrscrwmhhdeg3gwnqvdu008wpnum6t8ymdg8n3x8rl346hatyh3qkgwf5assdk908gkyfksaprwdg549w9lejqevc353" },
}
