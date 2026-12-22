import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Clapperboard,
  Copy,
  Dices,
  Frown,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { MOVIES, STORAGE_KEY, type Movie } from "./data/movies";

type FilterMode = "all" | "unwatched" | "watched";

function loadWatchedIds(): Set<number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((id): id is number => typeof id === "number"));
    }
  } catch (err) {
    console.error("Błąd odczytu z localStorage:", err);
  }
  return new Set();
}

function saveWatchedIds(ids: Set<number>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch (err) {
    console.error("Błąd zapisu do localStorage:", err);
  }
}

function normalizeText(text: string): string {
  return text.toLowerCase().trim();
}

export default function App() {
  const [watchedIds, setWatchedIds] = useState<Set<number>>(() => loadWatchedIds());
  const [currentFilter, setCurrentFilter] = useState<FilterMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [randomModalMovie, setRandomModalMovie] = useState<Movie | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const highlightTimeoutRef = useRef<number | null>(null);
  const pendingScrollIdRef = useRef<number | null>(null);

  const totalCount = MOVIES.length;
  const watchedCount = watchedIds.size;
  const unwatchedCount = totalCount - watchedCount;
  const watchedPercent =
    totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    saveWatchedIds(watchedIds);
  }, [watchedIds]);

  const filteredMovies = useMemo(() => {
    const query = normalizeText(searchQuery);

    return MOVIES.filter((movie) => {
      const isWatched = watchedIds.has(movie.id);

      if (currentFilter === "watched" && !isWatched) return false;
      if (currentFilter === "unwatched" && isWatched) return false;

      if (query) {
        const matchTitle = normalizeText(movie.title).includes(query);
        const matchYear = String(movie.year).includes(query);
        const matchId =
          String(movie.id) === query || `${movie.id}.`.includes(query);
        return matchTitle || matchYear || matchId;
      }

      return true;
    });
  }, [watchedIds, currentFilter, searchQuery]);

  // Przewinięcie do wylosowanego filmu po zaktualizowaniu listy w DOM
  useEffect(() => {
    const idToScroll = pendingScrollIdRef.current;
    if (idToScroll === null) return;

    const targetEl = document.getElementById(`movie-${idToScroll}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      pendingScrollIdRef.current = null;
    }
  }, [filteredMovies, highlightedId]);

  const toggleMovie = useCallback((id: number) => {
    setWatchedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const pickRandomMovie = useCallback(
    (excludeId?: number) => {
      const unwatched = MOVIES.filter((m) => !watchedIds.has(m.id));
      if (unwatched.length === 0) {
        showToast("Gratulacje! Obejrzałeś już wszystkie filmy z listy!");
        return;
      }

      const pool =
        excludeId !== undefined && unwatched.length > 1
          ? unwatched.filter((m) => m.id !== excludeId)
          : unwatched;

      const randomIndex = Math.floor(Math.random() * pool.length);
      const picked = pool[randomIndex];

      // Jeśli filtr lub wyszukiwarka ukrywają wylosowany film, resetujemy je
      if (currentFilter === "watched" || searchQuery.trim() !== "") {
        setCurrentFilter("all");
        setSearchQuery("");
      }

      pendingScrollIdRef.current = picked.id;
      setHighlightedId(picked.id);
      setRandomModalMovie(picked);

      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
      highlightTimeoutRef.current = window.setTimeout(() => {
        setHighlightedId((curr) => (curr === picked.id ? null : curr));
        highlightTimeoutRef.current = null;
      }, 4800);
    },
    [watchedIds, currentFilter, searchQuery, showToast]
  );

  const copyProgressToClipboard = useCallback(async () => {
    const watchedMovies = MOVIES.filter((m) => watchedIds.has(m.id));
    const percent = Math.round((watchedMovies.length / MOVIES.length) * 100);
    let text = `Dobre polskie filmy — obejrzałem ${watchedMovies.length} / ${MOVIES.length} (${percent}%)`;

    if (watchedMovies.length > 0) {
      text +=
        "\n\nObejrzane:\n" +
        watchedMovies.map((m) => `- ${m.id}. ${m.title} (${m.year})`).join("\n");
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast("Skopiowano postęp do schowka!");
        return;
      }
    } catch {
      // Fallback poniżej dla środowisk z ograniczonym dostępem do Clipboard API
    }

    try {
      const tempArea = document.createElement("textarea");
      tempArea.value = text;
      tempArea.style.position = "fixed";
      tempArea.style.opacity = "0";
      document.body.appendChild(tempArea);
      tempArea.select();
      document.execCommand("copy");
      document.body.removeChild(tempArea);
      showToast("Skopiowano postęp do schowka!");
    } catch (err) {
      console.error("Nie udało się skopiować:", err);
      showToast("Nie udało się skopiować tekstu.");
    }
  }, [watchedIds, showToast]);

  const handleOpenResetModal = useCallback(() => {
    if (watchedIds.size === 0) {
      showToast("Lista jest już pusta — nie ma czego resetować.");
      return;
    }
    setIsResetModalOpen(true);
  }, [watchedIds.size, showToast]);

  const handleConfirmReset = useCallback(() => {
    setWatchedIds(new Set());
    setIsResetModalOpen(false);
    showToast("Postęp został zresetowany.");
  }, [showToast]);

  const handleMarkRandomWatched = useCallback(() => {
    if (!randomModalMovie) return;
    if (!watchedIds.has(randomModalMovie.id)) {
      toggleMovie(randomModalMovie.id);
      showToast(`Oznaczono jako obejrzany: ${randomModalMovie.title}`);
    }
    setRandomModalMovie(null);
  }, [randomModalMovie, watchedIds, toggleMovie, showToast]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isResetModalOpen) setIsResetModalOpen(false);
        if (randomModalMovie) setRandomModalMovie(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isResetModalOpen, randomModalMovie]);

  const emptyStateMessage =
    currentFilter === "watched" && watchedCount === 0
      ? "Nie zaznaczyłeś jeszcze żadnego obejrzanego filmu."
      : currentFilter === "unwatched" && watchedCount === totalCount
        ? `Gratulacje! Obejrzałeś wszystkie ${totalCount} filmów z listy!`
        : "Nie znaleziono filmów spełniających podane kryteria.";

  const filterItems: { mode: FilterMode; label: string; count: number }[] = [
    { mode: "all", label: "Wszystkie", count: totalCount },
    { mode: "unwatched", label: "Nieobejrzane", count: unwatchedCount },
    { mode: "watched", label: "Obejrzane", count: watchedCount },
  ];

  return (
    <div className="min-h-screen flex flex-col selection:bg-amber-500/30 selection:text-amber-200">
      {/* Przyklejony nagłówek z postępem */}
      <header className="sticky top-0 z-30 bg-[#0a0a0c]/90 backdrop-blur-md border-b border-zinc-800/80 shadow-lg">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Tytuł i podtytuł */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20 flex-shrink-0">
                <Clapperboard className="w-5 h-5 text-zinc-950 stroke-[2.2]" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white leading-tight">
                  Dobre polskie filmy
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Interaktywna checklista • {totalCount} tytułów
                </p>
              </div>
            </div>

            {/* Licznik postępu */}
            <div className="flex items-center justify-between sm:justify-end gap-4 bg-zinc-900/90 border border-zinc-800 px-4 py-2 rounded-xl">
              <div className="text-left sm:text-right">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Obejrzano
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg sm:text-xl font-extrabold text-amber-400 tabular-nums">
                    {watchedCount}
                  </span>
                  <span className="text-sm text-zinc-500 font-medium tabular-nums">
                    / {totalCount}
                  </span>
                </div>
              </div>
              <div className="h-8 w-px bg-zinc-800" />
              <div className="text-right min-w-[3.2rem]">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Postęp
                </div>
                <div className="text-lg sm:text-xl font-bold text-white tabular-nums">
                  {watchedPercent}%
                </div>
              </div>
            </div>
          </div>

          {/* Pasek postępu */}
          <div className="mt-3.5 w-full h-2.5 bg-zinc-800/90 rounded-full overflow-hidden border border-zinc-700/50">
            <div
              className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${watchedPercent}%` }}
            />
          </div>
        </div>
      </header>

      {/* Główna zawartość */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Panel sterowania: wyszukiwarka, filtry i akcje */}
        <section className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-4 shadow-sm">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Wyszukiwarka */}
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Szukaj po tytule, roku lub numerze..."
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-amber-500/80 focus:ring-2 focus:ring-amber-500/20 rounded-xl pl-11 pr-10 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  title="Wyczyść wyszukiwanie"
                  aria-label="Wyczyść wyszukiwanie"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 p-1 rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Przyciski akcji */}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => pickRandomMovie()}
                className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-zinc-950 font-semibold text-sm transition shadow-md shadow-amber-500/15 cursor-pointer"
              >
                <Dices className="w-4 h-4 stroke-[2.2]" />
                Wylosuj film
              </button>

              <button
                type="button"
                onClick={handleOpenResetModal}
                title="Resetuj cały postęp"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40 border border-zinc-700/80 text-zinc-300 font-medium text-sm transition active:scale-[0.98] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="hidden sm:inline">Resetuj postęp</span>
              </button>
            </div>
          </div>

          {/* Filtry i licznik wyników */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-zinc-800/80">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtry listy">
              {filterItems.map((item) => {
                const isActive = currentFilter === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => setCurrentFilter(item.mode)}
                    className={[
                      "px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition border cursor-pointer",
                      isActive
                        ? "bg-amber-500/15 border-amber-500/60 text-amber-300"
                        : "bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700",
                    ].join(" ")}
                  >
                    {item.label} (<span className="tabular-nums">{item.count}</span>)
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={copyProgressToClipboard}
                title="Skopiuj postęp i listę obejrzanych filmów"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950/60 hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/40 text-zinc-400 hover:text-amber-300 text-xs font-medium transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Kopiuj postęp</span>
              </button>
              <p className="text-xs text-zinc-500 font-medium tabular-nums">
                Wyświetlono: {filteredMovies.length} z {totalCount}
              </p>
            </div>
          </div>
        </section>

        {/* Lista filmów */}
        {filteredMovies.length > 0 ? (
          <section className="space-y-2.5" aria-label="Lista filmów">
            {filteredMovies.map((movie) => {
              const isWatched = watchedIds.has(movie.id);
              const isHighlighted = highlightedId === movie.id;

              return (
                <div
                  key={movie.id}
                  id={`movie-${movie.id}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isWatched}
                  onClick={() => toggleMovie(movie.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleMovie(movie.id);
                    }
                  }}
                  className={[
                    "group flex items-center gap-3.5 sm:gap-4 px-4 py-3.5 rounded-xl border cursor-pointer select-none transition-all duration-150",
                    isWatched
                      ? "bg-zinc-900/35 border-zinc-800/60 hover:bg-zinc-900/60"
                      : "bg-zinc-900/80 border-zinc-800 hover:border-amber-500/40 hover:bg-zinc-800/75",
                    isHighlighted ? "movie-highlight" : "",
                  ].join(" ")}
                >
                  <input
                    type="checkbox"
                    checked={isWatched}
                    aria-label={`Oznacz jako obejrzany: ${movie.title}`}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleMovie(movie.id)}
                    className="custom-checkbox"
                  />

                  <span
                    className={[
                      "w-8 sm:w-9 text-right text-xs sm:text-sm font-semibold tabular-nums flex-shrink-0",
                      isWatched ? "text-zinc-600" : "text-amber-500/90",
                    ].join(" ")}
                  >
                    {movie.id}.
                  </span>

                  <div className="flex-1 min-w-0">
                    <span
                      className={[
                        "text-sm sm:text-base font-medium leading-snug transition-colors block sm:inline",
                        isWatched
                          ? "line-through text-zinc-500 decoration-zinc-600"
                          : "text-zinc-100 group-hover:text-white",
                      ].join(" ")}
                    >
                      {movie.title}
                    </span>
                  </div>

                  <span
                    className={[
                      "px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums flex-shrink-0 border",
                      isWatched
                        ? "bg-zinc-900/50 border-zinc-800/60 text-zinc-600"
                        : "bg-zinc-950/70 border-zinc-800 text-zinc-400 group-hover:text-amber-300 group-hover:border-amber-500/30",
                    ].join(" ")}
                  >
                    {movie.year}
                  </span>
                </div>
              );
            })}
          </section>
        ) : (
          <div className="text-center py-14 px-6 bg-zinc-900/50 border border-dashed border-zinc-800 rounded-2xl">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-zinc-800/80 flex items-center justify-center text-zinc-500">
              <Frown className="w-6 h-6" />
            </div>
            <p className="text-sm sm:text-base text-zinc-400 font-medium">
              {emptyStateMessage}
            </p>
          </div>
        )}
      </main>

      {/* Powiadomienie (Toast) */}
      {toastMessage && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50">
          <div className="animate-fade-in px-4 py-2.5 rounded-xl bg-zinc-900 border border-amber-500/40 text-amber-200 text-sm font-medium shadow-2xl shadow-black/50 flex items-center gap-2 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Modal wylosowanego filmu */}
      {randomModalMovie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRandomModalMovie(null);
          }}
        >
          <div className="animate-fade-in w-full max-w-md bg-zinc-900 border border-amber-500/40 rounded-2xl p-6 shadow-2xl shadow-amber-500/10">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 flex-shrink-0">
                  <Dices className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                    Wylosowany film
                  </p>
                  <span className="text-xs text-zinc-400 font-medium">
                    Pozycja #{randomModalMovie.id} na liście
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Zamknij"
                onClick={() => setRandomModalMovie(null)}
                className="text-zinc-500 hover:text-zinc-200 p-1 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 text-center">
              <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                {randomModalMovie.title}
              </h2>
              <p className="text-sm text-amber-400/90 font-semibold mt-1">
                Rok produkcji: {randomModalMovie.year}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => pickRandomMovie(randomModalMovie.id)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium transition cursor-pointer"
              >
                Losuj inny
              </button>
              <button
                type="button"
                onClick={handleMarkRandomWatched}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-semibold transition shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                Oznacz jako obejrzany
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal potwierdzenia resetu */}
      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsResetModalOpen(false);
          }}
        >
          <div className="animate-fade-in w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">
                  Resetować cały postęp?
                </h2>
                <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
                  Spowoduje to odznaczenie wszystkich obejrzanych filmów z Twojej
                  listy. Tej operacji nie można cofnąć.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium transition cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition shadow-lg shadow-red-600/20 cursor-pointer"
              >
                Tak, resetuj
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
