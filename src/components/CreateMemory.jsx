import { useState, useRef } from 'react';
import { EMOTIONS, getHybridDetails } from '../data/emotions';
import { CONTENT } from '../data/content';
import { generateId } from '../utils/storage';
import { MAX_PHOTOS_PER_MEMORY, processSelectedPhotos } from '../utils/imageUtils';

function getTodayInputValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dateInputToTimestamp(dateStr) {
  if (!dateStr) return Date.now();
  if (dateStr === getTodayInputValue()) return Date.now();
  const parsed = new Date(`${dateStr}T12:00:00`).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export default function CreateMemory({ allMemories, setAllMemories, triggerNotification }) {
  const [activeTab, setActiveTab] = useState('io1');
  const [selectedEmotion, setSelectedEmotion] = useState(null);
  const [isHybrid, setIsHybrid] = useState(false);
  const [secondaryTab, setSecondaryTab] = useState('io1');
  const [secondaryEmotion, setSecondaryEmotion] = useState(null);
  const [isCore, setIsCore] = useState(false);
  const [memoryDate, setMemoryDate] = useState(getTodayInputValue);
  const [photos, setPhotos] = useState([]);
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const photoInputRef = useRef(null);

  const tabEmotions = Object.values(EMOTIONS).filter((emotion) => emotion.era === activeTab);
  const secondaryTabEmotions = Object.values(EMOTIONS).filter((emotion) => emotion.era === secondaryTab);

  const handleEmotionSelect = (emotionId) => {
    setSelectedEmotion(emotionId);
    if (secondaryEmotion === emotionId) {
      setSecondaryEmotion(null);
    }
    setErrorMsg('');
  };

  const handleSecondarySelect = (emotionId) => {
    if (emotionId === selectedEmotion) return;
    setSecondaryEmotion((prev) => (prev === emotionId ? null : emotionId));
    setErrorMsg('');
  };

  const handlePhotoFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setIsProcessingPhotos(true);
    setErrorMsg('');
    try {
      const { photos: processed, skipped } = await processSelectedPhotos(fileList, photos.length);
      if (processed.length > 0) {
        setPhotos((prev) => [...prev, ...processed]);
        triggerNotification(CONTENT.createMemory.notifications.photoAdded, '#93c5fd');
      }
      if (skipped > 0) {
        setErrorMsg(`Only up to ${MAX_PHOTOS_PER_MEMORY} photos can be attached per memory.`);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not attach image.');
    } finally {
      setIsProcessingPhotos(false);
    }
  };

  const handleRemovePhoto = (photoId) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  };

  const hasSelectedPrimary = Boolean(selectedEmotion && EMOTIONS[selectedEmotion]);
  const hybridMeta = hasSelectedPrimary
    ? getHybridDetails(selectedEmotion, isHybrid ? secondaryEmotion : null)
    : null;

  const previewGradient = hybridMeta
    ? hybridMeta.gradient
    : 'radial-gradient(circle at 35% 35%, rgba(255,255,255,0.6) 0%, rgba(148,163,184,0.28) 55%, rgba(15,23,42,0.75) 100%)';
  const previewGlow = hybridMeta ? hybridMeta.glowColor : 'rgba(148, 163, 184, 0.35)';
  const focusColor = hybridMeta ? hybridMeta.primary.color : '#8b5cf6';
  const focusGlow = hybridMeta ? hybridMeta.primary.glowColor : 'rgba(139, 92, 246, 0.35)';

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedEmotion) {
      setErrorMsg(CONTENT.createMemory.errors.missingPrimary);
      return;
    }

    if (isHybrid && !secondaryEmotion) {
      setErrorMsg(CONTENT.createMemory.errors.missingSecondary);
      return;
    }

    if (!title.trim()) {
      setErrorMsg(CONTENT.createMemory.errors.missingTitle);
      return;
    }

    if (!description.trim()) {
      setErrorMsg(CONTENT.createMemory.errors.missingDescription);
      return;
    }

    const newMemory = {
      id: generateId('mem'),
      emotion: selectedEmotion,
      secondaryEmotion: isHybrid && secondaryEmotion ? secondaryEmotion : null,
      title: title.trim(),
      description: description.trim(),
      date: dateInputToTimestamp(memoryDate),
      isCore,
      photos,
    };

    const updatedMemories = [...allMemories, newMemory];
    setAllMemories(updatedMemories);

    // Reset Form
    setSelectedEmotion(null);
    setSecondaryEmotion(null);
    setIsHybrid(false);
    setIsCore(false);
    setMemoryDate(getTodayInputValue());
    setPhotos([]);
    setTitle('');
    setDescription('');
    setErrorMsg('');

    const notifMsg = newMemory.secondaryEmotion && hybridMeta
      ? `${CONTENT.createMemory.notifications.hybridSuccessPrefix}${hybridMeta.title}${CONTENT.createMemory.notifications.hybridSuccessSuffix}`
      : CONTENT.createMemory.notifications.pureSuccess;
    triggerNotification(notifMsg, EMOTIONS[newMemory.emotion].color);
  };

  const selectedEmotionData = selectedEmotion ? EMOTIONS[selectedEmotion] : null;

  return (
    <div className="create-memory-section">
      <div className="header-hero" style={{ marginBottom: '2rem' }}>
        <div className="header-hero-title-wrap">
          <h1>{CONTENT.createMemory.heroTitle}</h1>
        </div>
        <p>{CONTENT.createMemory.heroSubtitle}</p>
      </div>

      <div className="create-memory-dashboard">
        {/* Left Panel: Emotion Selector & Hybrid Mixer */}
        <div className="emotion-selector-panel glass-panel">
          <div className="emotion-select-header-box">
            <h3 className="emotion-select-header">
              {selectedEmotionData
                ? `${CONTENT.createMemory.stepOneSelectedPrefix}${selectedEmotionData.name}`
                : CONTENT.createMemory.stepOneDefault}
            </h3>
          </div>

          <div className="emotion-tabs-row">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'io1' ? 'active' : ''}`}
              onClick={() => setActiveTab('io1')}
            >
              {CONTENT.createMemory.tabsIO1}
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'io2' ? 'active' : ''}`}
              onClick={() => setActiveTab('io2')}
            >
              {CONTENT.createMemory.tabsIO2}
            </button>
          </div>

          <div className="emotions-grid">
            {tabEmotions.map((emotion) => {
              const isSelected = selectedEmotion === emotion.id;
              return (
                <button
                  key={emotion.id}
                  type="button"
                  className={`emotion-card ${isSelected ? 'selected' : ''}`}
                  style={{
                    '--glow-color': emotion.glowColor,
                    '--label-color': emotion.accentColor,
                  }}
                  onClick={() => handleEmotionSelect(emotion.id)}
                  aria-label={`Select ${emotion.name}`}
                  aria-pressed={isSelected}
                >
                  <div className="emotion-img-wrapper">
                    <img src={emotion.image} alt={emotion.name} />
                  </div>
                  <span className="emotion-label">{emotion.name}</span>
                </button>
              );
            })}
          </div>

          {/* Hybrid Mode Toggle Switch */}
          <div className="hybrid-toggle-banner" style={{ marginTop: '1.75rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.25rem' }}>
            <button
              type="button"
              role="switch"
              aria-checked={isHybrid}
              className="switch-row-btn"
              onClick={() => setIsHybrid((prev) => !prev)}
            >
              <div style={{ textAlign: 'left' }}>
                <h4 style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: '#f8fafc' }}>
                  {CONTENT.createMemory.hybridToggleTitle}
                </h4>
                <p style={{ margin: '3px 0 0 0', opacity: 0.7, fontSize: '0.8rem', fontFamily: 'var(--font-body)', fontWeight: 500 }}>
                  {CONTENT.createMemory.hybridToggleSubtitle}
                </p>
              </div>
              <div className={`toggle-switch ${isHybrid ? 'on' : 'off'}`}>
                <div className="toggle-knob" />
              </div>
            </button>

            {isHybrid && (
              <div className="secondary-emotion-picker" style={{ marginTop: '1.25rem', animation: 'fadeIn 0.3s ease' }}>
                <div className="emotion-tabs-row" style={{ marginBottom: '10px' }}>
                  <button
                    type="button"
                    className={`tab-btn ${secondaryTab === 'io1' ? 'active' : ''}`}
                    onClick={() => setSecondaryTab('io1')}
                    style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                  >
                    {CONTENT.createMemory.secondaryTabsIO1}
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${secondaryTab === 'io2' ? 'active' : ''}`}
                    onClick={() => setSecondaryTab('io2')}
                    style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                  >
                    {CONTENT.createMemory.secondaryTabsIO2}
                  </button>
                </div>

                <div className="emotions-grid secondary-grid">
                  {secondaryTabEmotions.map((emotion) => {
                    const isSelected = secondaryEmotion === emotion.id;
                    const isPrimary = selectedEmotion === emotion.id;
                    return (
                      <button
                        key={emotion.id}
                        type="button"
                        disabled={isPrimary}
                        className={`emotion-card mini ${isSelected ? 'selected' : ''} ${isPrimary ? 'disabled' : ''}`}
                        style={{
                          '--glow-color': emotion.glowColor,
                          '--label-color': emotion.accentColor,
                          opacity: isPrimary ? 0.3 : 1,
                        }}
                        onClick={() => handleSecondarySelect(emotion.id)}
                        title={isPrimary ? 'Already chosen as primary' : `Blend with ${emotion.name}`}
                        aria-pressed={isSelected}
                      >
                        <div className="emotion-img-wrapper" style={{ width: '36px', height: '36px' }}>
                          <img src={emotion.image} alt={emotion.name} />
                        </div>
                        <span className="emotion-label" style={{ fontSize: '0.7rem' }}>{emotion.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Core Memory Toggle */}
          <div className="core-toggle-banner" style={{ marginTop: '1.25rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.25rem' }}>
            <button
              type="button"
              role="switch"
              aria-checked={isCore}
              className="switch-row-btn"
              onClick={() => setIsCore((prev) => !prev)}
            >
              <div style={{ textAlign: 'left' }}>
                <h4 style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: isCore ? '#fde047' : '#f8fafc' }}>
                  {CONTENT.createMemory.coreToggleTitle}
                </h4>
                <p style={{ margin: '3px 0 0 0', opacity: 0.7, fontSize: '0.8rem', fontFamily: 'var(--font-body)', fontWeight: 500 }}>
                  {CONTENT.createMemory.coreToggleSubtitle}
                </p>
              </div>
              <div className={`toggle-switch ${isCore ? 'on' : 'off'}`}>
                <div className="toggle-knob" />
              </div>
            </button>
          </div>
        </div>

        {/* Right Panel: Memory Composer with Live Swirl Preview */}
        <form
          className={`memory-composer-panel glass-panel ${selectedEmotion ? `active-emotion-${selectedEmotion}` : ''}`}
          style={{
            transition: 'all 0.5s ease',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.2rem',
          }}
          onSubmit={handleSubmit}
        >
          {/* Real-time Interactive Marble Preview Box */}
          <div className={`live-marble-preview-card ${isCore ? 'core-preview' : ''}`}>
            <div className="preview-marble-stage">
              <div
                className={`marble-3d live-preview-orb ${hybridMeta?.isHybrid ? 'hybrid-swirl-orb' : ''} ${isCore ? 'core-marble' : ''}`}
                style={{
                  '--bg-grad': previewGradient,
                  '--glow-color': previewGlow,
                }}
              >
                <div className="marble-sparkle" />
                <div className="marble-core" />
              </div>
            </div>

            <div className="preview-marble-details">
              <div className="preview-badge-row">
                {hybridMeta ? (
                  <>
                    <span
                      className="preview-tag primary"
                      style={{ background: hybridMeta.primary.color + '33', color: hybridMeta.primary.accentColor }}
                    >
                      {hybridMeta.primary.label}
                    </span>
                    {hybridMeta.secondary && (
                      <>
                        <span className="preview-plus">+</span>
                        <span
                          className="preview-tag secondary"
                          style={{ background: hybridMeta.secondary.color + '33', color: hybridMeta.secondary.accentColor }}
                        >
                          {hybridMeta.secondary.label}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span className="preview-tag" style={{ background: 'rgba(148, 163, 184, 0.2)', color: '#cbd5e1' }}>
                    {CONTENT.createMemory.blankPreviewBadge}
                  </span>
                )}
                {isCore && (
                  <span className="preview-tag core-badge">🌟 Core Memory</span>
                )}
              </div>

              <h3 className="preview-hybrid-title">
                {hybridMeta ? hybridMeta.title : CONTENT.createMemory.blankPreviewTitle}
                {(hybridMeta?.subtitle || !hybridMeta) && (
                  <span className="preview-subtitle">
                    {' '}• {hybridMeta ? hybridMeta.subtitle : CONTENT.createMemory.blankPreviewSubtitle}
                  </span>
                )}
              </h3>
              <p className="preview-hybrid-desc">
                {hybridMeta ? hybridMeta.description : CONTENT.createMemory.blankPreviewDesc}
              </p>
            </div>
          </div>

          <div className="composer-meta-row">
            <input
              type="text"
              className="memory-title-input"
              placeholder={CONTENT.createMemory.inputTitlePlaceholder}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrorMsg('');
              }}
              style={{
                '--focus-color': focusColor,
                '--focus-glow': focusGlow,
                flex: 1,
              }}
            />
            <div className="memory-date-field">
              <label htmlFor="memory-date-input" className="memory-date-label">
                {CONTENT.createMemory.dateLabel}
              </label>
              <input
                id="memory-date-input"
                type="date"
                className="memory-date-input"
                value={memoryDate}
                max={getTodayInputValue()}
                onChange={(e) => setMemoryDate(e.target.value)}
                style={{
                  '--focus-color': focusColor,
                  '--focus-glow': focusGlow,
                }}
              />
            </div>
          </div>

          <textarea
            className="description-textarea"
            placeholder={
              hybridMeta
                ? `${CONTENT.createMemory.textareaPlaceholderPrefix}${hybridMeta.title}${CONTENT.createMemory.textareaPlaceholderSuffix}`
                : CONTENT.createMemory.textareaPlaceholderDefault
            }
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setErrorMsg('');
            }}
            style={{
              '--focus-color': focusColor,
              '--focus-glow': focusGlow,
              flexGrow: 1,
              minHeight: '145px',
              fontSize: '1.05rem',
              lineHeight: '1.6',
            }}
          />

          {/* Photo Attachments Uploader */}
          <div className="photo-uploader-section">
            <div className="photo-uploader-header">
              <span>{CONTENT.createMemory.photosLabel}</span>
              <span className="photo-count-pill">
                {photos.length}/{MAX_PHOTOS_PER_MEMORY}
              </span>
            </div>

            <div
              className={`photo-dropzone ${isDraggingPhoto ? 'dragging' : ''}`}
              onClick={() => photoInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPhoto(true);
              }}
              onDragLeave={() => setIsDraggingPhoto(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingPhoto(false);
                handlePhotoFiles(e.dataTransfer.files);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  photoInputRef.current?.click();
                }
              }}
            >
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  handlePhotoFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <span>
                {isProcessingPhotos
                  ? 'Optimizing photo locally...'
                  : `📷 ${CONTENT.createMemory.photosHint}`}
              </span>
            </div>

            {photos.length > 0 && (
              <div className="photo-preview-grid">
                {photos.map((photo) => (
                  <div key={photo.id} className="photo-thumb-card">
                    <img src={photo.dataUrl} alt={photo.name} />
                    <button
                      type="button"
                      className="photo-remove-btn"
                      onClick={() => handleRemovePhoto(photo.id)}
                      aria-label={`Remove ${photo.name}`}
                      title="Remove photo"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dynamic Error Container */}
          <div className={`error-container ${errorMsg ? 'show' : ''}`} role="alert">
            {errorMsg}
          </div>

          {/* Submit Button */}
          <div className="submit-btn-row" style={{ marginTop: 'auto' }}>
            <button
              type="submit"
              disabled={isProcessingPhotos}
              className={`submit-btn btn-premium ${selectedEmotion || ''}`}
              style={{
                width: '100%',
                maxWidth: '340px',
                borderColor: focusColor,
                boxShadow: `0 8px 25px ${focusGlow}`,
              }}
            >
              {hybridMeta?.isHybrid ? CONTENT.createMemory.submitBtnHybrid : CONTENT.createMemory.submitBtnPure}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
