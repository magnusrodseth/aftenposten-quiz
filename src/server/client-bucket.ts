/**
 * The unit the login throttle counts per. One IPv6 host usually controls a
 * whole /64, so addresses in it share a bucket.
 */
export function clientBucket(header: string): string {
  const ip = header.split(",")[0].trim().toLowerCase()
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip)
  if (mapped) return mapped[1]
  if (!ip.includes(":")) return ip
  const [head, tail = ""] = ip.split("::")
  const left = head ? head.split(":") : []
  const right = ip.includes("::") && tail ? tail.split(":") : []
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right]
  const prefix = groups.slice(0, 4).map((g) => (parseInt(g, 16) || 0).toString(16))
  return `${prefix.join(":")}::/64`
}
