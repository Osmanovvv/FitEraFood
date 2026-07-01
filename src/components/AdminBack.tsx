import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

// Кнопка «Назад к панели» в левом поле рядом с заголовком (стили — .admin-back-pill в styles.css).
// Позиционируется абсолютно, поэтому НЕ сдвигает заголовок страницы.
export function AdminBack() {
  return (
    <Link
      to="/admin"
      aria-label="Назад к панели"
      title="Назад к панели"
      className="press admin-back-pill"
    >
      <ArrowLeft size={15} />
      Назад
    </Link>
  );
}
