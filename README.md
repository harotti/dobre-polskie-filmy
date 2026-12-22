# Good Polish Movies — Interactive Checklist

An interactive React web application for tracking progress across a curated list of **211 Polish films** (spanning 1933–2020). Progress is saved automatically in your browser's `localStorage`.

## Features

- **211 Curated Films** — Complete numbered list with original Polish titles and release years.
- **Progress Tracking** — Sticky header displaying watched count, completion percentage, and an animated progress bar.
- **Instant Search** — Filter films by title, release year, or list number.
- **Status Filters** — Quickly switch between *All* (`Wszystkie`), *Unwatched* (`Nieobejrzane`), and *Watched* (`Obejrzane`) with live counts.
- **Random Movie Picker** — Randomly selects an unwatched film, scrolls it into view with a highlight pulse, and lets you reroll or mark it as watched immediately.
- **Copy Progress** — Copies your completion summary and watched film list to the clipboard (with a fallback for restricted environments).
- **Safe Reset** — Confirmation modal before clearing saved progress.
- **Keyboard Accessible** — Toggle rows with `Enter` or `Space`, and close modals with `Escape`.
- **Automatic Local Persistence** — Progress is stored in `localStorage` under the key `dobre_polskie_filmy_watched_v1`.

## Tech Stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/)
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Lucide Icons](https://lucide.dev/)

## Getting Started

### Prerequisites

- Node.js 20+ recommended
- npm

### Installation & Development

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000`.

### Build & Type Check

```bash
npm run lint     # Run TypeScript type checking (tsc --noEmit)
npm run build    # Build production bundle to dist/
npm run preview  # Preview the production build locally
```

## Project Structure

```text
├── index.html           # Entry HTML (lang="pl", Inter font, metadata)
├── metadata.json        # App name and description
├── package.json         # Dependencies and scripts
├── vite.config.ts       # Vite configuration
└── src/
    ├── main.tsx         # React root mount
    ├── index.css        # Tailwind v4 styles, scrollbar, checkbox & animations
    ├── App.tsx          # Checklist UI, filters, random picker, modals & persistence
    └── data/
        └── movies.ts    # Full typed dataset of 211 Polish films
```

## License

This project is open source and available for personal use and customization.
