import L from 'leaflet'


const PIN_PATH = 'M18 2C9.7 2 3 8.5 3 16.7c0 10.8 15 25.3 15 25.3s15-14.5 15-25.3C33 8.5 26.3 2 18 2z'

// Pins use shapes and fills that differ from the risk markers.
const PINS = {
  start: {
    fill: '#f4f8fb',
    inner: '<path d="M14.5 11.5v10l9-5z" fill="#0b1726"/>',
  },
  end: {
    fill: '#ffc65c',
    inner: '<rect x="13" y="12" width="10" height="10" rx="1.5" fill="#0b1726"/>',
  },
  search: {
    fill: '#4dd0e1',
    inner: '<circle cx="18" cy="17" r="5" fill="#0b1726"/>',
  },
  drop: {
    fill: '#e8eef2',
    inner: '<circle cx="18" cy="17" r="5" fill="#ffc65c" stroke="#0b1726" stroke-width="2"/>',
  },
}

const cache = new Map()


export function pinIcon(kind, selected = false) {
  const key = `${kind}|${selected ? 1 : 0}`

  if (!cache.has(key)) {
    const pin = PINS[kind] || PINS.drop

    cache.set(
      key,
      L.divIcon({
        className: `mm-pin${selected ? ' is-selected' : ''}`,
        html: (
          '<svg viewBox="0 0 36 44" width="36" height="44" aria-hidden="true" focusable="false">'
          + `<path d="${PIN_PATH}" fill="${pin.fill}" stroke="#0b1726" stroke-width="2.2" stroke-linejoin="round"/>`
          + pin.inner
          + '</svg>'
        ),
        iconSize: [36, 44],
        iconAnchor: [18, 42],
      }),
    )
  }

  return cache.get(key)
}