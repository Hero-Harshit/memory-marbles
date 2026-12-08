import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FONT_OPTIONS } from '../data/fonts';
import { generateDemoMemories } from '../data/demoData';
import { CONTENT } from '../data/content';
import {
  DEFAULT_MARBLE_SETTINGS,
  normalizeMemoriesList,
  sanitizeMarbleSettings,
} from '../utils/storage';

export default function Settings({
  allMemories,
  setAllMemories,
  userName,
  setUserName,
  triggerNotification,
  marbleSettings,
  setMarbleSettings,
  selectedFont,
  setSelectedFont,
}) {
  const [tempName, setTempName] = useState(userName);
  const [prevUserName, setPrevUserName] = useState(userName);
  const [draftNumbers, setDraftNumbers] = useState({});
  const [resetStep, setResetStep] = useState(0); // 0 = closed, 1 = warning 1, 2 = final confirmation
  const [pendingImport, setPendingImport] = useState(null); // { memories, userName }
  const fileInputRef = useRef(null);

  if (userName !== prevUserName) {
    setPrevUserName(userName);
    setTempName(userName);
  }

  useEffect(() => {
    if (resetStep === 0 && !pendingImport) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setResetStep(0);
        setPendingImport(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetStep, pendingImport]);

  const handleNameChange = (e) => {
    const newName = e.target.value;
    setTempName(newName);

    if (newName.trim() !== '') {
      const finalName = newName.trim();
      setUserName(finalName);

      const otherData = JSON.parse(localStorage.getItem('otherdata') || '{}');
      otherData.userName = finalName;
      localStorage.setItem('otherdata', JSON.stringify(otherData));
    }
  };

  const handleNameBlur = () => {
    if (tempName.trim() === '') {
      setTempName(userName || 'User');
    }
  };

  // Load Demo Data
  const handleLoadDemoData = (mode = 'replace') => {
    const demoMemories = generateDemoMemories();
    let updated;
    if (mode === 'append') {
      updated = [...allMemories, ...demoMemories];
      triggerNotification('Added 55 demo marbles to your collection!', '#c084fc');
    } else {
      updated = demoMemories;
      triggerNotification('Demo Vault Loaded! 55 unique marbles now on display.', '#69f0ae');
    }
    setAllMemories(updated);
  };

  // Toggle Marble Setting
  const handleToggleSetting = (key) => {
    const currentSettings = sanitizeMarbleSettings(marbleSettings);
    const updated = {
      ...currentSettings,
      [key]: !currentSettings[key],
    };
    setMarbleSettings(updated);
    localStorage.setItem('marbleSettings', JSON.stringify(updated));
    triggerNotification(CONTENT.settings.alerts.settingUpdated, '#66bb6a');
  };

  const handleNumberInput = (key, valStr, min, max) => {
    setDraftNumbers((prev) => ({ ...prev, [key]: valStr }));
    if (valStr === '') return;

    let num = parseInt(valStr, 10);
    if (Number.isNaN(num)) return;
    if (num > max) num = max;
    if (num < min) num = min;

    const updated = sanitizeMarbleSettings({
      ...marbleSettings,
      [key]: num,
    });
    setMarbleSettings(updated);
    localStorage.setItem('marbleSettings', JSON.stringify(updated));
  };

  const handleNumberBlur = (key) => {
    setDraftNumbers((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleResetVisualDefaults = () => {
    const updated = { ...DEFAULT_MARBLE_SETTINGS };
    setDraftNumbers({});
    setMarbleSettings(updated);
    localStorage.setItem('marbleSettings', JSON.stringify(updated));
    triggerNotification('Visual settings restored to defaults.', '#93c5fd');
  };

  // Export JSON
  const handleExport = () => {
    if (allMemories.length === 0) {
      triggerNotification(CONTENT.settings.alerts.exportEmpty, '#ffa726');
      return;
    }

    const exportData = {
      version: 2,
      exportedAt: new Date().toISOString(),
      memories: allMemories,
      otherData: { userName },
    };

    const file = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;

    const now = new Date();
    const dateStr = `${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}`;
    link.download = `MyMemories_${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    triggerNotification(CONTENT.settings.alerts.exportSuccess, '#66bb6a');
  };

  // Import JSON
  const applyImport = (mode) => {
    if (!pendingImport) return;
    const { memories: importedMemories, userName: importedUserName } = pendingImport;

    if (mode === 'merge') {
      const existingIds = new Set(allMemories.map((m) => m.id));
      const newItems = importedMemories.filter((m) => !existingIds.has(m.id));
      setAllMemories([...allMemories, ...newItems]);
      triggerNotification(
        `${CONTENT.settings.alerts.importMergedPrefix}${newItems.length}${CONTENT.settings.alerts.importMergedSuffix}`,
        '#66bb6a'
      );
    } else {
      setAllMemories(importedMemories);
      if (importedUserName) {
        setUserName(importedUserName);
        localStorage.setItem('otherdata', JSON.stringify({ userName: importedUserName }));
      }
      triggerNotification(CONTENT.settings.alerts.importSuccess, '#66bb6a');
    }

    setPendingImport(null);
  };

  const handleImport = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const importedData = JSON.parse(e.target.result);
        const rawList = Array.isArray(importedData) ? importedData : importedData.memories;
        if (!Array.isArray(rawList)) {
          throw new Error('Invalid format: memories should be an array');
        }
        const looksValid = rawList.every(
          (item) =>
            item &&
            typeof item === 'object' &&
            (typeof item.emotion === 'string' || typeof item.title === 'string' || typeof item.description === 'string')
        );
        if (!looksValid) {
          throw new Error('Invalid format: memory entries are malformed');
        }

        const normalizedMemories = normalizeMemoriesList(rawList);
        const importedUserName =
          typeof importedData?.otherData?.userName === 'string' && importedData.otherData.userName.trim()
            ? importedData.otherData.userName.trim()
            : userName;

        if (allMemories.length > 0) {
          setPendingImport({ memories: normalizedMemories, userName: importedUserName });
        } else {
          setAllMemories(normalizedMemories);
          setUserName(importedUserName);
          localStorage.setItem('otherdata', JSON.stringify({ userName: importedUserName }));
          triggerNotification(CONTENT.settings.alerts.importSuccess, '#66bb6a');
        }
      } catch {
        triggerNotification(CONTENT.settings.alerts.importError, '#ef5350');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const triggerImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleConfirmClearMuseum = () => {
    setAllMemories([]);
    setResetStep(0);
    triggerNotification(CONTENT.settings.alerts.clearSuccess, '#ef5350');
  };

  const getNumValue = (key, fallback) => {
    if (draftNumbers[key] !== undefined) return draftNumbers[key];
    return marbleSettings?.[key] !== undefined ? marbleSettings[key] : fallback;
  };

  const toggleItems = [
    { key: 'showAuras', meta: CONTENT.settings.customization.auras },
    { key: 'magneticRepulsion', meta: CONTENT.settings.customization.magnetic },
    { key: 'randomDancing', meta: CONTENT.settings.customization.dancing },
    { key: 'pixieDust', meta: CONTENT.settings.customization.pixieDust },
    { key: 'showLabels', meta: CONTENT.settings.customization.showLabels },
  ];

  return (
    <div className="settings-layout">
      <div className="header-hero">
        <h1>{CONTENT.settings.heroTitle}</h1>
        <p>{CONTENT.settings.heroSubtitle}</p>
      </div>

      <div className="settings-dashboard-grid">
        {/* Left Column: Personalization & Marble Effects */}
        <div className="settings-column">
          {/* Profile settings */}
          <div className="glass-panel settings-card">
            <div className="settings-row">
              <div className="settings-info">
                <h3>{CONTENT.settings.identification.title}</h3>
                <p>{CONTENT.settings.identification.description}</p>
              </div>
              <div className="settings-input-group">
                <input
                  type="text"
                  className="settings-text-input"
                  value={tempName}
                  onChange={handleNameChange}
                  onBlur={handleNameBlur}
                  placeholder={CONTENT.settings.identification.placeholder}
                  maxLength={30}
                  aria-label={CONTENT.settings.identification.title}
                />
              </div>
            </div>
          </div>

          {/* Marble Customization Settings */}
          <div className="glass-panel settings-card">
            <div
              className="settings-info"
              style={{
                marginBottom: '1.5rem',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                paddingBottom: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h3>{CONTENT.settings.customization.title}</h3>
                <p>{CONTENT.settings.customization.description}</p>
              </div>
              <button
                type="button"
                className="filter-tab"
                onClick={handleResetVisualDefaults}
                title="Reset sliders and toggles to defaults"
              >
                Reset Defaults
              </button>
            </div>

            {toggleItems.map((item, idx) => {
              const isOn = Boolean(marbleSettings?.[item.key]);
              return (
                <div
                  key={item.key}
                  className="settings-row"
                  style={{
                    marginBottom: '1rem',
                    borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none',
                    paddingTop: idx > 0 ? '1rem' : 0,
                  }}
                >
                  <div className="settings-info">
                    <h4 style={{ margin: 0, fontWeight: 600 }}>{item.meta.title}</h4>
                    <p style={{ margin: 0, opacity: 0.65, fontSize: '0.9rem' }}>{item.meta.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    aria-label={item.meta.title}
                    className={`toggle-switch ${isOn ? 'on' : 'off'}`}
                    onClick={() => handleToggleSetting(item.key)}
                  >
                    <div className="toggle-knob" />
                  </button>
                </div>
              );
            })}

            <div className="settings-row" style={{ marginBottom: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
              <div className="settings-info">
                <h4 style={{ margin: 0, fontWeight: 600 }}>{CONTENT.settings.customization.speed.title}</h4>
                <p style={{ margin: 0, opacity: 0.65, fontSize: '0.9rem' }}>{CONTENT.settings.customization.speed.description}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={marbleSettings?.hoverSpeed ?? 5}
                  onChange={(e) => handleNumberInput('hoverSpeed', e.target.value, 0, 10)}
                  style={{ width: '100px', accentColor: '#c084fc', cursor: 'pointer' }}
                  aria-label="Hovering speed slider"
                />
                <input
                  type="number"
                  min="0"
                  max="10"
                  className="no-spinners settings-number-box"
                  value={getNumValue('hoverSpeed', 5)}
                  onChange={(e) => handleNumberInput('hoverSpeed', e.target.value, 0, 10)}
                  onBlur={() => handleNumberBlur('hoverSpeed')}
                  aria-label="Hovering speed value"
                />
              </div>
            </div>

            <div className="settings-row" style={{ marginBottom: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
              <div className="settings-info">
                <h4 style={{ margin: 0, fontWeight: 600 }}>{CONTENT.settings.customization.intensity.title}</h4>
                <p style={{ margin: 0, opacity: 0.65, fontSize: '0.9rem' }}>{CONTENT.settings.customization.intensity.description}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={marbleSettings?.hoverIntensity ?? 5}
                  onChange={(e) => handleNumberInput('hoverIntensity', e.target.value, 0, 10)}
                  style={{ width: '100px', accentColor: '#f472b6', cursor: 'pointer' }}
                  aria-label="Hovering intensity slider"
                />
                <input
                  type="number"
                  min="0"
                  max="10"
                  className="no-spinners settings-number-box"
                  value={getNumValue('hoverIntensity', 5)}
                  onChange={(e) => handleNumberInput('hoverIntensity', e.target.value, 0, 10)}
                  onBlur={() => handleNumberBlur('hoverIntensity')}
                  aria-label="Hovering intensity value"
                />
              </div>
            </div>

            <div className="settings-row" style={{ marginBottom: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
              <div className="settings-info">
                <h4 style={{ margin: 0, fontWeight: 600 }}>{CONTENT.settings.customization.size.title}</h4>
                <p style={{ margin: 0, opacity: 0.65, fontSize: '0.9rem' }}>{CONTENT.settings.customization.size.description}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={marbleSettings?.marbleSize ?? 5}
                  onChange={(e) => handleNumberInput('marbleSize', e.target.value, 1, 10)}
                  style={{ width: '100px', accentColor: '#c084fc', cursor: 'pointer' }}
                  aria-label="Marble size slider"
                />
                <input
                  type="number"
                  min="1"
                  max="10"
                  className="no-spinners settings-number-box"
                  value={getNumValue('marbleSize', 5)}
                  onChange={(e) => handleNumberInput('marbleSize', e.target.value, 1, 10)}
                  onBlur={() => handleNumberBlur('marbleSize')}
                  aria-label="Marble size value"
                />
              </div>
            </div>

            <div className="settings-row" style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
              <div className="settings-info">
                <h4 style={{ margin: 0, fontWeight: 600 }}>{CONTENT.settings.customization.density.title}</h4>
                <p style={{ margin: 0, opacity: 0.65, fontSize: '0.9rem' }}>{CONTENT.settings.customization.density.description}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={marbleSettings?.marbleDensity ?? 5}
                  onChange={(e) => handleNumberInput('marbleDensity', e.target.value, 1, 10)}
                  style={{ width: '100px', accentColor: '#60a5fa', cursor: 'pointer' }}
                  aria-label="Marble density slider"
                />
                <input
                  type="number"
                  min="1"
                  max="10"
                  className="no-spinners settings-number-box"
                  value={getNumValue('marbleDensity', 5)}
                  onChange={(e) => handleNumberInput('marbleDensity', e.target.value, 1, 10)}
                  onBlur={() => handleNumberBlur('marbleDensity')}
                  aria-label="Marble density value"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Demo Vault & Data Management */}
        <div className="settings-column">
          <div className="glass-panel settings-card">
            <div className="settings-info" style={{ marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{CONTENT.settings.demo.title}</h3>
                  <p style={{ margin: '5px 0 0 0' }}>{CONTENT.settings.demo.description}</p>
                </div>
                <span
                  className="preview-tag"
                  style={{ background: 'rgba(192, 132, 252, 0.25)', color: '#e9d5ff', border: '1px solid rgba(192, 132, 252, 0.35)', padding: '4px 12px', borderRadius: '15px' }}
                >
                  {CONTENT.settings.demo.badge}
                </span>
              </div>
            </div>

            <div className="settings-row" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'flex-start' }}>
              <p style={{ margin: 0, opacity: 0.85, fontSize: '0.95rem', lineHeight: '1.5' }}>
                {CONTENT.settings.demo.text}
              </p>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', width: '100%', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn-premium"
                  onClick={() => handleLoadDemoData('replace')}
                  style={{
                    background: 'linear-gradient(135deg, rgba(147, 197, 253, 0.25) 0%, rgba(192, 132, 252, 0.25) 100%)',
                    borderColor: '#c084fc',
                    color: '#fff',
                    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.25)',
                    flex: '1 1 auto',
                  }}
                >
                  {CONTENT.settings.demo.buttonReplace}
                </button>
                <button
                  type="button"
                  className="btn-premium"
                  onClick={() => handleLoadDemoData('append')}
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    borderColor: 'rgba(255, 255, 255, 0.2)',
                    color: '#e2e8f0',
                    flex: '1 1 auto',
                  }}
                >
                  {CONTENT.settings.demo.buttonAppend}
                </button>
              </div>
            </div>
          </div>

          <div className="glass-panel settings-card">
            <div className="settings-row" style={{ marginBottom: '1.5rem' }}>
              <div className="settings-info">
                <h3>{CONTENT.settings.dataManagement.exportTitle}</h3>
                <p>{CONTENT.settings.dataManagement.exportDescription}</p>
              </div>
              <button
                type="button"
                className="btn-premium"
                onClick={handleExport}
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 15px rgba(0, 0, 0, 0.1)',
                }}
              >
                {CONTENT.settings.dataManagement.exportButton}
              </button>
            </div>

            <div className="settings-row" style={{ marginBottom: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.5rem' }}>
              <div className="settings-info">
                <h3>{CONTENT.settings.dataManagement.importTitle}</h3>
                <p>{CONTENT.settings.dataManagement.importDescription}</p>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImport}
                accept=".json,application/json"
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn-premium"
                onClick={triggerImportClick}
                style={{
                  background: 'rgba(105, 240, 174, 0.2)',
                  color: '#69f0ae',
                  border: '1px solid rgba(105, 240, 174, 0.3)',
                  boxShadow: '0 4px 15px rgba(105, 240, 174, 0.1)',
                }}
              >
                {CONTENT.settings.dataManagement.importButton}
              </button>
            </div>

            <div className="settings-row" style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.5rem' }}>
              <div className="settings-info">
                <h3>{CONTENT.settings.dataManagement.resetTitle}</h3>
                <p style={{ color: '#f87171', fontWeight: 'bold' }}>{CONTENT.settings.dataManagement.resetDescription}</p>
              </div>
              <button
                type="button"
                className="btn-premium"
                onClick={() => setResetStep(1)}
                style={{
                  background: 'rgba(255, 82, 82, 0.2)',
                  color: '#ff5252',
                  border: '1px solid rgba(255, 82, 82, 0.3)',
                  boxShadow: '0 4px 15px rgba(255, 82, 82, 0.1)',
                }}
              >
                {CONTENT.settings.dataManagement.resetButton}
              </button>
            </div>
          </div>
        </div>

        {/* Full-width Row: Typography & Font Style */}
        <div className="settings-card full-width glass-panel" style={{ padding: '2rem' }}>
          <div className="settings-info" style={{ marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '12px' }}>
            <h3>{CONTENT.settings.typography.title}</h3>
            <p>{CONTENT.settings.typography.description}</p>
          </div>

          <div className="font-options-grid">
            {FONT_OPTIONS.map((font) => {
              const isSelected = (selectedFont || 'cute') === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  className={`font-option-card ${isSelected ? 'selected' : ''}`}
                  style={{ textAlign: 'left' }}
                  onClick={() => {
                    if (setSelectedFont) {
                      setSelectedFont(font.id);
                      triggerNotification(
                        `${CONTENT.settings.alerts.themeUpdatedPrefix}${font.name}${CONTENT.settings.alerts.themeUpdatedSuffix}`,
                        '#c084fc'
                      );
                    }
                  }}
                >
                  <div className="font-card-header" style={{ width: '100%' }}>
                    <span className="font-card-name">{font.name}</span>
                    <span className="font-card-badge">{font.badge}</span>
                  </div>
                  <div className="font-card-preview" style={{ fontFamily: font.headingFont }}>
                    {font.preview}
                  </div>
                  <p className="font-card-sample" style={{ fontFamily: font.bodyFont }}>
                    "{font.sampleText}"
                  </p>
                  <div className="font-card-footer" style={{ width: '100%' }}>
                    <span className="font-card-desc">{font.description}</span>
                    <div className="font-radio-indicator">{isSelected && <span className="radio-dot" />}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Double-Confirmation Reset Modal */}
      {resetStep > 0 &&
        createPortal(
          <div className="modal-overlay active" onClick={() => setResetStep(0)}>
            <div
              className="modal-card"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              style={{ '--glow-color': 'rgba(239, 68, 68, 0.45)', maxWidth: '460px' }}
            >
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setResetStep(0)}
                aria-label="Cancel reset"
              >
                ✕
              </button>
              <h2 className="modal-emotion-title" style={{ color: '#f87171', fontSize: '1.5rem' }}>
                {resetStep === 1 ? `⚠️ ${CONTENT.settings.alerts.clearTitle1}` : `🔥 ${CONTENT.settings.alerts.clearTitle2}`}
              </h2>
              <p style={{ marginTop: '0.75rem', lineHeight: 1.6, opacity: 0.9 }}>
                {resetStep === 1 ? CONTENT.settings.alerts.clearWarning1 : CONTENT.settings.alerts.clearWarning2}
              </p>
              <div className="modal-actions-row" style={{ marginTop: '1.5rem' }}>
                <button
                  type="button"
                  className="modal-action-btn cancel"
                  onClick={() => setResetStep(0)}
                >
                  Cancel
                </button>
                {resetStep === 1 ? (
                  <button
                    type="button"
                    className="modal-action-btn delete"
                    onClick={() => setResetStep(2)}
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    className="modal-action-btn danger-confirm"
                    onClick={handleConfirmClearMuseum}
                  >
                    Shatter All Marbles
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Import Merge vs Replace Modal */}
      {pendingImport &&
        createPortal(
          <div className="modal-overlay active" onClick={() => setPendingImport(null)}>
            <div
              className="modal-card"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              style={{ '--glow-color': 'rgba(105, 240, 174, 0.4)', maxWidth: '480px' }}
            >
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPendingImport(null)}
                aria-label="Cancel import"
              >
                ✕
              </button>
              <h2 className="modal-emotion-title" style={{ color: '#69f0ae', fontSize: '1.5rem' }}>
                Restore Backup ({pendingImport.memories.length} Marbles)
              </h2>
              <p style={{ marginTop: '0.75rem', lineHeight: 1.6, opacity: 0.9 }}>
                You currently have {allMemories.length} preserved memories in your museum. Would you like to merge the new memories into your existing collection or replace your entire vault?
              </p>
              <div className="modal-actions-row" style={{ marginTop: '1.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="modal-action-btn cancel"
                  onClick={() => setPendingImport(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="modal-action-btn edit"
                  onClick={() => applyImport('merge')}
                >
                  Merge with Existing
                </button>
                <button
                  type="button"
                  className="modal-action-btn save"
                  onClick={() => applyImport('replace')}
                >
                  Replace Vault
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
