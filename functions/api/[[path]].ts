import { errorResponse } from "./_lib/http"

export const onRequest = async (): Promise<Response> => {
    return errorResponse("API endpoint not found.", 404, "not_found")
}
