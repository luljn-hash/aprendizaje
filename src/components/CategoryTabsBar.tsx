import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Plus, X } from 'lucide-react';

interface CategoryTabsBarProps {
  areas: string[];
  selectedArea: string;
  selectedSubcategory: string;
  subcategories: string[];
  isInventoryActive: boolean;
  activeMirror?: 'libros' | 'peliculas' | null;
  onOpenMirror: (mirror: 'libros' | 'peliculas') => void;
  onSelectArea: (area: string) => void;
  onSelectSubcategory: (subcategory: string) => void;
  onCreateArea: (name: string) => void;
  onCreateSubcategory: (area: string, name: string) => void;
}

export function CategoryTabsBar({
  areas,
  selectedArea,
  selectedSubcategory,
  subcategories,
  isInventoryActive,
  activeMirror = null,
  onOpenMirror,
  onSelectArea,
  onSelectSubcategory,
  onCreateArea,
  onCreateSubcategory,
}: CategoryTabsBarProps) {
  const [addingArea, setAddingArea] = useState(false);
  const [newAreaName, setNewAreaName] = useState('');
  const [addingSub, setAddingSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');

  const areaFormRef = useRef<HTMLFormElement | null>(null);
  const subFormRef = useRef<HTMLFormElement | null>(null);

  const showSubRow = isInventoryActive && selectedArea !== 'todas';

  useEffect(() => {
    setAddingSub(false);
    setNewSubName('');
  }, [selectedArea]);

  useEffect(() => {
    if (addingArea && areaFormRef.current) {
      areaFormRef.current.scrollIntoView({ behavior: 'smooth', inline: 'end', block: 'nearest' });
    }
  }, [addingArea]);

  useEffect(() => {
    if (addingSub && subFormRef.current) {
      subFormRef.current.scrollIntoView({ behavior: 'smooth', inline: 'end', block: 'nearest' });
    }
  }, [addingSub]);

  const submitArea = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newAreaName.trim();
    if (!cleaned) return;
    onCreateArea(cleaned);
    setNewAreaName('');
    setAddingArea(false);
  };

  const submitSub = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newSubName.trim();
    if (!cleaned || selectedArea === 'todas') return;
    onCreateSubcategory(selectedArea, cleaned);
    setNewSubName('');
    setAddingSub(false);
  };

  return (
    <div className="border-b border-[#E4E7EC] bg-[#F6F7F8] dark:border-[#1E222C] dark:bg-[#0F1115]">
      {/* Primary category strip */}
      <nav
        aria-label="Categorías"
        className="mx-auto flex max-w-6xl items-center gap-5 overflow-x-auto px-4 sm:px-6"
      >
        {/* Dedicated mirrors: Libros & Películas */}
        <button
          type="button"
          onClick={() => onOpenMirror('libros')}
          aria-pressed={activeMirror === 'libros'}
          className={`relative min-h-[42px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
            activeMirror === 'libros'
              ? 'text-[#1F7A6C] dark:text-[#4FB3A2]'
              : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
          }`}
        >
          Libros
          {activeMirror === 'libros' && (
            <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onOpenMirror('peliculas')}
          aria-pressed={activeMirror === 'peliculas'}
          className={`relative min-h-[42px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
            activeMirror === 'peliculas'
              ? 'text-[#1F7A6C] dark:text-[#4FB3A2]'
              : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
          }`}
        >
          Películas
          {activeMirror === 'peliculas' && (
            <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
          )}
        </button>

        <span
          aria-hidden="true"
          className="h-4 w-px shrink-0 bg-[#D4D9E1] dark:bg-[#2A303C]"
        />

        <button
          type="button"
          onClick={() => onSelectArea('todas')}
          aria-pressed={isInventoryActive && selectedArea === 'todas'}
          className={`relative min-h-[42px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
            isInventoryActive && selectedArea === 'todas'
              ? 'text-[#181B22] dark:text-white'
              : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
          }`}
        >
          Todo
          {isInventoryActive && selectedArea === 'todas' && (
            <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
          )}
        </button>

        {areas.map((area) => {
          const isActive =
            isInventoryActive &&
            selectedArea.toLowerCase() === area.toLowerCase();
          return (
            <button
              key={area}
              type="button"
              onClick={() => onSelectArea(area)}
              aria-pressed={isActive}
              className={`relative min-h-[42px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                isActive
                  ? 'text-[#181B22] dark:text-white'
                  : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
              }`}
            >
              {area}
              {isActive && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
              )}
            </button>
          );
        })}

        {addingArea ? (
          <form
            ref={areaFormRef}
            onSubmit={submitArea}
            className="flex shrink-0 items-center gap-1 py-1"
          >
            <input
              type="text"
              value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setAddingArea(false);
                  setNewAreaName('');
                }
              }}
              placeholder="Ej. Cocina"
              aria-label="Nombre de la nueva categoría"
              autoFocus
              maxLength={40}
              className="h-8 w-32 rounded-lg border border-[#1F7A6C]/60 bg-white px-2.5 text-sm text-[#181B22] placeholder:text-[#8E96A4] focus:outline-none focus:ring-2 focus:ring-[#1F7A6C]/30 sm:w-36 dark:border-[#4FB3A2]/50 dark:bg-[#161920] dark:text-white dark:focus:ring-[#4FB3A2]/30"
            />
            <button
              type="submit"
              aria-label="Guardar categoría"
              disabled={!newAreaName.trim()}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1F7A6C] text-white transition-colors hover:bg-[#196358] disabled:opacity-40 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Cancelar nueva categoría"
              onClick={() => {
                setAddingArea(false);
                setNewAreaName('');
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingArea(true)}
            aria-label="Nueva categoría"
            title="Nueva categoría"
            className="flex min-h-[42px] shrink-0 items-center gap-1 whitespace-nowrap px-1 text-xs font-medium text-[#5A6270] transition-colors hover:text-[#1F7A6C] dark:text-[#8E96A4] dark:hover:text-[#4FB3A2]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Categoría</span>
          </button>
        )}
      </nav>

      {/* Secondary subcategory strip (shown whenever a specific category is selected) */}
      {showSubRow && (
        <nav
          aria-label={`Subcategorías de ${selectedArea}`}
          className="border-t border-[#E4E7EC]/70 bg-[#ECEEF1]/60 dark:border-[#1E222C] dark:bg-[#13161C]"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-4 overflow-x-auto px-4 sm:px-6">
            <button
              type="button"
              onClick={() => onSelectSubcategory('todas')}
              aria-pressed={selectedSubcategory === 'todas'}
              className={`relative min-h-[38px] whitespace-nowrap shrink-0 text-xs font-medium tracking-wide transition-colors ${
                selectedSubcategory === 'todas'
                  ? 'text-[#1F7A6C] dark:text-[#4FB3A2]'
                  : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
              }`}
            >
              Todas
              {selectedSubcategory === 'todas' && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
              )}
            </button>

            {subcategories.map((sub) => {
              const isActive =
                selectedSubcategory.toLowerCase() === sub.toLowerCase();
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => onSelectSubcategory(sub)}
                  aria-pressed={isActive}
                  className={`relative min-h-[38px] whitespace-nowrap shrink-0 text-xs font-medium tracking-wide transition-colors ${
                    isActive
                      ? 'text-[#1F7A6C] dark:text-[#4FB3A2]'
                      : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
                  }`}
                >
                  {sub}
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
                  )}
                </button>
              );
            })}

            {addingSub ? (
              <form
                ref={subFormRef}
                onSubmit={submitSub}
                className="flex shrink-0 items-center gap-1 py-1"
              >
                <input
                  type="text"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setAddingSub(false);
                      setNewSubName('');
                    }
                  }}
                  placeholder="Ej. Clases"
                  aria-label={`Nombre de la nueva subcategoría para ${selectedArea}`}
                  autoFocus
                  maxLength={40}
                  className="h-7 w-32 rounded-lg border border-[#1F7A6C]/60 bg-white px-2.5 text-xs text-[#181B22] placeholder:text-[#8E96A4] focus:outline-none focus:ring-2 focus:ring-[#1F7A6C]/30 sm:w-36 dark:border-[#4FB3A2]/50 dark:bg-[#161920] dark:text-white dark:focus:ring-[#4FB3A2]/30"
                />
                <button
                  type="submit"
                  aria-label="Guardar subcategoría"
                  disabled={!newSubName.trim()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F7A6C] text-white transition-colors hover:bg-[#196358] disabled:opacity-40 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Cancelar nueva subcategoría"
                  onClick={() => {
                    setAddingSub(false);
                    setNewSubName('');
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingSub(true)}
                aria-label={`Nueva subcategoría en ${selectedArea}`}
                title="Nueva subcategoría"
                className="flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap px-1 text-xs font-medium text-[#5A6270] transition-colors hover:text-[#1F7A6C] dark:text-[#8E96A4] dark:hover:text-[#4FB3A2]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Subcategoría</span>
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
