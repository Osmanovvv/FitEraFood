import { createFileRoute, useRouter } from "@tanstack/react-router";

import { AdminBack } from "@/components/AdminBack";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  createInterval,
  deleteInterval,
  getAdminSettings,
  updateInterval,
  updateSettings,
} from "../../../fn/admin-settings";

export const Route = createFileRoute("/admin/_authed/settings")({
  loader: async () => getAdminSettings(),
  component: SettingsPage,
});

type LoaderData = Awaited<ReturnType<typeof getAdminSettings>>;
type IntervalItem = LoaderData["intervals"][number];

const CONTACT_FIELDS: { key: keyof FormState; label: string; placeholder?: string }[] = [
  { key: "phone", label: "Телефон", placeholder: "+7 (996) 610-00-06" },
  { key: "email", label: "Почта" },
  { key: "telegram", label: "Telegram", placeholder: "@fitera_rstv" },
  { key: "whatsapp", label: "WhatsApp (ссылка)", placeholder: "https://wa.me/79966100006" },
  { key: "maxUrl", label: "MAX (ссылка)", placeholder: "https://max.ru/…" },
  { key: "instagram", label: "Instagram (ссылка)" },
  { key: "companyName", label: "Юр. наименование / ИП" },
  { key: "address", label: "Адрес / город" },
  { key: "siteUrl", label: "Адрес сайта (домен)" },
];

type FormState = {
  phone: string;
  email: string;
  telegram: string;
  whatsapp: string;
  maxUrl: string;
  instagram: string;
  companyName: string;
  address: string;
  siteUrl: string;
  botToken: string;
  botChatId: string;
  botWelcome: string;
  discountWeek: string;
  discountMonth: string;
};

function SettingsPage() {
  const { settings, intervals } = Route.useLoaderData();
  const router = useRouter();
  const save = useServerFn(updateSettings);

  const [form, setForm] = useState<FormState>({
    phone: settings?.phone ?? "",
    email: settings?.email ?? "",
    telegram: settings?.telegram ?? "",
    whatsapp: settings?.whatsapp ?? "",
    maxUrl: settings?.maxUrl ?? "",
    instagram: settings?.instagram ?? "",
    companyName: settings?.companyName ?? "",
    address: settings?.address ?? "",
    siteUrl: settings?.siteUrl ?? "",
    botToken: settings?.botToken ?? "",
    botChatId: settings?.botChatId ?? "",
    botWelcome: settings?.botWelcome ?? "",
    discountWeek: String(settings?.discountWeek ?? 12),
    discountMonth: String(settings?.discountMonth ?? 20),
  });
  const [saving, setSaving] = useState(false);

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function persist() {
    setSaving(true);
    try {
      // Проценты нормализуем на клиенте (пустое поле → 0, вне диапазона → к границе),
      // чтобы в БД не улетал мусор. Сервер валидирует это повторно.
      const pct = (v: string) => {
        const n = Math.round(Number(v));
        return Number.isFinite(n) ? Math.min(90, Math.max(0, n)) : 0;
      };
      const res = await save({
        data: { ...form, discountWeek: pct(form.discountWeek), discountMonth: pct(form.discountMonth) },
      });
      if (res.ok) {
        toast.success("Настройки сохранены");
        router.invalidate();
      } else toast.error(res.error ?? "Ошибка сохранения");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="admin-title-row">
          <AdminBack />
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Настройки</h1>
        </div>
        <Button onClick={persist} disabled={saving}>
          {saving ? "Сохранение…" : "Сохранить настройки"}
        </Button>
      </div>

      <div className="mt-6 rounded-xl border border-border p-4">
        <h2 className="font-semibold mb-4">Контакты</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CONTACT_FIELDS.map((f) => (
            <div key={f.key} className="grid gap-1.5">
              <Label>{f.label}</Label>
              <Input value={form[f.key]} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
            </div>
          ))}
        </div>
      </div>

      <DiscountCard
        week={form.discountWeek}
        month={form.discountMonth}
        onChange={(key, v) => set(key, v)}
      />

      <div className="mt-5 rounded-xl border border-border p-4">
        <h2 className="font-semibold mb-1">Telegram-бот (уведомления о заказах)</h2>
        <p className="text-xs text-muted-foreground mb-4">
          Токен от @BotFather и chat_id получателя. Заявки приходят сюда.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label>Bot Token</Label>
            <Input
              type="password"
              value={form.botToken}
              onChange={(e) => set("botToken", e.target.value)}
              placeholder="123456:ABC…"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Chat ID</Label>
            <Input value={form.botChatId} onChange={(e) => set("botChatId", e.target.value)} placeholder="123456789" />
          </div>
        </div>
        <div className="grid gap-1.5 mt-3">
          <Label>Приветствие бота (на «Start»)</Label>
          <Textarea
            value={form.botWelcome}
            onChange={(e) => set("botWelcome", e.target.value)}
            rows={3}
            placeholder="Добро пожаловать в FITERA! Жмите «Меню и заказ» внизу…"
            maxLength={1000}
          />
          <span className="text-xs text-muted-foreground">
            Отправляется новому подписчику, когда он открывает бота. Пусто — используется стандартный текст.
          </span>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-border p-4">
        <h2 className="font-semibold mb-4">Интервалы доставки</h2>
        <div className="grid gap-2">
          {intervals.map((it) => (
            <IntervalRow key={it.id} interval={it} onChanged={() => router.invalidate()} />
          ))}
          {intervals.length === 0 && <div className="text-sm text-muted-foreground">Интервалов пока нет</div>}
        </div>
        <AddInterval onAdded={() => router.invalidate()} />
      </div>
    </div>
  );
}

