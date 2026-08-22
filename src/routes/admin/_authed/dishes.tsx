import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AdminBack } from "@/components/AdminBack";
import { AdminImagePreview } from "@/components/AdminImagePreview";
import { NumberInput } from "@/components/NumberInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  MEALS,
  copyDishToRations,
  copyRationMenu,
  createDish,
  deleteDish,
  deleteDishes,
  listDishes,
  setDishesActive,
  updateDish,
} from "../../../fn/admin-dishes";
import { uploadImage } from "../../../fn/upload";
import { compressImage } from "@/lib/image-compress";

export const Route = createFileRoute("/admin/_authed/dishes")({
  loader: async () => listDishes(),
  component: DishesPage,
});

const DAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];

// Порядок приёмов пищи для сортировки в браузере (на сервере тот же порядок
// задан в enum meal_type). Строковое сравнение тут не подходит.
const MEAL_ORDER: Record<string, number> = Object.fromEntries(MEALS.map((m, i) => [m, i]));

// Дата в виде ДД.ММ.ГГГГ строго из ISO (UTC), без локали и часового пояса.
// toLocaleDateString давал разный результат на сервере и в браузере →
// React ругался на несовпадение разметки (ошибка гидратации #418).
function fmtDate(v: string | Date | null | undefined): string {
  if (!v) return "—";
  const iso = v instanceof Date ? v.toISOString() : String(v);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "—";
}

type LoaderData = Awaited<ReturnType<typeof listDishes>>;
type DishRow = LoaderData["dishes"][number];
type RationOpt = LoaderData["rations"][number];

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";

function emptyForm(rationId: number) {
  return {
    rationId,
    name: "",
    description: "",
    photo: "",
    meal: "ЗАВТРАК" as (typeof MEALS)[number],
    dayOfWeek: 0,
    protein: 0,
    fat: 0,
    carbs: 0,
    kcal: 0,
    weight: 0,
    ingredients: "",
    isActive: true,
  };
}

