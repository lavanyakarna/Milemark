import { useEffect, useRef } from 'react'

import './styles/journey-loading.css'


function JourneyLoading({ onCancel }) {
  const cancelRef = useRef(null)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement

    document.body.style.overflow = 'hidden'
    cancelRef.current?.focus()

    return () => {
      document.body.style.overflow = previousOverflow

      if (
        previousFocus instanceof HTMLElement
        && document.contains(previousFocus)
      ) {
        previousFocus.focus()
      }
    }
  }, [])

  function handleKeyDown(event) {
    if (event.key === 'Escape' && onCancel) {
      event.preventDefault()
      onCancel()
    }

    if (event.key === 'Tab' && cancelRef.current) {
      event.preventDefault()
      cancelRef.current.focus()
    }
  }

  return (
    <div
      className="mm-journey"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journey-loading-title"
      onKeyDown={handleKeyDown}
    >
      <div className="mm-journey__content">
        <p className="mm-journey__eyebrow">MILEMARK · ROUTE PLANNING</p>

        <h1 id="journey-loading-title">
          Finding your way forward.
        </h1>

        <p className="mm-journey__message" role="status">
          Finding route options and checking the forecast along your journey.
        </p>

        <div className="mm-journey__scene" aria-hidden="true">
          <svg viewBox="0 0 720 480" className="mm-journey__illustration">
            <defs>
              <linearGradient id="journey-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10283b" />
                <stop offset="100%" stopColor="#234859" />
              </linearGradient>

              <linearGradient id="journey-road" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1b3443" />
                <stop offset="100%" stopColor="#0b1924" />
              </linearGradient>

              <linearGradient id="journey-truck" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f2f5f1" />
                <stop offset="100%" stopColor="#a9c0c8" />
              </linearGradient>

              <clipPath id="journey-road-clip">
                <path d="M300 140 H420 L650 480 H70 Z" />
              </clipPath>
            </defs>

            <rect width="720" height="480" fill="url(#journey-sky)" />

            <circle cx="555" cy="76" r="35" fill="#ffc65c" opacity="0.14" />
            <circle cx="555" cy="76" r="22" fill="#ffc65c" opacity="0.22" />

            <path
              d="M0 166 L105 112 L180 146 L260 100 L345 150 L445 112 L525 154 L625 105 L720 150 V235 H0 Z"
              fill="#17384a"
            />

            <path
              d="M0 198 L95 155 L190 190 L285 143 L390 192 L500 151 L605 193 L720 148 V255 H0 Z"
              fill="#204354"
            />

            <path d="M0 208 H720 V480 H0 Z" fill="#193a46" />

            <path
              d="M300 140 H420 L650 480 H70 Z"
              fill="url(#journey-road)"
            />

            <path
              d="M300 140 L70 480 M420 140 L650 480"
              fill="none"
              stroke="#9baca8"
              strokeWidth="4"
              opacity="0.65"
            />

            <g clipPath="url(#journey-road-clip)">
              <path
                className="mm-journey__road-line"
                d="M360 150 V520"
                fill="none"
                stroke="#f5bd53"
                strokeWidth="5"
                strokeDasharray="22 28"
                strokeLinecap="round"
              />
            </g>

            <g className="mm-journey__truck">
              <rect x="292" y="292" width="17" height="55" rx="6" fill="#07131d" />
              <rect x="411" y="292" width="17" height="55" rx="6" fill="#07131d" />

              <rect
                x="302"
                y="250"
                width="116"
                height="104"
                rx="9"
                fill="url(#journey-truck)"
              />

              <rect
                x="313"
                y="262"
                width="94"
                height="69"
                rx="3"
                fill="#dce7e8"
                stroke="#96adb7"
                strokeWidth="2"
              />

              <path
                d="M360 263 V330"
                stroke="#a8bcc3"
                strokeWidth="2"
              />

              <path
                d="M308 338 H412"
                stroke="#f5b942"
                strokeWidth="5"
              />

              <rect x="309" y="343" width="17" height="6" rx="2" fill="#d65b4c" />
              <rect x="394" y="343" width="17" height="6" rx="2" fill="#d65b4c" />
              <rect x="337" y="344" width="46" height="6" rx="2" fill="#456575" />

              <text
                x="360"
                y="302"
                textAnchor="middle"
                fill="#66818d"
                fontSize="10"
                fontWeight="700"
                fontFamily="Arial, sans-serif"
                letterSpacing="2"
              >
                MILEMARK
              </text>
            </g>
          </svg>
        </div>

        <p className="mm-journey__hint">
          Longer journeys may take a little more time.
        </p>

        {onCancel && (
          <button
            ref={cancelRef}
            className="mm-journey__cancel"
            type="button"
            onClick={onCancel}
          >
            Cancel and return to search
          </button>
        )}
      </div>
    </div>
  )
}

export default JourneyLoading