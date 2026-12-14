import { useEffect, useRef, useState } from 'react'

// Finger / mouse / stylus signature box for the public waiver page.
//
// Draws on a <canvas> with Pointer Events (one code path for touch, mouse and
// pen). touch-action: none (in CSS) stops the page scrolling while signing.
// Calls onChange(pngDataUrl) after each stroke, or onChange(null) when cleared.
// The PNG has a transparent background; the server embeds it in the PDF.
//
// onChange must be stable (wrap it in useCallback) -- the sizing effect depends on it.

const MIN_POINTS = 12   // a tap or tiny scribble isn't a signature

export default function SignaturePad({ onChange, disabled = false, invalid = false, describedBy }) {
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)
  const points = useRef(0)
  const [hasInk, setHasInk] = useState(false)

  // Match the canvas's pixel size to its on-screen size (sharp on retina
  // screens). Resizing a canvas wipes it, so after the first sizing we only
  // redo it when the WIDTH changes (phone rotated) -- not when the iOS
  // address bar slides in and out, which changes only the height.
  useEffect(() => {
    const canvas = canvasRef.current
    const size = () => {
      const rect = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(rect.width * ratio)
      canvas.height = Math.round(rect.height * ratio)
      const ctx = canvas.getContext('2d')
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.lineWidth = 2.5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#1a2233'
      ctx.fillStyle = '#1a2233'
      points.current = 0
      return rect.width
    }
    let width = size()
    const onResize = () => {
      if (Math.abs(canvas.getBoundingClientRect().width - width) < 1) return
      width = size()
      setHasInk(false)
      onChange(null)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [onChange])

  const pos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function handleDown(e) {
    if (disabled) return
    e.preventDefault()
    canvasRef.current.setPointerCapture(e.pointerId)
    drawing.current = true
    const p = pos(e)
    last.current = p
    const ctx = canvasRef.current.getContext('2d')
    ctx.beginPath()
    ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2)
    ctx.fill()
    points.current += 1
  }

  function handleMove(e) {
    if (!drawing.current) return
    e.preventDefault()
    const ctx = canvasRef.current.getContext('2d')
    // Coalesced events give the in-between points on fast strokes (smoother lines).
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]
    for (const ev of events) {
      const p = pos(ev)
      ctx.beginPath()
      ctx.moveTo(last.current.x, last.current.y)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
      last.current = p
      points.current += 1
    }
  }

  function handleUp() {
    if (!drawing.current) return
    drawing.current = false
    if (points.current >= MIN_POINTS) {
      setHasInk(true)
      onChange(canvasRef.current.toDataURL('image/png'))
    }
  }

  function clear() {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
    points.current = 0
    setHasInk(false)
    onChange(null)
  }

  return (
    <div className={`signature-pad ${invalid ? 'signature-pad--invalid' : ''}`}>
      <canvas
        ref={canvasRef}
        className="signature-canvas"
        role="img"
        aria-label="Signature area. Draw your signature with your finger or mouse."
        aria-describedby={describedBy}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onPointerLeave={handleUp}
      />
      <div className="signature-pad-footer">
        <span className="text-muted">{hasInk ? 'Signed' : 'Sign above with your finger'}</span>
        <button type="button" className="btn-link" onClick={clear} disabled={disabled || !hasInk}>
          Clear
        </button>
      </div>
    </div>
  )
}
