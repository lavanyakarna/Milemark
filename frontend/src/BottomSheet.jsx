import { useEffect, useId, useRef, useState } from 'react'

import './styles/sheet.css'


const SWIPE_DISTANCE = 70


// Slide-up panel on phones (half height or full height), left drawer on laptops.
// The map stays visible and usable around it.
function BottomSheet({ open, snap, title, onClose, onSnapChange, children }) {
  const titleId = useId()
  const titleRef = useRef(null)
  const dragRef = useRef(null)

  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const previous = document.activeElement
    titleRef.current?.focus({ preventScroll: true })

    return () => {
      if (
        previous instanceof HTMLElement
        && document.contains(previous)
      ) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [open])

  function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    dragRef.current = { startY: event.clientY, moved: false }

    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Dragging still works without pointer capture.
    }

    setDragging(true)
  }

  function handlePointerMove(event) {
    const drag = dragRef.current

    if (!drag) {
      return
    }

    const distance = event.clientY - drag.startY

    if (Math.abs(distance) > 5) {
      drag.moved = true
    }

    setDragY(distance)
  }

  function finishDrag(event, cancelled) {
    const drag = dragRef.current

    dragRef.current = null
    setDragging(false)
    setDragY(0)

    if (!drag || cancelled) {
      return
    }

    const distance = event.clientY - drag.startY

    if (!drag.moved) {
      onSnapChange(snap === 'full' ? 'half' : 'full')
    } else if (distance > SWIPE_DISTANCE) {
      if (snap === 'full') {
        onSnapChange('half')
      } else {
        onClose()
      }
    } else if (distance < -SWIPE_DISTANCE) {
      onSnapChange('full')
    }
  }

  const classes = [
    'mm-sheet',
    open ? 'is-open' : '',
    snap === 'full' ? 'is-full' : '',
    dragging ? 'is-dragging' : '',
  ].filter(Boolean).join(' ')

  return (
    <section
      className={classes}
      style={
        dragging && dragY > 0
          ? { transform: `translateY(${dragY}px)` }
          : undefined
      }
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-hidden={!open}
      inert={!open}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="mm-sheet__head">
        <button
          className="mm-sheet__grab"
          type="button"
          aria-label={
            snap === 'full' ? 'Make the panel smaller' : 'Make the panel larger'
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
          onClick={(event) => {
            // Keyboard activation only. Pointer taps are handled above.
            if (event.detail === 0) {
              onSnapChange(snap === 'full' ? 'half' : 'full')
            }
          }}
        >
          <span aria-hidden="true" />
        </button>

        <div className="mm-sheet__title-row">
          <h2
            className="mm-sheet__title"
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
          >
            {title}
          </h2>

          <button
            className="mm-sheet__close"
            type="button"
            onClick={onClose}
            aria-label="Close panel"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="mm-sheet__body">{children}</div>
    </section>
  )
}

export default BottomSheet