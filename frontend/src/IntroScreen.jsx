import './styles/intro.css'


function Lamp({ x }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <polygon points="66,112 94,112 196,338 -36,338" fill="url(#mm-cone)" />
      <ellipse cx="80" cy="362" rx="125" ry="15" fill="#ffc65c" opacity="0.14" />
      <circle className="mm-halo" cx="79" cy="110" r="52" fill="url(#mm-halo)" />
      <rect x="-4" y="112" width="8" height="190" fill="#0a131c" />
      <rect x="-12" y="292" width="24" height="10" rx="2" fill="#0a131c" />
      <path
        d="M0 116 Q0 100 28 100 H70"
        stroke="#0a131c"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M60 99 H98 L91 110 H67 Z" fill="#0a131c" />
      <ellipse cx="79" cy="111" rx="12" ry="3.5" fill="#fff1c4" />
    </g>
  )
}


function Wheel({ cx }) {
  return (
    <g>
      <circle cx={cx} cy="134" r="22" fill="#0b121a" />
      <g className="mm-wheel">
        <circle cx={cx} cy="134" r="10" fill="#8aa0ae" />
        <path
          d={`M${cx - 8} 134H${cx + 8}M${cx} 126V142`}
          stroke="#0b121a"
          strokeWidth="3"
        />
      </g>
    </g>
  )
}


function IntroScreen({ onEnter }) {
  return (
    <main className="mm-intro">
      <div className="mm-intro-flash" aria-hidden="true" />
      <div className="mm-rain mm-rain--far" aria-hidden="true" />
      <div className="mm-rain" aria-hidden="true" />

      <div className="mm-intro-scene" aria-hidden="true">
        <svg
          className="mm-scene-svg"
          viewBox="0 0 1200 420"
          preserveAspectRatio="xMidYMax slice"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="mm-road" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#16222e" />
              <stop offset="1" stopColor="#0b131c" />
            </linearGradient>

            <radialGradient id="mm-halo">
              <stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" />
              <stop offset="1" stopColor="#ffc65c" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="mm-cone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd98a" stopOpacity="0.32" />
              <stop offset="1" stopColor="#ffc65c" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="mm-beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff4c2" stopOpacity="0.6" />
              <stop offset="1" stopColor="#fff4c2" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="mm-trailer" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#cfdbe3" />
              <stop offset="1" stopColor="#8fa4b3" />
            </linearGradient>

            <linearGradient id="mm-cab" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffc65c" />
              <stop offset="1" stopColor="#e0901a" />
            </linearGradient>
          </defs>

          <path
            d="M0 270 L120 235 L240 262 L380 215 L520 258 L660 222 L800 262 L940 228 L1080 258 L1200 236 V310 H0 Z"
            fill="#0d1d2e"
          />
          <path
            d="M0 292 L180 262 L330 288 L500 258 L700 290 L880 262 L1040 288 L1200 266 V320 H0 Z"
            fill="#0a1623"
          />

          <rect x="0" y="296" width="1200" height="24" fill="#0a141e" />
          <rect x="0" y="306" width="1200" height="114" fill="url(#mm-road)" />
          <path d="M0 313H1200" stroke="#cfd9e0" strokeOpacity="0.45" strokeWidth="3" />
          <path d="M0 408H1200" stroke="#cfd9e0" strokeOpacity="0.45" strokeWidth="3" />

          <path
            className="mm-dashes"
            d="M-80 360 H1280"
            stroke="#ffc65c"
            strokeWidth="5"
            strokeDasharray="50 30"
            opacity="0.85"
          />

          <g className="mm-lamps">
            <Lamp x={0} />
            <Lamp x={400} />
            <Lamp x={800} />
            <Lamp x={1200} />
            <Lamp x={1600} />
          </g>

          <g transform="translate(380 224)">
            <g className="mm-truck-bob">
              <polygon points="436,90 920,30 920,170 436,100" fill="url(#mm-beam)" />

              <rect x="304" y="4" width="6" height="40" rx="2" fill="#2a3a48" />
              <rect x="0" y="0" width="300" height="118" rx="6" fill="url(#mm-trailer)" />
              <path
                d="M60 6V112M120 6V112M180 6V112M240 6V112"
                stroke="#6f8696"
                strokeOpacity="0.35"
                strokeWidth="2"
              />
              <rect x="0" y="86" width="300" height="9" fill="#f5a623" />
              <text
                x="22"
                y="54"
                fontFamily="'Barlow Condensed', Arial, sans-serif"
                fontSize="28"
                fontWeight="800"
                letterSpacing="3"
                fill="#3b566a"
              >
                milemark
              </text>

              <rect x="-6" y="98" width="7" height="12" rx="2" fill="#ff5a52" />
              <rect x="-6" y="118" width="448" height="12" rx="3" fill="#15202b" />

              <rect x="300" y="26" width="80" height="14" rx="4" fill="#e0961a" />
              <path
                d="M308 36 H382 Q392 36 398 44 L430 84 Q436 92 436 102 V118 H308 Z"
                fill="url(#mm-cab)"
              />
              <path d="M322 50 H378 L408 84 H322 Z" fill="#17364d" />
              <path d="M330 56 H372 L384 70 H330 Z" fill="#ffffff" opacity="0.08" />
              <rect x="424" y="100" width="16" height="22" rx="3" fill="#15202b" />
              <rect x="428" y="88" width="10" height="9" rx="2" fill="#fff4c2" />
              <circle cx="436" cy="94" r="26" fill="url(#mm-halo)" />

              <Wheel cx={70} />
              <Wheel cx={122} />
              <Wheel cx={348} />
              <Wheel cx={410} />
            </g>
          </g>
        </svg>
      </div>

      <header className="mm-intro-topbar">
        <div className="mm-brand">
          <span className="mm-brand-mark" aria-hidden="true">M</span>
          <span className="mm-brand-name">milemark</span>
        </div>

        <button className="mm-intro-skip" type="button" onClick={onEnter}>
          Skip intro
        </button>
      </header>

      <div className="mm-intro-content">
        <div className="mm-intro-copy">
          <p className="mm-intro-eyebrow mm-reveal">
            Weather-aware truck routing
          </p>

          <h1 className="mm-intro-title mm-reveal" style={{ '--mm-delay': '80ms' }}>
            Know the road
            <br />
            <span>ahead.</span>
          </h1>

          <p className="mm-intro-text mm-reveal" style={{ '--mm-delay': '160ms' }}>
            Compare route options against the forecast along your trip. See
            why a route is recommended, and what to try when none is.
          </p>

          <button
            className="mm-btn mm-btn--primary mm-intro-cta mm-reveal"
            style={{ '--mm-delay': '240ms' }}
            type="button"
            onClick={onEnter}
          >
            Start planning <span aria-hidden="true">→</span>
          </button>

          <ul className="mm-intro-features mm-reveal" style={{ '--mm-delay': '320ms' }}>
            <li>Up to 3 route options</li>
            <li>Weather at your ETA</li>
            <li>48-hour forecast view</li>
          </ul>
        </div>
      </div>

      <p className="mm-intro-footer">
        Decision support only. Always verify truck restrictions and current
        road conditions.
      </p>
    </main>
  )
}

export default IntroScreen