// Minimal Framer runtime shim so verbatim Framer Code Components run natively in Vite + React.
import type { ComponentType } from "react"

export const ControlType = {
    Boolean: "boolean",
    Color: "color",
    Enum: "enum",
    File: "file",
    Font: "font",
    Image: "image",
    Link: "link",
    Number: "number",
    Object: "object",
    Array: "array",
    String: "string",
    Transition: "transition",
    EventHandler: "eventhandler",
    ComponentInstance: "componentinstance",
    ResponsiveImage: "responsiveimage",
} as const

export function addPropertyControls<T extends ComponentType<any>>(
    _component: T,
    _controls: Record<string, unknown>
): void {
    // No-op outside Framer canvas
}

export default {
    ControlType,
    addPropertyControls,
}
