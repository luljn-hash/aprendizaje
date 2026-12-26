import React, { useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Download,
  Moon,
  Plus,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_AREAS,
  ITEM_TYPES,
  type AppData,
  type LearningItem,
  type LearningRoute,
} from '../types';
import { addCustomType, sanitizeCustomTypes } from '../utils/categories';
import {
  csvToItems,
  exportToCsv,
  exportToExcel,
  exportToIcs,
  exportToJson,
  importFromExcel,
} from '../utils/importers';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { SheetsSyncSection } from './SheetsSyncSection';

interface SettingsModalProps {
  data: AppData;
  isSyncing: boolean;
  syncError: string;
  onPushToSheets: (overrideUrl?: string, overrideToken?: string) => void;
  onPullFromSheets: (overrideUrl?: string, overrideToken?: string) => void;
  onMergeSheets: (overrideUrl?: string, overrideToken?: string) => void;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onImportItems: (items: LearningItem[], routes?: LearningRoute[]) => void;
  onImportFullBackup: (backup: AppData) => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({
  data,
  isSyncing,
  syncError,
  onPushToSheets,
  onPullFromSheets,
  onMergeSheets,
  onClose,
  onUpdateSettings,
  onImportItems,
  onImportFullBackup,
  onNotify,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState('');
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [newAreaDraft, setNewAreaDraft] = useState('');
  const [newTypeDraft, setNewTypeDraft] = useState('');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const currentAreas =
    data.settings.areas && data.settings.areas.length > 0
      ? data.settings.areas
      : [...DEFAULT_AREAS];

  const handleAddArea = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newAreaDraft.trim();
    if (!cleaned) return;
    if (currentAreas.some((a) => a.toLowerCase() === cleaned.toLowerCase())) {
      setNewAreaDraft('');
      return;
    }
    onUpdateSettings({
      areas: [...currentAreas, cleaned],
      areasUpdatedAt: new Date().toISOString(),
    });
    setNewAreaDraft('');
  };

  const handleRemoveArea = (target: string) => {
    if (currentAreas.length <= 1) return;
    onUpdateSettings({
      areas: currentAreas.filter((a) => a !== target),
      areasUpdatedAt: new Date().toISOString(),
    });
  };

  const currentCustomTypes = sanitizeCustomTypes(data.settings.customTypes || []);

  const handleAddType = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTypeDraft.trim();
    if (!cleaned) return;
    const outcome = addCustomType(currentCustomTypes, cleaned);
    if (outcome.added) {
      onUpdateSettings({
        customTypes: outcome.list,
        areasUpdatedAt: new Date().toISOString(),
      });
    }
    setNewTypeDraft('');
  };

