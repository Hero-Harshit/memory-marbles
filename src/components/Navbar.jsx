import { useState, useEffect } from 'react';
import logoImg from '../assets/logo.webp';
import { CONTENT } from '../data/content';

export default function Navbar({ activePage, setActivePage, memoryCount = 0 }) {
  const [isNavOpen, setIsNavOpen] = useState(false);

  const toggleNav = () => {
    setIsNavOpen((prev) => !prev);
  };

  const closeAll = () => {
    setIsNavOpen(false);
  };

  const navigateTo = (page) => {
    setActivePage(page);
    closeAll();
  };

  useEffect(() => {
    if (!isNavOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNavOpen]);

  const navItems = [
    { id: 'museum', label: CONTENT.navbar.navItems.museum, badge: memoryCount > 0 ? memoryCount : null },
    { id: 'create', label: CONTENT.navbar.navItems.create },
    { id: 'profile', label: CONTENT.navbar.navItems.profile },
    { id: 'settings', label: CONTENT.navbar.navItems.settings },
    { id: 'about', label: CONTENT.navbar.navItems.about }
  ];

  return (
    <>
      <nav className="navigation-bar" aria-label="Primary Navigation">
        {/* Brand Logo on Left */}
        <button
          type="button"
          className="nav-brand"
          onClick={() => navigateTo('museum')}
          title={`${CONTENT.global.brandName} Home`}
          style={{ background: 'transparent', border: 'none' }}
        >
          <img src={logoImg} alt={`${CONTENT.global.brandName} Logo`} className="nav-brand-logo" />
          <span className="brand-name">{CONTENT.global.brandName}</span>
        </button>

        {/* Top-Right Navigation Pill Bar (Always visible on desktop) */}
        <div className="top-right-nav-links">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                id={`nav-link-${item.id}`}
                className={`top-nav-btn ${isActive ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="nav-btn-label">{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="nav-count-badge">{item.badge}</span>
                )}
                {isActive && <span className="active-pill-glow" />}
              </button>
            );
          })}
        </div>

        {/* Mobile Hamburger Toggle (Strictly mobile screens only) */}
        <button
          type="button"
          id="hamburger-btn"
          className="hamburger-btn mobile-only-toggle"
          onClick={toggleNav}
          aria-label="Toggle Navigation Menu"
          aria-expanded={isNavOpen}
        >
          ☰
        </button>
      </nav>

      {/* Mobile Drawer Overlay */}
      <div
        className={`drawer-overlay ${isNavOpen ? 'active' : ''}`}
        onClick={closeAll}
      />

      {/* Right-Side Slide-out Drawer for Mobile */}
      <div
        className={`drawer drawer-right ${isNavOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={CONTENT.navbar.mobileTitle}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ margin: 0, paddingBottom: 0 }}>{CONTENT.navbar.mobileTitle}</h3>
          <button
            type="button"
            onClick={closeAll}
            aria-label="Close Navigation Menu"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#fff',
              fontSize: '1.4rem',
              cursor: 'pointer',
              opacity: 0.8
            }}
          >
            ✕
          </button>
        </div>

        <div className="drawer-nav-links">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={activePage === item.id ? 'active' : ''}
              onClick={() => navigateTo(item.id)}
              aria-current={activePage === item.id ? 'page' : undefined}
            >
              {item.label}
              {item.badge !== null && item.badge !== undefined ? ` (${item.badge})` : ''}
            </button>
          ))}
        </div>

        <div className="drawer-footer" style={{ marginTop: 'auto', textAlign: 'center', opacity: 0.6, fontSize: '0.85rem' }}>
          <p style={{ margin: 0 }}>{CONTENT.navbar.footerPrivacy}</p>
        </div>
      </div>
    </>
  );
}
