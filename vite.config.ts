import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "path"

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            framer: path.resolve(__dirname, "src/shims/framer.ts"),
        },
    },
    server: {
        port: 5173,
        open: true,
    },
})
