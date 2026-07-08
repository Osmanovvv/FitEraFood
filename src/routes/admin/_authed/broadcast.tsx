import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { AdminBack } from "@/components/AdminBack";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { listTgSubscribers, listTgBroadcasts, sendTgBroadcast } from "../../../fn/admin-tg";

export const Route = createFileRoute("/admin/_authed/broadcast")({
  loader: async () => {
    const [subs, hist] = await Promise.all([listTgSubscribers(), listTgBroadcasts()]);
    return { subscribers: subs.subscribers, broadcasts: hist.broadcasts };
  },
  component: BroadcastPage,
});

type Sub = Awaited<ReturnType<typeof listTgSubscribers>>["subscribers"][number];

function subName(s: Sub) {
  const full = [s.firstName, s.lastName].filter(Boolean).join(" ").trim();
  return full || (s.username ? "@" + s.username : "Без имени");
}

function fmt(ts: string | Date | null) {
  if (!ts) return "—";
  const d = new Date(ts);
  return d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function BroadcastPage() {
  const { subscribers, broadcasts } = Route.useLoaderData();
  const router = useRouter();
  const send = useServerFn(sendTgBroadcast);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [recipients, setRecipients] = useState<"all" | "selected">("all");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [sending, setSending] = useState(false);

  // Рассылки шлём только активным и не забаненным.
  const reachable = useMemo(() => subscribers.filter((s) => s.isActive && !s.isBanned), [subscribers]);

  function toggle(chatId: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(chatId)) next.delete(chatId);
      else next.add(chatId);
      return next;
    });
  }

  async function submit() {
    if (!message.trim()) return toast.error("Введите текст сообщения");
    const chatIds = recipients === "selected" ? [...selected] : [];
    if (recipients === "selected" && chatIds.length === 0) return toast.error("Выберите хотя бы одного получателя");
    const count = recipients === "all" ? reachable.length : chatIds.length;
    if (count === 0) return toast.error("Нет получателей — пока никто не подписан на бота");
    if (!window.confirm(`Отправить сообщение ${count} подписчик(ам)? Отменить нельзя.`)) return;

    setSending(true);
    try {
      const res = await send({ data: { title, message, recipients, chatIds } });
      if (res.ok) {
        toast.success(`Отправлено: ${res.sent} из ${res.total}${res.failed ? `, ошибок: ${res.failed}` : ""}`);
        setTitle("");
        setMessage("");
        setSelected(new Set());
        setRecipients("all");
        router.invalidate();
      } else {
        toast.error(res.error ?? "Не удалось отправить");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="admin-title-row">
        <AdminBack />
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Рассылка</h1>
      </div>
      <p className="text-sm text-muted-foreground mt-1">
        Отправка push-сообщений подписчикам бота. Активных получателей: {reachable.length}.
      </p>

      <div className="mt-5 rounded-xl border border-border p-4 grid gap-4">
        <div className="grid gap-2">
          <Label>Название (необязательно)</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Для истории рассылок" maxLength={200} />
        </div>

        <div className="grid gap-2">
          <Label>Сообщение</Label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            placeholder="Текст, который получат подписчики в Telegram…"
            maxLength={4000}
          />
          <span className="text-xs text-muted-foreground">{message.length}/4000</span>
        </div>

        <div className="grid gap-2">
          <Label>Получатели</Label>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={recipients === "all"} onChange={() => setRecipients("all")} />
              Всем подписчикам ({reachable.length})
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={recipients === "selected"} onChange={() => setRecipients("selected")} />
              Выбранным
            </label>
          </div>
        </div>

        {recipients === "selected" && (
          <div className="rounded-lg border border-border bg-secondary/40 p-3 max-h-[320px] overflow-y-auto">
            <div className="text-sm font-medium mb-2">Выбрано: {selected.size} из {reachable.length}</div>
            {reachable.length === 0 && <div className="text-sm text-muted-foreground py-4 text-center">Пока нет активных подписчиков</div>}
            {reachable.map((s) => (
              <label key={s.chatId} className="flex items-center gap-3 py-2 border-b border-border/60 last:border-0 cursor-pointer">
                <input type="checkbox" checked={selected.has(s.chatId)} onChange={() => toggle(s.chatId)} />
                <span className="text-sm">
                  <b>{subName(s)}</b>
                  <span className="text-muted-foreground"> {s.username ? "@" + s.username : ""} · {s.chatId}</span>
                </span>
              </label>
            ))}
          </div>
        )}

        <div>
          <Button onClick={submit} disabled={sending || !message.trim()}>
            {sending ? "Отправка…" : "Отправить рассылку"}
          </Button>
        </div>
      </div>

      <h2 className="font-display text-lg font-bold mt-8 mb-3">История рассылок</h2>
      <div className="grid gap-3">
        {broadcasts.length === 0 && <div className="text-sm text-muted-foreground">Рассылок ещё не было</div>}
        {broadcasts.map((b) => (
          <div key={b.id} className="rounded-xl border border-border p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {b.title && <div className="font-semibold">{b.title}</div>}
                <div className="text-sm whitespace-pre-wrap mt-1">{b.message}</div>
              </div>
              <span className="shrink-0 text-xs rounded-full px-2 py-1 bg-green/15 text-green border border-green/30">
                {b.status === "sent" ? "Отправлено" : "Отправка…"}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-3">
              Получатели: {b.recipients === "all" ? "Все" : "Выбранные"} · Доставлено: {b.sentCount}/{b.totalCount}
              {b.failedCount ? ` · Ошибок: ${b.failedCount}` : ""} · {fmt(b.sentAt ?? b.createdAt)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
