import { useEffect, useId, useRef, useState } from 'react'

import './styles/place-search.css'


const SEARCH_DELAY_MS = 450


function PlaceSearch({ label, onSelect, allowCurrentLocation = false }) {
  const inputId = useId()
  const listId = useId()

  const inputRef = useRef(null)
  const timerRef = useRef(null)
  const requestRef = useRef(null)
  const sequenceRef = useRef(0)

  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState([])
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current)
      requestRef.current?.abort()
      sequenceRef.current += 1
    }
  }, [])

  function cancelPendingSearch() {
    clearTimeout(timerRef.current)
    timerRef.current = null

    requestRef.current?.abort()
    requestRef.current = null

    // This also makes an old location response safe to ignore.
    sequenceRef.current += 1
  }

  async function fetchPlaces(searchTerm, sequence) {
    const controller = new AbortController()
    requestRef.current = controller

    try {
      const response = await fetch(
        `/api/places/?q=${encodeURIComponent(searchTerm)}`,
        { signal: controller.signal },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Place search failed.')
      }

      if (!Array.isArray(data.places)) {
        throw new Error('The server returned an invalid search response.')
      }

      if (sequence !== sequenceRef.current) {
        return
      }

      setPlaces(data.places)
      setHighlightedIndex(data.places.length > 0 ? 0 : -1)
      setIsOpen(
        data.places.length > 0
        && document.activeElement === inputRef.current,
      )

      if (data.places.length === 0) {
        setMessage('No places found. Try a different search.')
      }
    } catch (error) {
      if (
        error.name !== 'AbortError'
        && sequence === sequenceRef.current
      ) {
        setPlaces([])
        setIsOpen(false)
        setMessage(error.message || 'Could not search for places.')
      }
    } finally {
      if (sequence === sequenceRef.current) {
        if (requestRef.current === controller) {
          requestRef.current = null
        }

        setLoading(false)
      }
    }
  }

  function handleQueryChange(event) {
    const value = event.target.value
    const searchTerm = value.trim()

    cancelPendingSearch()

    setQuery(value)
    setSelectedPlace(null)
    setPlaces([])
    setHighlightedIndex(-1)
    setIsOpen(false)
    setMessage('')
    setLoading(false)
    setLocating(false)
    onSelect(null)

    if (searchTerm.length < 2) {
      return
    }

    const sequence = sequenceRef.current
    setLoading(true)

    timerRef.current = setTimeout(() => {
      timerRef.current = null
      fetchPlaces(searchTerm, sequence)
    }, SEARCH_DELAY_MS)
  }

  function handleSearchNow() {
    const searchTerm = query.trim()

    cancelPendingSearch()
    setPlaces([])
    setHighlightedIndex(-1)
    setIsOpen(false)
    setMessage('')
    setLoading(false)
    setLocating(false)

    if (searchTerm.length < 2) {
      setMessage('Enter at least 2 characters.')
      return
    }

    setSelectedPlace(null)
    onSelect(null)
    inputRef.current?.focus()

    setLoading(true)
    fetchPlaces(searchTerm, sequenceRef.current)
  }

  function selectPlace(place) {
    cancelPendingSearch()

    setQuery(place.name)
    setSelectedPlace(place)
    setPlaces([])
    setHighlightedIndex(-1)
    setIsOpen(false)
    setLoading(false)
    setLocating(false)
    setMessage('')

    onSelect(place)
  }

  function handleCurrentLocation() {
    if (!window.isSecureContext) {
      setMessage('Location requires HTTPS or localhost. You can search manually.')
      return
    }

    if (!navigator.geolocation) {
      setMessage('Location is unavailable in this browser. Please search manually.')
      return
    }

    cancelPendingSearch()

    setQuery('')
    setSelectedPlace(null)
    setPlaces([])
    setHighlightedIndex(-1)
    setIsOpen(false)
    setLoading(false)
    setMessage('')
    setLocating(true)
    onSelect(null)

    const sequence = sequenceRef.current

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (sequence !== sequenceRef.current) {
          return
        }

        const { latitude, longitude } = position.coords

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          setLocating(false)
          setMessage('Could not read your location. Please search manually.')
          return
        }

        selectPlace({
          name: `Approximate location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
          coordinates: [longitude, latitude],
        })
      },
      (error) => {
        if (sequence !== sequenceRef.current) {
          return
        }

        setLocating(false)

        if (error.code === 1) {
          setMessage(
            'Location permission was denied. Allow it in your browser or search manually.',
          )
        } else if (error.code === 3) {
          setMessage('Location request timed out. Please try again or search manually.')
        } else {
          setMessage('Could not determine your location. Please search manually.')
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 60000,
      },
    )
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' && places.length > 0) {
      event.preventDefault()
      setIsOpen(true)
      setHighlightedIndex((current) => (
        Math.min(current + 1, places.length - 1)
      ))
    }

    if (event.key === 'ArrowUp' && places.length > 0) {
      event.preventDefault()
      setIsOpen(true)
      setHighlightedIndex((current) => Math.max(current - 1, 0))
    }

    if (event.key === 'Enter') {
      event.preventDefault()

      if (isOpen && places.length > 0) {
        const index = highlightedIndex >= 0 ? highlightedIndex : 0
        selectPlace(places[index])
      } else if (!selectedPlace) {
        handleSearchNow()
      }
    }

    if (event.key === 'Escape') {
      setIsOpen(false)
      setHighlightedIndex(-1)
    }
  }

  const showSuggestions = isOpen && places.length > 0

  return (
    <div className="mm-field">
      <label className="mm-label" htmlFor={inputId}>
        {label}
      </label>

      <div className="mm-autocomplete">
        <div className="mm-search-row">
          <input
            ref={inputRef}
            className="mm-input"
            id={inputId}
            type="text"
            maxLength={120}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-controls={listId}
            aria-activedescendant={
              showSuggestions && highlightedIndex >= 0
                ? `${listId}-option-${highlightedIndex}`
                : undefined
            }
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (places.length > 0 && !selectedPlace) {
                setIsOpen(true)
              }
            }}
            onBlur={() => setIsOpen(false)}
            placeholder={`Search ${label.toLowerCase()}`}
          />

          <button
            className="mm-btn mm-btn--secondary"
            type="button"
            onClick={handleSearchNow}
            aria-label={`Search ${label.toLowerCase()}`}
          >
            Find
          </button>
        </div>

        {showSuggestions && (
          <ul
            className="mm-autocomplete__list"
            id={listId}
            role="listbox"
            aria-label={`${label} suggestions`}
          >
            {places.map((place, index) => (
              <li
                className={
                  `mm-autocomplete__option${
                    index === highlightedIndex ? ' is-highlighted' : ''
                  }`
                }
                id={`${listId}-option-${index}`}
                key={`${place.name}-${index}`}
                role="option"
                aria-selected={index === highlightedIndex}
                onMouseMove={() => setHighlightedIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectPlace(place)}
              >
                <span className="mm-autocomplete__pin" aria-hidden="true">
                  ◉
                </span>
                <span>{place.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {allowCurrentLocation && (
        <>
          <button
            className="mm-btn mm-btn--secondary"
            type="button"
            onClick={handleCurrentLocation}
            disabled={locating}
            style={{ width: '100%', marginTop: '8px' }}
          >
            <span aria-hidden="true">⌖</span>
            {' '}
            {locating ? 'Finding your location...' : 'Use my current location'}
          </button>

          <p className="mm-autocomplete__status">
            Your browser will ask permission. Coordinates are shared with
            the routing provider when you compare routes.
          </p>
        </>
      )}

      {loading && (
        <p className="mm-autocomplete__status" role="status">
          Searching places...
        </p>
      )}

      {selectedPlace && (
        <p className="mm-picked" role="status">
          <span aria-hidden="true">✓</span> Selected: {selectedPlace.name}
        </p>
      )}

      {message && (
        <p className="mm-field-msg" role="status">
          {message}
        </p>
      )}
    </div>
  )
}

export default PlaceSearch