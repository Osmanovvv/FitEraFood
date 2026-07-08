import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { AdminBack } from "@/components/AdminBack";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { listTgSubscribers, setTgBanned } from "../../../fn/admin-tg";

export const Route = createFileRoute("/admin/_authed/subscribers")({
  loader: async () => listTgSubscribers(),
  component: SubscribersPage,
});

type Sub = Awaited<ReturnType<typeof listTgSubscribers>>["subscribers"][number];

function subName(s: Sub) {
  return [s.firstName, s.lastName].filter(Boolean).join(" ").trim() || "Без имени";
}

function fmtDate(ts: string | Date) {
  return new Date(ts).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function SubscribersPage() {
  const { subscribers } = Route.useLoaderData();
  const router = useRouter();
  const ban = useServerFn(setTgBanned);
  const [busy, setBusy] = useState<number | null>(null);

  const active = subscribers.filter((s) => s.isActive && !s.isBanned).length;

  async function toggleBan(s: Sub) {
    setBusy(s.chatId);
    try {
      const res = await ban({ data: { chatId: s.chatId, banned: !s.isBanned } });
      if (res.ok) {
        toast.success(s.isBanned ? "Разблокирован" : "Заблокирован");
        router.invalidate();
      } else toast.error(res.error ?? "Не удалось");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="admin-title-row">
        <AdminBack />
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Подписчики бота</h1>
      </div>
      <p className="text-sm text-muted-foreground mt-1">
        Всего: {subscribers.length} · получают рассылки: {active}
      </p>

      <div className="mt-5 rounded-xl border border-border overflow-x-auto">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead>Пользователь</TableHead>
              <TableHead>Telegram ID</TableHead>
              <TableHead className="w-[120px]">Статус</TableHead>
              <TableHead className="w-[140px]">Регистрация</TableHead>
              <TableHead className="w-[150px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subscribers.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  Пока никто не подписался. Подписчики появляются, когда пользователь нажимает «Start» у бота.
                </TableCell>
              </TableRow>
            )}
            {subscribers.map((s) => {
              const status = s.isBanned ? "Заблокирован" : s.isActive ? "Активен" : "Отписался";
              const color = s.isBanned ? "#FF6B6B" : s.isActive ? "#2E7D32" : "#A0A89A";
              return (
                <TableRow key={s.chatId} className={s.isActive && !s.isBanned ? "" : "opacity-60"}>
                  <TableCell>
                    <div className="font-medium">{subName(s)}</div>
                    {s.username && <div className="text-xs text-muted-foreground">@{s.username}</div>}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground text-sm">{s.chatId}</TableCell>
                  <TableCell>
                    <span style={{ color, fontWeight: 600, fontSize: 13 }}>{status}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{fmtDate(s.createdAt)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button variant="outline" size="sm" disabled={busy === s.chatId} onClick={() => toggleBan(s)}>
                        {busy === s.chatId ? "…" : s.isBanned ? "Разблокировать" : "Заблокировать"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
