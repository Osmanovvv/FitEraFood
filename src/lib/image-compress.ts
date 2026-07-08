// Клиентское сжатие изображения ПЕРЕД загрузкой на сервер.
// Зачем: телефонные фото весят 4–12 МБ и упирались в лимит 5 МБ, а на медленном
// интернете (напр. с фильтрацией у провайдера) большой файл грузится десятки секунд —
// за это время пользователь успевал нажать «Сохранить» со старой картинкой.
// Уменьшаем до maxDim по большей стороне и перекодируем в WebP → файл ~150–300 КБ,
// загрузка почти мгновенная, лимит не мешает, сайт остаётся лёгким.
//
// Вызывается ТОЛЬКО в обработчиках выбора файла (браузер). При любой ошибке или в
// не-браузерной среде возвращаем исходный файл — загрузку не ломаем.
export async function compressImage(
  file: File,
  maxDim = 1600,
  quality = 0.82,
): Promise<File> {
  try {
    if (typeof document === "undefined") return file;
    if (!file.type.startsWith("image/")) return file;
    // gif (анимация) и svg (вектор) не трогаем — перекодирование их испортит.
    if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
    if (typeof createImageBitmap !== "function") return file;

    // imageOrientation: учитываем EXIF-поворот телефонных фото, чтобы не легли боком.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    }).catch(() => null);
    if (!bitmap) return file;

    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality),
    );
    if (!blob) return file;

    // Если не уменьшили размеры и сжатие не выиграло по весу — оставим оригинал.
    if (scale === 1 && blob.size >= file.size) return file;

    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${base}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}
