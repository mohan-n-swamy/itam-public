import { useState, type ReactElement } from 'react'
import './itam-login.css'
import { rememberRequestId } from '../session/request-link'

interface ItamLoginProps {
  checkingSession?: boolean
  error?: string
}

export default function ItamLogin({ checkingSession = false, error }: ItamLoginProps): ReactElement {
  const [openingGoogle, setOpeningGoogle] = useState(false)
  const loading = checkingSession || openingGoogle

  function continueWithGoogle(): void {
    if (loading) return
    setOpeningGoogle(true)
    rememberRequestId()
    window.location.assign('/auth/login')
  }

  return (
    <main className="itam-login" aria-label="ITAM sign in">
      <div className="itam-login__backdrop" aria-hidden="true" />
      <div className="itam-login__wash" aria-hidden="true" />
      <header className="itam-login__header">
        <img src="/brand/logo-horizontal-white.png" alt="NorthstarOps" />
        <span>{window.location.host}</span>
      </header>
      <section className="itam-login__content">
        <div className="itam-login__intro">
          <span className="itam-login__rule" />
          <h1>ITAM</h1>
          <p>All IT assets and operations, in one place.</p>
        </div>
        <form className="itam-login__card" onSubmit={(event) => { event.preventDefault(); continueWithGoogle() }}>
          {error && !loading && <p className="itam-login__error" role="alert">{error}</p>}
          <button className="itam-login__cta" type="submit" disabled={loading} aria-busy={loading}>
            {loading && <span className="itam-login__spinner" aria-hidden="true" />}
            {checkingSession ? 'Checking your session' : openingGoogle ? 'Opening Google sign in' : 'Continue with Google'}
          </button>
          <p className="itam-login__note">NorthstarOps employees only · <strong>ops.example.org</strong></p>
        </form>
      </section>
      <footer className="itam-login__footer">
        <span>Internal tool. Authorised employees only.</span>
        <span>Access managed by IT · <a href="mailto:it-support@ops.example.org">it-support@ops.example.org</a></span>
      </footer>
    </main>
  )
}
