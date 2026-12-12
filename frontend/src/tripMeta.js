// Shared visual metadata.
// Risk is ALWAYS shown with a shape, a letter and a text label, never colour alone.

export const RISK_ORDER = ['Low', 'Moderate', 'High', 'Severe', 'No Travel']

export const RISK_META = {
  Low: {
    label: 'Low',
    letter: 'L',
    hex: '#3ddc84',
    textHex: '#052e16',
    textY: 16,
    fontSize: 11,
    shape: { kind: 'circle' },
  },
  Moderate: {
    label: 'Moderate',
    letter: 'M',
    hex: '#ffd23f',
    textHex: '#3b2f00',
    textY: 16,
    fontSize: 11,
    shape: { kind: 'polygon', points: '12,2 22,12 12,22 2,12' },
  },
  High: {
    label: 'High',
    letter: 'H',
    hex: '#ff9f40',
    textHex: '#3a1a00',
    textY: 18.5,
    fontSize: 10,
    shape: { kind: 'polygon', points: '12,2.5 22.5,21 1.5,21' },
  },
  Severe: {
    label: 'Severe',
    letter: 'S',
    hex: '#ff5a52',
    textHex: '#2a0200',
    textY: 16,
    fontSize: 11,
    shape: { kind: 'polygon', points: '7,3 17,3 22,12 17,21 7,21 2,12' },
  },
  'No Travel': {
    label: 'No Travel',
    letter: 'N',
    hex: '#c77dff',
    textHex: '#25003d',
    textY: 16,
    fontSize: 11,
    shape: {
      kind: 'polygon',
      points: '8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8',
    },
  },
  Unknown: {
    label: 'Unknown',
    letter: '?',
    hex: '#9fb2c0',
    textHex: '#9fb2c0',
    textY: 16,
    fontSize: 11,
    shape: { kind: 'ring' },
  },
}

export function normalizeRisk(level) {
  return Object.hasOwn(RISK_META, level) ? level : 'Unknown'
}

function shapeMarkup(meta) {
  const { shape, hex } = meta

  if (shape.kind === 'ring') {
    return `<circle cx="12" cy="12" r="9" fill="#0b1726" stroke="${hex}" stroke-width="2" stroke-dasharray="3.2 2.6"/>`
  }

  const paint = `fill="${hex}" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"`

  if (shape.kind === 'circle') {
    return `<circle cx="12" cy="12" r="9" ${paint}/>`
  }

  return `<polygon points="${shape.points}" ${paint}/>`
}

// Static markup built only from the constants above (safe to inject).
export function riskGlyphMarkup(level, size = 22) {
  const meta = RISK_META[normalizeRisk(level)]

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">`
    + shapeMarkup(meta)
    + `<text x="12" y="${meta.textY}" text-anchor="middle" font-family="Barlow, Arial, sans-serif" font-size="${meta.fontSize}" font-weight="800" fill="${meta.textHex}">${meta.letter}</text>`
    + '</svg>'
  )
}

// Route lines differ by colour AND line style.
export const ROUTE_STYLES = [
  { color: '#ffc65c', dashArray: null, label: 'solid line' },
  { color: '#6cc4ff', dashArray: '14 9', label: 'dashed line' },
  { color: '#ff8ad8', dashArray: '2 9', label: 'dotted line' },
]

export function routeStyle(index) {
  return ROUTE_STYLES[index % ROUTE_STYLES.length]
}

// Mirrors backend/config/risk.py. If you change the backend thresholds,
// update this table too.
export const RISK_RULES = [
  {
    level: 'Moderate',
    wind: '25 mph or more',
    rain: '0.10 in/hr or more',
    snow: '0.5 in/hr or more',
  },
  {
    level: 'High',
    wind: '35 mph or more',
    rain: '0.25 in/hr or more',
    snow: '1.0 in/hr or more',
  },
  {
    level: 'Severe',
    wind: '45 mph or more (35 mph if load is over 40,000 lb)',
    rain: '0.50 in/hr or more',
    snow: '2.0 in/hr or more',
  },
  {
    level: 'No Travel',
    wind: '55 mph or more (45 mph if load is over 30,000 lb)',
    rain: 'over 1.0 in/hr',
    snow: 'over 3.0 in/hr',
  },
]