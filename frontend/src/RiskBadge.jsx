import { RISK_META, normalizeRisk, riskGlyphMarkup } from './tripMeta'
import './styles/risk.css'


function RiskBadge({ level, compact = false }) {
  const key = normalizeRisk(level)
  const meta = RISK_META[key]

  return (
    <span className={`mm-risk${compact ? ' mm-risk--compact' : ''}`}>
      <span
        className="mm-risk-glyph"
        aria-hidden="true"
        dangerouslySetInnerHTML={{
          __html: riskGlyphMarkup(key, compact ? 18 : 22),
        }}
      />
      <span className="mm-risk-label">{meta.label}</span>
    </span>
  )
}

export default RiskBadge