function DishesPage() {
  const { dishes, rations } = Route.useLoaderData();
  const router = useRouter();

  const [fRation, setFRation] = useState<string>("all");
  const [fDay, setFDay] = useState<string>("all");
  const [fMeal, setFMeal] = useState<string>("all");
  const [fStatus, setFStatus] = useState<string>("all");
  // Сортировка списка (считается в браузере — сервер и база не затрагиваются).
  const [sortBy, setSortBy] = useState<"default" | "dateNew" | "dateOld" | "name" | "ration" | "status">("default");
  // Выбранные блюда для массовых действий — храним id, чтобы выбор переживал смену фильтров.
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editing, setEditing] = useState<DishRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<DishRow | null>(null);
  const [duplicating, setDuplicating] = useState<DishRow | null>(null);
  const [copyMenu, setCopyMenu] = useState(false);

  const bulkActive = useServerFn(setDishesActive);
  const bulkDelete = useServerFn(deleteDishes);

  const filtered = dishes.filter(
    (d) =>
      (fRation === "all" || d.rationId === Number(fRation)) &&
      (fDay === "all" || d.dayOfWeek === Number(fDay)) &&
      (fMeal === "all" || d.meal === fMeal) &&
      (fStatus === "all" || (fStatus === "active" ? d.isActive : !d.isActive)),
  );

  const ts = (v: string | Date | null | undefined) => (v ? new Date(v).getTime() : 0);
  const visible = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "dateNew": return ts(b.createdAt) - ts(a.createdAt);
      case "dateOld": return ts(a.createdAt) - ts(b.createdAt);
      case "name": return a.name.localeCompare(b.name, "ru");
      case "ration": return a.rationCode.localeCompare(b.rationCode) || a.dayOfWeek - b.dayOfWeek || (MEAL_ORDER[a.meal] ?? 99) - (MEAL_ORDER[b.meal] ?? 99);
      case "status": return Number(a.isActive) - Number(b.isActive);
      default: return 0; // порядок с сервера: рацион → день → сортировка
    }
  });

  // Выбор храним по id. «Выбрать все» — только по видимым (с учётом фильтров).
  const visibleIds = visible.map((d) => d.id);
  const allVisiblePicked = visibleIds.length > 0 && visibleIds.every((id) => picked.has(id));
  const pickedVisibleCount = visibleIds.filter((id) => picked.has(id)).length;

  function togglePick(id: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAllVisible() {
    setPicked((prev) => {
      const next = new Set(prev);
      if (allVisiblePicked) visibleIds.forEach((id) => next.delete(id));
      else visibleIds.forEach((id) => next.add(id));
      return next;
    });
  }

  async function runBulkActive(isActive: boolean) {
    const ids = [...picked];
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const res = await bulkActive({ data: { ids, isActive } });
      if (res.ok) {
        toast.success(`${isActive ? "Показано" : "Скрыто"} блюд: ${res.count}`);
        setPicked(new Set());
        router.invalidate();
      } else toast.error(res.error ?? "Не удалось");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBulkBusy(false);
    }
  }

  async function runBulkDelete() {
    const ids = [...picked];
    if (!ids.length) return;
    if (!window.confirm(`Удалить ${ids.length} блюд(о)? Действие необратимо.

Если нужно просто убрать с сайта — используйте «Скрыть».`)) return;
    setBulkBusy(true);
    try {
      const res = await bulkDelete({ data: { ids } });
      if (res.ok) {
        toast.success(`Удалено блюд: ${res.count}`);
        setPicked(new Set());
        router.invalidate();
      } else toast.error(res.error ?? "Не удалось удалить");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="admin-title-row">
            <AdminBack />
            <h1 className="font-display text-2xl font-extrabold tracking-tight">Блюда</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Всего {dishes.length}, показано {filtered.length}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setCopyMenu(true)}>
            Скопировать меню
          </Button>
          <Button onClick={() => setEditing("new")}>+ Добавить блюдо</Button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <select className={selectClass + " max-w-[200px]"} value={fRation} onChange={(e) => setFRation(e.target.value)}>
          <option value="all">Все рационы</option>
          {rations.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code} · {r.title}
            </option>
          ))}
        </select>
        <select className={selectClass + " max-w-[160px]"} value={fDay} onChange={(e) => setFDay(e.target.value)}>
          <option value="all">Все дни</option>
          {DAYS.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
        <select className={selectClass + " max-w-[200px]"} value={fMeal} onChange={(e) => setFMeal(e.target.value)}>
          <option value="all">Все приёмы</option>
          {MEALS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select className={selectClass + " max-w-[180px]"} value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="all">Все статусы</option>
          <option value="active">Только активные</option>
          <option value="hidden">Только скрытые</option>
        </select>
        <select className={selectClass + " max-w-[220px]"} value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
          <option value="default">Сортировка: по рациону и дню</option>
          <option value="dateNew">Сначала новые</option>
          <option value="dateOld">Сначала старые</option>
          <option value="name">По названию</option>
          <option value="ration">По рациону</option>
          <option value="status">Сначала скрытые</option>
        </select>
      </div>

      {/* Панель массовых действий — появляется, когда что-то отмечено галочками. */}
      {picked.size > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-secondary/40 p-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">
            Выбрано: {picked.size}
            {pickedVisibleCount !== picked.size && (
              <span className="text-muted-foreground font-normal"> (на экране {pickedVisibleCount})</span>
            )}
          </span>
          <div className="flex flex-wrap gap-2 ml-auto">
            <Button variant="outline" size="sm" disabled={bulkBusy} onClick={() => runBulkActive(false)}>
              Скрыть выбранные
            </Button>
            <Button variant="outline" size="sm" disabled={bulkBusy} onClick={() => runBulkActive(true)}>
              Показать выбранные
            </Button>
            <Button variant="outline" size="sm" disabled={bulkBusy} onClick={runBulkDelete}>
              Удалить выбранные
            </Button>
            <Button variant="ghost" size="sm" disabled={bulkBusy} onClick={() => setPicked(new Set())}>
              Снять выбор
            </Button>
          </div>
        </div>
      )}

      <div className="mt-5 rounded-xl border border-border overflow-x-auto">
        <Table className="min-w-[980px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <input
                  type="checkbox"
                  aria-label="Выбрать все на экране"
                  title="Выбрать все показанные"
                  checked={allVisiblePicked}
                  onChange={toggleAllVisible}
                />
              </TableHead>
              <TableHead className="w-[64px]">Фото</TableHead>
              <TableHead>Название</TableHead>
              <TableHead>Рацион</TableHead>
              <TableHead>Приём</TableHead>
              <TableHead>День</TableHead>
              <TableHead className="text-right">Ккал</TableHead>
              <TableHead>Б/Ж/У</TableHead>
              <TableHead className="text-right">Вес</TableHead>
              <TableHead>Добавлено</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} className="text-center text-muted-foreground py-8">
                  Ничего не найдено
                </TableCell>
              </TableRow>
            )}
            {visible.map((d) => (
              <TableRow key={d.id} className={d.isActive ? "" : "opacity-60"}>
                <TableCell>
                  <input
                    type="checkbox"
                    aria-label={`Выбрать «${d.name}»`}
                    checked={picked.has(d.id)}
                    onChange={() => togglePick(d.id)}
                  />
                </TableCell>
                <TableCell>
                  {d.photo ? (
                    <AdminImagePreview src={d.photo} className="w-10 h-10 rounded-md" />
                  ) : (
                    <div className="w-10 h-10 rounded-md bg-secondary" />
                  )}
                </TableCell>
                <TableCell className="font-medium max-w-[280px]">{d.name}</TableCell>
                <TableCell className="text-muted-foreground">{d.rationCode}</TableCell>
                <TableCell className="text-muted-foreground text-xs">{d.meal}</TableCell>
                <TableCell>{DAYS[d.dayOfWeek] ?? d.dayOfWeek}</TableCell>
                <TableCell className="text-right tabular-nums">{d.kcal}</TableCell>
                <TableCell className="text-muted-foreground tabular-nums text-xs">
                  {d.protein}/{d.fat}/{d.carbs}
                </TableCell>
                <TableCell className="text-right tabular-nums">{d.weight || "—"}</TableCell>
                <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                  {fmtDate(d.createdAt)}
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  {d.isActive ? (
                    <span style={{ color: "#2E7D32", fontWeight: 600 }}>активно</span>
                  ) : (
                    <span style={{ color: "#A0A89A", fontWeight: 600 }}>скрыто</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => setEditing(d)}>
                      Изм.
                    </Button>
                    <Button variant="outline" size="sm" title="Скопировать в другие рационы" onClick={() => setDuplicating(d)}>
                      Дубл.
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDeleting(d)}>
                      Удал.
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editing && (
        <DishFormDialog
          dish={editing === "new" ? null : editing}
          rations={rations}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.invalidate();
          }}
        />
      )}

      {deleting && (
        <DeleteDialog
          dish={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            router.invalidate();
          }}
        />
      )}

      {duplicating && (
        <DuplicateDialog
          dish={duplicating}
          rations={rations}
          onClose={() => setDuplicating(null)}
          onDone={() => {
            setDuplicating(null);
            router.invalidate();
          }}
        />
      )}

      {copyMenu && (
        <CopyMenuDialog
          rations={rations}
          onClose={() => setCopyMenu(false)}
          onDone={() => {
            setCopyMenu(false);
            router.invalidate();
          }}
        />
      )}
    </div>
  );
}

