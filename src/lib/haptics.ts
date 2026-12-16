/**
 * Best-effort tick feedback. Android Chrome has navigator.vibrate. iOS Safari has no
 * vibration API, but since iOS 18 toggling an <input type="checkbox" switch> plays the
 * system selection haptic, and clicking its label toggles it.
 */
export function haptic() {
  if (typeof window === "undefined") return
  if (typeof navigator.vibrate === "function") {
    navigator.vibrate(6)
    return
  }
  try {
    const label = document.createElement("label")
    label.ariaHidden = "true"
    label.style.display = "none"
    const input = document.createElement("input")
    input.type = "checkbox"
    input.setAttribute("switch", "")
    label.appendChild(input)
    document.head.appendChild(label)
    label.click()
    document.head.removeChild(label)
  } catch {
    // Haptics are decoration; never let them break input.
  }
}
