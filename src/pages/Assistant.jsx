import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { DAILY_LIMIT, MAX_INPUT_CHARS, formatReset, getQuota, sendMessage, timeUntil } from '../lib/assistant.js'
import '../assistant.css'

const SUGGESTIONS = [
  { icon: '💪', title: 'Protein check', q: 'How much protein does my diet plan provide?' },
  { icon: '🍳', title: 'Swap my breakfast', q: 'Suggest an alternative to my breakfast.' },
  { icon: '🧀', title: 'Instead of paneer', q: 'What can I eat instead of paneer?' },
  { icon: '🔥', title: 'My calorie target', q: 'Explain my daily calorie target.' },
  { icon: '🌱', title: 'Vegetarian ideas', q: 'Give me healthy vegetarian food options.' },
  { icon: '🥤', title: 'Hydration', q: 'How much water should I drink in a day?' },
]
const THINKING = ['Thinking…', 'Looking at your question…', 'Putting an answer together…', 'Almost there…']
const LOW_AT = 5

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
let nextId = 1
const makeMsg = (props) => ({ id: nextId++, at: Date.now(), ...props }) // outside the component: ids and timestamps are made in event handlers only
const timeLabel = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

// Minimal, safe rendering: "- " bullets and **bold**, everything else as text (React escapes it; no HTML injection).
function Rich({ text }) {
  const bold = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))
  const blocks = []
  let list = []
  const flush = () => { if (list.length) { blocks.push(<ul key={`u${blocks.length}`}>{list}</ul>); list = [] } }
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^\s*[-*•]\s+(.*)$/)
    if (m) list.push(<li key={i}>{bold(m[1])}</li>)
    else { flush(); if (line.trim()) blocks.push(<p key={`p${i}`}>{bold(line)}</p>) }
  })
  flush()
  return <>{blocks}</>
}

// Reveals a fresh answer progressively (about 2 seconds at most). Click "Skip" to show it all; reduced-motion users get it instantly.
function Typed({ text, onTick }) {
  const [n, setN] = useState(() => (prefersReducedMotion() ? text.length : 0))
  const total = text.length
  useEffect(() => {
    if (n >= total) return undefined
    const step = Math.max(2, Math.ceil(total / 80))
    const id = setInterval(() => setN((v) => Math.min(total, v + step)), 24)
    return () => clearInterval(id)
  }, [n >= total, total]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onTick?.() }, [n]) // eslint-disable-line react-hooks/exhaustive-deps
  let shown = text.slice(0, n)
  if ((shown.match(/\*\*/g) || []).length % 2) shown += '**' // keep half-typed bold from showing raw asterisks
  const typing = n < total
  return (
    <>
      <Rich text={shown} />
      {typing && <button type="button" className="chat-skip" onClick={() => setN(total)}>Skip animation</button>}
    </>
  )
}

function Thinking() {
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((v) => Math.min(v + 1, THINKING.length - 1)), 2400); return () => clearInterval(t) }, [])
  return (
    <div className="chat-row assistant" role="status" aria-label="Assistant is typing">
      <span className="chat-av bot" aria-hidden="true">🥗</span>
      <div className="chat-msg assistant typing">
        <span className="dots" aria-hidden="true"><span /><span /><span /></span>
        <span className="think-label" key={i}>{THINKING[i]}</span>
      </div>
    </div>
  )
}

