# 🔮 Memory Marbles

> *Some memories glow yellow. Some burn red. Some settle into a quiet, aching blue.*
> *This is a place for all of them.*

**Status: Project Completed**

---

## What is this?

Do you remember the first time you watched *Inside Out* and felt something shift inside you the moment you realized that sadness was not the villain, and that joy could not exist without it?

**Memory Marbles** was born from that feeling.

It is a tiny, private corner of the web that belongs entirely to you. A place where you can hold your memories the way Riley held hers, as small, glowing, colored spheres of light. Each one precious. Each one real. Each one a piece of who you are becoming.

You do not share these memories with anyone. No likes. No followers. No algorithm deciding which ones matter. Just you, your past, and a museum that only you will ever walk through.

---

## The Marbles

Every memory you add becomes a marble.

🟡 **Joy**: for the days that felt like sunlight through glass  
🔵 **Sadness**: for the quiet moments that made you more human  
🔴 **Anger**: for the fire that told you something mattered  
🟢 **Disgust**: for the times your gut knew before your head did  
🟣 **Fear**: for every leap you took anyway  
🟠 **Anxiety**: for overthinking to prepare you for the unseen  
🌀 **Envy**: for the longing that shows you what you hope to achieve  
🍷 **Ennui**: for the cool rest when the world gets noisy  
🌸 **Embarrassment**: for the vulnerability that makes you human  
🍂 **Nostalgia**: for the warm reflection on the beauty of days gone by  

Click any marble and it opens. The memory breathes again.

---

## Completed Features

- **Pure & Multi-Emotion Hybrid Marbles**: Create single-emotion marbles or blend any two emotions into animated conic-gradient swirling spheres, including 21 named emotional combinations such as *Bittersweet*, *Golden Hour*, and *The Spiral*.
- **Core Memories**: Flag defining life moments as Core Memories (`🌟`) to give them a glowing golden halo and showcase them in a dedicated **Core Memory Vault** shelf.
- **Photo Attachments & Lightbox**: Attach up to 4 photos per memory. Images are resized and compressed locally on your device via `<canvas>` (WebP/JPEG) and can be viewed full-screen in an interactive lightbox.
- **Full Memory Management**: Create memories with custom historical dates, search instantly by title, story, or emotion, switch between **Unified Shelf** and **Emotion Chambers** layouts, and edit or delete individual marbles inside a glassmorphic modal.
- **Interactive Physics & Visual Controls**: Customize emotion aura particles, cursor magnetic repulsion, organic staggered floating animations, cursor pixie dust trails, label visibility, hovering speed, hovering intensity, marble size, and shelf density.
- **55-Marble Demo Showcase Vault**: One-click demo generator (replace or append) featuring all 10 pure emotions and all 45 unique dual-emotion combinations.
- **Profile & Emotional Inventory**: Real-time statistics tracking total memories, pure vs. hybrid counts, core memories, illustrated memories, signature blend, latest entry timestamp, and emotion distribution bars.
- **Typography Themes**: Switch instantly between 5 curated Google Font pairings (*Whimsical & Cute*, *Fairytale & Mystical*, *Playful & Bouncy*, *Cozy Diary*, and *Dreamy & Minimal*).
- **Backup, Restore & Safe Reset**: Export your entire collection (including attached photos) to JSON, import backups with **Merge** or **Replace** options, and reset your vault safely through an in-app two-step confirmation dialog.
- **URL Hash Routing & Accessibility**: Supports browser Back/Forward navigation (`#museum`, `#create`, `#profile`, `#settings`, `#about`), keyboard navigation, and `Escape` key modal dismissal.

---

## Technical Architecture

- **Frontend Stack**: React 19, JSX, Vite 8, and custom Vanilla CSS (`src/App.css`, `src/index.css`).
- **Storage**: Local-first persistence using **IndexedDB** (`MemoryMarblesDB`) with automatic one-time migration from `localStorage` and graceful fallback, allowing photo attachments without hitting `localStorage` size limits. User preferences and typography settings persist in `localStorage`.
- **Performance**: Optimized WebP emotion and brand assets, `requestAnimationFrame`-throttled cursor repulsion, deterministic seeded animations, and `React.createPortal` modals.

### Project Structure

```text
src/
├── assets/         # Optimized WebP emotion and brand assets
├── components/     # CreateMemory, MyMuseum, Profile, Settings, AboutUs, Navbar, PixieDust
├── data/           # Emotion definitions, hybrid combinations, UI copy, fonts, demo vault
├── utils/          # IndexedDB storage/migration and client-side image compression
├── App.jsx         # Root state, hash routing, and vault hydration
├── App.css         # Theme, 3D marble shaders, shelves, modals, and responsive rules
└── index.css       # Global variables, fonts, glassmorphism, and button primitives
```

---

## Completed Checklist

- [x] Complete visual design, glassmorphism UI, and responsive layouts
- [x] Floating marble animations and interactive cursor magnetic repulsion
- [x] Inside Out 1 & Inside Out 2 emotion sets (all 10 emotions)
- [x] Multi-emotion hybrid combination marbles with dynamic conic gradients
- [x] Core Memory vault highlighting and filtering
- [x] Client-side compressed photo attachments and full-screen lightbox
- [x] Individual memory editing, deletion, search, custom dates, and chamber shelf views
- [x] IndexedDB persistence with automatic `localStorage` migration
- [x] Interactive Profile stats and Emotional Inventory breakdown
- [x] Custom username, typography themes, and live marble physics controls
- [x] JSON export and import (with merge or replace) and two-step vault reset
- [x] Asset optimization and clean production build

---

## Running It Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```
4. Preview the production build or lint the codebase:
   ```bash
   npm run preview
   npm run lint
   ```

---

## A Note on Privacy

Your memories are yours. Your data and attached photos stay on your device in local browser storage. Nothing is ever sent to a server. No account required. No tracking. This is intentional and permanent.

---

*Made with curiosity, a little bit of Pixar magic, and a genuine love for the way the past glows when you hold it up to the light.* 🔮
