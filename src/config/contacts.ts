// Единый источник контактов/бренда (DRY). Источник сида настроек БД и (с Этапа 2)
// дефолтов на сайте. В рантайме перекрывается значениями из таблицы settings.
import { DEFAULT_SITE_URL } from "../lib/site";

export const CONTACTS = {
  phone: "+7 (996) 610-00-06",
  phoneHref: "tel:+79966100006",
  whatsapp:
    "https://wa.me/79966100006?text=%D0%94%D0%BE%D0%B1%D1%80%D1%8B%D0%B9%20%D0%B4%D0%B5%D0%BD%D1%8C%E2%98%80%EF%B8%8F%20%D0%A5%D0%BE%D1%87%D1%83%20%D0%B7%D0%B0%D0%BA%D0%B0%D0%B7%D0%B0%D1%82%D1%8C%20%D1%80%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%20%F0%9F%A4%9D",
  telegram: "@fitera_rstv",
  telegramUrl: "https://t.me/fitera_rstv",
  maxUrl: "https://max.ru/u/f9LHodD0cOJfON0A9_TcOidCRCq53TuCT-tYsPXla49T6a3R6YfKDc__B24",
  instagram: "",
  email: "",
  siteUrl: DEFAULT_SITE_URL,
  city: "Ростов-на-Дону",
  companyName: "",
  address: "г. Ростов-на-Дону",
} as const;
