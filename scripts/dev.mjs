import { spawn } from "node:child_process"
import { existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from "node:fs"

const dir = new URL("../.local/", import.meta.url)
mkdirSync(dir, { recursive: true })
const pidFile = new URL("dev.pid", dir)
const port = process.env.PORT || "3000"
let pid = existsSync(pidFile) ? Number(readFileSync(pidFile, "utf8")) : 0
try {
  if (pid) process.kill(pid, 0)
} catch {
  pid = 0
}
const action = process.argv[2]
if (action === "stop") {
  if (pid) {
    process.kill(-pid, "SIGTERM")
    unlinkSync(pidFile)
  }
  console.log("Dev server stopped.")
} else if (action === "status" || pid) {
  console.log(pid ? `Dev server running (PID ${pid}) at http://localhost:${port}` : "Dev server stopped.")
} else {
  const log = openSync(new URL("dev.log", dir), "a")
  const child = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "dev", "--port", port, "--strictPort", "--host", "0.0.0.0"],
    { detached: true, stdio: ["ignore", log, log] },
  )
  writeFileSync(pidFile, String(child.pid))
  child.unref()
  console.log(`Dev server starting at http://localhost:${port}. Log: .local/dev.log`)
}
