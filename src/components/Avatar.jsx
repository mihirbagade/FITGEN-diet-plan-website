import { useState } from 'react'

// Circular avatar with an initial-letter fallback when there is no (or a broken) photo.
export default function Avatar({ url, name, size = 36 }) {
  const [broken, setBroken] = useState(false)
  const initial = (name || '?').trim().charAt(0).toUpperCase()
  const style = { width: size, height: size, fontSize: size * 0.42 }
  if (url && !broken) {
    return <img className="avatar" style={style} src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  }
  return <span className="avatar avatar-fallback" style={style} aria-hidden="true">{initial}</span>
}
