import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck,
  Hourglass,
  Library,
  Plus,
  Route,
  Settings,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_AREAS,
  type ActiveTab,
  type AppData,
  type ItemType,
  type LearningItem,
  type LearningRoute,
  type MediaEntry,
  type MediaKind,
  type ReviewRating,
  type RouteStep,
} from './types';
import { loadAppData, saveAppData } from './utils/storage';
import {
  applyReviewRating,
  calculateBookProgress,
  computeWaitingUntil,
  formatLocalDate,
  generateId,
  isDueForReview,
  recordActiveDate,
  scheduleInitialReview,
} from './utils/spacedRepetition';
import { createPausedItemsFromList } from './utils/importers';
import {
  computeSyncFingerprint,
  deserializeDataFromSheets,
  mergeSyncData,
  pullFromGoogleSheets,
  pushToGoogleSheets,
} from './utils/sheetsSync';
import {
  addCustomType,
  getSubcategoriesForArea,
  getTypeOptions,
  inferItemTypeForArea,
} from './utils/categories';
import { getEffectiveLearningMode, getNextProgressStage } from './utils/progressStages';
import { moveItemInVisibleList, reorderItemIds, sortItemsByPriority } from './utils/priority';
import {
  getUnmirroredInventoryBooks,
  sortMediaByPriority,
  syncBooksFromInventory,
} from './utils/mediaLibrary';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { CategoryTabsBar } from './components/CategoryTabsBar';
import { HoyView } from './components/HoyView';
import { InventarioView } from './components/InventarioView';
import { EsperaView } from './components/EsperaView';
import { RutasView } from './components/RutasView';
import { RevisionView } from './components/RevisionView';
import { MediaMirrorView } from './components/MediaMirrorView';
import { MediaDetailModal } from './components/MediaDetailModal';
import { CommitmentModal } from './components/CommitmentModal';
import { BulkImportModal } from './components/BulkImportModal';
import { ItemDetailModal } from './components/ItemDetailModal';
import { SettingsModal } from './components/SettingsModal';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof Sun }[] = [
  { id: 'hoy', label: 'Hoy', icon: Sun },
  { id: 'inventario', label: 'Inventario', icon: Library },
  { id: 'espera', label: 'Espera', icon: Hourglass },
  { id: 'rutas', label: 'Rutas', icon: Route },
  { id: 'revision', label: 'Revisión', icon: CalendarCheck },
];

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<ActiveTab>('hoy');
  const [selectedArea, setSelectedArea] = useState<string>('todas');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('todas');
  const [createDraft, setCreateDraft] = useState<LearningItem | null>(null);
  const [createHasAutoCategory, setCreateHasAutoCategory] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [mediaModal, setMediaModal] = useState<{
    kind: MediaKind;
    entry: MediaEntry | null;
  } | null>(null);
  const [commitTarget, setCommitTarget] = useState<LearningItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const notifiedSessionRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const isSyncingRef = useRef(false);
  const initialPullDoneUrlRef = useRef<string | null>(null);
  const lastSyncedFingerprintRef = useRef<string | null>(null);
  const autoPushTimerRef = useRef<number | null>(null);
  const wasOnlineRef = useRef(true);
  const isOnline = useOnlineStatus();

  const today = formatLocalDate();
  const syncFingerprint = useMemo(() => computeSyncFingerprint(data), [data]);

  // Persist to localStorage
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Sync dark/light class and theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', data.settings.theme === 'dark' ? '#0F1115' : '#F6F7F8');
    }
  }, [data.settings.theme]);

  // Gentle browser notification if enabled and reviews are due today
  useEffect(() => {
    if (notifiedSessionRef.current || !data.settings.notificationsEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const dueCount = data.items.filter((i) => isDueForReview(i, today)).length;
    if (dueCount > 0) {
      notifiedSessionRef.current = true;
      try {
        new Notification('Mi Inventario de Aprendizaje', {
          body:
            dueCount === 1
              ? 'Tienes 1 repaso breve esperando hoy.'
              : `Tienes ${dueCount} repasos breves esperando hoy.`,
        });
      } catch {
        // Ignore in restricted webviews
      }
    }
  }, [data.items, data.settings.notificationsEnabled, today]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const availableAreas = useMemo(
    () =>
      data.settings.areas && data.settings.areas.length > 0
        ? data.settings.areas
        : [...DEFAULT_AREAS],
    [data.settings.areas],
  );

  const tabAreas = useMemo(() => {
    const merged = new Set([...availableAreas, ...data.items.map((i) => i.area)]);
    return Array.from(merged).filter(Boolean);
  }, [availableAreas, data.items]);

  const typeOptions = useMemo(
    () => getTypeOptions(data.settings.customTypes, data.items, data.routes),
    [data.settings.customTypes, data.items, data.routes],
  );

  const subcategoriesForSelectedArea = useMemo(
    () =>
      getSubcategoriesForArea(
        data.items,
        selectedArea,
        data.settings.subcategoriesByArea,
        data.settings.customTypes,
      ),
    [data.items, selectedArea, data.settings.subcategoriesByArea, data.settings.customTypes],
  );

  const handleSelectAreaTab = (area: string) => {
    setSelectedArea(area);
    setSelectedSubcategory('todas');
    setActiveTab('inventario');
  };

  const mediaEntries = data.mediaEntries || [];

  const unmirroredBooksCount = useMemo(
    () => getUnmirroredInventoryBooks(data.items, mediaEntries).length,
    [data.items, mediaEntries],
  );

  const handleSaveMedia = (saved: MediaEntry) => {
    const stamp = new Date().toISOString();
    setData((prev) => {
      const current = prev.mediaEntries || [];
      const exists = current.some((e) => e.id === saved.id);
      const nextEntries = exists
        ? current.map((e) => (e.id === saved.id ? saved : e))
        : [saved, ...current];
      return {
        ...prev,
        mediaEntries: nextEntries,
        settings: {
          ...prev.settings,
          mediaUpdatedAt: stamp,
        },
      };
    });
    showToast(
      saved.kind === 'libro'
        ? `Libro «${saved.title}» guardado.`
        : `Película «${saved.title}» guardada.`,
    );
  };

  const handleDeleteMedia = (entryId: string) => {
    const stamp = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      mediaEntries: (prev.mediaEntries || []).filter((e) => e.id !== entryId),
      settings: {
        ...prev.settings,
        mediaOrder: (prev.settings.mediaOrder || []).filter((id) => id !== entryId),
        deletedMediaIds: Array.from(
          new Set([...(prev.settings.deletedMediaIds || []), entryId]),
        ).slice(-500),
        mediaUpdatedAt: stamp,
      },
    }));
    showToast('Registro soltado sin culpa.');
  };

  const handleReorderMedia = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const stamp = new Date().toISOString();
    setData((prev) => {
      const sortedIds = sortMediaByPriority(
        prev.mediaEntries || [],
        prev.settings.mediaOrder,
      ).map((e) => e.id);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          mediaOrder: reorderItemIds(
            prev.settings.mediaOrder,
            sortedIds,
            draggedId,
            targetId,
          ),
          mediaUpdatedAt: stamp,
        },
      };
    });
  };

  const handleMoveMedia = (visibleIds: string[], entryId: string, direction: -1 | 1) => {
    const stamp = new Date().toISOString();
    setData((prev) => {
      const sortedIds = sortMediaByPriority(
        prev.mediaEntries || [],
        prev.settings.mediaOrder,
      ).map((e) => e.id);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          mediaOrder: moveItemInVisibleList(
            prev.settings.mediaOrder,
            sortedIds,
            visibleIds,
            entryId,
            direction,
          ),
          mediaUpdatedAt: stamp,
        },
      };
    });
  };

  const handleSyncBooksFromInventory = () => {
    const result = syncBooksFromInventory(data.items, data.mediaEntries || [], today);
    if (result.addedCount === 0 && result.updatedCount === 0) {
      showToast('Todos tus libros de Inventario ya están reflejados aquí.');
      return;
    }
    const stamp = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      mediaEntries: result.entries,
      settings: {
        ...prev.settings,
        mediaUpdatedAt: stamp,
      },
    }));
    showToast(
      `Reflejados ${result.addedCount} nuevos y ${result.updatedCount} actualizados desde Inventario.`,
    );
  };

  const handleCreateArea = (rawName: string) => {
    const cleaned = rawName.trim();
    if (!cleaned) return;
    const existing = tabAreas.find(
      (a) => a.trim().toLowerCase() === cleaned.toLowerCase(),
    );
    if (existing) {
      handleSelectAreaTab(existing);
      showToast(`Ya existe «${existing}».`);
      return;
    }
    const stamp = new Date().toISOString();
    setData((prev) => {
      const base =
        prev.settings.areas && prev.settings.areas.length > 0
          ? prev.settings.areas
          : [...DEFAULT_AREAS];
      const alreadyInSettings = base.some(
        (a) => a.trim().toLowerCase() === cleaned.toLowerCase(),
      );
      return {
        ...prev,
        settings: {
          ...prev.settings,
          areas: alreadyInSettings ? base : [...base, cleaned],
          areasUpdatedAt: stamp,
        },
      };
    });
    setSelectedArea(cleaned);
    setSelectedSubcategory('todas');
    setActiveTab('inventario');
    showToast(`Categoría «${cleaned}» creada.`);
  };

  const handleCreateSubcategory = (area: string, rawName: string) => {
    const cleaned = rawName.trim();
    if (!cleaned || area === 'todas') return;
    const currentSubs = getSubcategoriesForArea(
      data.items,
      area,
      data.settings.subcategoriesByArea,
      data.settings.customTypes,
    );
    const existing = currentSubs.find(
      (s) => s.trim().toLowerCase() === cleaned.toLowerCase(),
    );
    if (existing) {
      setSelectedSubcategory(existing);
      showToast(`Ya existe «${existing}» en ${area}.`);
      return;
    }
    const stamp = new Date().toISOString();
    setData((prev) => {
      const prevMap = { ...(prev.settings.subcategoriesByArea || {}) };
      const matchedKey =
        Object.keys(prevMap).find(
          (k) => k.trim().toLowerCase() === area.trim().toLowerCase(),
        ) || area;
      const list = prevMap[matchedKey] ? [...prevMap[matchedKey]] : [];
      if (!list.some((s) => s.trim().toLowerCase() === cleaned.toLowerCase())) {
        list.push(cleaned);
      }
      prevMap[matchedKey] = list;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          subcategoriesByArea: prevMap,
          areasUpdatedAt: stamp,
        },
      };
    });
    setSelectedSubcategory(cleaned);
    showToast(`Subcategoría «${cleaned}» agregada a ${area}.`);
  };

  const handleCreateAreaInline = (rawName: string): string => {
    const cleaned = rawName.trim();
    if (!cleaned) return availableAreas[0] || DEFAULT_AREAS[0];
    const existing = tabAreas.find(
      (a) => a.trim().toLowerCase() === cleaned.toLowerCase(),
    );
    if (existing) {
      return existing;
    }
    const stamp = new Date().toISOString();
    setData((prev) => {
      const base =
        prev.settings.areas && prev.settings.areas.length > 0
          ? prev.settings.areas
          : [...DEFAULT_AREAS];
      const alreadyInSettings = base.some(
        (a) => a.trim().toLowerCase() === cleaned.toLowerCase(),
      );
      return {
        ...prev,
        settings: {
          ...prev.settings,
          areas: alreadyInSettings ? base : [...base, cleaned],
          areasUpdatedAt: stamp,
        },
      };
    });
    showToast(`Categoría «${cleaned}» creada.`);
    return cleaned;
  };

  const handleCreateTypeInline = (rawLabel: string): ItemType => {
    const outcome = addCustomType(dataRef.current.settings.customTypes, rawLabel);
    if (outcome.added) {
      const stamp = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          customTypes: addCustomType(prev.settings.customTypes, rawLabel).list,
          areasUpdatedAt: stamp,
        },
      }));
      showToast(`Tipo «${outcome.label}» creado.`);
    }
    return outcome.value;
  };

  const activeItems = useMemo(
    () => data.items.filter((i) => i.status === 'activo'),
    [data.items],
  );

  const detailItem = useMemo(
    () => (detailItemId ? data.items.find((i) => i.id === detailItemId) || null : null),
    [data.items, detailItemId],
  );

  const markActivity = (prev: AppData): AppData['settings'] => ({
    ...prev.settings,
    activeDates: recordActiveDate(prev.settings.activeDates, today),
  });

  const handleCreateItem = (
    draftItem: LearningItem,
    destination: 'sala_espera' | 'pausado' | 'activo',
  ) => {
    const newItem: LearningItem = {
      ...draftItem,
      id: draftItem.id || generateId('item'),
      status: destination,
      createdAt: today,
      waitingUntil: destination === 'sala_espera' ? computeWaitingUntil(today) : undefined,
      startedAt: destination === 'activo' ? today : undefined,
      lastActivityDate: destination === 'activo' ? today : undefined,
      reviewStage: 0,
      goodReviewStreak: 0,
      reviewHistory: [],
    };
    setData((prev) => ({
      ...prev,
      items: [newItem, ...prev.items],
      settings: destination === 'activo' ? markActivity(prev) : prev.settings,
    }));
    setCreateDraft(null);
    setCreateHasAutoCategory(false);
    showToast(
      destination === 'sala_espera'
        ? `Guardado en ${newItem.area} (espera 7 días).`
        : destination === 'activo'
          ? `Agregado a activos en ${newItem.area}.`
          : `Guardado en estantería (${newItem.area}).`,
    );
  };

  const handleOpenNewFromContext = () => {
    if (activeTab === 'libros') {
      setMediaModal({ kind: 'libro', entry: null });
    } else if (activeTab === 'peliculas') {
      setMediaModal({ kind: 'pelicula', entry: null });
    } else {
      const hasAuto = activeTab === 'inventario' && selectedArea !== 'todas';
      const startArea = hasAuto
        ? selectedArea
        : availableAreas[0] || DEFAULT_AREAS[0];
      const startSub =
        hasAuto && selectedSubcategory !== 'todas' ? selectedSubcategory : undefined;
      setCreateHasAutoCategory(hasAuto);
      setCreateDraft({
        id: generateId('item'),
        title: '',
        type: hasAuto ? inferItemTypeForArea(startArea, startSub) : 'libro',
        area: startArea,
        subcategory: startSub,
        status: 'sala_espera',
        difficulty: 2,
        why: '',
        doneDefinition: '',
        createdAt: today,
        progress: 0,
        nextStep: '',
        link: '',
        notes: '',
        reviewStage: 0,
        goodReviewStreak: 0,
        reviewHistory: [],
      });
    }
  };

  const handleBulkImport = (titles: string[], area: string, type: ItemType) => {
    const created = createPausedItemsFromList(titles, area, type, today);
    setData((prev) => ({
      ...prev,
      items: [...created, ...prev.items],
    }));
    setShowBulkImport(false);
    showToast(`${created.length} títulos guardados como pausados en tu estantería.`);
  };

  const handleCommitActivation = (payload: {
    why: string;
    doneDefinition: string;
    targetDate: string;
    nextStep: string;
  }) => {
    if (!commitTarget) return;
    setData((prev) => {
      const exists = prev.items.some((i) => i.id === commitTarget.id);
      const activated: LearningItem = {
        ...commitTarget,
        status: 'activo',
        startedAt: commitTarget.startedAt || today,
        lastActivityDate: today,
        waitingUntil: undefined,
        why: payload.why,
        doneDefinition: payload.doneDefinition,
        targetDate: payload.targetDate,
        nextStep: payload.nextStep,
      };
      const items = exists
        ? prev.items.map((i) => (i.id === commitTarget.id ? activated : i))
        : [activated, ...prev.items];

      const routes =
        activated.routeId && activated.routeStepId
          ? prev.routes.map((r) =>
              r.id === activated.routeId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.id === activated.routeStepId ? { ...s, itemId: activated.id } : s,
                    ),
                  }
                : r,
            )
          : prev.routes;

      return {
        ...prev,
        items,
        routes,
        settings: markActivity(prev),
      };
    });
    setCommitTarget(null);
    showToast('Activado con intención. Un paso de 5 minutos a la vez.');
  };

  const handlePauseItem = (itemId: string) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === itemId ? { ...i, status: 'pausado' } : i)),
    }));
    showToast('Pausado sin culpa. Te espera en la estantería.');
  };

  const handleAdvanceProgress = (item: LearningItem) => {
    const isBook = Boolean(item.type === 'libro' && item.totalPages && item.totalPages > 0);
    const mode = getEffectiveLearningMode(item);
    const nextStage = isBook ? null : getNextProgressStage(item.progress, mode);
    setData((prev) => ({
      ...prev,
      items: prev.items.map((i) => {
        if (i.id !== item.id) return i;
        if (isBook && i.totalPages) {
          const nextPage = Math.min(i.totalPages, (i.currentPage || 0) + 10);
          return {
            ...i,
            currentPage: nextPage,
            progress: calculateBookProgress(nextPage, i.totalPages),
            lastActivityDate: today,
          };
        }
        return {
          ...i,
          progress: getNextProgressStage(i.progress, getEffectiveLearningMode(i)).value,
          lastActivityDate: today,
        };
      }),
      settings: markActivity(prev),
    }));
    showToast(
      nextStage
        ? `Bien hecho. Ahora está en «${nextStage.label}».`
        : 'Bien hecho. Un paso más sumado hoy.',
    );
  };

  const handleReorderItems = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const stamp = new Date().toISOString();
    setData((prev) => {
      const sortedIds = sortItemsByPriority(prev.items, prev.settings.itemOrder).map((i) => i.id);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          itemOrder: reorderItemIds(prev.settings.itemOrder, sortedIds, draggedId, targetId),
          orderUpdatedAt: stamp,
        },
      };
    });
  };

  const handleMoveItem = (visibleIds: string[], itemId: string, direction: -1 | 1) => {
    const stamp = new Date().toISOString();
    setData((prev) => {
      const sortedIds = sortItemsByPriority(prev.items, prev.settings.itemOrder).map((i) => i.id);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          itemOrder: moveItemInVisibleList(
            prev.settings.itemOrder,
            sortedIds,
            visibleIds,
            itemId,
            direction,
          ),
          orderUpdatedAt: stamp,
        },
      };
    });
  };

  const handleAcknowledgeOldItem = (item: LearningItem) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.id === item.id ? { ...i, lastActivityDate: today } : i,
      ),
      settings: markActivity(prev),
    }));
    showToast(`Recordado «${item.title}». Volverá al baúl por un tiempo.`);
  };

  const handleMarkComplete = (item: LearningItem) => {
    const schedule = scheduleInitialReview(today);
    setData((prev) => {
      const updatedItems = prev.items.map((i) =>
        i.id === item.id
          ? {
              ...i,
              ...item,
              status: 'terminado' as const,
              progress: 100,
              completedAt: today,
              lastActivityDate: today,
              reviewStage: schedule.reviewStage,
              nextReviewDate: schedule.nextReviewDate,
              goodReviewStreak: schedule.goodReviewStreak,
            }
          : i,
      );
      const updatedRoutes =
        item.routeId && item.routeStepId
          ? prev.routes.map((r) =>
              r.id === item.routeId
                ? {
                    ...r,
                    steps: r.steps.map((s) =>
                      s.id === item.routeStepId ? { ...s, completed: true } : s,
                    ),
                  }
                : r,
            )
          : prev.routes;
      return {
        ...prev,
        items: updatedItems,
        routes: updatedRoutes,
        settings: {
          ...markActivity(prev),
          ...(item.routeId && item.routeStepId
            ? { routesUpdatedAt: new Date().toISOString() }
            : {}),
        },
      };
    });
    showToast(`¡Lo cerraste! "${item.title}" pasa a Aprendido; te lo recordaré mañana.`);
  };

  const handleRateReview = (item: LearningItem, rating: ReviewRating) => {
    const outcome = applyReviewRating(
      item.reviewStage,
      item.goodReviewStreak,
      rating,
      today,
    );
    setData((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status: outcome.nextStatus,
              reviewStage: outcome.reviewStage,
              nextReviewDate: outcome.nextReviewDate,
              goodReviewStreak: outcome.goodReviewStreak,
              lastActivityDate: today,
              reviewHistory: [
                ...i.reviewHistory,
                { date: today, rating, intervalDays: outcome.intervalDays },
              ],
            }
          : i,
      ),
      settings: markActivity(prev),
    }));

    if (outcome.graduated) {
      showToast(`"${item.title}" ahora está dominado. Qué buen recorrido.`);
    } else if (rating === 'bien') {
      showToast(`Repaso listo. Volverá en ${outcome.intervalDays} días.`);
    } else if (rating === 'dude') {
      showToast(`Sin problema. Lo repasaremos en ${outcome.intervalDays} días.`);
    } else {
      showToast('Anotado con calma. Lo retomamos mañana.');
    }
  };

  const handleUpdateItem = (updated: LearningItem) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === updated.id ? updated : i)),
    }));
    showToast('Cambios guardados.');
  };

  const handleDeleteItem = (itemId: string) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== itemId),
      settings: {
        ...prev.settings,
        deletedItemIds: Array.from(
          new Set([...(prev.settings.deletedItemIds || []), itemId]),
        ).slice(-500),
      },
    }));
    showToast('Elemento soltado sin culpa.');
  };

  const handleStartRouteStep = (route: LearningRoute, step: RouteStep) => {
    const existing =
      step.itemId ? data.items.find((i) => i.id === step.itemId) : undefined;
    if (existing && existing.status === 'activo') {
      setDetailItemId(existing.id);
      return;
    }
    const candidate: LearningItem = existing || {
      id: generateId('item'),
      title: `${route.area}: ${step.title}`,
      type: step.type,
      area: route.area,
      status: 'sala_espera',
      difficulty: step.difficulty,
      why: '',
      doneDefinition: step.description || '',
      createdAt: today,
      progress: 0,
      nextStep: '',
      notes: `Paso de la ruta progresiva de ${route.area}.`,
      reviewStage: 0,
      goodReviewStreak: 0,
      reviewHistory: [],
      routeId: route.id,
      routeStepId: step.id,
    };
    setCommitTarget(candidate);
  };

  const handleUpdateRoutes = (routes: LearningRoute[]) => {
    setData((prev) => ({
      ...prev,
      routes,
      settings: {
        ...prev.settings,
        routesUpdatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleCompleteWeeklyReview = () => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...markActivity(prev),
        lastWeeklyReviewDate: today,
      },
    }));
    setActiveTab('hoy');
    showToast('Revisión semanal completada. Mente más ligera.');
  };

  const handleImportItems = (incoming: LearningItem[], incomingRoutes?: LearningRoute[]) => {
    setData((prev) => {
      const existingIds = new Set(prev.items.map((i) => i.id));
      const merged = [
        ...incoming.map((item) =>
          existingIds.has(item.id) ? { ...item, id: generateId('imp') } : item,
        ),
        ...prev.items,
      ];
      return {
        ...prev,
        items: merged,
        routes: incomingRoutes && incomingRoutes.length > 0 ? incomingRoutes : prev.routes,
      };
    });
  };

  const handleSyncSheets = async (
    mode: 'merge' | 'pull' | 'push',
    overrideUrl?: string,
    overrideToken?: string,
  ) => {
    const url = (overrideUrl ?? data.settings.sheetsWebAppUrl ?? '').trim();
    const token = (overrideToken ?? data.settings.sheetsSyncToken ?? '').trim();
    if (!url) {
      setShowSettings(true);
      return;
    }
    if (autoPushTimerRef.current) {
      window.clearTimeout(autoPushTimerRef.current);
      autoPushTimerRef.current = null;
    }
    isSyncingRef.current = true;
    setIsSyncing(true);
    setSyncError('');
    try {
      const nowIso = new Date().toISOString();
      if (mode === 'push') {
        await pushToGoogleSheets(url, data, token);
        lastSyncedFingerprintRef.current = computeSyncFingerprint(data);
        initialPullDoneUrlRef.current = url;
        setData((prev) => ({
          ...prev,
          settings: { ...prev.settings, sheetsWebAppUrl: url, sheetsSyncToken: token, lastSyncedAt: nowIso },
        }));
        showToast('Todo enviado a tu Google Sheet.');
      } else if (mode === 'pull') {
        const remotePayload = await pullFromGoogleSheets(url, token);
        const restored = deserializeDataFromSheets(remotePayload, data.settings);
        const nextData: AppData = {
          items: restored.items,
          routes: restored.routes.length > 0 ? restored.routes : data.routes,
          mediaEntries: restored.hasRemoteMedia
            ? restored.mediaEntries
            : data.mediaEntries || [],
          settings: {
            ...restored.settings,
            sheetsWebAppUrl: url,
            sheetsSyncToken: token,
            lastSyncedAt: nowIso,
          },
        };
        lastSyncedFingerprintRef.current = computeSyncFingerprint(nextData);
        initialPullDoneUrlRef.current = url;
        setData(nextData);
        showToast(`Leídos ${restored.items.length} elementos desde Google Sheets.`);
      } else {
        const remotePayload = await pullFromGoogleSheets(url, token);
        const remoteParsed = deserializeDataFromSheets(remotePayload, data.settings);
        const merged = mergeSyncData(data, remoteParsed);
        const withSyncMeta: AppData = {
          ...merged,
          settings: {
            ...merged.settings,
            sheetsWebAppUrl: url,
            sheetsSyncToken: token,
            lastSyncedAt: nowIso,
          },
        };
        await pushToGoogleSheets(url, withSyncMeta, token);
        lastSyncedFingerprintRef.current = computeSyncFingerprint(withSyncMeta);
        initialPullDoneUrlRef.current = url;
        setData(withSyncMeta);
        showToast(`Sincronizado con Google Sheets (${withSyncMeta.items.length} elementos).`);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Sheets. Revisa la URL y tu conexión.';
      setSyncError(msg);
      showToast('Error al sincronizar con Google Sheets.');
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  };

  const handlePushToSheets = (overrideUrl?: string, overrideToken?: string) =>
    handleSyncSheets('push', overrideUrl, overrideToken);

  const handlePullFromSheets = (overrideUrl?: string, overrideToken?: string) =>
    handleSyncSheets('pull', overrideUrl, overrideToken);

  const handleMergeSheets = (overrideUrl?: string, overrideToken?: string) =>
    handleSyncSheets('merge', overrideUrl, overrideToken);

  // Re-trigger gentle merge when coming back online after being offline
  useEffect(() => {
    const cameBackOnline = !wasOnlineRef.current && isOnline;
    wasOnlineRef.current = isOnline;
    if (!cameBackOnline) return;
    const url = (data.settings.sheetsWebAppUrl || '').trim();
    if (!url || data.settings.autoSyncEnabled === false) return;
    initialPullDoneUrlRef.current = null;
  }, [isOnline, data.settings.sheetsWebAppUrl, data.settings.autoSyncEnabled]);

  // Silent pull & merge on app open (or when auto-sync / URL is enabled)
  useEffect(() => {
    const url = (data.settings.sheetsWebAppUrl || '').trim();
    const token = (data.settings.sheetsSyncToken || '').trim();
    const autoEnabled = data.settings.autoSyncEnabled !== false;
    if (!url || !autoEnabled || !isOnline) return;
    if (initialPullDoneUrlRef.current === url) return;
    if (isSyncingRef.current) return;

    let cancelled = false;
    initialPullDoneUrlRef.current = url;

    const runInitialPull = async () => {
      isSyncingRef.current = true;
      setIsSyncing(true);
      setSyncError('');
      try {
        const remotePayload = await pullFromGoogleSheets(url, token);
        if (cancelled) return;
        const latest = dataRef.current;
        const remoteParsed = deserializeDataFromSheets(remotePayload, latest.settings);
        const remoteFp = computeSyncFingerprint({
          items: remoteParsed.items,
          routes: remoteParsed.routes.length > 0 ? remoteParsed.routes : latest.routes,
          mediaEntries: remoteParsed.hasRemoteMedia
            ? remoteParsed.mediaEntries
            : latest.mediaEntries || [],
          settings: remoteParsed.settings,
        });
        const merged = mergeSyncData(latest, remoteParsed);
        const mergedFp = computeSyncFingerprint(merged);
        const nowIso = new Date().toISOString();

        // Only write back if local data has newer/extra items not yet in Sheets
        if (mergedFp !== remoteFp) {
          await pushToGoogleSheets(url, merged, token);
        }
        if (cancelled) return;

        lastSyncedFingerprintRef.current = mergedFp;
        setData({
          ...merged,
          settings: {
            ...merged.settings,
            sheetsWebAppUrl: url,
            sheetsSyncToken: token,
            lastSyncedAt: nowIso,
          },
        });
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo sincronizar automáticamente.';
        setSyncError(msg);
      } finally {
        isSyncingRef.current = false;
        if (!cancelled) setIsSyncing(false);
      }
    };

    void runInitialPull();
    return () => {
      cancelled = true;
    };
  }, [
    isOnline,
    data.settings.sheetsWebAppUrl,
    data.settings.sheetsSyncToken,
    data.settings.autoSyncEnabled,
  ]);

  // Debounced silent push a few seconds after any local change
  useEffect(() => {
    const url = (data.settings.sheetsWebAppUrl || '').trim();
    const token = (data.settings.sheetsSyncToken || '').trim();
    const autoEnabled = data.settings.autoSyncEnabled !== false;
    if (!url || !autoEnabled || !isOnline) return;
    if (initialPullDoneUrlRef.current !== url) return;
    if (lastSyncedFingerprintRef.current === null) return;
    if (lastSyncedFingerprintRef.current === syncFingerprint) return;

    if (autoPushTimerRef.current) {
      window.clearTimeout(autoPushTimerRef.current);
    }

    autoPushTimerRef.current = window.setTimeout(async () => {
      if (isSyncingRef.current || !navigator.onLine) return;
      const snapshot = dataRef.current;
      const snapshotFp = computeSyncFingerprint(snapshot);
      if (snapshotFp === lastSyncedFingerprintRef.current) return;

      isSyncingRef.current = true;
      setIsSyncing(true);
      try {
        await pushToGoogleSheets(url, snapshot, token);
        lastSyncedFingerprintRef.current = snapshotFp;
        setSyncError('');
        const nowIso = new Date().toISOString();
        setData((prev) => ({
          ...prev,
          settings: { ...prev.settings, lastSyncedAt: nowIso },
        }));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo guardar automáticamente en Google Sheets.';
        setSyncError(msg);
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    }, 3500);

    return () => {
      if (autoPushTimerRef.current) {
        window.clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }
    };
  }, [
    syncFingerprint,
    isOnline,
    data.settings.sheetsWebAppUrl,
    data.settings.sheetsSyncToken,
    data.settings.autoSyncEnabled,
  ]);

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#181B22] transition-colors dark:bg-[#0F1115] dark:text-[#F1F3F5]">
      {/* Top Bar Contract: Brand wordmark — 5 nav links — 1 action */}
      <header className="sticky top-0 z-30 h-[56px] border-b border-[#E4E7EC] bg-[#F6F7F8]/90 backdrop-blur-md dark:border-[#1E222C] dark:bg-[#0F1115]/90">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('hoy')}
            className="font-display text-xl font-semibold tracking-tight whitespace-nowrap shrink-0"
          >
            Inventario
          </button>

          <nav aria-label="Navegación principal" className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((nav) => {
              const isActive = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[40px] px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#181B22] dark:text-white'
                      : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
                  }`}
                >
                  {nav.label}
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1F7A6C] dark:bg-[#4FB3A2]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenNewFromContext}
              aria-label={
                activeTab === 'libros'
                  ? 'Nuevo libro'
                  : activeTab === 'peliculas'
                    ? 'Nueva película'
                    : activeTab === 'inventario' && selectedArea !== 'todas'
                      ? `Nuevo en ${selectedArea}`
                      : 'Nuevo elemento'
              }
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F7A6C] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#196358] whitespace-nowrap shrink-0 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Nuevo</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Abrir ajustes y respaldo"
              title="Ajustes y respaldo"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#181B22] shrink-0 dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Calm second-line mirror & category/subcategory tabs */}
      <CategoryTabsBar
        areas={tabAreas}
        selectedArea={selectedArea}
        selectedSubcategory={selectedSubcategory}
        subcategories={subcategoriesForSelectedArea}
        isInventoryActive={activeTab === 'inventario'}
        activeMirror={
          activeTab === 'libros' || activeTab === 'peliculas' ? activeTab : null
        }
        onOpenMirror={(mirror) => setActiveTab(mirror)}
        onSelectArea={handleSelectAreaTab}
        onSelectSubcategory={setSelectedSubcategory}
        onCreateArea={handleCreateArea}
        onCreateSubcategory={handleCreateSubcategory}
      />

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-28 sm:px-6 sm:pt-7 md:pb-14">
        {activeTab === 'hoy' && (
          <HoyView
            items={data.items}
            itemOrder={data.settings.itemOrder}
            activeDates={data.settings.activeDates}
            activeLimit={data.settings.activeLimit}
            today={today}
            onRateReview={handleRateReview}
            onAdvanceProgress={handleAdvanceProgress}
            onMarkComplete={handleMarkComplete}
            onPauseItem={handlePauseItem}
            onOpenDetail={(item) => setDetailItemId(item.id)}
            onRequestActivate={(item) => setCommitTarget(item)}
            onAcknowledgeOldItem={handleAcknowledgeOldItem}
            onReorderItems={handleReorderItems}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'inventario' && (
          <InventarioView
            items={data.items}
            itemOrder={data.settings.itemOrder}
            availableAreas={availableAreas}
            typeOptions={typeOptions}
            customTypes={data.settings.customTypes}
            areaFilter={selectedArea}
            subcategoryFilter={selectedSubcategory}
            onAreaFilterChange={(area) => {
              setSelectedArea(area);
              setSelectedSubcategory('todas');
            }}
            today={today}
            showSyncButton={Boolean(data.settings.sheetsWebAppUrl)}
            isSyncing={isSyncing}
            onPushToSheets={() => handlePushToSheets()}
            onPullFromSheets={() => handlePullFromSheets()}
            onOpenDetail={(item) => setDetailItemId(item.id)}
            onOpenBulkImport={() => setShowBulkImport(true)}
            onRequestActivate={(item) => setCommitTarget(item)}
            onReorderItems={handleReorderItems}
            onMoveItem={handleMoveItem}
          />
        )}

        {activeTab === 'espera' && (
          <EsperaView
            items={data.items}
            today={today}
            onRequestActivate={(item) => setCommitTarget(item)}
            onDelete={handleDeleteItem}
            onOpenDetail={(item) => setDetailItemId(item.id)}
          />
        )}

        {activeTab === 'rutas' && (
          <RutasView
            routes={data.routes}
            typeOptions={typeOptions}
            onCreateType={handleCreateTypeInline}
            onUpdateRoutes={handleUpdateRoutes}
            onStartRouteStep={handleStartRouteStep}
          />
        )}

        {activeTab === 'revision' && (
          <RevisionView
            items={data.items}
            activeDates={data.settings.activeDates}
            lastWeeklyReviewDate={data.settings.lastWeeklyReviewDate}
            today={today}
            onPauseItem={handlePauseItem}
            onRequestActivate={(item) => setCommitTarget(item)}
            onDeleteItem={handleDeleteItem}
            onCompleteReview={handleCompleteWeeklyReview}
          />
        )}

        {activeTab === 'libros' && (
          <MediaMirrorView
            kind="libro"
            entries={mediaEntries}
            mediaOrder={data.settings.mediaOrder}
            unmirroredBooksCount={unmirroredBooksCount}
            onSyncFromInventory={handleSyncBooksFromInventory}
            onOpenNew={() => setMediaModal({ kind: 'libro', entry: null })}
            onOpenDetail={(entry) => setMediaModal({ kind: 'libro', entry })}
            onReorderMedia={handleReorderMedia}
            onMoveMedia={handleMoveMedia}
          />
        )}

        {activeTab === 'peliculas' && (
          <MediaMirrorView
            kind="pelicula"
            entries={mediaEntries}
            mediaOrder={data.settings.mediaOrder}
            onOpenNew={() => setMediaModal({ kind: 'pelicula', entry: null })}
            onOpenDetail={(entry) => setMediaModal({ kind: 'pelicula', entry })}
            onReorderMedia={handleReorderMedia}
            onMoveMedia={handleMoveMedia}
          />
        )}
      </main>

      {/* Always-visible frictionless "+" capture button (contextual on Libros/Películas) */}
      <button
        type="button"
        onClick={handleOpenNewFromContext}
        aria-label={
          activeTab === 'libros'
            ? 'Agregar nuevo libro'
            : activeTab === 'peliculas'
              ? 'Agregar nueva película'
              : 'Agregar nuevo elemento'
        }
        className="fixed right-4 bottom-20 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1F7A6C] text-white shadow-lg shadow-black/25 transition-transform hover:bg-[#196358] active:scale-95 md:right-8 md:bottom-8 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
      >
        <Plus className="h-6 w-6 stroke-[2.25]" />
      </button>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegación inferior"
        className="pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-[#E4E7EC] bg-[#F6F7F8]/95 backdrop-blur-md md:hidden dark:border-[#1E222C] dark:bg-[#0F1115]/95"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map((nav) => {
            const Icon = nav.icon;
            const isActive = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-[#1F7A6C] dark:text-[#4FB3A2]'
                    : 'text-[#5A6270] dark:text-[#8E96A4]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium leading-none tracking-tight">
                  {nav.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Subtle celebration / confirmation toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-celebrate pointer-events-none fixed top-16 right-4 left-4 z-50 mx-auto max-w-md rounded-2xl border border-[#1F7A6C]/30 bg-white px-5 py-3.5 text-center text-sm font-medium text-[#181B22] shadow-xl dark:border-[#4FB3A2]/30 dark:bg-[#1B2029] dark:text-[#F1F3F5]"
        >
          {toastMessage}
        </div>
      )}

      {/* Offline banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 left-4 z-40 rounded-xl border border-[#DFAB66]/40 bg-[#1B2029] px-3.5 py-2 text-xs font-medium text-[#DFAB66] shadow-lg md:bottom-8"
        >
          Sin conexión — tus datos siguen guardados aquí.
        </div>
      )}

      {/* Modals */}
      {createDraft && (
        <ItemDetailModal
          mode="create"
          item={createDraft}
          existingAreas={availableAreas}
          typeOptions={typeOptions}
          hasAutoCategory={createHasAutoCategory}
          getSuggestedSubcategories={(area) =>
            getSubcategoriesForArea(
              data.items,
              area,
              data.settings.subcategoriesByArea,
              data.settings.customTypes,
            )
          }
          activeCount={activeItems.length}
          activeLimit={data.settings.activeLimit}
          today={today}
          onClose={() => {
            setCreateDraft(null);
            setCreateHasAutoCategory(false);
          }}
          onCreateArea={handleCreateAreaInline}
          onCreateType={handleCreateTypeInline}
          onCreate={handleCreateItem}
        />
      )}

      {showBulkImport && (
        <BulkImportModal
          existingAreas={availableAreas}
          typeOptions={typeOptions}
          onCreateArea={handleCreateAreaInline}
          onCreateType={handleCreateTypeInline}
          onClose={() => setShowBulkImport(false)}
          onImport={handleBulkImport}
        />
      )}

      {commitTarget && (
        <CommitmentModal
          item={commitTarget}
          activeItems={activeItems}
          activeLimit={data.settings.activeLimit}
          onClose={() => setCommitTarget(null)}
          onPauseActiveItem={handlePauseItem}
          onCommit={handleCommitActivation}
        />
      )}

      {detailItem && (
        <ItemDetailModal
          mode="edit"
          item={detailItem}
          existingAreas={availableAreas}
          typeOptions={typeOptions}
          getSuggestedSubcategories={(area) =>
            getSubcategoriesForArea(
              data.items,
              area,
              data.settings.subcategoriesByArea,
              data.settings.customTypes,
            )
          }
          today={today}
          onClose={() => setDetailItemId(null)}
          onCreateArea={handleCreateAreaInline}
          onCreateType={handleCreateTypeInline}
          onUpdate={handleUpdateItem}
          onDelete={handleDeleteItem}
          onRequestActivate={(item) => setCommitTarget(item)}
          onMarkComplete={handleMarkComplete}
          onPause={handlePauseItem}
        />
      )}

      {mediaModal && (
        <MediaDetailModal
          kind={mediaModal.kind}
          entry={mediaModal.entry}
          today={today}
          onClose={() => setMediaModal(null)}
          onSave={handleSaveMedia}
          onDelete={handleDeleteMedia}
        />
      )}

      {showSettings && (
        <SettingsModal
          data={data}
          isSyncing={isSyncing}
          syncError={syncError}
          onPushToSheets={handlePushToSheets}
          onPullFromSheets={handlePullFromSheets}
          onMergeSheets={handleMergeSheets}
          onClose={() => setShowSettings(false)}
          onUpdateSettings={(patch) =>
            setData((prev) => ({
              ...prev,
              settings: { ...prev.settings, ...patch },
            }))
          }
          onImportItems={handleImportItems}
          onImportFullBackup={(backup) => setData(backup)}
          onNotify={showToast}
        />
      )}
    </div>
  );
}