// Копирование одного блюда в другие рационы (только добавление копий).
function DuplicateDialog({
  dish,
  rations,
  onClose,
  onDone,
}: {
  dish: DishRow;
  rations: RationOpt[];
  onClose: () => void;
  onDone: () => void;
}) {
  const copy = useServerFn(copyDishToRations);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  const others = rations.filter((r) => r.id !== dish.rationId);

  function toggle(id: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function submit() {
    if (!picked.size) return toast.error("Отметьте рационы");
    setBusy(true);
    try {
      const res = await copy({ data: { id: dish.id, rationIds: [...picked] } });
      if (res.ok) {
        toast.success(
          `Скопировано в ${res.created} рацион(ов)` + (res.skipped ? `, пропущено ${res.skipped} (уже есть)` : ""),
        );
        onDone();
      } else toast.error(res.error ?? "Не удалось скопировать");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Скопировать блюдо в другие рационы</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="text-sm">
            <b>{dish.name}</b>
            <div className="text-muted-foreground text-xs mt-0.5">
              {dish.meal} · {DAYS[dish.dayOfWeek] ?? dish.dayOfWeek} · сейчас в {dish.rationCode}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>В какие рационы добавить</Label>
            {others.map((r) => (
              <label key={r.id} className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                {r.code} · {r.title}
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Создаются независимые копии — потом можно менять вес и КБЖУ в каждом рационе отдельно.
            Если такое блюдо там уже есть (то же название, день и приём) — оно будет пропущено.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Отмена
          </Button>
          <Button onClick={submit} disabled={busy || !picked.size}>
            {busy ? "Копирование…" : "Скопировать"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Копирование ВСЕГО меню одного рациона в другой (только добавление).
function CopyMenuDialog({
  rations,
  onClose,
  onDone,
}: {
  rations: RationOpt[];
  onClose: () => void;
  onDone: () => void;
}) {
  const copy = useServerFn(copyRationMenu);
  const [from, setFrom] = useState<number>(rations[0]?.id ?? 0);
  const [to, setTo] = useState<number>(rations[1]?.id ?? 0);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!from || !to) return toast.error("Выберите рационы");
    if (from === to) return toast.error("Рационы должны быть разными");
    setBusy(true);
    try {
      const res = await copy({ data: { fromRationId: from, toRationId: to } });
      if (res.ok) {
        toast.success(
          `Добавлено блюд: ${res.created}` + (res.skipped ? `, пропущено ${res.skipped} (уже были)` : ""),
        );
        onDone();
      } else toast.error(res.error ?? "Не удалось скопировать");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Скопировать меню целиком</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Из рациона</Label>
              <select className={selectClass} value={from} onChange={(e) => setFrom(Number(e.target.value))}>
                {rations.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>В рацион</Label>
              <select className={selectClass} value={to} onChange={(e) => setTo(Number(e.target.value))}>
                {rations.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Блюда исходного рациона добавятся копиями за все дни недели. Ничего не удаляется:
            то, что уже есть в целевом рационе, остаётся на месте, а повторы пропускаются.
            После копирования порции и КБЖУ можно поправить под рацион.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Отмена
          </Button>
          <Button onClick={submit} disabled={busy || from === to}>
            {busy ? "Копирование…" : "Скопировать"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DishFormDialog({
  dish,
  rations,
  onClose,
  onSaved,
}: {
  dish: DishRow | null;
  rations: RationOpt[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const create = useServerFn(createDish);
  const update = useServerFn(updateDish);
  const upload = useServerFn(uploadImage);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState(() =>
    dish
      ? {
          rationId: dish.rationId,
          name: dish.name,
          description: dish.description,
          photo: dish.photo,
          meal: dish.meal,
          dayOfWeek: dish.dayOfWeek,
          protein: dish.protein,
          fat: dish.fat,
          carbs: dish.carbs,
          kcal: dish.kcal,
          weight: dish.weight,
          ingredients: dish.ingredients,
          isActive: dish.isActive,
        }
      : emptyForm(rations[0]?.id ?? 0),
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  // Обновить это же блюдо в других рационах (только при редактировании).
  const [applyToAll, setApplyToAll] = useState(false);
  const [applyNutrition, setApplyNutrition] = useState(false);
  // Рационы, в которые кладём НОВОЕ блюдо (по умолчанию — первый/текущий).
  const [multiRations, setMultiRations] = useState<Set<number>>(
    () => new Set(dish ? [dish.rationId] : rations[0] ? [rations[0].id] : []),
  );

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  // Числовые поля — через NumberInput (см. components/NumberInput.tsx):
  // прежний `Number(value) || 0` не давал стереть ноль из поля.
  const num = (key: keyof typeof form) => (v: number) => set(key, v as never);

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const prepared = await compressImage(file);
      const fd = new FormData();
      fd.append("folder", "dishes");
      fd.append("file", prepared);
      const res = await upload({ data: fd });
      if (res.ok && res.url) {
        set("photo", res.url);
        toast.success("Фото загружено");
      } else {
        toast.error(res.error ?? "Не удалось загрузить фото");
      }
    } catch {
      toast.error("Ошибка загрузки фото");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit() {
    if (!form.name.trim()) {
      toast.error("Укажите название");
      return;
    }
    if (dish && !form.rationId) {
      toast.error("Выберите рацион");
      return;
    }
    if (!dish && multiRations.size === 0) {
      toast.error("Отметьте хотя бы один рацион");
      return;
    }
    setSaving(true);
    try {
      const rationIds = [...multiRations];
      const res = dish
        ? await update({ data: { ...form, id: dish.id, applyToAll, applyNutrition } })
        : await create({ data: { ...form, rationId: rationIds[0], rationIds } });
      if (res.ok) {
        // createDish возвращает created (сколько копий создано), updateDish — нет.
        const created = (res as { created?: number }).created ?? 1;
        const synced = (res as { synced?: number }).synced ?? 0;
        toast.success(
          dish
            ? synced > 0
              ? `Блюдо обновлено, ещё в ${synced} рационе(ах)`
              : "Блюдо обновлено"
            : created > 1
              ? `Блюдо добавлено в ${created} рациона(ов)`
              : "Блюдо добавлено",
        );
        onSaved();
      } else {
        toast.error(res.error ?? "Ошибка сохранения");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{dish ? "Редактировать блюдо" : "Новое блюдо"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Название</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Например, Овсянка с ягодами" />
          </div>

          {/* Создание: можно отметить несколько рационов — блюдо ляжет копией в каждый.
              Редактирование: обычный выбор одного рациона (перенос блюда). */}
          {!dish && (
            <div className="grid gap-2">
              <Label>В какие рационы добавить</Label>
              <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-lg border border-border bg-secondary/40 p-3">
                {rations.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={multiRations.has(r.id)}
                      onChange={() =>
                        setMultiRations((prev) => {
                          const next = new Set(prev);
                          if (next.has(r.id)) next.delete(r.id);
                          else next.add(r.id);
                          return next;
                        })
                      }
                    />
                    {r.code}
                  </label>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">
                Отмечено: {multiRations.size}. Блюдо создастся копией в каждом — потом можно поправить вес и КБЖУ отдельно по рационам.
              </span>
            </div>
          )}

          <div className={dish ? "grid grid-cols-1 sm:grid-cols-3 gap-3" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
            {dish && (
              <div className="grid gap-2">
                <Label>Рацион</Label>
                <select className={selectClass} value={form.rationId} onChange={(e) => set("rationId", Number(e.target.value))}>
                  {rations.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid gap-2">
              <Label>Приём пищи</Label>
              <select className={selectClass} value={form.meal} onChange={(e) => set("meal", e.target.value as typeof form.meal)}>
                {MEALS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>День недели</Label>
              <select className={selectClass} value={form.dayOfWeek} onChange={(e) => set("dayOfWeek", Number(e.target.value))}>
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="grid gap-2">
              <Label>Ккал</Label>
              <NumberInput value={form.kcal} onChange={num("kcal")} />
            </div>
            <div className="grid gap-2">
              <Label>Белки</Label>
              <NumberInput value={form.protein} onChange={num("protein")} />
            </div>
            <div className="grid gap-2">
              <Label>Жиры</Label>
              <NumberInput value={form.fat} onChange={num("fat")} />
            </div>
            <div className="grid gap-2">
              <Label>Углеводы</Label>
              <NumberInput value={form.carbs} onChange={num("carbs")} />
            </div>
            <div className="grid gap-2">
              <Label>Вес, г</Label>
              <NumberInput value={form.weight} onChange={num("weight")} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Состав</Label>
            <Textarea value={form.ingredients} onChange={(e) => set("ingredients", e.target.value)} rows={2} />
          </div>

          <div className="grid gap-2">
            <Label>Описание</Label>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} />
          </div>

          <div className="grid gap-2">
            <Label>Фото</Label>
            <div className="flex items-center gap-3">
              {form.photo ? (
                <AdminImagePreview src={form.photo} className="w-16 h-16 rounded-md" />
              ) : (
                <div className="w-16 h-16 rounded-md bg-secondary grid place-items-center text-xs text-muted-foreground">
                  нет
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" onChange={onPickFile} className="hidden" />
              <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? "Загрузка…" : "Загрузить фото"}
              </Button>
              {form.photo && (
                <Button type="button" variant="ghost" onClick={() => set("photo", "")}>
                  Убрать
                </Button>
              )}
            </div>
          </div>

          {/* Одно и то же блюдо часто лежит в нескольких рационах отдельными копиями.
              Здесь можно обновить их разом, не заходя в каждый рацион. */}
          {dish && (
            <div className="rounded-lg border border-border bg-secondary/40 p-3 grid gap-2">
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={applyToAll}
                  onChange={(e) => setApplyToAll(e.target.checked)}
                />
                <span>
                  Обновить это блюдо во всех рационах
                  <span className="block text-xs text-muted-foreground">
                    Название, описание, состав и фото применятся к блюдам с тем же названием
                    в других рационах. Приём пищи, день и статус у них не меняются.
                  </span>
                </span>
              </label>
              {applyToAll && (
                <label className="flex items-start gap-2 text-sm cursor-pointer ml-6">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={applyNutrition}
                    onChange={(e) => setApplyNutrition(e.target.checked)}
                  />
                  <span>
                    …включая КБЖУ и вес
                    <span className="block text-xs text-muted-foreground">
                      Осторожно: в разных рационах порции могут отличаться.
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
            Активно (показывать на сайте)
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} disabled={saving || uploading}>
            {saving ? "Сохранение…" : uploading ? "Загрузка фото…" : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  dish,
  onClose,
  onDeleted,
}: {
  dish: DishRow;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const del = useServerFn(deleteDish);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const res = await del({ data: { id: dish.id } });
      if (res.ok) {
        toast.success("Блюдо удалено");
        onDeleted();
      } else {
        toast.error(res.error ?? "Не удалось удалить");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Удалить блюдо?</AlertDialogTitle>
          <AlertDialogDescription>
            «{dish.name}» будет удалено безвозвратно. Действие нельзя отменить.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Отмена</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy}>
            {busy ? "Удаление…" : "Удалить"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
