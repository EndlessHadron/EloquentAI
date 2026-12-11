import { render } from 'react-dom'
import { App } from './App'
import './index.css'

/*
 * The reference mounts React 18 with the legacy `render` API, and this clone does the same
 * on purpose. With this API, effects run after the browser has painted. Opening a client
 * therefore paints "Loading entity..." for one frame, and because that frame is a short page,
 * the browser moves the scroll position back to the top. `createRoot` skips that frame and
 * keeps the old scroll position, which a user notices on small screens.
 *
 * React prints a deprecation notice for `render` in development. Production builds are silent.
 */
function mount() {
  render(<App />, document.getElementById('root'))
}

// The table sizes itself by measuring the layout shortly after it appears, so the app waits
// until the page has loaded its stylesheets, including the font stylesheet that the reference
// links too. Without the wait, Safari's engine measured too early and showed three rows.
if (document.readyState === 'complete') {
  mount()
} else {
  window.addEventListener('load', mount)
}