// Скидки за длинный период. Цена за день берётся из раздела «Рационы»,
// здесь задаётся только процент скидки — итог считается автоматически.
function DiscountCard({
  week,
  month,
  onChange,
}: {
  week: string;
  month: string;
  onChange: (key: "discountWeek" | "discountMonth", value: string) => void;
}) {
  const clamp = (v: string) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(90, Math.max(0, n)) : 0;
  };
  const wPct = clamp(week);
  const mPct = clamp(month);
  // Наглядный пример на круглой цене — как считает сайт (округление до 10 ₽).
  const example = (day: number, mult: number, pct: number) =>
    Math.round((day * mult * (1 - pct / 100)) / 10) * 10;
  const rub = (n: number) => n.toLocaleString("ru-RU") + " ₽";

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <h2 className="font-semibold mb-1">Скидки за период подписки</h2>
      <p className="text-xs text-muted-foreground mb-4">
        Цена за день задаётся в «Рационах». Здесь — насколько дешевле выходит неделя и месяц.
        0 % — скидки нет (старая цена и бейдж «HOT!» на сайте не показываются).
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label>Скидка за неделю (7 дней), %</Label>
          <Input
            type="number"
            min={0}
            max={90}
            value={week}
            onChange={(e) => onChange("discountWeek", e.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Скидка за месяц (30 дней), %</Label>
          <Input
            type="number"
            min={0}
            max={90}
            value={month}
            onChange={(e) => onChange("discountMonth", e.target.value)}
          />
        </div>
      </div>
      <div className="mt-3 rounded-lg border border-border bg-secondary/40 p-3 text-sm">
        <div className="text-xs text-muted-foreground mb-1.5">
          Пример при цене 1 000 ₽ в день:
        </div>
        <div className="tabular">
          Неделя: <b>{rub(example(1000, 7, wPct))}</b>{" "}
          <span className="text-muted-foreground">вместо {rub(7000)} (−{wPct}%)</span>
        </div>
        <div className="tabular mt-1">
          Месяц: <b>{rub(example(1000, 30, mPct))}</b>{" "}
          <span className="text-muted-foreground">вместо {rub(30000)} (−{mPct}%)</span>
        </div>
      </div>
    </div>
  );
}

function IntervalRow({ interval, onChanged }: { interval: IntervalItem; onChanged: () => void }) {
  const update = useServerFn(updateInterval);
  const del = useServerFn(deleteInterval);
  const [label, setLabel] = useState(interval.label);
  const [active, setActive] = useState(interval.isActive);
  const [busy, setBusy] = useState(false);

  async function saveRow() {
    setBusy(true);
    try {
      const res = await update({ data: { id: interval.id, label, isActive: active } });
      if (res.ok) {
        toast.success("Интервал сохранён");
        onChanged();
      } else toast.error(res.error ?? "Ошибка");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(false);
    }
  }
  async function removeRow() {
    setBusy(true);
    try {
      const res = await del({ data: { id: interval.id } });
      if (res.ok) {
        toast.success("Интервал удалён");
        onChanged();
      } else toast.error(res.error ?? "Ошибка");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Input value={label} onChange={(e) => setLabel(e.target.value)} className="max-w-[240px]" />
      <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> активен
      </label>
      <Button variant="outline" size="sm" onClick={saveRow} disabled={busy}>
        Сохранить
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" disabled={busy}>
            ✕
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить интервал «{interval.label}»?</AlertDialogTitle>
            <AlertDialogDescription>Действие необратимо.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={removeRow} disabled={busy}>
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function AddInterval({ onAdded }: { onAdded: () => void }) {
  const create = useServerFn(createInterval);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!label.trim()) return;
    setBusy(true);
    try {
      const res = await create({ data: { label } });
      if (res.ok) {
        setLabel("");
        toast.success("Интервал добавлен");
        onAdded();
      } else toast.error(res.error ?? "Ошибка");
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2 mt-3">
      <Input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Напр. 17:00–21:00"
        className="max-w-[240px]"
      />
      <Button variant="outline" size="sm" onClick={add} disabled={busy}>
        + Добавить
      </Button>
    </div>
  );
}
