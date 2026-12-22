interface CategoryTabsBarProps {
  areas: string[];
  selectedArea: string;
  selectedSubcategory: string;
  subcategories: string[];
  isInventoryActive: boolean;
  onSelectArea: (area: string) => void;
  onSelectSubcategory: (subcategory: string) => void;
}

export function CategoryTabsBar({
  areas,
  selectedArea,
  selectedSubcategory,
  subcategories,
  isInventoryActive,
  onSelectArea,
  onSelectSubcategory,
}: CategoryTabsBarProps) {
  const showSubRow =
    isInventoryActive && selectedArea !== 'todas' && subcategories.length > 0;

  return (
    <div className="border-b border-[#E4E7EC] bg-[#F6F7F8] dark:border-[#1E222C] dark:bg-[#0F1115]">
      {/* Primary category strip */}
      <nav
        aria-label="Categorías"
        className="mx-auto flex max-w-6xl items-center gap-5 overflow-x-auto px-4 sm:px-6"
      >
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
      </nav>

      {/* Secondary subcategory strip (only shown when a specific category is selected) */}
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
          </div>
        </nav>
      )}
    </div>
  );
}
