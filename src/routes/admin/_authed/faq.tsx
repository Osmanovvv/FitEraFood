import { createFileRoute, useRouter } from "@tanstack/react-router";

import { AdminBack } from "@/components/AdminBack";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { createFaq, deleteFaq, listFaqAdmin, updateFaq } from "../../../fn/admin-faq";

export const Route = createFileRoute("/admin/_authed/faq")({
  loader: async () => listFaqAdmin(),
  component: FaqPage,
});

type FaqRow = Awaited<ReturnType<typeof listFaqAdmin>>[number];

function FaqPage() {
  const rows = Route.useLoaderData();
  const router = useRouter();
  const [editing, setEditing] = useState<FaqRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<FaqRow | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="admin-title-row">
          <AdminBack />
          <h1 className="font-display text-2xl font-extrabold tracking-tight">FAQ</h1>
        </div>
        <Button onClick={() => setEditing("new")}>+ Добавить вопрос</Button>
      </div>

      <div className="mt-5 rounded-xl border border-border overflow-x-auto">
        <Table className="min-w-[680px]">
          <TableHeader>
            <TableRow>
              <TableHead>Вопрос</TableHead>
              <TableHead>Ответ</TableHead>
              <TableHead className="w-[90px]">Активен</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                  Пока нет вопросов
                </TableCell>
              </TableRow>
            )}
            {rows.map((f) => (
              <TableRow key={f.id} className={f.isActive ? "" : "opacity-50"}>
                <TableCell className="font-medium max-w-[280px]">{f.question}</TableCell>
                <TableCell className="text-muted-foreground text-sm max-w-[360px] truncate">{f.answer}</TableCell>
                <TableCell>{f.isActive ? "да" : "нет"}</TableCell>
                <TableCell>
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => setEditing(f)}>
                      Изм.
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDeleting(f)}>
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
        <FaqFormDialog
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.invalidate();
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          item={deleting}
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

function FaqFormDialog({ item, onClose, onSaved }: { item: FaqRow | null; onClose: () => void; onSaved: () => void }) {
  const create = useServerFn(createFaq);
  const update = useServerFn(updateFaq);
  const [question, setQuestion] = useState(item?.question ?? "");
  const [answer, setAnswer] = useState(item?.answer ?? "");
  const [isActive, setIsActive] = useState(item?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!question.trim() || !answer.trim()) return toast.error("Заполните вопрос и ответ");
    setSaving(true);
    try {
      const payload = { question, answer, isActive };
      const res = item ? await update({ data: { ...payload, id: item.id } }) : await create({ data: payload });
      if (res.ok) {
        toast.success(item ? "Вопрос обновлён" : "Вопрос добавлен");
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
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{item ? "Редактировать вопрос" : "Новый вопрос"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Вопрос</Label>
            <Input value={question} onChange={(e) => setQuestion(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>Ответ</Label>
            <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={3} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Показывать на сайте
          </label>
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

function DeleteDialog({ item, onClose, onDeleted }: { item: FaqRow; onClose: () => void; onDeleted: () => void }) {
  const del = useServerFn(deleteFaq);
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try {
      const res = await del({ data: { id: item.id } });
      if (res.ok) {
        toast.success("Вопрос удалён");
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
          <AlertDialogTitle>Удалить вопрос?</AlertDialogTitle>
          <AlertDialogDescription>«{item.question}» будет удалён.</AlertDialogDescription>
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
