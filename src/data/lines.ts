// Чистые данные рационов (без React/ассетов). Источник сида БД и (с Этапа 2)
// чтения на сайте. image хранится как имя файла, icon — как имя Lucide-иконки.

export type LineId = "LIGHT" | "BALANCE" | "POWER" | "MOM" | "PRO";

export type RationSeed = {
  code: LineId;
  title: string;
  description: string;
  kcalMin: number;
  kcalMax: number;
  pricePerDay: number;
  dishesPerDay: number;
  accent: string;
  tint: string;
  pastel: string;
  icon: string; // имя иконки lucide-react
  previewImage: string; // имя файла в src/assets
  features: string[];
  popular: boolean;
  sortOrder: number;
};

export const RATIONS: RationSeed[] = [
  {
    code: "LIGHT",
    title: "Лёгкий",
    description: "Снижение веса",
    kcalMin: 1200,
    kcalMax: 1400,
    pricePerDay: 750,
    dishesPerDay: 4,
    accent: "#7CB342",
    tint: "#EEF7E4",
    pastel: "#E8F5E9",
    icon: "Leaf",
    previewImage: "/uploads/rations/light.jpg",
    features: ["Низкокалорийный профиль", "Овощи, рыба, белок", "Дефицит 300–500 ккал"],
    popular: false,
    sortOrder: 0,
  },
  {
    code: "BALANCE",
    title: "Баланс",
    description: "Поддержание формы",
    kcalMin: 1500,
    kcalMax: 1800,
    pricePerDay: 850,
    dishesPerDay: 5,
    accent: "#42A5F5",
    tint: "#E5F1FB",
    pastel: "#E3F2FD",
    icon: "Sparkles",
    previewImage: "/uploads/rations/balance.jpg",
    features: ["Сбалансированный КБЖУ", "Разнообразное меню", "Без переедания"],
    popular: false,
    sortOrder: 1,
  },
  {
    code: "POWER",
    title: "Сила",
    description: "Набор массы",
    kcalMin: 2000,
    kcalMax: 2500,
    pricePerDay: 950,
    dishesPerDay: 6,
    accent: "#D4AF37",
    tint: "#FBF3DC",
    pastel: "#FFF8E1",
    icon: "Flame",
    previewImage: "/uploads/rations/power.jpg",
    features: ["Профицит +300–500 ккал", "Больше белка и сложных углей", "Для силовых тренировок"],
    popular: true,
    sortOrder: 2,
  },
  {
    code: "MOM",
    title: "Мама",
    description: "Для молодых мам",
    kcalMin: 1600,
    kcalMax: 1900,
    pricePerDay: 900,
    dishesPerDay: 5,
    accent: "#EC8DA5",
    tint: "#FBEAF0",
    pastel: "#FCE4EC",
    icon: "Heart",
    previewImage: "/uploads/rations/mom.jpg",
    features: ["Без острого и аллергенов", "Кальций и железо", "Поддержка лактации"],
    popular: false,
    sortOrder: 3,
  },
  {
    code: "PRO",
    title: "Премиум",
    description: "Для занятых людей",
    kcalMin: 2200,
    kcalMax: 2800,
    pricePerDay: 1100,
    dishesPerDay: 6,
    accent: "#8E7CC3",
    tint: "#EFEAF8",
    pastel: "#F3E5F5",
    icon: "Crown",
    previewImage: "/uploads/rations/pro.jpg",
    features: ["Премиум-ингредиенты", "Авторские блюда", "Идеально для офиса"],
    popular: false,
    sortOrder: 4,
  },
];
