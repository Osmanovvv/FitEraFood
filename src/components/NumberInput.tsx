import { useEffect, useRef, useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";

// Числовое поле админки.
// Проблема, которую решает: раньше обработчик писал `Number(value) || 0`, поэтому
// при стирании поле мгновенно возвращало «0» — удалить его было невозможно
// (приходилось выделять и печатать поверх), а курсор перед нулём давал 4100
// вместо 410. Здесь набранный текст хранится отдельно, поэтому поле можно
// спокойно очистить; наружу всегда уходит корректное число.
type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: number;
  onChange: (value: number) => void;
};

export function NumberInput({ value, onChange, onFocus, onBlur, ...rest }: Props) {
  const [text, setText] = useState(() => String(value ?? 0));
  // Последнее отданное наружу значение — чтобы отличать свой ввод от внешнего.
  const emitted = useRef<number>(value);

  useEffect(() => {
    // Значение изменили снаружи (переоткрыли форму, сброс) — подхватываем.
    if (value !== emitted.current) {
      emitted.current = value;
      setText(String(value ?? 0));
    }
  }, [value]);

  function emit(n: number) {
    emitted.current = n;
    onChange(n);
  }

  return (
    <Input
      {...rest}
      type="number"
      inputMode="numeric"
      value={text}
      onFocus={(e) => {
        // Если в поле стоит «0» — выделяем его целиком: набор сразу заменит,
        // ничего стирать не нужно.
        if (e.currentTarget.value === "0") e.currentTarget.select();
        onFocus?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw); // пустое поле во время ввода — разрешено
        const n = Number(raw);
        emit(raw === "" || !Number.isFinite(n) ? 0 : n);
      }}
      onBlur={(e) => {
        // Ушли из поля: пусто/мусор → 0, «007» → «7».
        const n = Number(text);
        const normalized = text === "" || !Number.isFinite(n) ? 0 : n;
        setText(String(normalized));
        emit(normalized);
        onBlur?.(e);
      }}
    />
  );
}
