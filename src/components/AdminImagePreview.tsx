import { useEffect, useRef, useState } from "react";

// Превью загруженного изображения в админке.
// Проблема, которую решает: сразу после загрузки файл записан на диск, но какую-то
// долю секунды ещё не отдаётся статикой — сырой <img> в этот момент рисует браузерную
// иконку «битой картинки». Здесь: пока не загрузилось — спиннер (img скрыт, глюк не виден),
// при ошибке — несколько тихих повторов с cache-bust, и только затем аккуратная заглушка «нет».
export function AdminImagePreview({ src, className = "w-16 h-16 rounded-md" }: { src: string; className?: string }) {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const retries = useRef(0);

  useEffect(() => {
    setStatus("loading");
    setAttempt(0);
    retries.current = 0;
  }, [src]);

  const url = attempt > 0 ? `${src}${src.includes("?") ? "&" : "?"}v=${attempt}` : src;

  return (
    <div className={`relative overflow-hidden bg-secondary shrink-0 ${className}`}>
      {status !== "ok" && (
        <div className="absolute inset-0 grid place-items-center">
          {status === "loading" ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground" />
          ) : (
            <span className="text-[10px] text-muted-foreground">нет</span>
          )}
        </div>
      )}
      <img
        key={url}
        src={url}
        alt=""
        className={`h-full w-full object-cover transition-opacity duration-200 ${status === "ok" ? "opacity-100" : "opacity-0"}`}
        onLoad={() => setStatus("ok")}
        onError={() => {
          // Файл мог ещё не начать отдаваться — тихо повторяем с cache-bust.
          if (retries.current < 5) {
            retries.current += 1;
            const next = retries.current;
            window.setTimeout(() => setAttempt(next), 200 + 250 * next);
          } else {
            setStatus("error");
          }
        }}
      />
    </div>
  );
}
