import { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from './components/Navbar';
import CreateMemory from './components/CreateMemory';
import MyMuseum from './components/MyMuseum';
import Settings from './components/Settings';
import AboutUs from './components/AboutUs';
import PixieDust from './components/PixieDust';
import Profile from './components/Profile';
import { FONT_OPTIONS } from './data/fonts';
import {
  loadMemoriesFromStorage,
  saveMemoriesToStorage,
  loadMarbleSettings,
} from './utils/storage';
import './App.css';

const VALID_PAGES = ['create', 'museum', 'profile', 'settings', 'about'];

function getPageFromHash() {
  if (typeof window === 'undefined') return 'create';
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return VALID_PAGES.includes(hash) ? hash : 'create';
}

export default function App() {
  const [activePage, setActivePageState] = useState(getPageFromHash);
  const [allMemories, setAllMemories] = useState([]);
  const [isHydrated, setIsHydrated] = useState(false);

  const [userName, setUserName] = useState(() => {
    try {
      const stored = localStorage.getItem('otherdata');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.userName) return parsed.userName;
      }
    } catch (e) {
      console.error('Failed to load user name:', e);
    }
    return 'User';
  });

  const [selectedFont, setSelectedFont] = useState(() => {
    try {
      const stored = localStorage.getItem('selectedFont');
      if (stored && FONT_OPTIONS.some((f) => f.id === stored)) {
        return stored;
      }
    } catch (e) {
      console.error('Failed to load selected font:', e);
    }
    return 'cute';
  });

  const [marbleSettings, setMarbleSettings] = useState(loadMarbleSettings);

  const [notification, setNotification] = useState({
    active: false,
    text: '',
    bulletColor: '#fff',
  });
  const notificationTimerRef = useRef(null);

  const setActivePage = useCallback((page) => {
    const next = VALID_PAGES.includes(page) ? page : 'create';
    setActivePageState(next);
    if (typeof window !== 'undefined' && window.location.hash !== `#${next}`) {
      window.location.hash = next;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Sync browser Back/Forward hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      setActivePageState(getPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Hydrate memories from IndexedDB (with automatic localStorage migration)
  useEffect(() => {
    let active = true;
    loadMemoriesFromStorage().then((loaded) => {
      if (!active) return;
      setAllMemories(loaded);
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist memories whenever updated after initial hydration
  useEffect(() => {
    if (!isHydrated) return;
    saveMemoriesToStorage(allMemories);
  }, [allMemories, isHydrated]);

  // Dynamically apply selected font to root CSS variables
  useEffect(() => {
    const fontObj = FONT_OPTIONS.find((f) => f.id === selectedFont) || FONT_OPTIONS[0];
    document.documentElement.style.setProperty('--font-heading', fontObj.headingFont);
    document.documentElement.style.setProperty('--font-body', fontObj.bodyFont);
    try {
      localStorage.setItem('selectedFont', selectedFont);
    } catch (e) {
      console.error('Failed to persist font choice:', e);
    }
  }, [selectedFont]);

  // Clean up notification timer on unmount
  useEffect(() => {
    return () => {
      if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
      }
    };
  }, []);

  const triggerNotification = useCallback((text, bulletColor = '#fff') => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setNotification({
      active: true,
      text,
      bulletColor,
    });
    notificationTimerRef.current = setTimeout(() => {
      setNotification((prev) => ({
        ...prev,
        active: false,
      }));
      notificationTimerRef.current = null;
    }, 2800);
  }, []);

  const renderPage = () => {
    if (!isHydrated) {
      return (
        <div className="hydrating-vault-state">
          <div className="marble-3d hydrating-orb" />
          <p>Opening your memory vault...</p>
        </div>
      );
    }

    switch (activePage) {
      case 'create':
        return (
          <CreateMemory
            allMemories={allMemories}
            setAllMemories={setAllMemories}
            setActivePage={setActivePage}
            triggerNotification={triggerNotification}
          />
        );
      case 'museum':
        return (
          <MyMuseum
            allMemories={allMemories}
            setAllMemories={setAllMemories}
            setActivePage={setActivePage}
            marbleSettings={marbleSettings}
            triggerNotification={triggerNotification}
          />
        );
      case 'settings':
        return (
          <Settings
            allMemories={allMemories}
            setAllMemories={setAllMemories}
            userName={userName}
            setUserName={setUserName}
            triggerNotification={triggerNotification}
            marbleSettings={marbleSettings}
            setMarbleSettings={setMarbleSettings}
            selectedFont={selectedFont}
            setSelectedFont={setSelectedFont}
          />
        );
      case 'profile':
        return <Profile allMemories={allMemories} userName={userName} />;
      case 'about':
        return <AboutUs />;
      default:
        return (
          <CreateMemory
            allMemories={allMemories}
            setAllMemories={setAllMemories}
            setActivePage={setActivePage}
            triggerNotification={triggerNotification}
          />
        );
    }
  };

  return (
    <div className="app-container museum-theme">
      {marbleSettings.pixieDust !== false && <PixieDust />}
      <div
        className={`glass-panel notification-banner ${notification.active ? 'active' : ''}`}
        role="status"
        aria-live="polite"
      >
        <span
          className="notification-bullet"
          style={{
            backgroundColor: notification.bulletColor,
            color: notification.bulletColor,
          }}
        />
        <span>{notification.text}</span>
      </div>

      <Navbar
        activePage={activePage}
        setActivePage={setActivePage}
        memoryCount={allMemories.length}
      />

      <main className="page-content">{renderPage()}</main>
    </div>
  );
}
