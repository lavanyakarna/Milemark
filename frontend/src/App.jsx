import { useState } from 'react'

import IntroScreen from './IntroScreen'
import JourneyLoading from './JourneyLoading'
import PlanSide from './PlanSide'
import ResultsScreen from './ResultsScreen'
import StartScreen from './StartScreen'
import TripPlannerForm from './TripPlannerForm'
import useHeatmap from './useHeatmap'
import {
  clearRecentTrips,
  loadRecentTrips,
  saveRecentTrip,
} from './recentTrips'
import './styles/app.css'
import './styles/plan.css'


const EMPTY_DRAFT = { origin: null, destination: null }


function App() {
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return sessionStorage.getItem('milemark-intro-seen') !== '1'
    } catch {
      return true
    }
  })

  const [view, setView] = useState('start')
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [preview, setPreview] = useState(EMPTY_DRAFT)
  const [formKey, setFormKey] = useState(0)
  const [recent, setRecent] = useState(loadRecentTrips)
  const [trip, setTrip] = useState(null)
  const [planning, setPlanning] = useState(false)

  // Loaded once per trip, so editing and returning does not refetch.
  const heat = useHeatmap(trip)

  function enterPlanner() {
    try {
      sessionStorage.setItem('milemark-intro-seen', '1')
    } catch {
      // The planner still works if browser storage is unavailable.
    }

    setShowIntro(false)
  }

  function handleTripChange(nextTrip, snapshot) {
    setTrip(nextTrip)

    if (nextTrip) {
      if (snapshot) {
        setDraft(snapshot)
        setRecent(saveRecentTrip(snapshot.origin, snapshot.destination))
      }

      setView('results')
    }
  }

  function startPlanning(selection) {
    setTrip(null)
    setPlanning(false)

    setDraft({
      origin: selection?.origin || null,
      destination: selection?.destination || null,
    })

    setFormKey((value) => value + 1)
    setView('planner')
  }

  function applyRecent(item) {
    setTrip(null)
    setPlanning(false)

    setDraft({ origin: item.origin, destination: item.destination })
    setFormKey((value) => value + 1)
  }

  function returnToStart() {
    setTrip(null)
    setPlanning(false)
    setDraft(EMPTY_DRAFT)
    setPreview(EMPTY_DRAFT)
    setView('start')
  }

  if (showIntro) {
    return <IntroScreen onEnter={enterPlanner} />
  }

  if (view === 'results' && trip) {
    return (
      <div className="mm-app">
        <a className="mm-skip-link" href="#main-content">
          Skip to the map
        </a>

        <ResultsScreen
          trip={trip}
          heat={heat}
          originName={draft.origin?.name}
          destinationName={draft.destination?.name}
          onEdit={() => setView('planner')}
        />
      </div>
    )
  }

  return (
    <div className="mm-app">
      <a className="mm-skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="mm-topbar">
        <div className="mm-brand">
          <span className="mm-brand-mark" aria-hidden="true">M</span>

          <div>
            <div className="mm-brand-name">milemark</div>
            <div className="mm-brand-sub">Weather-aware truck routing</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {view === 'planner' && trip && (
            <button
              className="mm-start__text-button"
              type="button"
              onClick={() => setView('results')}
            >
              Back to results
            </button>
          )}

          {view === 'planner' && (
            <button
              className="mm-start__text-button"
              type="button"
              onClick={returnToStart}
            >
              ← New search
            </button>
          )}

          <p className="mm-topbar-note">
            <span className="mm-dot" aria-hidden="true" />
            Estimates only. Verify truck restrictions.
          </p>
        </div>
      </header>

      {view === 'start' ? (
        <main id="main-content" tabIndex={-1}>
          <StartScreen onStart={startPlanning} />

          <p
            className="mm-disclaimer"
            style={{
              maxWidth: '1100px',
              margin: '0 auto',
              padding: '0 24px 28px',
            }}
          >
            Weather and routes are estimates. Always verify truck restrictions
            and current road conditions.
          </p>
        </main>
      ) : (
        <main className="mm-plan" id="main-content" tabIndex={-1}>
          <div className="mm-plan-grid">
            <section className="mm-plan-card" aria-labelledby="planner-title">
              <svg
                className="mm-plan-lamp"
                viewBox="0 0 64 80"
                width="52"
                height="64"
                aria-hidden="true"
              >
                <path
                  d="M8 78V20Q8 8 24 8H44"
                  stroke="#0a131c"
                  strokeWidth="5"
                  fill="none"
                  strokeLinecap="round"
                />
                <path d="M38 6H58L54 14H42Z" fill="#0a131c" />
                <ellipse cx="48" cy="15" rx="7" ry="2.5" fill="#fff1c4" />
              </svg>

              <p className="mm-kicker">Trip planner</p>
              <h1 className="mm-plan-title" id="planner-title">Where to next?</h1>

              <p className="mm-plan-text">
                Enter your trip to compare routes against the weather you may
                meet along the way.
              </p>

              <hr className="mm-lane" />

              <TripPlannerForm
                key={formKey}
                onTripChange={handleTripChange}
                onLoadingChange={setPlanning}
                onSelectionChange={setPreview}
                initialOrigin={draft.origin}
                initialDestination={draft.destination}
                initialValues={draft}
              />

              <p className="mm-plan-foot">
                Route times are estimates. Always verify truck restrictions,
                required breaks and current road conditions.
              </p>
            </section>

            <PlanSide
              origin={preview.origin}
              destination={preview.destination}
              recent={recent}
              onPickRecent={applyRecent}
              onClearRecent={() => setRecent(clearRecentTrips())}
            />
          </div>
        </main>
      )}

      {planning && <JourneyLoading onCancel={returnToStart} />}
    </div>
  )
}

export default App