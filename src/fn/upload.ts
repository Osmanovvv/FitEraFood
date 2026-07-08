import { createServerFn } from "@tanstack/react-start";

// Загрузка изображений на диск (public/uploads/<folder>). В дев-режиме Vite
// раздаёт public/ по корню, на проде — Nginx (Этап 11). Папка в .gitignore.
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MAX_BYTES = 15 * 1024 * 1024;
const FOLDERS = new Set(["dishes", "rations", "hero"]);

export const uploadImage = createServerFn({ method: "POST" })
  .inputValidator((data: FormData) => data)
  .handler(async ({ data }): Promise<{ ok: boolean; url?: string; error?: string }> => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();

    const folderRaw = String(data.get("folder") ?? "dishes");
    const folder = FOLDERS.has(folderRaw) ? folderRaw : "dishes";
    const file = data.get("file");

    if (!(file instanceof File)) return { ok: false, error: "Файл не передан" };
    const ext = EXT[file.type];
    if (!ext) return { ok: false, error: "Только JPG, PNG, WebP или GIF" };
    if (file.size > MAX_BYTES) return { ok: false, error: "Файл больше 5 МБ" };

    const { randomUUID } = await import("node:crypto");
    const fs = await import("node:fs/promises");
    const path = await import("node:path");

    const dir = path.join(process.cwd(), "public", "uploads", folder);
    await fs.mkdir(dir, { recursive: true });
    const fname = `${randomUUID()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(dir, fname), buf);

    return { ok: true, url: `/uploads/${folder}/${fname}` };
  });
