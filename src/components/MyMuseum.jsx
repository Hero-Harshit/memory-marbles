import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { EMOTIONS, getHybridDetails } from '../data/emotions';
import { CONTENT } from '../data/content';
import { MAX_PHOTOS_PER_MEMORY, processSelectedPhotos } from '../utils/imageUtils';

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1;
}

function getSeededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function timestampToInputDate(ts) {
  const d = new Date(Number(ts) || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayInputDate() {
  return timestampToInputDate(Date.now());
}

export default function MyMuseum({
  allMemories = [],
  setAllMemories,
  setActivePage,
  marbleSettings,
  triggerNotification,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('all'); // 'all', 'pure', 'hybrid', 'core'
  const [selectedEra, setSelectedEra] = useState('all'); // 'all', 'io1', 'io2'
  const [selectedEmotionFilter, setSelectedEmotionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('unified'); // 'unified', 'chambers'

  const [activeMemoryId, setActiveMemoryId] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  // Edit draft state
  const [editDraft, setEditDraft] = useState(null);
  const [editError, setEditError] = useState('');
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const editPhotoInputRef = useRef(null);

  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const mousePosRef = useRef({ x: -1000, y: -1000 });
  const marbleNodesRef = useRef([]);

  const activeModalMemory = useMemo(() => {
    if (!activeMemoryId) return null;
    return allMemories.find((m) => m.id === activeMemoryId) || null;
  }, [allMemories, activeMemoryId]);

  const activeModalDetails = useMemo(() => {
    return activeModalMemory
      ? getHybridDetails(activeModalMemory.emotion, activeModalMemory.secondaryEmotion)
      : null;
  }, [activeModalMemory]);

  // Apply filters, search, and sorting
  const sortedMemories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = allMemories.filter((memory) => {
      const primaryEmotion = EMOTIONS[memory.emotion];
      if (!primaryEmotion) return false;

      const isHybrid = Boolean(memory.secondaryEmotion && EMOTIONS[memory.secondaryEmotion]);

      if (selectedTypeFilter === 'pure' && isHybrid) return false;
      if (selectedTypeFilter === 'hybrid' && !isHybrid) return false;
      if (selectedTypeFilter === 'core' && !memory.isCore) return false;

      const matchesEra =
        selectedEra === 'all' ||
        primaryEmotion.era === selectedEra ||
        (isHybrid && EMOTIONS[memory.secondaryEmotion]?.era === selectedEra);

      const matchesEmotion =
        selectedEmotionFilter === 'all' ||
        memory.emotion === selectedEmotionFilter ||
        memory.secondaryEmotion === selectedEmotionFilter;

      if (!matchesEra || !matchesEmotion) return false;

      if (query) {
        const details = getHybridDetails(memory.emotion, memory.secondaryEmotion);
        const haystack = [
          memory.title,
          memory.description,
          primaryEmotion.name,
          details.secondary?.name || '',
          details.title,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      return sortBy === 'newest' ? b.date - a.date : a.date - b.date;
    });
  }, [allMemories, searchQuery, selectedTypeFilter, selectedEra, selectedEmotionFilter, sortBy]);

  // Group shelves depending on view mode
  const shelves = useMemo(() => {
    if (sortedMemories.length === 0) return [];

    if (viewMode === 'chambers') {
      const result = [];
      const coreItems = sortedMemories.filter((m) => m.isCore);
      if (coreItems.length > 0 && selectedTypeFilter !== 'core') {
        result.push({
          id: 'chamber-core',
          title: CONTENT.myMuseum.coreShelfTitle,
          accentColor: '#fde047',
          items: coreItems,
        });
      }

      Object.values(EMOTIONS).forEach((emotion) => {
        const items = sortedMemories.filter((m) => m.emotion === emotion.id);
        if (items.length > 0) {
          result.push({
            id: `chamber-${emotion.id}`,
            title: `${emotion.label} Chamber`,
            accentColor: emotion.accentColor,
            items,
          });
        }
      });
      return result;
    }

    // Unified Shelf view: separate Core Memories Vault on top when mixed
    const coreItems = sortedMemories.filter((m) => m.isCore);
    const regularItems = sortedMemories.filter((m) => !m.isCore);

    if (coreItems.length > 0 && regularItems.length > 0 && selectedTypeFilter !== 'core') {
      return [
        {
          id: 'unified-core',
          title: CONTENT.myMuseum.coreShelfTitle,
          accentColor: '#fde047',
          items: coreItems,
        },
        {
          id: 'unified-rest',
          title: CONTENT.myMuseum.shelfTitlePrefix,
          accentColor: '#f8fafc',
          items: regularItems,
        },
      ];
    }

    return [
      {
        id: 'unified-all',
        title:
          selectedTypeFilter === 'core'
            ? CONTENT.myMuseum.coreShelfTitle
            : CONTENT.myMuseum.shelfTitlePrefix,
        accentColor: selectedTypeFilter === 'core' ? '#fde047' : '#f8fafc',
        items: sortedMemories,
      },
    ];
  }, [sortedMemories, viewMode, selectedTypeFilter]);

  // Cache DOM node list whenever shelves change
  useEffect(() => {
    if (!containerRef.current) {
      marbleNodesRef.current = [];
      return;
    }
    marbleNodesRef.current = Array.from(
      containerRef.current.querySelectorAll('.marble-container')
    );
  }, [shelves]);

  // Magnetic cursor repulsion
  useEffect(() => {
    if (marbleSettings?.magneticRepulsion === false || activeMemoryId) {
      marbleNodesRef.current.forEach((marble) => {
        marble.style.transform = '';
      });
      return;
    }

    let isScheduled = false;

    const updateRepulsion = () => {
      isScheduled = false;
      const marbles = marbleNodesRef.current;
      const mouseX = mousePosRef.current.x;
      const mouseY = mousePosRef.current.y;
      const maxDistance = 150;
      const maxDistSq = maxDistance * maxDistance;

      const targets = [];
      for (let i = 0; i < marbles.length; i++) {
        const marble = marbles[i];
        const rect = marble.getBoundingClientRect();
        const marbleX = rect.left + rect.width / 2;
        const marbleY = rect.top + rect.height / 2;
        const deltaX = mouseX - marbleX;
        const deltaY = mouseY - marbleY;
        const distSq = deltaX * deltaX + deltaY * deltaY;
        targets.push({ marble, deltaX, deltaY, distSq });
      }

      for (let i = 0; i < targets.length; i++) {
        const { marble, deltaX, deltaY, distSq } = targets[i];
        if (distSq < maxDistSq && distSq > 0) {
          const distance = Math.sqrt(distSq);
          const force = (maxDistance - distance) / maxDistance;
          const pushX = -(deltaX / distance) * force * 40;
          const pushY = -(deltaY / distance) * force * 40;
          marble.style.transform = `translate3d(${pushX.toFixed(1)}px, ${pushY.toFixed(1)}px, 0)`;
        } else if (marble.style.transform && marble.style.transform !== 'translate3d(0px, 0px, 0px)') {
          marble.style.transform = 'translate3d(0px, 0px, 0px)';
        }
      }
    };

    const handleMouseMove = (e) => {
      mousePosRef.current.x = e.clientX;
      mousePosRef.current.y = e.clientY;

      if (!isScheduled) {
        isScheduled = true;
        rafRef.current = requestAnimationFrame(updateRepulsion);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [marbleSettings?.magneticRepulsion, activeMemoryId]);

  const handleCloseModal = useCallback(() => {
    setActiveMemoryId(null);
    setIsEditing(false);
    setIsConfirmingDelete(false);
    setEditDraft(null);
    setEditError('');
    setLightboxPhoto(null);
  }, []);

  // Escape key closes lightbox or modal
  useEffect(() => {
    if (!activeMemoryId && !lightboxPhoto) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (lightboxPhoto) {
          setLightboxPhoto(null);
        } else if (isConfirmingDelete) {
          setIsConfirmingDelete(false);
        } else if (isEditing) {
          setIsEditing(false);
          setEditError('');
        } else {
          handleCloseModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMemoryId, lightboxPhoto, isConfirmingDelete, isEditing, handleCloseModal]);

  const handleOpenModal = (memory) => {
    setActiveMemoryId(memory.id);
    setIsEditing(false);
    setIsConfirmingDelete(false);
    setEditDraft(null);
    setEditError('');
    setLightboxPhoto(null);
  };

  const handleStartEdit = () => {
    if (!activeModalMemory) return;
    setEditDraft({
      title: activeModalMemory.title || '',
      description: activeModalMemory.description || '',
      emotion: activeModalMemory.emotion,
      secondaryEmotion: activeModalMemory.secondaryEmotion || '',
      dateStr: timestampToInputDate(activeModalMemory.date),
      isCore: Boolean(activeModalMemory.isCore),
      photos: Array.isArray(activeModalMemory.photos) ? [...activeModalMemory.photos] : [],
    });
    setEditError('');
    setIsConfirmingDelete(false);
    setIsEditing(true);
  };

  const handleToggleCoreQuick = () => {
    if (!activeModalMemory || !setAllMemories) return;
    const nextCore = !activeModalMemory.isCore;
    setAllMemories((prev) =>
      prev.map((m) => (m.id === activeModalMemory.id ? { ...m, isCore: nextCore } : m))
    );
    triggerNotification?.(
      nextCore ? 'Promoted to Core Memory 🌟' : 'Removed Core Memory status',
      nextCore ? '#fde047' : '#94a3b8'
    );
  };

  const handleEditPhotoFiles = async (fileList) => {
    if (!fileList || fileList.length === 0 || !editDraft) return;
    setIsProcessingPhotos(true);
    setEditError('');
    try {
      const { photos: added, skipped } = await processSelectedPhotos(
        fileList,
        editDraft.photos.length
      );
      if (added.length > 0) {
        setEditDraft((prev) => ({ ...prev, photos: [...prev.photos, ...added] }));
      }
      if (skipped > 0) {
        setEditError(`Maximum ${MAX_PHOTOS_PER_MEMORY} photos allowed per memory.`);
      }
    } catch (err) {
      setEditError(err.message || 'Could not attach image.');
    } finally {
      setIsProcessingPhotos(false);
    }
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editDraft || !activeModalMemory || !setAllMemories) return;

    if (!editDraft.title.trim()) {
      setEditError(CONTENT.createMemory.errors.missingTitle);
      return;
    }
    if (!editDraft.description.trim()) {
      setEditError(CONTENT.createMemory.errors.missingDescription);
      return;
    }

    const originalDateStr = timestampToInputDate(activeModalMemory.date);
    let updatedDate = activeModalMemory.date;
    if (editDraft.dateStr && editDraft.dateStr !== originalDateStr) {
      const parsed = new Date(`${editDraft.dateStr}T12:00:00`).getTime();
      if (Number.isFinite(parsed)) {
        updatedDate = parsed;
      }
    }

    const secondary =
      editDraft.secondaryEmotion && editDraft.secondaryEmotion !== editDraft.emotion
        ? editDraft.secondaryEmotion
        : null;

    setAllMemories((prev) =>
      prev.map((m) =>
        m.id === activeModalMemory.id
          ? {
              ...m,
              title: editDraft.title.trim(),
              description: editDraft.description.trim(),
              emotion: editDraft.emotion,
              secondaryEmotion: secondary,
              date: updatedDate,
              isCore: Boolean(editDraft.isCore),
              photos: editDraft.photos,
            }
          : m
      )
    );

    setIsEditing(false);
    setEditDraft(null);
    setEditError('');
    triggerNotification?.(CONTENT.myMuseum.modal.editSuccess, EMOTIONS[editDraft.emotion]?.color || '#66bb6a');
  };

  const handleDeleteMemory = () => {
    if (!activeModalMemory || !setAllMemories) return;
    const deletedId = activeModalMemory.id;
    setAllMemories((prev) => prev.filter((m) => m.id !== deletedId));
    handleCloseModal();
    triggerNotification?.(CONTENT.myMuseum.modal.deleteSuccess, '#ef5350');
  };

  // Marble Size & Density Calculations
  const mSize = marbleSettings?.marbleSize !== undefined ? Number(marbleSettings.marbleSize) : 5;
  const marblePixelSize = Math.round(44 + mSize * 6.4);
  const mDensity = marbleSettings?.marbleDensity !== undefined ? Number(marbleSettings.marbleDensity) : 5;
  const rowGap = `${Math.max(10, Math.round(52 - (mDensity - 1) * 4.4))}px`;
  const marbleMarginH = `${Math.max(4, Math.round(18 - (mDensity - 1) * 1.5))}px`;

  const isRandomDancing = marbleSettings?.randomDancing !== false;
  const hSpeed = marbleSettings?.hoverSpeed !== undefined ? Number(marbleSettings.hoverSpeed) : 5;
  const hIntens = marbleSettings?.hoverIntensity !== undefined ? Number(marbleSettings.hoverIntensity) : 5;
  const alwaysShowLabels = Boolean(marbleSettings?.showLabels);

  return (
    <div className="museum-gallery museum-scrollbar" ref={containerRef}>
      <div className="stardust-bg" />

      <div className="header-hero">
        <div className="header-hero-title-wrap">
          <h1>{CONTENT.myMuseum.heroTitle}</h1>
        </div>
        <p>{CONTENT.myMuseum.heroSubtitle}</p>
      </div>

      {/* Filter & Search Dashboard */}
      <div className="museum-filters">
        {/* Search Bar */}
        <div className="museum-search-wrap">
          <span className="museum-search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            className="museum-search-input"
            placeholder={CONTENT.myMuseum.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search memories"
          />
          {searchQuery && (
            <button
              type="button"
              className="museum-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="museum-filter-controls">
          {/* Type Filter */}
          <div className="filter-group">
            <span className="filter-label">{CONTENT.myMuseum.filters.formLabel}</span>
            <div className="filter-tabs">
              {[
                { id: 'all', label: CONTENT.myMuseum.filters.formOptions.all },
                { id: 'pure', label: CONTENT.myMuseum.filters.formOptions.pure },
                { id: 'hybrid', label: CONTENT.myMuseum.filters.formOptions.hybrid },
                { id: 'core', label: CONTENT.myMuseum.filters.formOptions.core },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`filter-tab ${selectedTypeFilter === opt.id ? 'active' : ''}`}
                  onClick={() => setSelectedTypeFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Era Filter */}
          <div className="filter-group">
            <span className="filter-label">{CONTENT.myMuseum.filters.eraLabel}</span>
            <div className="filter-tabs">
              {[
                { id: 'all', label: CONTENT.myMuseum.filters.eraOptions.all },
                { id: 'io1', label: CONTENT.myMuseum.filters.eraOptions.io1 },
                { id: 'io2', label: CONTENT.myMuseum.filters.eraOptions.io2 },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`filter-tab ${selectedEra === opt.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedEra(opt.id);
                    setSelectedEmotionFilter('all');
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Layout Toggle */}
          <div className="filter-group">
            <span className="filter-label">{CONTENT.myMuseum.filters.viewLabel}</span>
            <div className="filter-tabs">
              <button
                type="button"
                className={`filter-tab ${viewMode === 'unified' ? 'active' : ''}`}
                onClick={() => setViewMode('unified')}
              >
                {CONTENT.myMuseum.filters.viewOptions.unified}
              </button>
              <button
                type="button"
                className={`filter-tab ${viewMode === 'chambers' ? 'active' : ''}`}
                onClick={() => setViewMode('chambers')}
              >
                {CONTENT.myMuseum.filters.viewOptions.chambers}
              </button>
            </div>
          </div>

          {/* Specific Emotion Filter */}
          <div className="filter-group">
            <span className="filter-label">{CONTENT.myMuseum.filters.chamberLabel}</span>
            <select
              className="filter-select"
              value={selectedEmotionFilter}
              onChange={(e) => setSelectedEmotionFilter(e.target.value)}
              aria-label="Filter by emotion chamber"
            >
              <option value="all">{CONTENT.myMuseum.filters.chamberAll}</option>
              {Object.values(EMOTIONS)
                .filter((e) => selectedEra === 'all' || e.era === selectedEra)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name.charAt(0).toUpperCase() + e.name.slice(1)}
                  </option>
                ))}
            </select>
          </div>

          {/* Sort */}
          <div className="filter-group">
            <span className="filter-label">{CONTENT.myMuseum.filters.sortLabel}</span>
            <select
              className="filter-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort memories"
            >
              <option value="newest">{CONTENT.myMuseum.filters.sortOptions.newest}</option>
              <option value="oldest">{CONTENT.myMuseum.filters.sortOptions.oldest}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Shelves Layout */}
      {allMemories.length === 0 ? (
        <div className="empty-museum-message">
          <h3>{CONTENT.myMuseum.emptyMuseum.title}</h3>
          <p>{CONTENT.myMuseum.emptyMuseum.description}</p>
          <button
            type="button"
            className="btn-premium"
            onClick={() => setActivePage('create')}
          >
            {CONTENT.myMuseum.emptyMuseum.button}
          </button>
        </div>
      ) : sortedMemories.length === 0 ? (
        <div className="empty-museum-message">
          <h3>{CONTENT.myMuseum.emptyFilter.title}</h3>
          <p>{CONTENT.myMuseum.emptyFilter.description}</p>
          <button
            type="button"
            className="btn-premium"
            onClick={() => {
              setSearchQuery('');
              setSelectedTypeFilter('all');
              setSelectedEra('all');
              setSelectedEmotionFilter('all');
            }}
          >
            {CONTENT.myMuseum.emptyFilter.button}
          </button>
        </div>
      ) : (
        <div className="museum-shelves-container">
          {shelves.map((shelf) => (
            <div key={shelf.id} className="museum-shelf">
              <div
                className="shelf-title"
                style={{
                  color: shelf.accentColor,
                  borderBottom: '1px solid rgba(255,255,255,0.16)',
                }}
              >
                {shelf.title} ({shelf.items.length})
              </div>

              <div
                className="shelf-marbles-row"
                style={{ flexWrap: 'wrap', justifyContent: 'center', gap: rowGap }}
              >
                {shelf.items.map((memory) => {
                  const hybridData = getHybridDetails(memory.emotion, memory.secondaryEmotion);
                  const seed = hashString(memory.id || `${memory.date}-${memory.title}`);
                  const rand1 = getSeededRandom(seed);
                  const rand2 = getSeededRandom(seed + 1);
                  const rand3 = getSeededRandom(seed + 2);
                  const rand4 = getSeededRandom(seed + 3);

                  const baseFloatDur = isRandomDancing ? 4 + rand1 * 4 : 6.0;
                  const speedMult = hSpeed / 5;
                  const floatDur = speedMult > 0 ? (baseFloatDur / speedMult).toFixed(2) : '1.00';

                  const baseDel = isRandomDancing ? rand2 * -5 : 0;
                  const floatDel = speedMult > 0 ? (baseDel / speedMult).toFixed(2) : '0.00';

                  const pulseDur = isRandomDancing ? (2 + rand3 * 3).toFixed(2) : '3.00';
                  const sparkleDel = isRandomDancing ? (rand4 * 8).toFixed(2) : '2.00';

                  const ampY = (hIntens / 5) * 8;
                  const ampRot = (hIntens / 5) * 4;
                  const hoverY = hSpeed === 0 || hIntens === 0 ? '0px' : `-${ampY.toFixed(2)}px`;
                  const hoverRot = hSpeed === 0 || hIntens === 0 ? '0deg' : `${ampRot.toFixed(2)}deg`;
                  const hasPhotos = Array.isArray(memory.photos) && memory.photos.length > 0;

                  return (
                    <div
                      key={memory.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${memory.title || 'Memory'} (${hybridData.title})`}
                      className={`marble-container ${alwaysShowLabels ? 'always-label' : ''}`}
                      onClick={() => handleOpenModal(memory)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenModal(memory);
                        }
                      }}
                      style={{ margin: `15px ${marbleMarginH}` }}
                    >
                      {marbleSettings?.showAuras !== false && (
                        <div className={`marble-auras aura-${hybridData.primary.id}`}>
                          {[...Array(6)].map((_, i) => {
                            const pRand1 = getSeededRandom(seed + i * 10);
                            const pRand2 = getSeededRandom(seed + i * 20);
                            const pRand3 = getSeededRandom(seed + i * 30);

                            const duration = (2 + pRand1 * 4).toFixed(2);
                            const delay = (pRand2 * -5).toFixed(2);
                            const distance = (30 + pRand3 * 20).toFixed(2);

                            const particleColor =
                              hybridData.isHybrid && i % 2 === 1
                                ? hybridData.secondaryColor
                                : hybridData.color;

                            return (
                              <div
                                key={i}
                                className="aura-particle"
                                style={{
                                  '--p-idx': i,
                                  '--p-dur': `${duration}s`,
                                  '--p-del': `${delay}s`,
                                  '--p-dist': `${distance}px`,
                                  backgroundColor: particleColor,
                                  boxShadow: `0 0 10px ${particleColor}`,
                                }}
                              />
                            );
                          })}
                        </div>
                      )}

                      <div
                        className={`marble-3d ${hybridData.isHybrid ? 'hybrid-swirl-orb' : ''} ${memory.isCore ? 'core-marble' : ''}`}
                        style={{
                          width: `${marblePixelSize}px`,
                          height: `${marblePixelSize}px`,
                          '--bg-grad': hybridData.gradient,
                          '--glow-color': hybridData.glowColor,
                          '--float-dur': `${floatDur}s`,
                          '--float-del': `${floatDel}s`,
                          '--hover-y': hoverY,
                          '--hover-rot': hoverRot,
                          '--pulse-dur': `${pulseDur}s`,
                          '--sparkle-del': `${sparkleDel}s`,
                        }}
                      >
                        <div className="marble-sparkle" />
                        <div className="marble-core" />
                      </div>

                      <span
                        className="marble-label"
                        style={{
                          color: hybridData.accentColor,
                          fontSize: `${Math.max(0.72, 0.72 + (mSize - 5) * 0.025).toFixed(2)}rem`,
                          maxWidth: `${Math.max(92, marblePixelSize + 30)}px`,
                        }}
                      >
                        {memory.title
                          ? `${memory.isCore ? '🌟 ' : ''}${hasPhotos ? '📷 ' : ''}${memory.title}`
                          : hybridData.isHybrid
                          ? `🌀 ${hybridData.title}`
                          : new Date(memory.date).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="shelf-wood" />
            </div>
          ))}
        </div>
      )}

      {/* High Fidelity Glassmorphic Modal Card via Portal */}
      {createPortal(
        <div
          className={`modal-overlay ${activeModalMemory ? 'active' : ''}`}
          onClick={handleCloseModal}
          style={{
            '--glow-color': activeModalDetails ? activeModalDetails.glowColor : 'rgba(255,255,255,0.2)',
          }}
        >
          {activeModalMemory && activeModalDetails && (
            <div
              className="modal-card museum-scrollbar"
              role="dialog"
              aria-modal="true"
              aria-label={activeModalMemory.title || activeModalDetails.title}
              onClick={(e) => e.stopPropagation()}
              style={{
                '--label-color': activeModalDetails.accentColor,
              }}
            >
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseModal}
                aria-label="Close memory modal"
              >
                ✕
              </button>

              {!isEditing ? (
                <>
                  <div className="modal-header-badges">
                    <span
                      className="preview-tag"
                      style={{
                        background: activeModalDetails.primary.color + '33',
                        color: activeModalDetails.primary.accentColor,
                        padding: '4px 12px',
                        borderRadius: '15px',
                        fontWeight: 'bold',
                      }}
                    >
                      {activeModalDetails.primary.label}
                    </span>
                    {activeModalDetails.secondary && (
                      <>
                        <span style={{ opacity: 0.6 }}>+</span>
                        <span
                          className="preview-tag"
                          style={{
                            background: activeModalDetails.secondary.color + '33',
                            color: activeModalDetails.secondary.accentColor,
                            padding: '4px 12px',
                            borderRadius: '15px',
                            fontWeight: 'bold',
                          }}
                        >
                          {activeModalDetails.secondary.label}
                        </span>
                      </>
                    )}
                    <button
                      type="button"
                      className={`core-pill-btn ${activeModalMemory.isCore ? 'active' : ''}`}
                      onClick={handleToggleCoreQuick}
                      title="Toggle Core Memory status"
                    >
                      {activeModalMemory.isCore ? '🌟 Core Memory' : '☆ Mark Core'}
                    </button>
                  </div>

                  <h2 className="modal-emotion-title" style={{ fontSize: '1.75rem' }}>
                    {activeModalDetails.title}
                    {activeModalDetails.subtitle && (
                      <span style={{ fontSize: '0.95rem', opacity: 0.7, fontWeight: 'normal', marginLeft: '10px' }}>
                        ({activeModalDetails.subtitle})
                      </span>
                    )}
                  </h2>

                  <div className="modal-date" style={{ marginTop: '4px' }}>
                    {CONTENT.myMuseum.modal.preservedOnPrefix}
                    {new Date(activeModalMemory.date).toLocaleDateString(undefined, {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>

                  {activeModalMemory.title && (
                    <h3 className="modal-memory-title">{activeModalMemory.title}</h3>
                  )}

                  <p className="modal-description">{activeModalMemory.description}</p>

                  {Array.isArray(activeModalMemory.photos) && activeModalMemory.photos.length > 0 && (
                    <div className="modal-photos-grid">
                      {activeModalMemory.photos.map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          className="modal-photo-tile"
                          onClick={() => setLightboxPhoto(photo)}
                          aria-label={`View ${photo.name}`}
                        >
                          <img src={photo.dataUrl} alt={photo.name} />
                        </button>
                      ))}
                    </div>
                  )}

                  {activeModalDetails.isHybrid && (
                    <div className="modal-hybrid-note">
                      <p>"{activeModalDetails.description}"</p>
                    </div>
                  )}

                  {!isConfirmingDelete ? (
                    <div className="modal-actions-row">
                      <button
                        type="button"
                        className="modal-action-btn edit"
                        onClick={handleStartEdit}
                      >
                        ✏️ {CONTENT.myMuseum.modal.editBtn}
                      </button>
                      <button
                        type="button"
                        className="modal-action-btn delete"
                        onClick={() => setIsConfirmingDelete(true)}
                      >
                        🗑️ {CONTENT.myMuseum.modal.deleteBtn}
                      </button>
                    </div>
                  ) : (
                    <div className="modal-delete-confirm">
                      <p className="delete-confirm-title">{CONTENT.myMuseum.modal.confirmDeleteTitle}</p>
                      <p className="delete-confirm-sub">{CONTENT.myMuseum.modal.confirmDeleteText}</p>
                      <div className="modal-actions-row" style={{ marginTop: '0.85rem' }}>
                        <button
                          type="button"
                          className="modal-action-btn cancel"
                          onClick={() => setIsConfirmingDelete(false)}
                        >
                          {CONTENT.myMuseum.modal.cancelBtn}
                        </button>
                        <button
                          type="button"
                          className="modal-action-btn danger-confirm"
                          onClick={handleDeleteMemory}
                        >
                          {CONTENT.myMuseum.modal.confirmDeleteBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                editDraft && (
                  <form className="modal-edit-form" onSubmit={handleSaveEdit}>
                    <h2 className="modal-emotion-title" style={{ fontSize: '1.45rem', marginBottom: '1rem' }}>
                      Edit Memory Marble
                    </h2>

                    <div className="modal-edit-field">
                      <label>Title</label>
                      <input
                        type="text"
                        className="memory-title-input"
                        value={editDraft.title}
                        onChange={(e) => {
                          setEditDraft((prev) => ({ ...prev, title: e.target.value }));
                          setEditError('');
                        }}
                      />
                    </div>

                    <div className="modal-edit-grid-2">
                      <div className="modal-edit-field">
                        <label>Primary Emotion</label>
                        <select
                          className="filter-select"
                          value={editDraft.emotion}
                          onChange={(e) => {
                            const nextPrimary = e.target.value;
                            setEditDraft((prev) => ({
                              ...prev,
                              emotion: nextPrimary,
                              secondaryEmotion: prev.secondaryEmotion === nextPrimary ? '' : prev.secondaryEmotion,
                            }));
                          }}
                        >
                          {Object.values(EMOTIONS).map((em) => (
                            <option key={em.id} value={em.id}>
                              {em.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="modal-edit-field">
                        <label>Blend Emotion (Optional)</label>
                        <select
                          className="filter-select"
                          value={editDraft.secondaryEmotion}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, secondaryEmotion: e.target.value }))
                          }
                        >
                          <option value="">None (Pure Marble)</option>
                          {Object.values(EMOTIONS)
                            .filter((em) => em.id !== editDraft.emotion)
                            .map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    <div className="modal-edit-grid-2">
                      <div className="modal-edit-field">
                        <label>Memory Date</label>
                        <input
                          type="date"
                          className="memory-date-input"
                          max={getTodayInputDate()}
                          value={editDraft.dateStr}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, dateStr: e.target.value }))
                          }
                        />
                      </div>

                      <div className="modal-edit-field" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={editDraft.isCore}
                          className={`core-pill-btn ${editDraft.isCore ? 'active' : ''}`}
                          style={{ padding: '10px 14px', width: '100%' }}
                          onClick={() =>
                            setEditDraft((prev) => ({ ...prev, isCore: !prev.isCore }))
                          }
                        >
                          {editDraft.isCore ? '🌟 Core Memory: ON' : '☆ Core Memory: OFF'}
                        </button>
                      </div>
                    </div>

                    <div className="modal-edit-field">
                      <label>Description</label>
                      <textarea
                        className="description-textarea"
                        style={{ minHeight: '120px' }}
                        value={editDraft.description}
                        onChange={(e) => {
                          setEditDraft((prev) => ({ ...prev, description: e.target.value }));
                          setEditError('');
                        }}
                      />
                    </div>

                    <div className="modal-edit-field">
                      <div className="photo-uploader-header">
                        <span>Photos ({editDraft.photos.length}/{MAX_PHOTOS_PER_MEMORY})</span>
                        <button
                          type="button"
                          className="modal-action-btn edit"
                          style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                          onClick={() => editPhotoInputRef.current?.click()}
                          disabled={editDraft.photos.length >= MAX_PHOTOS_PER_MEMORY || isProcessingPhotos}
                        >
                          {isProcessingPhotos ? 'Adding...' : '+ Add Photo'}
                        </button>
                        <input
                          ref={editPhotoInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            handleEditPhotoFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </div>

                      {editDraft.photos.length > 0 && (
                        <div className="photo-preview-grid" style={{ marginTop: '0.6rem' }}>
                          {editDraft.photos.map((photo) => (
                            <div key={photo.id} className="photo-thumb-card">
                              <img src={photo.dataUrl} alt={photo.name} />
                              <button
                                type="button"
                                className="photo-remove-btn"
                                onClick={() =>
                                  setEditDraft((prev) => ({
                                    ...prev,
                                    photos: prev.photos.filter((p) => p.id !== photo.id),
                                  }))
                                }
                                aria-label={`Remove ${photo.name}`}
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {editError && <div className="error-container show">{editError}</div>}

                    <div className="modal-actions-row">
                      <button
                        type="button"
                        className="modal-action-btn cancel"
                        onClick={() => {
                          setIsEditing(false);
                          setEditError('');
                        }}
                      >
                        {CONTENT.myMuseum.modal.cancelBtn}
                      </button>
                      <button type="submit" className="modal-action-btn save">
                        {CONTENT.myMuseum.modal.saveBtn}
                      </button>
                    </div>
                  </form>
                )
              )}
            </div>
          )}
        </div>,
        document.body
      )}

      {/* Photo Lightbox Portal */}
      {lightboxPhoto &&
        createPortal(
          <div className="lightbox-overlay" onClick={() => setLightboxPhoto(null)}>
            <button
              type="button"
              className="modal-close-btn lightbox-close"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close photo preview"
            >
              ✕
            </button>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.name}
              className="lightbox-image"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
