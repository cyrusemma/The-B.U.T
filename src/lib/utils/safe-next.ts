/** Returns `next` only if it is a same-site path, so it can't redirect off-site. */
export function safeNext(next: string | null | undefined, fallback = '/dashboard') {
  return next && /^\/(?![/\\])/.test(next) ? next : fallback
}
