'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'

/** However long the letter is, it finishes typing in about this time. */
const MAX_TYPING_MS = 4000

interface GhostLetterBlockProps {
  text: string
  /** ms per character for short letters — default 22 */
  speed?: number
  /** Author attribution */
  author?: string | null
}

export default function GhostLetterBlock({
  text,
  speed = 22,
  author,
}: GhostLetterBlockProps) {
  const [displayed, setDisplayed] = useState('')
  const [done, setDone] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const indexRef = useRef(0)

  // Trigger as soon as any part of the block enters the viewport
  const reduceMotion = useReducedMotion()
  const inView = useInView(ref, { once: true, margin: '0px' })

  useEffect(() => {
    if (!inView) return

    // Clear any lingering timer (handles React Strict Mode double-fire)
    if (timerRef.current) clearInterval(timerRef.current)
    if (reduceMotion) {
      setDisplayed(text)
      setDone(true)
      return
    }
    indexRef.current = 0
    setDisplayed('')
    setDone(false)

    const step = Math.max(1, Math.ceil((text.length * speed) / MAX_TYPING_MS))
    timerRef.current = setInterval(() => {
      indexRef.current += step
      if (indexRef.current >= text.length) {
        setDisplayed(text)
        clearInterval(timerRef.current!)
        timerRef.current = null
        setDone(true)
        return
      }
      setDisplayed(text.slice(0, indexRef.current))
    }, speed)

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [inView, text, speed, reduceMotion])

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 16 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="ghost-letter-block"
    >
      {/* Candlelight corner glow */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 w-32 h-32 pointer-events-none ghost-letter-glow"
      />

      {/* Label */}
      <p className="ghost-letter-label">
        <span className="inline-block w-3 h-3 rounded-full border border-bureau-gold/40" />
        Ghost Letter
      </p>

      {/* Typewriter text */}
      {/* The untyped rest is there but invisible, so the page doesn't move */}
      <p className="ghost-letter-text">
        <span className="sr-only">{text}</span>
        <span aria-hidden="true">
          {displayed}
          {!done && <span className="ghost-letter-cursor -mr-1" />}
          <span className="invisible">{text.slice(displayed.length)}</span>
        </span>
      </p>

      {/* Attribution — fades in once typing completes */}
      {author && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: done ? 1 : 0 }}
          transition={{ delay: done ? 0.3 : 0 }}
          className="font-sans text-xs mt-5 pt-4 text-bureau-dim border-t border-bureau-gold/15"
        >
          — {author}
        </motion.p>
      )}
    </motion.div>
  )
}
