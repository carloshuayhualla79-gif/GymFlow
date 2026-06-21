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

/**
 * Rangos para los <input type="date">. Sin un atributo `max` explícito, el
 * límite interno del input es el año 275760 (el máximo representable por
 * Date en JS), así que el campo de año del navegador deja escribir hasta 6
 * dígitos. Fijar min/max con años de 4 dígitos hace que el navegador limite
 * el campo de año a esa misma cantidad de dígitos.
 */
export const MIN_BIRTH_DATE = "1900-01-01";
export const MIN_OPERATIONAL_DATE = "2020-01-01";
export const MAX_OPERATIONAL_DATE = "2099-12-31";
