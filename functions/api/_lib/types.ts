export interface Env {
    DB: D1Database
    RESEND_API_KEY?: string
    EMAIL_FROM?: string
    CONTACT_NOTIFY_TO?: string
    APP_ORIGIN?: string
}

export interface UserRow {
    id: string
    name: string
    email: string
    password_hash: string
    password_salt: string
    email_verified: number
    status: "active" | "suspended"
    kyc_tier: number
    kyc_status: "unverified" | "pending" | "approved" | "rejected"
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
    kycTier: number
    kycStatus: "unverified" | "pending" | "approved" | "rejected"
    emailOrdersOptIn: boolean
    emailSecurityOptIn: boolean
    emailMarketingOptIn: boolean
    createdAt: string
}

export interface OrderRow {
    id: string
    user_id: string
    plan: string
    network: string
    amount_usd: number
    wallet_address: string
    tx_hash: string | null
    status: "awaiting_payment" | "pending_review" | "fulfilled" | "cancelled"
    notes: string | null
    created_at: string
    updated_at: string
}

export interface PublicOrder {
    id: string
    plan: string
    network: string
    amountUsd: number
    walletAddress: string
    txHash: string | null
    status: "awaiting_payment" | "pending_review" | "fulfilled" | "cancelled"
    notes: string | null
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
    type: "card_order" | "deposit" | "refund" | "fee"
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
    label: string
    brand: "Visa" | "Mastercard"
    last4: string
    exp_month: number
    exp_year: number
    currency: string
    status: "active" | "frozen" | "expired" | "pending"
    spending_limit_usd: number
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

export type AppContext = EventContext<Env, string, unknown>
