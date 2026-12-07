import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../state/AuthContext'
import { useState, useEffect, useRef } from 'react'
import NotificationBell from './NotificationBell'
import { getBrandInitials } from '../utils/branding'
import { getNavigationSections } from '../utils/navigation'
import { useTour } from '../state/TourContext'
import {
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react'

const SIDEBAR_COLLAPSED_KEY = 'aulaaldia-sidebar-collapsed'

export default function Sidebar() {
  const {
    user,
    logout,
    activeTenantBranding,
  } = useAuth()
  const { isActive: isTourActive, currentModule } = useTour()
  const navigate = useNavigate()
  const location = useLocation()
  const [showLogoImage, setShowLogoImage] = useState(true)

  const [collapsed, setCollapsed] = useState(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
      // Set class immediately on initial render to avoid layout flash
      if (stored) document.body.classList.add('sidebar-collapsed')
      return stored
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuTrigger = useRef(null)
  const menuClose = useRef(null)

  // Sync has-sidebar body class — lets public pages opt out of sidebar margin
  useEffect(() => {
    document.body.classList.toggle('has-sidebar', !!user)
  }, [user])

  // Sync body class and persist collapsed state
  useEffect(() => {
    document.body.classList.toggle('sidebar-collapsed', collapsed)
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed))
    } catch {
      // ignore
    }
  }, [collapsed])

  // Close the menu when the URL changes.
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  // Move focus into the drawer when it opens, keeping Escape available.
  useEffect(() => {
    if (!mobileOpen) return
    const content = document.querySelector('.app-body')
    const skipLink = document.querySelector('.skip-link')
    content?.setAttribute('inert', '')
    skipLink?.setAttribute('inert', '')
    const mobileViewport = window.matchMedia('(max-width: 768px)')
    const focusFrame = requestAnimationFrame(() => menuClose.current?.focus({ preventScroll: true }))

    function handleKeyDown(e) {
      if (e.key === 'Escape') closeMenu()
    }
    function handleResize(event) {
      if (!event.matches) setMobileOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    mobileViewport.addEventListener('change', handleResize)
    return () => {
      cancelAnimationFrame(focusFrame)
      content?.removeAttribute('inert')
      skipLink?.removeAttribute('inert')
      document.removeEventListener('keydown', handleKeyDown)
      mobileViewport.removeEventListener('change', handleResize)
    }
  }, [mobileOpen])

  useEffect(() => {
    setShowLogoImage(true)
  }, [activeTenantBranding.sidebarLogoUrl])

  useEffect(() => {
    if (!isTourActive || !currentModule?.tourId) return

    const target = document.querySelector(`[data-tour-id="${currentModule.tourId}"]`)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [currentModule?.tourId, isTourActive])

  function onLogout() {
    logout()
    navigate('/login')
  }

  function closeMenu() {
    setMobileOpen(false)
    menuTrigger.current?.focus({ preventScroll: true })
  }

  function isActive(path) {
    if (path === '/') return location.pathname === '/' || location.pathname === '/dashboard'
    return location.pathname === path || location.pathname.startsWith(path + '/')
  }

  // Don't render sidebar on public/auth pages
  if (!user) return null

  const navSections = getNavigationSections(user, { surface: 'sidebar' })
  const isTourPromptingNavigation =
    isTourActive &&
    Boolean(currentModule?.tourId) &&
    location.pathname !== currentModule?.to

  const sidebarClasses = [
    'sidebar',
    collapsed ? 'sidebar--collapsed' : '',
    mobileOpen ? 'sidebar--mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const brandName = activeTenantBranding.displayName
  const logoInitials = getBrandInitials(brandName)
  const logoUrl = activeTenantBranding.sidebarLogoUrl
  const showImageLogo = Boolean(logoUrl) && showLogoImage

  return (
    <>
      {/* Mobile hamburger — fixed top-left, only visible on mobile */}
      <button
        ref={menuTrigger}
        type="button"
        className="sidebar-hamburger"
        onClick={() => setMobileOpen(true)}
        aria-label="Abrir menú"
        aria-expanded={mobileOpen}
        aria-controls="sidebar"
        tabIndex={mobileOpen ? -1 : undefined}
      >
        <Menu size={22} aria-hidden="true" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={closeMenu}
          tabIndex={-1}
          aria-hidden="true"
        />
      )}

      <aside id="sidebar" className={sidebarClasses} aria-label="Navegación principal">
        {/* Brand + collapse toggle */}
        <div className="sidebar__brand">
          <Link to="/" className="sidebar__logo" aria-label={`${brandName} — Inicio`} title={brandName}>
            {showImageLogo ? (
              <img
                src={logoUrl}
                className="sidebar__logo-image"
                alt=""
                width="32"
                height="32"
                onError={() => setShowLogoImage(false)}
              />
            ) : (
              <span className="sidebar__logo-icon" aria-hidden="true">{logoInitials}</span>
            )}
            <span className="sidebar__logo-text">{brandName}</span>
          </Link>

          {/* Close button on mobile */}
          <button
            ref={menuClose}
            type="button"
            className="sidebar__close-btn"
            onClick={closeMenu}
            aria-label="Cerrar menú"
          >
            <X size={18} aria-hidden="true" />
          </button>

          {/* Collapse toggle — desktop only */}
          <button
            type="button"
            className="sidebar__collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
            title={collapsed ? 'Expandir' : 'Colapsar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Main navigation */}
        <nav id="sidebar-nav" className="sidebar__nav" aria-label="Navegación">
          {navSections.map(({ id, label, items }) => (
            <div key={id} className="sidebar__section" role="group" aria-label={label}>
              <p className="sidebar__section-title">{label}</p>
              {items.map(({ key, to, label: itemLabel, icon: Icon, tourId }) => (
                <Link
                  key={key}
                  to={to}
                  className={`sidebar__nav-item ${isActive(to) ? 'sidebar__nav-item--active' : ''} ${isTourPromptingNavigation && currentModule?.tourId === tourId ? 'sidebar__nav-item--tour-target' : ''}`}
                  aria-current={isActive(to) ? 'page' : undefined}
                  aria-label={collapsed ? itemLabel : undefined}
                  title={collapsed ? itemLabel : undefined}
                  data-tour-id={tourId || undefined}
                >
                  <span className="sidebar__nav-icon">
                    <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="sidebar__nav-label">{itemLabel}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>

        {/* Bottom: notifications + profile + logout */}
        <div className="sidebar__footer">
          <NotificationBell sidebarMode={true} collapsed={collapsed && !mobileOpen} />
          <Link
            to="/profile"
            className={`sidebar__nav-item sidebar__profile ${isActive('/profile') ? 'sidebar__nav-item--active' : ''}`}
            aria-current={isActive('/profile') ? 'page' : undefined}
            aria-label="Mi perfil"
            title={collapsed ? 'Mi perfil' : undefined}
          >
            <span className="sidebar__nav-icon">
              <User size={19} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="sidebar__nav-label">Mi perfil</span>
          </Link>

          <button
            type="button"
            className="sidebar__nav-item sidebar__logout"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            title={collapsed ? 'Salir' : undefined}
          >
            <span className="sidebar__nav-icon">
              <LogOut size={19} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="sidebar__nav-label">Salir</span>
          </button>
        </div>
      </aside>
    </>
  )
}
