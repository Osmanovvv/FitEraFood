import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AdminBack } from "@/components/AdminBack";
import { AdminImagePreview } from "@/components/AdminImagePreview";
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
  createDish,
  deleteDish,
  listDishes,
  updateDish,
} from "../../../fn/admin-dishes";
import { uploadImage } from "../../../fn/upload";
import { compressImage } from "@/lib/image-compress";

export const Route = createFileRoute("/admin/_authed/dishes")({
  loader: async () => listDishes(),
  component: DishesPage,
});

const DAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];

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
  const [editing, setEditing] = useState<DishRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<DishRow | null>(null);

  const filtered = dishes.filter(
    (d) =>
      (fRation === "all" || d.rationId === Number(fRation)) &&
      (fDay === "all" || d.dayOfWeek === Number(fDay)) &&
      (fMeal === "all" || d.meal === fMeal),
  );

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
        <Button onClick={() => setEditing("new")}>+ Добавить блюдо</Button>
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
      </div>

      <div className="mt-5 rounded-xl border border-border overflow-x-auto">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[64px]">Фото</TableHead>
              <TableHead>Название</TableHead>
              <TableHead>Рацион</TableHead>
              <TableHead>Приём</TableHead>
              <TableHead>День</TableHead>
              <TableHead className="text-right">Ккал</TableHead>
              <TableHead>Б/Ж/У</TableHead>
              <TableHead className="text-right">Вес</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  Ничего не найдено
                </TableCell>
              </TableRow>
            )}
            {filtered.map((d) => (
              <TableRow key={d.id} className={d.isActive ? "" : "opacity-50"}>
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
                <TableCell>
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => setEditing(d)}>
                      Изм.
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
    </div>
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

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  const num = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    set(key, (Number(e.target.value) || 0) as never);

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
    if (!form.rationId) {
      toast.error("Выберите рацион");
      return;
    }
    setSaving(true);
    try {
      const res = dish ? await update({ data: { ...form, id: dish.id } }) : await create({ data: form });
      if (res.ok) {
        toast.success(dish ? "Блюдо обновлено" : "Блюдо добавлено");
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              <Input type="number" value={form.kcal} onChange={num("kcal")} />
            </div>
            <div className="grid gap-2">
              <Label>Белки</Label>
              <Input type="number" value={form.protein} onChange={num("protein")} />
            </div>
            <div className="grid gap-2">
              <Label>Жиры</Label>
              <Input type="number" value={form.fat} onChange={num("fat")} />
            </div>
            <div className="grid gap-2">
              <Label>Углеводы</Label>
              <Input type="number" value={form.carbs} onChange={num("carbs")} />
            </div>
            <div className="grid gap-2">
              <Label>Вес, г</Label>
              <Input type="number" value={form.weight} onChange={num("weight")} />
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
