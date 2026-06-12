/**
 * Normaliza los errores de la API.
 *
 * El backend envuelve los errores con un exception handler:
 *   { error: true, status_code: 400, detail: { campo: ["msg"], ... } }
 * o, para errores no de campo:
 *   { error: true, status_code: 400, detail: "mensaje" }
 *
 * Este helper desenvuelve `detail` y separa los errores por campo del
 * mensaje general, para que ningún formulario falle en silencio.
 */
export interface ParsedApiError {
  /** Errores asociados a un campo del formulario. */
  fields: Record<string, string>;
  /** Mensaje general (no asociado a un campo) listo para mostrar. */
  general: string;
}

function firstMessage(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] ?? "");
  if (value && typeof value === "object") {
    const inner = Object.values(value as Record<string, unknown>)[0];
    return firstMessage(inner);
  }
  return String(value ?? "");
}

export function parseApiError(
  err: unknown,
  knownFields: readonly string[] = []
): ParsedApiError {
  const response = (err as { response?: { status?: number; data?: unknown } })?.response;
  const result: ParsedApiError = { fields: {}, general: "" };

  if (!response) {
    result.general = "No se pudo conectar con el servidor. Revisa tu conexión.";
    return result;
  }

  // Desenvolver el wrapper { error, status_code, detail }.
  let data: unknown = response.data;
  if (data && typeof data === "object" && "detail" in (data as Record<string, unknown>)) {
    data = (data as Record<string, unknown>).detail;
  }

  if (typeof data === "string") {
    result.general = data;
    return result;
  }

  if (data && typeof data === "object") {
    const known = new Set(knownFields);
    const leftovers: string[] = [];
    for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
      const msg = firstMessage(val);
      if (!msg) continue;
      if (key === "non_field_errors" || key === "detail") {
        leftovers.push(msg);
      } else if (known.has(key)) {
        result.fields[key] = msg;
      } else {
        // Campo no visible en el formulario (ej. gym_id): mostrarlo como general.
        leftovers.push(msg);
      }
    }
    result.general = leftovers.join(" ");
    if (!result.general && Object.keys(result.fields).length === 0) {
      result.general = "No se pudo guardar. Revisa los datos e intenta de nuevo.";
    }
    return result;
  }

  result.general = "Ocurrió un error inesperado. Intenta de nuevo.";
  return result;
}
