import { useEffect, useState } from "react";

/** Devuelve `value` retrasado en `delay` ms. Útil para inputs de búsqueda. */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
