import { SignJWT, jwtVerify } from "jose"
import {
  deleteCookie,
  getCookie,
  setCookie,
  setResponseStatus,
} from "@tanstack/react-start/server"

const PRODUCTION = process.env.NODE_ENV === "production"
// __Host- pins the cookie to this exact host, over HTTPS, with path=/.
const COOKIE = PRODUCTION ? "__Host-aftenposten-quiz" : "aftenposten-quiz"
const ISSUER = "aftenposten-quiz"
const AUDIENCE = "aftenposten-quiz-owner"
const MAX_AGE = 30 * 24 * 3600
const REFRESH_AFTER = 24 * 3600

const cookieOptions = {
  httpOnly: true,
  secure: PRODUCTION,
  sameSite: "lax",
  path: "/",
} as const

function secret() {
  const value = process.env.SESSION_SECRET
  if (!value || value.length < 32)
    throw new Error("SESSION_SECRET must contain at least 32 characters.")
  return new TextEncoder().encode(value)
}

async function readSession() {
  const token = getCookie(COOKIE)
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    })
    return payload.owner === true ? payload : null
  } catch {
    return null
  }
}

export async function isOwner() {
  return (await readSession()) !== null
}

/** A daily-use PWA should not log out every month, so a session older than a day is renewed. */
export async function isOwnerAndRefresh() {
  const session = await readSession()
  if (!session) return false
  const age = Math.floor(Date.now() / 1000) - (session.iat ?? 0)
  if (age > REFRESH_AFTER) await createSession()
  return true
}

export async function requireOwner() {
  if (!(await isOwner())) {
    setResponseStatus(401)
    throw new Error("Unauthorized")
  }
}

export async function createSession() {
  const token = await new SignJWT({ owner: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret())
  setCookie(COOKIE, token, { ...cookieOptions, maxAge: MAX_AGE })
}

export function destroySession() {
  deleteCookie(COOKIE, cookieOptions)
}
