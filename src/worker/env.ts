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
  // Study assistant (BytePlus ModelArk chat completions, OpenAI-compatible).
  ARK_API_KEY?: string
  ARK_MODEL?: string
  ARK_BASE_URL?: string
}

export type Variables = {
  user: User
  db: D1Database
}

export type AppContext = { Bindings: Env; Variables: Variables }
