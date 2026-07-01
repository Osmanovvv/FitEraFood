import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { AdminBack } from "@/components/AdminBack";
import { RichTextEditor } from "@/components/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { listLegal, updateLegal } from "../../../fn/admin-legal";

export const Route = createFileRoute("/admin/_authed/legal")({
  loader: async () => listLegal(),
  component: LegalAdminPage,
});

type LegalRow = Awaited<ReturnType<typeof listLegal>>[number];

function LegalAdminPage() {
  const rows = Route.useLoaderData();
  const router = useRouter();
  const [editing, setEditing] = useState<LegalRow | null>(null);

  return (
    <div>
      <div className="admin-title-row">
        <AdminBack />
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Юридические страницы</h1>
      </div>
      <p className="text-sm text-muted-foreground mt-1">
        Форматирование — кнопками на панели (заголовки, списки, ссылки). Тексты на проверку юристу.
      </p>

      <div className="mt-5 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        {rows.map((p) => (
          <div key={p.id} className="rounded-xl border border-border p-4">
            <div className="font-semibold">{p.title}</div>
            <div className="text-xs text-muted-foreground mt-1">/{p.slug}</div>
            <div className="text-xs text-muted-foreground mt-2">{p.content.length} символов</div>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setEditing(p)}>
              Редактировать
            </Button>
          </div>
        ))}
      </div>

      {editing && (
        <LegalFormDialog
          page={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.invalidate();
          }}
        />
      )}
    </div>
  );
}

function LegalFormDialog({ page, onClose, onSaved }: { page: LegalRow; onClose: () => void; onSaved: () => void }) {
  const update = useServerFn(updateLegal);
  const [title, setTitle] = useState(page.title);
  const [content, setContent] = useState(page.content);
  const [metaDescription, setMetaDescription] = useState(page.metaDescription);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!title.trim()) return toast.error("Укажите заголовок");
    setSaving(true);
    try {
      const res = await update({ data: { id: page.id, title, content, metaDescription } });
      if (res.ok) {
        toast.success("Страница сохранена");
        onSaved();
      } else toast.error(res.error ?? "Ошибка сохранения");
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
          <DialogTitle>Страница /{page.slug}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Заголовок</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>SEO-описание (meta)</Label>
            <Input value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>Контент</Label>
            <RichTextEditor value={content} onChange={setContent} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? "Сохранение…" : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
