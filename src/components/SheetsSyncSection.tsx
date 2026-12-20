import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, RefreshCw, Upload } from 'lucide-react';
import { type AppData } from '../types';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  validateSheetsUrl,
} from '../utils/sheetsSync';

interface SheetsSyncSectionProps {
  settings: AppData['settings'];
  isSyncing: boolean;
  syncError: string;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onPushToSheets: (overrideUrl?: string, overrideToken?: string) => void;
  onPullFromSheets: (overrideUrl?: string, overrideToken?: string) => void;
  onMergeSheets: (overrideUrl?: string, overrideToken?: string) => void;
}

export function SheetsSyncSection({
  settings,
  isSyncing,
  syncError,
  onUpdateSettings,
  onPushToSheets,
  onPullFromSheets,
  onMergeSheets,
}: SheetsSyncSectionProps) {
  const [urlDraft, setUrlDraft] = useState(settings.sheetsWebAppUrl || '');
  const [tokenDraft, setTokenDraft] = useState(settings.sheetsSyncToken || '');
  const [localError, setLocalError] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleAction = (mode: 'push' | 'pull' | 'merge') => {
    const check = validateSheetsUrl(urlDraft);
    if (!check.ok || !check.url) {
      setLocalError(check.error || 'Revisa la URL de Google Apps Script.');
      return;
    }
    setLocalError('');
    const cleanToken = tokenDraft.trim();
    onUpdateSettings({
      sheetsWebAppUrl: check.url,
      sheetsSyncToken: cleanToken,
    });
    if (mode === 'push') {
      onPushToSheets(check.url, cleanToken);
    } else if (mode === 'pull') {
      onPullFromSheets(check.url, cleanToken);
    } else {
      onMergeSheets(check.url, cleanToken);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const lastSyncLabel = settings.lastSyncedAt
    ? new Date(settings.lastSyncedAt).toLocaleString('es-ES', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const displayError = localError || syncError;

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-base font-semibold">Sincronización con Google Sheets</h3>
        <p className="mt-0.5 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
          Conecta tu propia hoja mediante Google Apps Script para leer y guardar tus datos desde cualquier dispositivo.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="sheets-url" className="mb-1 block text-sm font-medium">
            URL de la aplicación web (/exec)
          </label>
          <input
            id="sheets-url"
            type="url"
            value={urlDraft}
            onChange={(e) => {
              setUrlDraft(e.target.value);
              if (localError) setLocalError('');
            }}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 font-mono text-xs outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
          />
        </div>

        <div>
          <label htmlFor="sheets-token" className="mb-1 block text-sm font-medium">
            Clave opcional (TOKEN)
          </label>
          <input
            id="sheets-token"
            type="password"
            value={tokenDraft}
            onChange={(e) => setTokenDraft(e.target.value)}
            placeholder="Déjala vacía si no pusiste clave en el script"
            className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E4E7EC] bg-[#F6F7F8] px-3.5 py-3 dark:border-[#252A35] dark:bg-[#0F1115]">
          <div className="min-w-0">
            <p className="text-sm font-medium">Sincronización automática</p>
            <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
              Lee al abrir la app y guarda unos segundos después de cada cambio.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoSyncEnabled !== false}
            aria-label="Activar sincronización automática con Google Sheets"
            onClick={() =>
              onUpdateSettings({ autoSyncEnabled: settings.autoSyncEnabled === false })
            }
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              settings.autoSyncEnabled !== false
                ? 'bg-[#1F7A6C] dark:bg-[#4FB3A2]'
                : 'bg-[#D4D9E1] dark:bg-[#2D3340]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                settings.autoSyncEnabled !== false ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => handleAction('push')}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] disabled:opacity-60 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
          >
            <Upload className="h-4 w-4" />
            Guardar en Sheets
          </button>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => handleAction('pull')}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#1F7A6C] px-4 text-sm font-semibold text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/10 disabled:opacity-60 dark:border-[#4FB3A2] dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/10"
          >
            <Download className="h-4 w-4" />
            Recargar desde Sheets
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#5A6270] dark:text-[#9CA3AF]">
          <strong>Guardar</strong> envía la app hacia la hoja. <strong>Recargar</strong> trae la hoja hacia la app (reemplaza lo local).
        </p>

        <button
          type="button"
          disabled={isSyncing}
          onClick={() => handleAction('merge')}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-3 text-xs font-medium text-[#5A6270] transition-colors hover:bg-black/5 disabled:opacity-60 dark:border-[#2D3340] dark:text-[#9CA3AF] dark:hover:bg-white/5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Sincronizando...' : 'Combinar ambos lados'}
        </button>
      </div>

      {lastSyncLabel && !displayError && (
        <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
          Última sincronización: <span className="font-mono tabular-nums">{lastSyncLabel}</span>
        </p>
      )}

      {displayError && (
        <p className="rounded-xl border border-[#E3B4B4] bg-[#B04444]/5 p-3 text-sm text-[#A13D3D] dark:border-[#5C363A] dark:bg-[#E08686]/10 dark:text-[#E08686]">
          {displayError}
        </p>
      )}

      {/* Collapsible setup guide + copy-ready Apps Script */}
      <div className="rounded-2xl border border-[#E4E7EC] dark:border-[#252A35]">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          aria-expanded={showGuide}
          className="flex min-h-[46px] w-full items-center justify-between gap-3 px-4 text-left text-sm font-medium"
        >
          <span>Ver código del script y pasos para publicarlo</span>
          {showGuide ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#5A6270] dark:text-[#9CA3AF]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#5A6270] dark:text-[#9CA3AF]" />
          )}
        </button>

        {showGuide && (
          <div className="space-y-4 border-t border-[#E4E7EC] p-4 dark:border-[#252A35]">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-[#3C4350] dark:text-[#C8CFD8]">
              <li>Crea o abre una hoja nueva en Google Sheets.</li>
              <li>
                Ve a <strong>Extensiones → Apps Script</strong> y borra lo que venga escrito.
              </li>
              <li>Copia y pega el código de abajo, guarda y (opcional) pon una clave en <code>TOKEN</code>.</li>
              <li>
                Pulsa <strong>Implementar → Nueva implementación</strong>, elige tipo{' '}
                <strong>Aplicación web</strong>, <em>Ejecutar como: Yo</em> y{' '}
                <em>Quién tiene acceso: Cualquier usuario</em>.
              </li>
              <li>
                Autoriza el permiso de tu cuenta, copia la URL que termina en <strong>/exec</strong> y pégala arriba.
              </li>
            </ol>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleCopyScript}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                {copied ? <Check className="h-4 w-4 text-[#1F7A6C] dark:text-[#4FB3A2]" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Código copiado' : 'Copiar código de Google Apps Script'}
              </button>

              <pre className="max-h-56 overflow-auto rounded-xl border border-[#E4E7EC] bg-[#F6F7F8] p-3 font-mono text-[11px] leading-relaxed text-[#181B22] dark:border-[#252A35] dark:bg-[#0F1115] dark:text-[#C8CFD8]">
                {GOOGLE_APPS_SCRIPT_CODE}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
