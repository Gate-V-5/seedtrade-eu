import React from 'react'
import {createRoot, hydrateRoot} from 'react-dom/client'
import './styles.css'
import {LanguageProvider,LanguageSelector} from './i18n/index.jsx'
import './b2b/registration.css'
import B2bNavigation from './b2b/B2bNavigation.jsx'
import AnalyticsConsent,{CookiePreferencesLink} from './legal/AnalyticsConsent.jsx'

// Private B2B content stays outside public analytics and metadata. Cookie
// preferences remain available; only the registration landing page is eligible.
const pathname = window.location.pathname.replace(/\/$/, '') || '/'
const privateRoute = ['/b2b/verify-email','/b2b/register','/b2b/account','/b2b/reset-password','/b2b/admin'].includes(pathname)
const App = privateRoute
  ? (pathname === '/b2b/admin' ? (await import('./b2b/AdminPanel.jsx')).default : pathname === '/b2b/verify-email'
      ? (await import('./b2b/B2bVerifyEmail.jsx')).default
      : ['/b2b/account','/b2b/reset-password'].includes(pathname)
        ? (await import('./b2b/B2bMemberPage.jsx')).default
        : (await import('./b2b/B2bRegister.jsx')).default)
  : (await import('./AppV2')).default

const root = document.getElementById('root')
const application = <React.StrictMode>{privateRoute?<LanguageProvider><div className="b2b-private-shell"><header className="b2b-site-header"><a className="b2b-brand" href="/">SEEDTRADE.EU</a><div className="header-actions"><B2bNavigation/><LanguageSelector/></div></header><App/><div className="b2b-cookie-footer"><CookiePreferencesLink/></div><AnalyticsConsent registration={pathname==='/b2b/register'}/></div></LanguageProvider>:<App/>}</React.StrictMode>

if (root) {
  // Private pages have no pre-rendered HTML. Do not hydrate unrelated SSR markup.
  if (!privateRoute && root.hasChildNodes()) hydrateRoot(root, application)
  else createRoot(root).render(application)
} else {
  console.error('SeedTrade bootstrap failed: #root was not found')
}
