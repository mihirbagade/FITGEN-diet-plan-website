import { useEffect, useRef } from 'react'

// Accessible modal built on the native <dialog> element (focus trap, Esc to close, backdrop).
// Every modal in the app should use this component so users always get the same ways to go one step back:
//   - the "← Back" button at the top, the Cancel button, Esc, and
//   - the browser's Back button (it closes the modal instead of leaving the page).
export default function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', danger = false, busy = false, error = '', onConfirm, onCancel }) {
  const ref = useRef(null)
  const busyRef = useRef(busy)
  const cancelRef = useRef(onCancel)
  useEffect(() => { busyRef.current = busy; cancelRef.current = onCancel })

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  // Browser Back closes the modal: opening adds one history entry; going back removes it (and closes the modal).
  useEffect(() => {
    if (!open) return undefined
    window.history.pushState({ ...window.history.state, fitgenDialog: true }, '')
    let closedByBrowser = false
    const onPop = () => {
      if (busyRef.current) { // don't abandon a running action: put the entry back and stay
        window.history.pushState({ ...window.history.state, fitgenDialog: true }, '')
        return
      }
      closedByBrowser = true
      cancelRef.current()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      // Closed with a button/Esc: remove the extra entry we added, unless the page has since navigated elsewhere.
      if (!closedByBrowser && window.history.state?.fitgenDialog) window.history.back()
    }
  }, [open])

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); if (!busy) onCancel() }}>
      <button type="button" className="dialog-back" onClick={onCancel} disabled={busy} aria-label="Go back">← Back</button>
      <h2 id="dialog-title">{title}</h2>
      <div className="dialog-body">{children}</div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="dialog-actions">
        <button className="btn btn-outline btn-sm" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={`btn btn-sm ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </dialog>
  )
}
