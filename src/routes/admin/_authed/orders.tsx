import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { AdminBack } from "@/components/AdminBack";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  ORDER_STATUSES,
  STATUS_LABEL,
  deleteOrder,
  listOrders,
  updateOrderStatus,
  type OrderStatus,
} from "../../../fn/orders";

export const Route = createFileRoute("/admin/_authed/orders")({
  loader: async () => listOrders(),
  component: OrdersPage,
});

type LoaderData = Awaited<ReturnType<typeof listOrders>>;
type OrderRow = LoaderData["orders"][number];

const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground";
const STATUS_COLOR: Record<OrderStatus, string> = {
  new: "#D4AF37",
  processing: "#42A5F5",
  delivered: "#7CB342",
};

function fmtDate(value: Date) {
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function OrdersPage() {
  const { orders, rations } = Route.useLoaderData();
  const router = useRouter();
  const setStatus = useServerFn(updateOrderStatus);

  const [search, setSearch] = useState("");
  const [fStatus, setFStatus] = useState<string>("all");
  const [fRation, setFRation] = useState<string>("all");
  const [fFrom, setFFrom] = useState("");
  const [fTo, setFTo] = useState("");
  const [deleting, setDeleting] = useState<OrderRow | null>(null);

  const q = search.trim().toLowerCase();
  const filtered = orders.filter((o) => {
    if (fStatus !== "all" && o.status !== fStatus) return false;
    if (fRation !== "all" && o.rationCode !== fRation) return false;
    if (q && !(`${o.name} ${o.phone}`.toLowerCase().includes(q))) return false;
    if (fFrom || fTo) {
      // Локальный день — совпадает с тем, что показывает fmtDate и что задаёт <input type="date">
      // (раньше был UTC-срез → на границе суток заявки «терялись» из выборки).
      const d = new Date(o.createdAt);
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (fFrom && day < fFrom) return false;
      if (fTo && day > fTo) return false;
    }
    return true;
  });

  async function changeStatus(id: number, status: OrderStatus) {
    try {
      const res = await setStatus({ data: { id, status } });
      if (res.ok) {
        toast.success("Статус обновлён");
        router.invalidate();
      } else {
        toast.error(res.error ?? "Не удалось обновить статус");
      }
    } catch (e) {
      // Протухла сессия — уводим на логин вместо необработанного reject.
      if (String((e as Error)?.message).includes("UNAUTHORIZED")) {
        router.navigate({ to: "/admin/login" });
        return;
      }
      toast.error("Ошибка сети");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="admin-title-row">
            <AdminBack />
            <h1 className="font-display text-2xl font-extrabold tracking-tight">Заявки</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Всего {orders.length}, показано {filtered.length}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Поиск (имя/телефон)</label>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Иван / +7…" className="w-[220px]" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Статус</label>
          <select className={selectClass} value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
            <option value="all">Все</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Рацион</label>
          <select className={selectClass} value={fRation} onChange={(e) => setFRation(e.target.value)}>
            <option value="all">Все</option>
            {rations.map((r) => (
              <option key={r.id} value={r.code}>
                {r.code}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">С даты</label>
          <input type="date" className={selectClass} value={fFrom} onChange={(e) => setFFrom(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">По дату</label>
          <input type="date" className={selectClass} value={fTo} onChange={(e) => setFTo(e.target.value)} />
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-border overflow-x-auto">
        <Table className="min-w-[940px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[150px]">Дата</TableHead>
              <TableHead>Имя</TableHead>
              <TableHead>Телефон</TableHead>
              <TableHead>Рацион</TableHead>
              <TableHead>Период</TableHead>
              <TableHead>Оплата</TableHead>
              <TableHead>Источник</TableHead>
              <TableHead className="w-[170px]">Статус</TableHead>
              <TableHead className="w-[60px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  Заявок не найдено
                </TableCell>
              </TableRow>
            )}
            {filtered.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                  <span suppressHydrationWarning>{fmtDate(o.createdAt)}</span>
                </TableCell>
                <TableCell className="font-medium">{o.name || "—"}</TableCell>
                <TableCell className="whitespace-nowrap">
                  <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">
                    {o.phone}
                  </a>
                </TableCell>
                <TableCell className="text-muted-foreground">{o.rationCode || "—"}</TableCell>
                <TableCell className="text-muted-foreground text-xs">{o.period || "—"}</TableCell>
                <TableCell className="text-muted-foreground text-xs">{o.payment || "—"}</TableCell>
                <TableCell className="text-muted-foreground text-xs">{o.source}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{ background: STATUS_COLOR[o.status] }}
                    />
                    <select
                      className={selectClass + " flex-1"}
                      value={o.status}
                      onChange={(e) => changeStatus(o.id, e.target.value as OrderStatus)}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" onClick={() => setDeleting(o)}>
                    ✕
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {deleting && (
        <DeleteOrderDialog
          order={deleting}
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

function DeleteOrderDialog({
  order,
  onClose,
  onDeleted,
}: {
  order: OrderRow;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const del = useServerFn(deleteOrder);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const res = await del({ data: { id: order.id } });
      if (res.ok) {
        toast.success("Заявка удалена");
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
          <AlertDialogTitle>Удалить заявку?</AlertDialogTitle>
          <AlertDialogDescription>
            Заявка от «{order.name || order.phone}» будет удалена безвозвратно.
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
