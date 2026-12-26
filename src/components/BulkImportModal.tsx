import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_AREAS, type ItemType } from '../types';
import { type TypeOption } from '../utils/categories';
import { parseBulkTitles } from '../utils/importers';
import { InlineCreatableSelect } from './InlineCreatableSelect';

interface BulkImportModalProps {
  existingAreas: string[];
  typeOptions: TypeOption[];
  onCreateArea: (rawName: string) => string;
  onCreateType: (rawLabel: string) => ItemType;
  onClose: () => void;
  onImport: (titles: string[], area: string, type: ItemType) => void;
}

export function BulkImportModal({
  existingAreas,
  typeOptions,
  onCreateArea,
  onCreateType,
  onClose,
  onImport,
}: BulkImportModalProps) {
  const allAreas = existingAreas.length > 0 ? existingAreas : DEFAULT_AREAS;
  const [rawText, setRawText] = useState('');
  const [area, setArea] = useState(
    allAreas.includes('Lectura') ? 'Lectura' : allAreas[0],
  );
  const [type, setType] = useState<ItemType>('libro');
  const [error, setError] = useState('');

  const parsedTitles = useMemo(() => parseBulkTitles(rawText), [rawText]);
  const areaOptions = useMemo(
    () => Array.from(new Set([...allAreas, area].filter(Boolean))).map((a) => ({ value: a, label: a })),
    [allAreas, area],
  );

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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InlineCreatableSelect
              id="bulk-area"
              label="Área"
              value={area}
              options={areaOptions}
              addButtonText="Nueva"
              addOptionLabel="＋ Nueva área…"
              placeholder="Ej. Filosofía, Cocina..."
              onChange={(nextArea) => setArea(nextArea)}
              onCreate={onCreateArea}
            />
            <InlineCreatableSelect
              id="bulk-type"
              label="Tipo"
              value={type}
              options={typeOptions.map((t) => ({ value: t.value, label: t.label }))}
              addButtonText="Nuevo"
              addOptionLabel="＋ Nuevo tipo…"
              placeholder="Ej. Ensayo, Podcast..."
              onChange={(nextType) => setType(nextType)}
              onCreate={onCreateType}
            />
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