// Number that counts up/down smoothly to its target.
function useCountTo(target) {
  const [v, setV] = useState(0)
  const cur = useRef(0)
  useEffect(() => {
    if (target == null) return undefined
    const from = cur.current
    const dur = prefersReducedMotion() ? 0 : 700
    const t0 = performance.now()
    let raf
    const tick = (t) => {
      const p = dur ? Math.min(1, (t - t0) / dur) : 1
      cur.current = Math.round(from + (target - from) * (1 - (1 - p) ** 3))
      setV(cur.current)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return v
}

function QuotaRing({ quota, remaining, now }) {
  const shown = useCountTo(remaining)
  const R = 34
  const C = 2 * Math.PI * R
  const frac = remaining == null ? 0 : Math.max(0, Math.min(1, remaining / DAILY_LIMIT))
  const state = remaining === 0 ? 'out' : remaining != null && remaining <= LOW_AT ? 'low' : 'ok'
  return (
    <div className={`quota-card ${state}`} role="status" aria-live="polite">
      <div className="ring" aria-hidden="true">
        <svg viewBox="0 0 80 80">
          <circle className="ring-track" cx="40" cy="40" r={R} />
          <circle className="ring-fill" cx="40" cy="40" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 40 40)" />
        </svg>
        <span className="ring-num">{remaining == null ? '–' : shown}</span>
      </div>
      <div className="quota-text">
        {quota ? (
          <>
            <strong>{remaining} of {DAILY_LIMIT}</strong> messages left today
            <span className="quota-sub">
              {remaining === 0 ? 'Limit reached. ' : remaining <= LOW_AT ? 'Running low. ' : ''}Resets at midnight IST ({formatReset(quota.reset_at)}) in {timeUntil(quota.reset_at, now)}
            </span>
          </>
        ) : (
          <>
            <strong>Daily messages</strong>
            <span className="quota-sub">Could not be loaded yet; the server still enforces {DAILY_LIMIT} per day.</span>
          </>
        )}
      </div>
    </div>
  )
}

export default function Assistant() {
  const { displayName, avatarUrl } = useAuth()
  const [messages, setMessages] = useState([]) // { id, role, content, at, type?, error?, fresh? }
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [quota, setQuota] = useState(null) // { used, remaining, reset_at }
  const [quotaFailed, setQuotaFailed] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const logRef = useRef(null)
  const inputRef = useRef(null)
  const lockRef = useRef(false) // blocks double-submits before React re-renders

  useEffect(() => {
    let cancelled = false
    getQuota().then((q) => { if (cancelled) return; if (q) setQuota(q); else setQuotaFailed(true) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])

  const scrollDown = (smooth = true) => { const el = logRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' }) }
  useEffect(() => { if (messages.length || sending) scrollDown(); else if (logRef.current) logRef.current.scrollTop = 0 }, [messages, sending])

  // Composer grows with its content (up to a limit).
  useEffect(() => { const el = inputRef.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 150)}px` } }, [input])

  // After midnight IST the stored quota is stale: refetch once the reset time passes.
  useEffect(() => {
    if (quota?.reset_at && now >= new Date(quota.reset_at).getTime()) getQuota().then((q) => q && setQuota(q))
  }, [now, quota?.reset_at])

  const remaining = quota ? quota.remaining : null
  const exhausted = remaining === 0
  const tooLong = input.length > MAX_INPUT_CHARS
  const canSend = !sending && !exhausted && input.trim().length > 0 && !tooLong
  const firstName = (displayName || '').split(' ')[0]

  async function submit(text, base = messages) {
    const msg = (text ?? input).trim()
    if (!msg || lockRef.current || exhausted || msg.length > MAX_INPUT_CHARS) return
    lockRef.current = true
    setSending(true)
    const history = base.filter((m) => !m.error)
    setMessages([...base, makeMsg({ role: 'user', content: msg })])
    setInput('')
    const res = await sendMessage(msg, history)
    if (res.quota) setQuota(res.quota)
    if (res.ok) {
      setMessages((m) => [...m, makeMsg({ role: 'assistant', content: res.answer, type: res.type, fresh: true })])
    } else {
      setMessages((m) => [...m, makeMsg({ role: 'assistant', content: res.message, error: true })])
      if (res.code === 'quota_exceeded' || res.code === 'rate_limited' || res.code === 'busy') getQuota().then((q) => q && setQuota(q))
    }
    lockRef.current = false
    setSending(false)
    inputRef.current?.focus({ preventScroll: true })
  }

  // Try the failed question again (a failed answer never uses up a message, so this is safe).
  function retry(index) {
    const question = messages[index - 1]
    if (!question || question.role !== 'user') return
    submit(question.content, messages.slice(0, index - 1))
  }

  async function copy(m) {
    try { await navigator.clipboard.writeText(m.content); setCopiedId(m.id); setTimeout(() => setCopiedId((c) => (c === m.id ? null : c)), 1800) } catch { /* clipboard blocked: nothing to do */ }
  }

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (canSend) submit() } }
  const newChat = () => { if (!sending) { setMessages([]); setInput('') } } // clears the conversation only; the daily quota is unaffected
  const status = sending ? 'Replying…' : exhausted ? 'Daily limit reached' : 'Ready to help'
  const statusClass = sending ? 'busy' : exhausted ? 'out' : 'ready'
  const lastIndex = messages.length - 1

  return (
    <section className="chat-page">
      <div className="container chat-wrap">
        <header className="chat-hero">
          <div className="hero-main">
            <span className="hero-orb" aria-hidden="true"><i /><b>🥗</b></span>
            <div>
              <p className="hero-kicker">FITGEN</p>
              <h1>AI Nutrition Assistant</h1>
              <p className="hero-sub">Ask about food, meals and healthy eating. Answers are general information, not medical advice.</p>
            </div>
          </div>
          <QuotaRing quota={quota} remaining={remaining} now={now} />
        </header>
        {quotaFailed && <div className="chat-note" role="status">Could not load your remaining messages. You can still try sending; the server enforces the limit ({DAILY_LIMIT} per day).</div>}

        <div className="chat-box">
          <div className="chat-bar">
            <span className="chat-bar-id">
              <span className="chat-av bot sm" aria-hidden="true">🥗</span>
              <span>
                <strong>FITGEN Assistant</strong>
                <span className={`chat-status ${statusClass}`}><i aria-hidden="true" />{status}</span>
              </span>
            </span>
            <button type="button" className="btn btn-outline btn-sm" onClick={newChat} disabled={sending || messages.length === 0}>↺ New chat</button>
          </div>

          <div className="chat-log" ref={logRef} aria-live="polite">
            {messages.length === 0 && (
              <div className="chat-empty">
                <h2>Hi{firstName ? `, ${firstName}` : ''}! What would you like to know?</h2>
                <p>I use your saved profile and latest diet plan to personalise answers, and label every reply <span className="chat-badge personalised">Personalised</span> or <span className="chat-badge general">General</span>. No plan yet? <Link to="/generate">Generate one</Link> for better answers.</p>
                <div className="chat-suggest">
                  {SUGGESTIONS.map((s, i) => (
                    <button type="button" key={s.q} className="suggest-card" style={{ '--i': i }} disabled={sending || exhausted} onClick={() => submit(s.q)}>
                      <span className="suggest-icon" aria-hidden="true">{s.icon}</span>
                      <span><strong>{s.title}</strong><em>{s.q}</em></span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={m.id} className={`chat-row ${m.role}`}>
                {m.role === 'assistant'
                  ? <span className={`chat-av bot${m.error ? ' err' : ''}`} aria-hidden="true">{m.error ? '⚠️' : '🥗'}</span>
                  : <span className="chat-av user" aria-hidden="true"><Avatar url={avatarUrl} name={displayName} size={34} /></span>}
                <div className={`chat-msg ${m.role}${m.error ? ' error' : ''}`}>
                  {m.role === 'assistant' && !m.error && (
                    <span className={`chat-badge ${m.type}`}>{m.type === 'personalised' ? '✨ Personalised guidance' : 'General nutrition info'}</span>
                  )}
                  {m.role === 'user' ? <p>{m.content}</p> : m.fresh ? <Typed text={m.content} onTick={() => scrollDown(false)} /> : <Rich text={m.content} />}
                  <div className="chat-meta">
                    <time>{timeLabel(m.at)}</time>
                    {m.role === 'assistant' && !m.error && (
                      <button type="button" className="chat-act" onClick={() => copy(m)}>{copiedId === m.id ? '✓ Copied' : '⧉ Copy'}</button>
                    )}
                    {m.error && i === lastIndex && !sending && !exhausted && (
                      <button type="button" className="chat-act retry" onClick={() => retry(i)}>↻ Try again</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {sending && <Thinking />}
          </div>

          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); if (canSend) submit() }}>
            <div className={`composer${tooLong ? ' over' : ''}${exhausted ? ' off' : ''}`}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKey}
                rows={1}
                placeholder={exhausted ? 'You have used all of today’s messages.' : 'Ask a nutrition question…'}
                disabled={exhausted}
                aria-label="Your message"
              />
              <button type="submit" className={`send${sending ? ' busy' : ''}`} disabled={!canSend} aria-label={sending ? 'Sending' : 'Send message'}>
                {sending
                  ? <span className="spin" aria-hidden="true" />
                  : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.6 2-12.6 2z" fill="currentColor" /></svg>}
              </button>
            </div>
            <div className="chat-form-row">
              <span className="chat-hint">Enter to send · Shift+Enter for a new line</span>
              <span className={`chat-count${tooLong ? ' over' : input.length > MAX_INPUT_CHARS * 0.9 ? ' near' : ''}`}>{input.length}/{MAX_INPUT_CHARS}</span>
            </div>
          </form>
        </div>

        <p className="chat-disclaimer">
          <strong>Not medical advice.</strong> FITGEN&apos;s assistant does not diagnose conditions or recommend medicines or supplements.
          For medical conditions, pregnancy, eating disorders or symptoms, speak to a qualified doctor or registered dietitian. AI can make mistakes: check allergens yourself.
        </p>
      </div>
    </section>
  )
}
