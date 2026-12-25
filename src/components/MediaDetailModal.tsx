import React, { useState } from 'react';
import { ExternalLink, Plus, Star, Trash2, X } from 'lucide-react';
import {
  type LibraryQuote,
  type LinkedWriting,
  type MediaEntry,
  type MediaKind,
  type MediaStatus,
  type RecallLevel,
} from '../types';
import { generateId } from '../utils/spacedRepetition';
import {
  RECALL_STAGES,
  buildSafeHref,
  getMediaStatusOptions,
  getRecallStage,
  parseTagsList,
} from '../utils/mediaLibrary';

interface MediaDetailModalProps {
  kind: MediaKind;
  entry: MediaEntry | null; // null = creating new
  today: string;
  onClose: () => void;
  onSave: (entry: MediaEntry) => void;
  onDelete?: (entryId: string) => void;
}

export function MediaDetailModal({
  kind,
  entry,
  today,
  onClose,
  onSave,
  onDelete,
}: MediaDetailModalProps) {
  const isNew = !entry;
  const isBook = kind === 'libro';

  const [draft, setDraft] = useState<MediaEntry>(
    () =>
      entry
        ? {
            ...entry,
            writings: [...entry.writings],
            quotes: [...entry.quotes],
            tags: [...entry.tags],
          }
        : {
            id: generateId(kind),
            kind,
            title: '',
            creator: '',
            year: '',
            status: isBook ? 'por_ver' : 'terminado',
            recallLevel: isBook ? 1 : 3,
            rating: undefined,
            summary: '',
            writings: [],
            quotes: [],
            tags: [],
            createdAt: today,
          },
  );
  const [tagsText, setTagsText] = useState(() => (entry ? entry.tags.join(', ') : ''));
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Add linked writing inline form
  const [writingTitle, setWritingTitle] = useState('');
  const [writingUrl, setWritingUrl] = useState('');
  const [writingSummary, setWritingSummary] = useState('');

  // Add quote inline form
  const [quoteText, setQuoteText] = useState('');
  const [quotePage, setQuotePage] = useState('');
  const [quoteNote, setQuoteNote] = useState('');

  const [validationError, setValidationError] = useState('');

  const statusOptions = getMediaStatusOptions(kind);
  const recallStage = getRecallStage(draft.recallLevel);

  const handleAddWriting = () => {
    const title = writingTitle.trim();
    if (!title) return;
    const item: LinkedWriting = {
      id: generateId('esc'),
      title,
      url: writingUrl.trim() || undefined,
      summary: writingSummary.trim() || undefined,
      createdAt: today,
    };
    setDraft((prev) => ({ ...prev, writings: [item, ...prev.writings] }));
    setWritingTitle('');
    setWritingUrl('');
    setWritingSummary('');
  };

  const handleRemoveWriting = (id: string) => {
    setDraft((prev) => ({ ...prev, writings: prev.writings.filter((w) => w.id !== id) }));
  };

  const handleAddQuote = () => {
    const text = quoteText.trim();
    if (!text) return;
    const item: LibraryQuote = {
      id: generateId('cita'),
      text,
      page: quotePage.trim() || undefined,
      note: quoteNote.trim() || undefined,
      createdAt: today,
    };
    setDraft((prev) => ({ ...prev, quotes: [item, ...prev.quotes] }));
    setQuoteText('');
    setQuotePage('');
    setQuoteNote('');
  };

  const handleRemoveQuote = (id: string) => {
    setDraft((prev) => ({ ...prev, quotes: prev.quotes.filter((q) => q.id !== id) }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = draft.title.trim();
    if (!cleanedTitle) {
      setValidationError(isBook ? 'Escribe el título del libro.' : 'Escribe el título de la película.');
      return;
    }
    setValidationError('');

    // Auto-include any pending inline writing/quote if user typed it and clicked Guardar directly
    const finalWritings = [...draft.writings];
    if (writingTitle.trim()) {
      finalWritings.unshift({
        id: generateId('esc'),
        title: writingTitle.trim(),
        url: writingUrl.trim() || undefined,
        summary: writingSummary.trim() || undefined,
        createdAt: today,
      });
    }
    const finalQuotes = [...draft.quotes];
    if (quoteText.trim()) {
      finalQuotes.unshift({
        id: generateId('cita'),
        text: quoteText.trim(),
        page: quotePage.trim() || undefined,
        note: quoteNote.trim() || undefined,
        createdAt: today,
      });
    }

    onSave({
      ...draft,
      title: cleanedTitle,
      creator: draft.creator.trim(),
      year: (draft.year || '').trim() || undefined,
      link: (draft.link || '').trim() || undefined,
      notes: (draft.notes || '').trim() || undefined,
      tags: parseTagsList(tagsText),
      writings: finalWritings,
      quotes: finalQuotes,
      finishedAt:
        draft.status === 'terminado' ? draft.finishedAt || today : draft.finishedAt,
      lastRecalledAt: today,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-settle max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#E4E7EC] bg-white p-6 text-[#181B22] shadow-2xl sm:rounded-3xl dark:border-[#252A35] dark:bg-[#161920] dark:text-[#F1F3F5]">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
              {isBook ? 'Espejo de Libros' : 'Espejo de Películas'}
              {draft.sourceItemId && ' · Reflejado desde Inventario'}
            </p>
            <h2
              id="media-detail-title"
              className="mt-1 font-display text-2xl font-medium leading-snug tracking-tight"
            >
              {isNew
                ? isBook
                  ? 'Nuevo libro'
                  : 'Nueva película'
                : draft.title || (isBook ? 'Libro' : 'Película')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {validationError && (
            <p
              role="alert"
              className="rounded-xl border border-[#B04444]/30 bg-[#B04444]/10 px-3.5 py-2.5 text-sm text-[#B04444] dark:border-[#E08686]/30 dark:text-[#E08686]"
            >
              {validationError}
            </p>
          )}

          {/* Core info */}
          <div className="space-y-3">
            <div>
              <label htmlFor="media-title" className="mb-1 block text-sm font-medium">
                Título
              </label>
              <input
                id="media-title"
                type="text"
                autoFocus={isNew}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder={isBook ? 'Ej. Pedro Páramo' : 'Ej. Días perfectos'}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-base outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="media-creator" className="mb-1 block text-sm font-medium">
                  {isBook ? 'Autor / Autora' : 'Director / Directora'}
                </label>
                <input
                  id="media-creator"
                  type="text"
                  value={draft.creator}
                  onChange={(e) => setDraft({ ...draft, creator: e.target.value })}
                  placeholder={isBook ? 'Ej. Juan Rulfo' : 'Ej. Wim Wenders'}
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
              </div>
              <div>
                <label htmlFor="media-year" className="mb-1 block text-sm font-medium">
                  Año
                </label>
                <input
                  id="media-year"
                  type="text"
                  value={draft.year || ''}
                  onChange={(e) => setDraft({ ...draft, year: e.target.value })}
                  placeholder={isBook ? 'Ej. 1955' : 'Ej. 2023'}
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 font-mono text-sm tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="media-status" className="mb-1 block text-sm font-medium">
                  Estado
                </label>
                <select
                  id="media-status"
                  value={draft.status}
                  onChange={(e) =>
                    setDraft({ ...draft, status: e.target.value as MediaStatus })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                >
                  {statusOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {isBook ? (
                <>
                  <div>
                    <label htmlFor="media-curpage" className="mb-1 block text-sm font-medium">
                      Página actual
                    </label>
                    <input
                      id="media-curpage"
                      type="number"
                      min={0}
                      value={draft.currentPage ?? ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          currentPage:
                            e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 font-mono text-sm tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="media-totpage" className="mb-1 block text-sm font-medium">
                      Páginas totales
                    </label>
                    <input
                      id="media-totpage"
                      type="number"
                      min={0}
                      value={draft.totalPages ?? ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          totalPages:
                            e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 font-mono text-sm tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="media-duration" className="mb-1 block text-sm font-medium">
                      Duración (min)
                    </label>
                    <input
                      id="media-duration"
                      type="number"
                      min={0}
                      value={draft.durationMin ?? ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          durationMin:
                            e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="110"
                      className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 font-mono text-sm tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="media-tags-inline" className="mb-1 block text-sm font-medium">
                      Género / tema
                    </label>
                    <input
                      id="media-tags-inline"
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="Drama, Asia"
                      className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                    />
                  </div>
                </>
              )}
            </div>

            {isBook && (
              <div>
                <label htmlFor="media-tags" className="mb-1 block text-sm font-medium">
                  Temas / etiquetas{' '}
                  <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">
                    (separadas por coma)
                  </span>
                </label>
                <input
                  id="media-tags"
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Novela, Filosofía, Ensayo..."
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
              </div>
            )}
          </div>

          {/* Rating (prominent on Películas, gently available on Libros too) */}
          <div className="space-y-2 border-t border-[#E4E7EC] pt-4 dark:border-[#252A35]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                Mi calificación{' '}
                {isBook && (
                  <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">
                    (opcional)
                  </span>
                )}
              </span>
              {draft.rating ? (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, rating: undefined })}
                  className="text-xs text-[#5A6270] transition-colors hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white"
                >
                  Limpiar ({draft.rating}/5)
                </button>
              ) : (
                <span className="text-xs text-[#5A6270] dark:text-[#8E96A4]">Sin calificar</span>
              )}
            </div>
            <div
              role="group"
              aria-label="Calificación del 1 al 5"
              className="flex flex-wrap items-center gap-2"
            >
              {[1, 2, 3, 4, 5].map((value) => {
                const active = Boolean(draft.rating && draft.rating >= value);
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Calificar con ${value} de 5`}
                    aria-pressed={draft.rating === value}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        rating: draft.rating === value ? undefined : value,
                      })
                    }
                    className={`flex min-h-[42px] min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2.5 text-sm font-mono tabular-nums transition-colors ${
                      active
                        ? 'border-[#DFAB66]/60 bg-[#DFAB66]/15 text-[#9E661D] dark:text-[#DFAB66]'
                        : 'border-[#D4D9E1] bg-[#F6F7F8] text-[#5A6270] hover:bg-black/5 dark:border-[#2D3340] dark:bg-[#0F1115] dark:text-[#9CA3AF] dark:hover:bg-white/5'
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${active ? 'fill-[#DFAB66] text-[#DFAB66]' : ''}`}
                    />
                    {value}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recall slider: "Qué tanto me acuerdo" */}
          <div className="space-y-2.5 border-t border-[#E4E7EC] pt-4 dark:border-[#252A35]">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="media-recall" className="text-sm font-medium">
                ¿Qué tanto me acuerdo?
              </label>
              <span className="shrink-0 text-sm font-medium text-[#1F7A6C] dark:text-[#4FB3A2]">
                {recallStage.label}
              </span>
            </div>
            <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">{recallStage.description}</p>
            <input
              id="media-recall"
              type="range"
              min={0}
              max={RECALL_STAGES.length - 1}
              step={1}
              value={draft.recallLevel}
              aria-valuetext={recallStage.label}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  recallLevel: Number(e.target.value) as RecallLevel,
                })
              }
              className="w-full cursor-pointer accent-[#1F7A6C] dark:accent-[#4FB3A2]"
            />
            <div className="grid grid-cols-5 gap-1 pt-0.5">
              {RECALL_STAGES.map((stage) => {
                const isSelected = stage.level === draft.recallLevel;
                return (
                  <button
                    key={stage.level}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setDraft({ ...draft, recallLevel: stage.level })}
                    className={`rounded-lg px-1 py-1.5 text-center text-[10px] leading-tight transition-colors sm:text-[11px] ${
                      isSelected
                        ? 'bg-[#1F7A6C]/12 font-semibold text-[#1F7A6C] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                        : 'text-[#5A6270] hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white'
                    }`}
                  >
                    {stage.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dedicated Link & Notes sections */}
          <div className="space-y-4 border-t border-[#E4E7EC] pt-4 dark:border-[#252A35]">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="media-link" className="text-sm font-medium">
                  Enlace{' '}
                  <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">
                    (opcional)
                  </span>
                </label>
                {(() => {
                  const href = buildSafeHref(draft.link);
                  return href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1F7A6C] hover:underline dark:text-[#4FB3A2]"
                    >
                      Abrir
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null;
                })()}
              </div>
              <input
                id="media-link"
                type="text"
                value={draft.link || ''}
                onChange={(e) => setDraft({ ...draft, link: e.target.value })}
                placeholder={
                  isBook
                    ? 'https://... (PDF, Kindle, Goodreads, Drive)'
                    : 'https://... (Letterboxd, IMDb, tráiler, archivo)'
                }
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            <div>
              <label htmlFor="media-summary" className="mb-1 block text-sm font-medium">
                Resumen / impresión personal
              </label>
              <textarea
                id="media-summary"
                rows={3}
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                placeholder={
                  isBook
                    ? 'De qué va para ti, ideas clave o qué te dejó...'
                    : 'Qué te hizo sentir, escenas que guardas o por qué te importa...'
                }
                className="w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] p-3.5 text-sm leading-relaxed outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            <div>
              <label htmlFor="media-notes" className="mb-1 block text-sm font-medium">
                Notas{' '}
                <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">
                  (opcional)
                </span>
              </label>
              <textarea
                id="media-notes"
                rows={2}
                value={draft.notes || ''}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="Apuntes sueltos, quién te lo recomendó, dudas o conexiones..."
                className="w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] p-3.5 text-sm leading-relaxed outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>
          </div>

          {/* Linked writings / summaries */}
          <div className="space-y-3 border-t border-[#E4E7EC] pt-4 dark:border-[#252A35]">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium">Mis escritos y resúmenes ligados</h3>
              <span className="font-mono text-xs tabular-nums text-[#5A6270] dark:text-[#8E96A4]">
                {draft.writings.length}
              </span>
            </div>

            {draft.writings.length > 0 && (
              <ul className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] px-3.5 dark:divide-[#252A35] dark:border-[#252A35]">
                {draft.writings.map((w) => {
                  const href = buildSafeHref(w.url);
                  return (
                    <li key={w.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{w.title}</span>
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#1F7A6C] hover:underline dark:text-[#4FB3A2]"
                            >
                              Abrir
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        {w.summary && (
                          <p className="mt-0.5 text-xs leading-relaxed text-[#5A6270] dark:text-[#9CA3AF]">
                            {w.summary}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveWriting(w.id)}
                        aria-label={`Quitar escrito ${w.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-black/5 hover:text-[#B04444] dark:hover:bg-white/5 dark:hover:text-[#E08686]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="space-y-2 rounded-xl bg-[#F6F7F8] p-3.5 dark:bg-[#0F1115]">
              <input
                type="text"
                aria-label="Título del escrito o resumen"
                value={writingTitle}
                onChange={(e) => setWritingTitle(e.target.value)}
                placeholder="Título del escrito (ej. Apuntes sobre el capítulo 4)"
                className="min-h-[40px] w-full rounded-lg border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  aria-label="Enlace al escrito (opcional)"
                  value={writingUrl}
                  onChange={(e) => setWritingUrl(e.target.value)}
                  placeholder="Enlace opcional (Docs, Notion, blog...)"
                  className="min-h-[40px] w-full rounded-lg border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
                />
                <input
                  type="text"
                  aria-label="Nota breve del escrito (opcional)"
                  value={writingSummary}
                  onChange={(e) => setWritingSummary(e.target.value)}
                  placeholder="Nota breve o idea central (opcional)"
                  className="min-h-[40px] w-full rounded-lg border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
                />
              </div>
              <button
                type="button"
                disabled={!writingTitle.trim()}
                onClick={handleAddWriting}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3 text-xs font-medium transition-colors hover:bg-black/5 disabled:opacity-40 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar escrito
              </button>
            </div>
          </div>

          {/* Quotes / phrases (prominent for books; cleanly available for movies as diálogos) */}
          <div className="space-y-3 border-t border-[#E4E7EC] pt-4 dark:border-[#252A35]">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium">
                {isBook ? 'Frases del libro' : 'Frases o diálogos'}
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#5A6270] dark:text-[#8E96A4]">
                {draft.quotes.length}
              </span>
            </div>

            {draft.quotes.length > 0 && (
              <ul className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] px-3.5 dark:divide-[#252A35] dark:border-[#252A35]">
                {draft.quotes.map((q) => (
                  <li key={q.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm italic leading-relaxed">«{q.text}»</p>
                      {(q.page || q.note) && (
                        <p className="mt-1 text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                          {q.page && (
                            <span className="font-mono tabular-nums">
                              {isBook ? `pág. ${q.page}` : `min. ${q.page}`}
                            </span>
                          )}
                          {q.page && q.note ? ' · ' : ''}
                          {q.note || ''}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveQuote(q.id)}
                      aria-label="Quitar frase"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-black/5 hover:text-[#B04444] dark:hover:bg-white/5 dark:hover:text-[#E08686]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-2 rounded-xl bg-[#F6F7F8] p-3.5 dark:bg-[#0F1115]">
              <textarea
                rows={2}
                aria-label={isBook ? 'Frase del libro' : 'Frase o diálogo'}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder={
                  isBook
                    ? 'Escribe o pega una frase que quieras recordar...'
                    : 'Algún diálogo o línea que te quedó...'
                }
                className="w-full rounded-lg border border-[#D4D9E1] bg-white p-2.5 text-sm leading-relaxed outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  aria-label={isBook ? 'Página de la frase' : 'Minuto aproximado'}
                  value={quotePage}
                  onChange={(e) => setQuotePage(e.target.value)}
                  placeholder={isBook ? 'Página (opcional)' : 'Minuto (opcional)'}
                  className="min-h-[40px] w-full rounded-lg border border-[#D4D9E1] bg-white px-3 font-mono text-sm tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
                />
                <input
                  type="text"
                  aria-label="Nota sobre la frase (opcional)"
                  value={quoteNote}
                  onChange={(e) => setQuoteNote(e.target.value)}
                  placeholder="Por qué me marcó (opcional)"
                  className="min-h-[40px] w-full rounded-lg border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] sm:col-span-2 dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
                />
              </div>
              <button
                type="button"
                disabled={!quoteText.trim()}
                onClick={handleAddQuote}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3 text-xs font-medium transition-colors hover:bg-black/5 disabled:opacity-40 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
              >
                <Plus className="h-3.5 w-3.5" />
                Guardar frase
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-[#E4E7EC] pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#252A35]">
            {!isNew && onDelete ? (
              !confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm text-[#B04444] transition-colors hover:bg-[#B04444]/10 dark:text-[#E08686] dark:hover:bg-[#E08686]/10"
                >
                  <Trash2 className="h-4 w-4" />
                  Soltar y eliminar
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(draft.id);
                      onClose();
                    }}
                    className="min-h-[44px] rounded-xl bg-[#B04444] px-3.5 text-sm font-medium text-white dark:bg-[#E08686] dark:text-[#181212]"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] rounded-xl px-3 text-sm text-[#5A6270] dark:text-[#9CA3AF]"
                  >
                    Cancelar
                  </button>
                </div>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] flex-1 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 sm:flex-none dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#1F7A6C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#196358] sm:flex-none dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
              >
                {isNew ? 'Guardar' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
