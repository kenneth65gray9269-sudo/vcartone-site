export interface Env {
    DB: D1Database
    RESEND_API_KEY?: string
    EMAIL_FROM?: string
    CONTACT_NOTIFY_TO?: string
    APP_ORIGIN?: string
    BASIS_THEORY_PRIVATE_KEY?: string
    BASIS_THEORY_PUBLIC_KEY?: string
    VITE_BASIS_THEORY_PUBLIC_KEY?: string
    BASIS_THEORY_MANAGEMENT_KEY?: string
}

export type CardModelType = "virtual" | "physical" | "metal" | "vip" | "gift_onetime"

export interface UserRow {
    id: string
    name: string
    email: string
    password_hash: string
    password_salt: string
    email_verified: number
    status: "active" | "suspended"
    role?: "user" | "admin"
    kyc_tier: number
    kyc_status: "unverified" | "pending" | "approved" | "rejected" | "verified"
    email_orders_opt_in: number
    email_security_opt_in: number
    email_marketing_opt_in: number
    created_at: string
    updated_at: string
}

export interface PublicUser {
    id: string
    name: string
    email: string
    emailVerified: boolean
    status: "active" | "suspended"
    role: "user" | "admin"
    kycTier: number
    kycStatus: "unverified" | "pending" | "approved" | "rejected" | "verified"
    emailOrdersOptIn: boolean
    emailSecurityOptIn: boolean
    emailMarketingOptIn: boolean
    createdAt: string
}

export interface OrderRow {
    id: string
    user_id: string
    plan_id?: string | null
    plan: string
    network: string
    amount_usd: number
    issuance_fee_usd?: number | null
    initial_load_usd?: number | null
    topup_fee_usd?: number | null
    wallet_address: string
    tx_hash: string | null
    tx_link?: string | null
    status: "awaiting_payment" | "pending_review" | "fulfilled" | "cancelled"
    notes: string | null
    shipping_name?: string | null
    shipping_address?: string | null
    shipping_city?: string | null
    shipping_postal_code?: string | null
    shipping_country?: string | null
    shipping_phone?: string | null
    created_at: string
    updated_at: string
}

export interface PublicOrder {
    id: string
    planId: string | null
    plan: string
    network: string
    amountUsd: number
    issuanceFeeUsd: number | null
    initialLoadUsd: number | null
    topupFeeUsd: number | null
    walletAddress: string
    txHash: string | null
    txLink: string | null
    status: "awaiting_payment" | "pending_review" | "fulfilled" | "cancelled"
    notes: string | null
    shippingName: string | null
    shippingAddress: string | null
    shippingCity: string | null
    shippingPostalCode: string | null
    shippingCountry: string | null
    shippingPhone: string | null
    createdAt: string
    updatedAt: string
}

export interface KycRequestRow {
    id: string
    user_id: string
    full_name: string
    country: string
    doc_type: string
    note: string | null
    status: "pending" | "approved" | "rejected"
    reviewed_at: string | null
    created_at: string
    updated_at: string
}

export interface TransactionRow {
    id: string
    user_id: string
    order_id: string | null
    topup_id?: string | null
    card_id?: string | null
    type: "card_order" | "card_spend" | "deposit" | "refund" | "fee"
    amount_usd: number
    currency: string
    network: string | null
    tx_hash: string | null
    status: "pending" | "completed" | "failed" | "refunded"
    description: string
    created_at: string
}

export interface CardRow {
    id: string
    user_id: string
    order_id: string | null
    plan_id?: string | null
    card_model?: string | null
    is_reloadable?: number | null
    topup_fee_pct?: number | null
    label: string
    brand: "Visa" | "Mastercard"
    bin_first6?: string | null
    last4: string
    cardholder_name?: string | null
    billing_address?: string | null
    billing_city?: string | null
    billing_state?: string | null
    billing_zip?: string | null
    billing_country?: string | null
    issuer_notes?: string | null
    secure_reveal_url?: string | null
    bt_token_id?: string | null
    exp_month: number
    exp_year: number
    currency: string
    status: "active" | "frozen" | "expired" | "pending"
    balance_usd?: number
    spending_limit_usd: number
    created_at: string
    updated_at: string
}

export interface PublicCard {
    id: string
    orderId: string | null
    planId: string | null
    cardModel: CardModelType
    isReloadable: boolean
    topupFeePct: number
    label: string
    brand: "Visa" | "Mastercard"
    binFirst6: string | null
    last4: string
    cardholderName: string | null
    billingAddress: string | null
    billingCity: string | null
    billingState: string | null
    billingZip: string | null
    billingCountry: string | null
    issuerNotes: string | null
    secureRevealUrl: string | null
    btTokenId: string | null
    expMonth: number
    expYear: number
    currency: string
    status: "active" | "frozen" | "expired" | "pending"
    balanceUsd: number
    spendingLimitUsd: number
    createdAt: string
    updatedAt: string
}

export interface TopupRequestRow {
    id: string
    user_id: string
    card_id: string
    network: string
    requested_amount_usd: number
    fee_pct?: number | null
    fee_usd?: number | null
    total_due_usd?: number | null
    verified_amount_usd: number | null
    tx_hash: string | null
    tx_link: string | null
    status: "pending_review" | "approved" | "rejected"
    operator_note: string | null
    reviewed_by: string | null
    reviewed_at: string | null
    created_at: string
    updated_at: string
}

export interface TicketRow {
    id: string
    user_id: string
    subject: string
    category: string
    order_id: string | null
    message: string
    status: "open" | "in_progress" | "resolved" | "closed"
    created_at: string
    updated_at: string
}

export interface TicketMessageRow {
    id: string
    ticket_id: string
    sender_role: "user" | "admin"
    sender_name: string
    message: string
    created_at: string
}

export interface AuditLogRow {
    id: string
    actor_user_id: string | null
    actor_email: string | null
    action: string
    target_type: string
    target_id: string | null
    details_json: string | null
    ip_address: string | null
    created_at: string
}

export type AppContext = EventContext<Env, string, unknown>
