export interface User {
  sub: string
  name?: string
  email?: string
  picture?: string
}

export interface Env {
  ASSETS: Fetcher
  // Bound on deploy. Optional so the app can explain what is missing instead
  // of crashing.
  DB?: D1Database
  FILES?: R2Bucket
  // Study assistant. Uses ModelArk when ARK_API_KEY and ARK_MODEL are set, or
  // AI_BASE_URL/AI_MODEL/AI_API_KEY when AI_BASE_URL is set; otherwise it uses
  // the built-in keyless provider chain.
  ARK_API_KEY?: string
  ARK_MODEL?: string
  ARK_BASE_URL?: string
  AI_BASE_URL?: string
  AI_API_KEY?: string
  AI_MODEL?: string
}

export type Variables = {
  user: User
  db: D1Database
}

export type AppContext = { Bindings: Env; Variables: Variables }
