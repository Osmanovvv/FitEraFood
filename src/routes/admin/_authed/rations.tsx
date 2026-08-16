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
  RATION_ICONS,
  createRation,
  deleteRation,
  listRations,
  saveHeroBg,
  updateRation,
} from "../../../fn/admin-rations";
import { uploadImage } from "../../../fn/upload";
import { compressImage } from "@/lib/image-compress";

export const Route = createFileRoute("/admin/_authed/rations")({
  loader: async () => listRations(),
  component: RationsPage,
});

type LoaderData = Awaited<ReturnType<typeof listRations>>;
type RationRow = LoaderData["rations"][number];

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";

async function uploadTo(
  folder: string,
  file: File,
  upload: (opts: { data: FormData }) => Promise<{ ok: boolean; url?: string; error?: string }>,
  maxDim = 1600,
) {
  const prepared = await compressImage(file, maxDim);
  const fd = new FormData();
  fd.append("folder", folder);
  fd.append("file", prepared);
  return await upload({ data: fd });
}

function RationsPage() {
  const { rations, hero } = Route.useLoaderData();
  const router = useRouter();
  const [editing, setEditing] = useState<RationRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<RationRow | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="admin-title-row">
          <AdminBack />
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Рационы</h1>
        </div>
        <Button onClick={() => setEditing("new")}>+ Добавить рацион</Button>
      </div>

      <HeroCard hero={hero} onSaved={() => router.invalidate()} />

      <div className="mt-6 rounded-xl border border-border overflow-x-auto">
        <Table className="min-w-[680px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[56px]">Превью</TableHead>
              <TableHead>Код</TableHead>
              <TableHead>Название</TableHead>
              <TableHead>Ккал</TableHead>
              <TableHead className="text-right">Цена/день</TableHead>
              <TableHead className="text-right">Блюд</TableHead>
              <TableHead>Хит</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rations.map((r) => (
              <TableRow key={r.id} className={r.isActive ? "" : "opacity-50"}>
                <TableCell>
                  {r.previewImage && (r.previewImage.startsWith("/") || r.previewImage.startsWith("http")) ? (
                    <AdminImagePreview src={r.previewImage} className="w-9 h-9 rounded-md" />
                  ) : (
                    <div className="w-9 h-9 rounded-md" style={{ background: r.accent }} />
                  )}
                </TableCell>
                <TableCell className="font-semibold">{r.code}</TableCell>
                <TableCell>{r.title}</TableCell>
                <TableCell className="tabular-nums text-muted-foreground text-sm">
                  {r.kcalMin}–{r.kcalMax}
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.pricePerDay} ₽</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{r.dishCount}</TableCell>
                <TableCell>{r.popular ? "★" : ""}</TableCell>
                <TableCell>
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => setEditing(r)}>
                      Изм.
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDeleting(r)}>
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
        <RationFormDialog
          ration={editing === "new" ? null : editing}
          nextSort={rations.length}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.invalidate();
          }}
        />
      )}
      {deleting && (
        <DeleteRationDialog
          ration={deleting}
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

function HeroCard({ hero, onSaved }: { hero: LoaderData["hero"]; onSaved: () => void }) {
  const upload = useServerFn(uploadImage);
  const save = useServerFn(saveHeroBg);
  const [desktop, setDesktop] = useState(hero.heroBgDesktop);
  const [mobile, setMobile] = useState(hero.heroBgMobile);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const dRef = useRef<HTMLInputElement>(null);
  const mRef = useRef<HTMLInputElement>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>, setUrl: (u: string) => void) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadTo("hero", file, upload, 1920);
      if (res.ok && res.url) {
        setUrl(res.url);
        toast.success("Загружено");
      } else {
        toast.error(res.error ?? "Ошибка загрузки");
      }
    } catch {
      toast.error("Ошибка загрузки");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function persist() {
    setSaving(true);
    try {
      const res = await save({ data: { heroBgDesktop: desktop, heroBgMobile: mobile } });
      if (res.ok) {
        toast.success("Фон сохранён");
        onSaved();
      } else toast.error("Не удалось сохранить");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSaving(false);
    }
  }

  const slot = (
    label: string,
    url: string,
    setUrl: (u: string) => void,
    ref: React.RefObject<HTMLInputElement | null>,
  ) => (
    <div className="flex-1 min-w-[220px]">
      <Label className="mb-2 block">{label}</Label>
      <div
        className="rounded-lg border border-border bg-secondary overflow-hidden h-28 grid place-items-center"
        style={{ backgroundImage: url ? `url(${url})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }}
      >
        {!url && <span className="text-xs text-muted-foreground">фон по умолчанию</span>}
      </div>
      <div className="flex gap-2 mt-2">
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e, setUrl)} />
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => ref.current?.click()}>
          {uploading ? "Загрузка…" : "Загрузить"}
        </Button>
        {url && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setUrl("")}>
            Сбросить
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Фон зероблока (hero)</h2>
        <Button onClick={persist} disabled={saving || uploading} size="sm">
          {saving ? "Сохранение…" : "Сохранить фон"}
        </Button>
      </div>
      <div className="flex gap-4 flex-wrap">
        {slot("Десктоп", desktop, setDesktop, dRef)}
        {slot("Мобильный", mobile, setMobile, mRef)}
      </div>
    </div>
  );
}

function RationFormDialog({
  ration,
  nextSort,
  onClose,
  onSaved,
}: {
  ration: RationRow | null;
  nextSort: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const create = useServerFn(createRation);
  const update = useServerFn(updateRation);
  const upload = useServerFn(uploadImage);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState(() =>
    ration
      ? {
          code: ration.code,
          title: ration.title,
          description: ration.description,
          kcalMin: ration.kcalMin,
          kcalMax: ration.kcalMax,
          pricePerDay: ration.pricePerDay,
          dishesPerDay: ration.dishesPerDay,
          accent: ration.accent,
          tint: ration.tint || "#1C1E1C",
          pastel: ration.pastel || "#161816",
          icon: ration.icon || "Leaf",
          previewImage: ration.previewImage,
          features: [...ration.features],
          popular: ration.popular,
          sortOrder: ration.sortOrder,
          isActive: ration.isActive,
        }
      : {
          code: "",
          title: "",
          description: "",
          kcalMin: 0,
          kcalMax: 0,
          pricePerDay: 0,
          dishesPerDay: 5,
          accent: "#D4AF37",
          tint: "#1C1E1C",
          pastel: "#161816",
          icon: "Leaf",
          previewImage: "",
          features: [] as string[],
          popular: false,
          sortOrder: nextSort,
          isActive: true,
        },
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  // Числовые поля — через NumberInput (см. components/NumberInput.tsx):
  // прежний `Number(value) || 0` не давал стереть ноль из поля.
  const num = (key: keyof typeof form) => (v: number) => set(key, v as never);

  async function onPickPreview(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadTo("rations", file, upload);
      if (res.ok && res.url) {
        set("previewImage", res.url);
        toast.success("Превью загружено");
      } else toast.error(res.error ?? "Ошибка загрузки");
    } catch {
      toast.error("Ошибка загрузки");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function submit() {
    if (!form.code.trim()) return toast.error("Укажите код");
    if (!form.title.trim()) return toast.error("Укажите название");
    setSaving(true);
    try {
      const cleanFeatures = form.features.map((f) => f.trim()).filter(Boolean);
      const payload = { ...form, features: cleanFeatures };
      const res = ration ? await update({ data: { ...payload, id: ration.id } }) : await create({ data: payload });
      if (res.ok) {
        toast.success(ration ? "Рацион обновлён" : "Рацион добавлен");
        onSaved();
      } else toast.error(res.error ?? "Ошибка сохранения");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSaving(false);
    }
  }

  const previewUrl =
    form.previewImage && (form.previewImage.startsWith("/") || form.previewImage.startsWith("http"))
      ? form.previewImage
      : "";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ration ? `Рацион ${ration.code}` : "Новый рацион"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Код (латиницей, напр. POWER)</Label>
              <Input value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} />
            </div>
            <div className="grid gap-2">
              <Label>Название</Label>
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Описание (короткое, под названием)</Label>
            <Input value={form.description} onChange={(e) => set("description", e.target.value)} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="grid gap-2">
              <Label>Ккал от</Label>
              <NumberInput value={form.kcalMin} onChange={num("kcalMin")} />
            </div>
            <div className="grid gap-2">
              <Label>Ккал до</Label>
              <NumberInput value={form.kcalMax} onChange={num("kcalMax")} />
            </div>
            <div className="grid gap-2">
              <Label>Цена/день, ₽</Label>
              <NumberInput value={form.pricePerDay} onChange={num("pricePerDay")} />
            </div>
            <div className="grid gap-2">
              <Label>Блюд в день</Label>
              <NumberInput value={form.dishesPerDay} onChange={num("dishesPerDay")} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div className="grid gap-2">
              <Label>Иконка</Label>
              <select className={selectClass} value={form.icon} onChange={(e) => set("icon", e.target.value)}>
                {RATION_ICONS.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </div>
            <ColorField label="Акцент" value={form.accent} onChange={(v) => set("accent", v)} />
            <ColorField label="Пастель (фон карточки)" value={form.pastel} onChange={(v) => set("pastel", v)} />
          </div>

          <div className="grid gap-2">
            <Label>Особенности (буллеты на карточке)</Label>
            {form.features.map((f, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={f}
                  onChange={(e) => {
                    const next = [...form.features];
                    next[i] = e.target.value;
                    set("features", next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => set("features", form.features.filter((_, j) => j !== i))}
                >
                  ✕
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => set("features", [...form.features, ""])}>
              + Пункт
            </Button>
          </div>

          <div className="grid gap-2">
            <Label>Превью-фото карточки</Label>
            <div className="flex items-center gap-3">
              {previewUrl ? (
                <AdminImagePreview src={previewUrl} className="w-20 h-14 rounded-md" />
              ) : (
                <div className="w-20 h-14 rounded-md grid place-items-center text-xs text-muted-foreground" style={{ background: form.accent }}>
                  нет
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickPreview} />
              <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? "Загрузка…" : "Загрузить превью"}
              </Button>
              {form.previewImage && (
                <Button type="button" variant="ghost" onClick={() => set("previewImage", "")}>
                  Убрать
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.popular} onChange={(e) => set("popular", e.target.checked)} />
              Хит (бейдж ХИТ)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Активен (на сайте)
            </label>
          </div>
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

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-9 rounded-md border border-input bg-background cursor-pointer p-0"
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="h-9" />
      </div>
    </div>
  );
}

function DeleteRationDialog({
  ration,
  onClose,
  onDeleted,
}: {
  ration: RationRow;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const del = useServerFn(deleteRation);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const res = await del({ data: { id: ration.id } });
      if (res.ok) {
        toast.success("Рацион удалён");
        onDeleted();
      } else toast.error(res.error ?? "Не удалось удалить");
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
          <AlertDialogTitle>Удалить рацион {ration.code}?</AlertDialogTitle>
          <AlertDialogDescription>
            Будут удалены сам рацион и {ration.dishCount} его блюд. Действие необратимо.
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
