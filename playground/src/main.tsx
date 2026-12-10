// The base style and the order of the CSS layers: first
import "./base.css"
// The font of the design system (Inter), as the apps load it
import "@wandelbots/fonts/css"
// The variables of the design system and the CSS of HUI's parts
import "@wandelbots/hui/styles.css"
// The classes of the library (from src/) and of the playground
import "./playground.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"

const root = document.getElementById("root")
if (!root) throw new Error("The element #root is missing")

// StrictMode mounts each part twice in development: a part that leaves a
// connection open shows up
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
