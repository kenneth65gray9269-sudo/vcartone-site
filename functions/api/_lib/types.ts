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
    created_at: string
    updated_at: string
}

export interface PublicUser {
    id: string
    name: string
    email: string
    emailVerified: boolean
    status: "active" | "suspended"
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

export type AppContext = EventContext<Env, string, unknown>
