import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, GripVertical, Plus, Trash2 } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  type DifficultyLevel,
  type ItemType,
  type LearningRoute,
  type RouteStep,
} from '../types';
import { type TypeOption } from '../utils/categories';
import { generateId, getSuggestedNextStep } from '../utils/spacedRepetition';
import { InlineCreatableSelect } from './InlineCreatableSelect';

interface RutasViewProps {
  routes: LearningRoute[];
  typeOptions: TypeOption[];
  onCreateType: (rawLabel: string) => ItemType;
  onUpdateRoutes: (routes: LearningRoute[]) => void;
  onStartRouteStep: (route: LearningRoute, step: RouteStep) => void;
}

export function RutasView({
  routes,
  typeOptions,
  onCreateType,
  onUpdateRoutes,
  onStartRouteStep,
}: RutasViewProps) {
  const [selectedId, setSelectedId] = useState(routes[0]?.id || '');
  const [newRouteArea, setNewRouteArea] = useState('');
  const [addingRoute, setAddingRoute] = useState(false);

  const [addingStep, setAddingStep] = useState(false);
  const [stepTitle, setStepTitle] = useState('');
  const [stepDesc, setStepDesc] = useState('');
  const [stepType, setStepType] = useState<ItemType>('otro');
  const [stepDifficulty, setStepDifficulty] = useState<DifficultyLevel>(2);
  const [draggedStepId, setDraggedStepId] = useState<string | null>(null);
  const [dragOverStepId, setDragOverStepId] = useState<string | null>(null);

  const activeRoute = routes.find((r) => r.id === selectedId) || routes[0];
  const suggestedStep = activeRoute ? getSuggestedNextStep(activeRoute) : null;

  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const area = newRouteArea.trim();
    if (!area) return;
    const newRoute: LearningRoute = {
      id: generateId('route'),
      area,
      description: 'Ruta editable de lo sencillo a lo complejo.',
      steps: [],
    };
    onUpdateRoutes([...routes, newRoute]);
    setSelectedId(newRoute.id);
    setNewRouteArea('');
    setAddingRoute(false);
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoute || !stepTitle.trim()) return;
    const step: RouteStep = {
      id: generateId('step'),
      title: stepTitle.trim(),
      description: stepDesc.trim(),
      type: stepType,
      difficulty: stepDifficulty,
      completed: false,
    };
    onUpdateRoutes(
      routes.map((r) => (r.id === activeRoute.id ? { ...r, steps: [...r.steps, step] } : r)),
    );
    setStepTitle('');
    setStepDesc('');
    setAddingStep(false);
  };

  const toggleStepCompleted = (stepId: string) => {
    if (!activeRoute) return;
    onUpdateRoutes(
      routes.map((r) =>
        r.id === activeRoute.id
          ? {
              ...r,
              steps: r.steps.map((s) =>
                s.id === stepId ? { ...s, completed: !s.completed } : s,
              ),
            }
          : r,
      ),
    );
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    if (!activeRoute) return;
    const target = index + direction;
    if (target < 0 || target >= activeRoute.steps.length) return;
    const nextSteps = [...activeRoute.steps];
    const [moved] = nextSteps.splice(index, 1);
    nextSteps.splice(target, 0, moved);
    onUpdateRoutes(
      routes.map((r) => (r.id === activeRoute.id ? { ...r, steps: nextSteps } : r)),
    );
  };

  const reorderStep = (sourceId: string, targetId: string) => {
    if (!activeRoute || sourceId === targetId) return;
    const fromIdx = activeRoute.steps.findIndex((s) => s.id === sourceId);
    const toIdx = activeRoute.steps.findIndex((s) => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const nextSteps = [...activeRoute.steps];
    const [moved] = nextSteps.splice(fromIdx, 1);
    nextSteps.splice(toIdx, 0, moved);
    onUpdateRoutes(
      routes.map((r) => (r.id === activeRoute.id ? { ...r, steps: nextSteps } : r)),
    );
  };

  const deleteStep = (stepId: string) => {
    if (!activeRoute) return;
    onUpdateRoutes(
      routes.map((r) =>
        r.id === activeRoute.id
          ? { ...r, steps: r.steps.filter((s) => s.id !== stepId) }
          : r,
      ),
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">Rutas progresivas</h1>
          <p className="mt-1 max-w-2xl text-base text-[#5A6270] dark:text-[#9CA3AF]">
            Avanza de lo sencillo a lo complejo sin elegir al azar. Cada ruta es editable.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddingRoute((v) => !v)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4D9E1] bg-white px-4 text-sm font-medium transition-colors hover:bg-black/5 whitespace-nowrap shrink-0 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
        >
          <Plus className="h-4 w-4" />
          Nueva ruta
        </button>
      </div>

      {addingRoute && (
        <form
          onSubmit={handleCreateRoute}
          className="flex flex-col gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:flex-row dark:border-[#252A35] dark:bg-[#161920]"
        >
          <input
            type="text"
            aria-label="Nombre del área de la nueva ruta"
            value={newRouteArea}
            onChange={(e) => setNewRouteArea(e.target.value)}
            placeholder="Ej. Música, Dibujo, Cocina..."
            className="min-h-[44px] flex-1 rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-base outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#1F7A6C] px-5 text-sm font-semibold text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]"
          >
            Crear ruta
          </button>
        </form>
      )}

      {/* Route tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[#E4E7EC] bg-[#ECEEF1] p-1 dark:border-[#252A35] dark:bg-[#161920]">
        {routes.map((route) => (
          <button
            key={route.id}
            type="button"
            onClick={() => setSelectedId(route.id)}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeRoute?.id === route.id
                ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#242934] dark:text-[#F1F3F5]'
                : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
            }`}
          >
            {route.area}
          </button>
        ))}
      </div>

      {activeRoute && (
        <div className="space-y-6">
          {/* Suggested next step */}
          {suggestedStep && (
            <section className="rounded-2xl border border-[#E4E7EC] bg-white p-6 dark:border-[#252A35] dark:bg-[#161920]">
              <p className="text-sm font-medium text-[#1F7A6C] dark:text-[#4FB3A2]">
                Siguiente paso sugerido · Nivel {suggestedStep.difficulty}/5
              </p>
              <h2 className="mt-1 font-display text-2xl font-medium tracking-tight">
                {suggestedStep.title}
              </h2>
              {suggestedStep.description && (
                <p className="mt-1.5 text-base text-[#5A6270] dark:text-[#9CA3AF]">
                  {suggestedStep.description}
                </p>
              )}
              <button
                type="button"
                onClick={() => onStartRouteStep(activeRoute, suggestedStep)}
                className="mt-4 min-h-[48px] rounded-xl bg-[#1F7A6C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
              >
                Empezar este paso con compromiso
              </button>
            </section>
          )}

          {/* Full editable route list */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                Pasos de {activeRoute.area} ({activeRoute.steps.filter((s) => s.completed).length}/
                {activeRoute.steps.length})
              </h3>
              <button
                type="button"
                onClick={() => setAddingStep((v) => !v)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#1F7A6C] hover:bg-[#1F7A6C]/10 dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/10"
              >
                <Plus className="h-4 w-4" />
                Agregar paso
              </button>
            </div>

            {addingStep && (
              <form
                onSubmit={handleAddStep}
                className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-5 dark:border-[#252A35] dark:bg-[#161920]"
              >
                <input
                  type="text"
                  aria-label="Título del paso"
                  value={stepTitle}
                  onChange={(e) => setStepTitle(e.target.value)}
                  placeholder="Ej. Memorizar una estrofa corta"
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-base outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
                <input
                  type="text"
                  aria-label="Descripción del paso"
                  value={stepDesc}
                  onChange={(e) => setStepDesc(e.target.value)}
                  placeholder="Descripción breve (opcional)"
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <InlineCreatableSelect
                    id="route-step-type"
                    label="Tipo"
                    value={stepType}
                    options={typeOptions.map((t) => ({ value: t.value, label: t.label }))}
                    addButtonText="Nuevo"
                    addOptionLabel="＋ Nuevo tipo…"
                    placeholder="Ej. Ensayo, Podcast..."
                    onChange={(nextType) => setStepType(nextType)}
                    onCreate={onCreateType}
                  />
                  <div>
                    <label htmlFor="route-step-diff" className="mb-1 block text-sm font-medium">
                      Dificultad
                    </label>
                    <select
                      id="route-step-diff"
                      aria-label="Dificultad del paso"
                      value={stepDifficulty}
                      onChange={(e) => setStepDifficulty(Number(e.target.value) as DifficultyLevel)}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none dark:border-[#2D3340] dark:bg-[#0F1115]"
                    >
                      {([1, 2, 3, 4, 5] as DifficultyLevel[]).map((d) => (
                        <option key={d} value={d}>
                          Nivel {d} · {DIFFICULTY_LABELS[d]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingStep(false)}
                    className="min-h-[44px] rounded-xl px-4 text-sm text-[#5A6270] dark:text-[#9CA3AF]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-[#1F7A6C] px-5 text-sm font-semibold text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]"
                  >
                    Guardar paso
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white dark:divide-[#252A35] dark:border-[#252A35] dark:bg-[#161920]">
              {activeRoute.steps.map((step, index) => {
                const isDragging = draggedStepId === step.id;
                const isDragOver = dragOverStepId === step.id && draggedStepId !== step.id;
                return (
                <div
                  key={step.id}
                  draggable={activeRoute.steps.length > 1}
                  onDragStart={(e) => {
                    setDraggedStepId(step.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', step.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggedStepId || draggedStepId === step.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverStepId !== step.id) setDragOverStepId(step.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStepId === step.id) setDragOverStepId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const sourceId = draggedStepId || e.dataTransfer.getData('text/plain');
                    if (sourceId && sourceId !== step.id) {
                      reorderStep(sourceId, step.id);
                    }
                    setDraggedStepId(null);
                    setDragOverStepId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedStepId(null);
                    setDragOverStepId(null);
                  }}
                  className={`flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isDragging ? 'opacity-45 bg-[#1F7A6C]/5 dark:bg-[#4FB3A2]/5' : ''
                  } ${
                    isDragOver ? 'ring-2 ring-inset ring-[#1F7A6C]/60 dark:ring-[#4FB3A2]/60' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {activeRoute.steps.length > 1 && (
                      <span
                        aria-hidden="true"
                        title="Arrastrar para reordenar"
                        className="mt-1 flex h-6 w-4 shrink-0 cursor-grab items-center justify-center text-[#8E96A4] active:cursor-grabbing dark:text-[#6B7280]"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleStepCompleted(step.id)}
                      aria-label={
                        step.completed
                          ? `Marcar "${step.title}" como pendiente`
                          : `Marcar "${step.title}" como completado`
                      }
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        step.completed
                          ? 'border-[#1F7A6C] bg-[#1F7A6C] text-white dark:border-[#4FB3A2] dark:bg-[#4FB3A2] dark:text-[#0C1214]'
                          : 'border-[#C5CBD6] dark:border-[#363E4E]'
                      }`}
                    >
                      {step.completed && <Check className="h-4 w-4" />}
                    </button>
                    <div className="min-w-0">
                      <p className="text-base font-medium">
                        <span className="font-mono text-sm tabular-nums text-[#6B7280] mr-2">
                          {index + 1}.
                        </span>
                        <span
                          className={
                            step.completed ? 'line-through text-[#6B7280] dark:text-[#7E8796]' : ''
                          }
                        >
                          {step.title}
                        </span>
                      </p>
                      <p className="mt-0.5 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                        Nivel {step.difficulty}/5
                        {step.description ? ` · ${step.description}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 self-end sm:self-center">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveStep(index, -1)}
                      aria-label={`Subir ${step.title}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#5A6270] transition-colors hover:bg-black/5 disabled:opacity-30 dark:text-[#9CA3AF] dark:hover:bg-white/5"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === activeRoute.steps.length - 1}
                      onClick={() => moveStep(index, 1)}
                      aria-label={`Bajar ${step.title}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#5A6270] transition-colors hover:bg-black/5 disabled:opacity-30 dark:text-[#9CA3AF] dark:hover:bg-white/5"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStep(step.id)}
                      aria-label={`Eliminar paso ${step.title}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#B04444] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-[#E08686]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
