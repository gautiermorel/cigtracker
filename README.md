# CigTracker

<img src="./assets/icon.png" alt="CigTracker icon" width="120" align="right" />

**CigTracker** is a minimalist and responsive Progressive Web App (PWA) for tracking cigarette consumption without pressure, one step at a time. Log each cigarette with a single tap, visualize your habits, and stay in control — all locally, no account, no server.

---

## Features

### Quick logging
- **One-tap logging** from the home screen: a large button to record a cigarette instantly.
- **Real-time counter**: number of cigarettes for the day and minutes since the last one.
- **Taxed cigarettes**: separate tracking (in amber) for cigarettes paid individually or outside a pack.

### Detailed history
- **Day-by-day journal**: view the number of cigarettes smoked each day with their estimated cost.
- **Edit times**: change the time of any recorded cigarette, or move it to another day if needed.
- **Add / remove** cigarettes manually (regular or taxed) for each day.

### Statistics and charts
- **Bar chart**: cigarettes per day over a rolling 7-day window, with average per consumption day.
- **Routine timeline** (matrix): see at what times of day you smoke, with colored intervals (short / medium / long duration between two cigarettes).
- **Global view**: total cigarettes, tracking days, average per day, total amount spent.
- **Yesterday comparison**: see if you are smoking faster or slower than the previous day (option enabled in settings).

### Budget tracking
- **Price rules**: set the price per pack (and its size) effective from a given date.
- **Purchases**: record your pack purchases (quantity, price, date, comment).
- **FIFO calculation**: your purchases cover the oldest cigarettes first; only uncovered cigarettes are billed at the current rule price.
- **Total cost**: accurate tracking of what you have actually spent.
- **Export / Import**: save and restore your rules and purchases in JSON format.

### Customization
- **Language**: English / French.
- **Theme color**: choose the dominant color of the application.
- **Nicotine per cigarette** (mg): used to estimate your daily intake.
- **Daily goal**: consumption target displayed in the history.
- **Interval thresholds**: customize the "short", "medium", and "long" durations between two cigarettes, each with its own color.

### PWA and privacy
- **Installable** on mobile and desktop (add to home screen).
- **Works offline**: no connection required after the first load.
- **Zero account, zero server**: all data stays on your device (`localStorage`).
- **Full Export / Import** of your data (cigarettes + settings) from the Profile screen.
- **Automatic updates**: notification when a new version is available.

### Sharing
- **Public sharing page**: generate a link summarizing your tracking (number of cigarettes, time since last, taxed cigarettes) to send via the native share menu or clipboard.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Vue 3 (Composition API) |
| Styling | Tailwind CSS (mobile-first) |
| Charts | Chart.js + chartjs-chart-matrix |
| Dates | Luxon |
| Icons | lucide-vue-next |
| i18n | vue-i18n (EN / FR) |
| Build tool | Vite |
| PWA | vite-plugin-pwa (manifest, offline cache) |
| Storage | localStorage (local only) |
| Deployment | Firebase Hosting |

---

## Getting started

### Prerequisites
- [Node.js](https://nodejs.org/) (see `.nvmrc`)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd cigtracker

# Install dependencies
npm install

# Start development server (http://localhost:5173)
npm run dev
```

### Available scripts

```bash
npm run dev      # Vite development server
npm run build    # Production build in dist/
npm run serve    # Preview the production build
npm run deploy   # Deploy to Firebase
```

---

## PWA installation

The application is a Progressive Web App. From Chrome or Safari on mobile:

1. Open the application.
2. In the browser menu, choose "Add to Home Screen" (or "Install" on desktop).
3. CigTracker then opens like a native app, offline.

---

## Privacy

- No data is sent to any server.
- Everything is stored locally in the browser (`localStorage`).
- No account creation, no tracking, no advertising.
- You can export your data at any time from the **Profile** screen to keep a copy.

---

## License

Personal project. Free to use.

---

*Need a feature or want to report something? Open an issue on the GitHub repository.