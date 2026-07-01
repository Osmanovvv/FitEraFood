import { useEffect, useRef } from "react";
import { Bold, Italic, Heading2, Pilcrow, List, ListOrdered, Link2, Eraser } from "lucide-react";

// Лёгкий визуальный редактор («как в Word») для юр-страниц: панель форматирования +
// contentEditable, на выходе — обычный HTML в ту же колонку legal_pages.content.
// Без внешних зависимостей и SSR-безопасен: DOM трогаем только в обработчиках и useEffect.
export function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  // Начальный HTML ставим один раз (редактор неуправляемый — иначе сбивался бы курсор).
  useEffect(() => {
    if (ref.current && !initialized.current) {
      ref.current.innerHTML = value || "";
      initialized.current = true;
    }
  }, [value]);

  function emit() {
    if (ref.current) onChange(ref.current.innerHTML);
  }

  function run(cmd: string, arg?: string) {
    // Предпочитаем теги (<b>, <h2>) инлайновым стилям.
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(cmd, false, arg);
    ref.current?.focus();
    emit();
  }

  function addLink() {
    const url = window.prompt("Ссылка (URL):", "https://");
    if (url && url.trim()) run("createLink", url.trim());
  }

  const tools: { key: string; title: string; icon: typeof Bold; on: () => void }[] = [
    { key: "bold", title: "Жирный", icon: Bold, on: () => run("bold") },
    { key: "italic", title: "Курсив", icon: Italic, on: () => run("italic") },
    { key: "h2", title: "Заголовок", icon: Heading2, on: () => run("formatBlock", "<h2>") },
    { key: "p", title: "Обычный абзац", icon: Pilcrow, on: () => run("formatBlock", "<p>") },
    { key: "ul", title: "Маркированный список", icon: List, on: () => run("insertUnorderedList") },
    { key: "ol", title: "Нумерованный список", icon: ListOrdered, on: () => run("insertOrderedList") },
    { key: "link", title: "Ссылка", icon: Link2, on: addLink },
    { key: "clear", title: "Убрать форматирование", icon: Eraser, on: () => run("removeFormat") },
  ];

  return (
    <div className="rounded-md border border-input bg-transparent">
      <div className="flex flex-wrap gap-1 border-b border-input p-1.5">
        {tools.map((t) => (
          <button
            key={t.key}
            type="button"
            title={t.title}
            aria-label={t.title}
            // preventDefault, чтобы клик по кнопке НЕ снимал выделение в редакторе.
            onMouseDown={(e) => e.preventDefault()}
            onClick={t.on}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <t.icon size={16} />
          </button>
        ))}
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        onInput={emit}
        onBlur={emit}
        className="rte-content min-h-[280px] max-h-[50vh] overflow-y-auto px-3 py-2.5 text-sm leading-relaxed outline-none"
      />
    </div>
  );
}
