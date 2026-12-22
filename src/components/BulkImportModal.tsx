import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_AREAS, ITEM_TYPES, type ItemType } from '../types';
import { parseBulkTitles } from '../utils/importers';

interface BulkImportModalProps {
  existingAreas: string[];
  onClose: () => void;
  onImport: (titles: string[], area: string, type: ItemType) => void;
}

export function BulkImportModal({ existingAreas, onClose, onImport }: BulkImportModalProps) {
  const allAreas = existingAreas.length > 0 ? existingAreas : DEFAULT_AREAS;
  const [rawText, setRawText] = useState('');
  const [area, setArea] = useState(
    allAreas.includes('Lectura') ? 'Lectura' : allAreas[0],
  );
  const [type, setType] = useState<ItemType>('libro');
  const [error, setError] = useState('');

  const parsedTitles = useMemo(() => parseBulkTitles(rawText), [rawText]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedTitles.length === 0) {
      setError('Pega al menos un título (uno por línea).');
      return;
    }
    onImport(parsedTitles, area, type);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-settle w-full max-w-lg rounded-t-3xl border border-[#E4E7EC] bg-white p-6 text-[#181B22] shadow-2xl sm:rounded-3xl dark:border-[#252A35] dark:bg-[#161920] dark:text-[#F1F3F5]">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="bulk-import-title" className="font-display text-2xl font-medium tracking-tight">
              Importar lista a la estantería
            </h2>
            <p className="mt-1 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
              Un título por línea. Todo entrará directo como <strong className="font-medium text-[#181B22] dark:text-white">pausado</strong>, sin culpa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar importación de lista"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bulk-area" className="mb-1.5 block text-sm font-medium">
                Área
              </label>
              <select
                id="bulk-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {allAreas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bulk-type" className="mb-1.5 block text-sm font-medium">
                Tipo
              </label>
              <select
                id="bulk-type"
                value={type}
                onChange={(e) => setType(e.target.value as ItemType)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {ITEM_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="bulk-textarea" className="mb-1.5 flex items-center justify-between text-sm font-medium">
              <span>Títulos (uno por línea)</span>
              <span className="font-mono text-xs tabular-nums text-[#5A6270] dark:text-[#9CA3AF]">
                {parsedTitles.length} detectados
              </span>
            </label>
            <textarea
              id="bulk-textarea"
              rows={7}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError('');
              }}
              placeholder={'Pedro Páramo\nEl libro del desasosiego\nSapiens'}
              className="w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] p-3.5 text-base leading-relaxed outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
            {error && <p className="mt-1.5 text-sm text-[#B04444] dark:text-[#E08686]">{error}</p>}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              Guardar {parsedTitles.length > 0 ? parsedTitles.length : ''} en estantería
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
