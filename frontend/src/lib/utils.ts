import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Fecha de hoy en formato "YYYY-MM-DD" según la zona horaria LOCAL del
 * navegador. `new Date().toISOString().slice(0, 10)` da la fecha en UTC, que
 * en Perú (UTC-5) se adelanta al día siguiente desde las 19:00 hora local.
 */
export function localTodayISO(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/**
 * Parsea una fecha "YYYY-MM-DD" (sin hora) como medianoche LOCAL.
 * `new Date("YYYY-MM-DD")` la interpreta como medianoche UTC, que al
 * mostrarla con `toLocaleDateString` en una zona con offset negativo (Lima,
 * UTC-5) puede retroceder un día (ej. una membresía que vence el 19 se ve
 * como que vence el 18).
 */
export function parseDateOnly(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}