  const handleRemoveType = (target: string) => {
    onUpdateSettings({
      customTypes: currentCustomTypes.filter((t) => t !== target),
      areasUpdatedAt: new Date().toISOString(),
    });
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text) as AppData;
        if (!Array.isArray(parsed.items)) throw new Error('Formato inválido');
        onImportFullBackup(parsed);
        setImportStatus(`Respaldo restaurado (${parsed.items.length} elementos).`);
      } else if (lower.endsWith('.csv')) {
        const text = await file.text();
        const parsed = csvToItems(text);
        if (parsed.length === 0) throw new Error('Sin filas válidas');
        onImportItems(parsed);
        setImportStatus(`Se importaron ${parsed.length} elementos desde CSV.`);
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const result = await importFromExcel(file);
        if (result.items.length === 0) throw new Error('Sin filas válidas');
        onImportItems(result.items, result.routes);
        setImportStatus(`Se importaron ${result.items.length} elementos desde Excel.`);
      } else {
        setImportStatus('Usa un archivo .xlsx, .csv o .json.');
      }
    } catch {
      setImportStatus('No pude leer ese archivo. Verifica que sea un respaldo válido.');
    }
    e.target.value = '';
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('Este navegador no soporta notificaciones. Usa "Exportar repasos (.ics)" para tu calendario.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        onUpdateSettings({ notificationsEnabled: true });
        onNotify('Notificaciones activadas en este navegador.');
      } else {
        onUpdateSettings({ notificationsEnabled: false });
        onNotify('Sin permiso de notificaciones. Puedes exportar tus repasos como .ics.');
      }
    } catch {
      onNotify('No se pudo solicitar permiso. Exporta tus repasos como .ics.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-settle max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E4E7EC] bg-white p-6 text-[#181B22] shadow-2xl sm:rounded-3xl dark:border-[#252A35] dark:bg-[#161920] dark:text-[#F1F3F5]">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="settings-title" className="font-display text-2xl font-medium tracking-tight">
            Ajustes y respaldo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5A6270] hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Active limit & theme */}
          <section className="space-y-4 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-base font-medium">Límite de proyectos activos</p>
                <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                  Te ayuda a enfocarte antes de abrir algo nuevo.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label="Reducir límite"
                  onClick={() =>
                    onUpdateSettings({ activeLimit: Math.max(1, data.settings.activeLimit - 1) })
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4D9E1] text-lg font-medium dark:border-[#2D3340]"
                >
                  −
                </button>
                <span className="w-8 text-center font-mono text-lg font-medium tabular-nums">
                  {data.settings.activeLimit}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar límite"
                  onClick={() =>
                    onUpdateSettings({ activeLimit: Math.min(12, data.settings.activeLimit + 1) })
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4D9E1] text-lg font-medium dark:border-[#2D3340]"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <p className="text-base font-medium">Apariencia</p>
              <div className="flex items-center gap-1 rounded-xl border border-[#E4E7EC] bg-[#ECEEF1] p-1 dark:border-[#252A35] dark:bg-[#0F1115]">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'dark' })}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium ${
                    data.settings.theme === 'dark'
                      ? 'bg-[#242934] text-white'
                      : 'text-[#5A6270] dark:text-[#9CA3AF]'
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  Oscuro
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'light' })}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium ${
                    data.settings.theme === 'light'
                      ? 'bg-white text-[#181B22] shadow-xs'
                      : 'text-[#5A6270] dark:text-[#9CA3AF]'
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  Claro
                </button>
              </div>
            </div>
          </section>

          {/* Synced Categories (Áreas) */}
          <section className="space-y-3 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
            <div>
              <h3 className="text-base font-semibold">Categorías (áreas)</h3>
              <p className="mt-0.5 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                Se sincronizan con la fila <code className="font-mono text-xs">areas</code> de la pestaña{' '}
                <strong>Ajustes</strong> en tu Google Sheet; puedes editarlas aquí o directo en la hoja.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {currentAreas.map((area) => (
                <span
                  key={area}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 py-1.5 text-sm font-medium dark:border-[#2D3340] dark:bg-[#0F1115]"
                >
                  {area}
                  {currentAreas.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveArea(area)}
                      aria-label={`Quitar categoría ${area}`}
                      className="rounded-md p-0.5 text-[#5A6270] transition-colors hover:text-[#B04444] dark:text-[#9CA3AF] dark:hover:text-[#E08686]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            <form onSubmit={handleAddArea} className="flex gap-2">
              <input
                type="text"
                aria-label="Nueva categoría"
                value={newAreaDraft}
                onChange={(e) => setNewAreaDraft(e.target.value)}
                placeholder="Ej. Cocina, Filosofía..."
                className="min-h-[42px] flex-1 rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
              <button
                type="submit"
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D4D9E1] px-3.5 text-sm font-medium transition-colors hover:bg-black/5 shrink-0 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </form>
          </section>

          {/* Synced Types (Tipos) */}
          <section className="space-y-3 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
            <div>
              <h3 className="text-base font-semibold">Tipos de aprendizaje</h3>
              <p className="mt-0.5 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                Se sincronizan con la fila <code className="font-mono text-xs">tipos</code> de la pestaña{' '}
                <strong>Ajustes</strong> en tu Google Sheet.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {ITEM_TYPES.map((t) => (
                <span
                  key={t.value}
                  className="inline-flex items-center rounded-xl border border-[#E4E7EC] bg-[#F6F7F8]/60 px-3 py-1.5 text-sm text-[#5A6270] dark:border-[#252A35] dark:bg-[#0F1115]/60 dark:text-[#9CA3AF]"
                >
                  {t.label}
                </span>
              ))}
              {currentCustomTypes.map((typeLabel) => (
                <span
                  key={typeLabel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F7A6C]/40 bg-[#1F7A6C]/5 px-3 py-1.5 text-sm font-medium text-[#1F7A6C] dark:border-[#4FB3A2]/40 dark:bg-[#4FB3A2]/10 dark:text-[#4FB3A2]"
                >
                  {typeLabel}
                  <button
                    type="button"
                    onClick={() => handleRemoveType(typeLabel)}
                    aria-label={`Quitar tipo ${typeLabel}`}
                    className="rounded-md p-0.5 text-[#5A6270] transition-colors hover:text-[#B04444] dark:text-[#9CA3AF] dark:hover:text-[#E08686]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>

            <form onSubmit={handleAddType} className="flex gap-2">
              <input
                type="text"
                aria-label="Nuevo tipo"
                value={newTypeDraft}
                onChange={(e) => setNewTypeDraft(e.target.value)}
                placeholder="Ej. Ensayo, Podcast, Video..."
                className="min-h-[42px] flex-1 rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
              <button
                type="submit"
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D4D9E1] px-3.5 text-sm font-medium transition-colors hover:bg-black/5 shrink-0 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </form>
          </section>

          {/* Export / Import */}
          <section className="space-y-3 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
            <h3 className="text-base font-semibold">Exportar e importar datos</h3>
            <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
              Tus datos viven en este dispositivo. Exporta cuando quieras una copia.
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  exportToExcel(data);
                  onNotify('Excel (.xlsx) exportado con Inventario, Repasos y Rutas.');
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
              >
                <Download className="h-4 w-4" />
                Exportar a Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => exportToCsv(data.items)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Download className="h-4 w-4" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportToJson(data)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Download className="h-4 w-4" />
                Respaldo JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Upload className="h-4 w-4" />
                Importar archivo
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.json"
                onChange={handleFileImport}
                className="hidden"
              />
            </div>
            {importStatus && (
              <p className="text-sm text-[#1F7A6C] dark:text-[#4FB3A2]">{importStatus}</p>
            )}
          </section>

          {/* Reminders & PWA */}
          <section className="space-y-3 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
            <h3 className="text-base font-semibold">Recordatorios y app instalada</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  exportToIcs(data.items);
                  onNotify('Calendario de repasos (.ics) descargado.');
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Calendar className="h-4 w-4" />
                Repasos a calendario (.ics)
              </button>
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Bell className="h-4 w-4" />
                {data.settings.notificationsEnabled ? 'Avisos activos' : 'Activar avisos'}
              </button>
            </div>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="mt-1 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#1F7A6C] px-4 text-sm font-medium text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/10 dark:border-[#4FB3A2] dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/10"
              >
                Instalar en este dispositivo (PWA)
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium dark:border-[#2D3340]"
                >
                  Cómo instalar en iPhone o iPad
                </button>
                {showIOSGuide && (
                  <p className="rounded-xl bg-[#F6F7F8] p-3 text-sm text-[#3C4350] dark:bg-[#0F1115] dark:text-[#C8CFD8]">
                    1. Toca el botón <strong>Compartir</strong> en Safari. 2. Elige{' '}
                    <strong>Añadir a pantalla de inicio</strong>.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Google Sheets Sync (Fase 2) */}
          <SheetsSyncSection
            settings={data.settings}
            isSyncing={isSyncing}
            syncError={syncError}
            onUpdateSettings={onUpdateSettings}
            onPushToSheets={onPushToSheets}
            onPullFromSheets={onPullFromSheets}
            onMergeSheets={onMergeSheets}
          />
        </div>
      </div>
    </div>
  );
}
