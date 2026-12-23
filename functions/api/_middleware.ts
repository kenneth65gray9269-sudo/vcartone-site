import { ensureSchema } from "./_lib/db"
import { errorResponse, isOriginAllowed } from "./_lib/http"
import type { AppContext } from "./_lib/types"

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])

export const onRequest = async (context: AppContext): Promise<Response> => {
    const { request, env, next } = context
    if (MUTATING_METHODS.has(request.method.toUpperCase()) && !isOriginAllowed(request, env)) {
        return errorResponse("Cross-origin request blocked.", 403, "forbidden_origin")
    }
    await ensureSchema(env.DB)
    return next()
}
