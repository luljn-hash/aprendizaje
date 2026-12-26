import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface InlineCreatableSelectProps {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  addButtonText: string;
  addOptionLabel: string;
  placeholder: string;
  onChange: (value: string) => void;
  onCreate: (rawName: string) => string | void;
  selectClassName?: string;
}

const CREATE_SENTINEL = '__inline_create_new__';

export function InlineCreatableSelect({
  id,
  label,
  value,
  options,
  addButtonText,
  addOptionLabel,
  placeholder,
  onChange,
  onCreate,
  selectClassName = 'min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]',
}: InlineCreatableSelectProps) {
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (creating) {
      inputRef.current?.focus();
    }
  }, [creating]);

  const openCreator = () => {
    setDraft('');
    setError('');
    setCreating(true);
  };

  const cancelCreator = () => {
    setDraft('');
    setError('');
    setCreating(false);
  };

  const confirmCreate = () => {
    const cleaned = draft.trim();
    if (!cleaned) {
      setError('Escribe un nombre.');
      inputRef.current?.focus();
      return;
    }
    const createdValue = onCreate(cleaned);
    if (typeof createdValue === 'string' && createdValue) {
      onChange(createdValue);
    } else {
      onChange(cleaned);
    }
    setDraft('');
    setError('');
    setCreating(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      confirmCreate();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelCreator();
    }
  };

  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={creating ? `${id}-new` : id} className="text-sm font-medium">
          {label}
        </label>
        {!creating && (
          <button
            type="button"
            onClick={openCreator}
            aria-label={`${addOptionLabel.replace(/^＋\s*/, '').replace(/…$/, '')}`}
            className="inline-flex items-center gap-0.5 text-xs font-medium text-[#1F7A6C] transition-colors hover:underline whitespace-nowrap shrink-0 dark:text-[#4FB3A2]"
          >
            <Plus className="h-3 w-3" />
            {addButtonText}
          </button>
        )}
      </div>

      {creating ? (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              id={`${id}-new`}
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError('');
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#1F7A6C] bg-[#F6F7F8] px-3 text-sm outline-none dark:border-[#4FB3A2] dark:bg-[#0F1115]"
            />
            <button
              type="button"
              onClick={confirmCreate}
              aria-label={`Guardar ${label.toLowerCase()}`}
              title="Guardar"
              className="flex h-[44px] w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#1F7A6C] text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={cancelCreator}
              aria-label={`Cancelar ${label.toLowerCase()}`}
              title="Cancelar"
              className="flex h-[44px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-[#D4D9E1] text-[#5A6270] transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:text-[#9CA3AF] dark:hover:bg-white/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {error && (
            <p className="text-xs text-[#B04444] dark:text-[#E08686]">{error}</p>
          )}
        </div>
      ) : (
        <select
          id={id}
          value={value}
          onChange={(e) => {
            if (e.target.value === CREATE_SENTINEL) {
              openCreator();
              return;
            }
            onChange(e.target.value);
          }}
          className={selectClassName}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
          <option value={CREATE_SENTINEL}>{addOptionLabel}</option>
        </select>
      )}
    </div>
  );
}
