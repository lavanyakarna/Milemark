import TripPreview from './TripPreview'
import './styles/plan-side.css'


const FEATURES = [
  {
    id: 'routes',
    title: 'Up to 3 route options',
    text: 'Compared side by side. You only ever see routes the routing service actually returns.',
    path: 'M5 19c0-6 14-4 14-12M5 19a2 2 0 100-.1M19 7a2 2 0 100-.1',
  },
  {
    id: 'weather',
    title: 'Weather where you will be',
    text: 'Checkpoints every 10, 25 or 50 miles use the forecast for the time you would reach them.',
    path: 'M7 18a4 4 0 010-8 5.5 5.5 0 0110.5 1.5A3.3 3.3 0 0117 18z',
  },
  {
    id: 'forecast',
    title: '48-hour forecast overlay',
    text: 'Slide through the next two days. It approximates sampled forecasts and is not live radar.',
    path: 'M12 6v6l4 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  },
  {
    id: 'why',
    title: 'Reasons and next steps',
    text: 'See why a route is or is not recommended, and what you could try next.',
    path: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
  },
]


function shortName(name) {
  return name.split(',')[0]
}


function PlanSide({ origin, destination, recent, onPickRecent, onClearRecent }) {
  return (
    <aside className="mm-plan-side" aria-label="Trip preview and tips">
      <TripPreview origin={origin} destination={destination} />

      {recent.length > 0 && (
        <section className="mm-recent" aria-labelledby="recent-title">
          <div className="mm-recent__head">
            <h2 id="recent-title">Recent trips</h2>

            <button type="button" onClick={onClearRecent}>
              Clear
            </button>
          </div>

          <div className="mm-recent__list">
            {recent.map((item) => (
              <button
                key={`${item.origin.name}|${item.destination.name}`}
                type="button"
                onClick={() => onPickRecent(item)}
                title={`${item.origin.name} to ${item.destination.name}`}
              >
                {shortName(item.origin.name)}
                <span aria-hidden="true"> → </span>
                <span className="mm-sr-only"> to </span>
                {shortName(item.destination.name)}
              </button>
            ))}
          </div>

          <p className="mm-recent__note">Saved only in this browser.</p>
        </section>
      )}

      <div className="mm-features">
        {FEATURES.map((feature) => (
          <article className="mm-feature" key={feature.id}>
            <span className="mm-feature__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={feature.path} />
              </svg>
            </span>

            <div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </div>
          </article>
        ))}
      </div>
    </aside>
  )
}

export default PlanSide