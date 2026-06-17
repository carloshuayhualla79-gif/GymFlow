import api from "@/api/axios";

/** Paso 1: pide el enlace de restablecimiento. Respuesta siempre genérica. */
export async function requestPasswordReset(email: string): Promise<string> {
  const { data } = await api.post<{ detail: string }>("/auth/password-reset/", { email });
  return data.detail;
}

/** Paso 2: fija la nueva contraseña con el uid + token del enlace. */
export async function confirmPasswordReset(
  uid: string,
  token: string,
  newPassword: string
): Promise<string> {
  const { data } = await api.post<{ detail: string }>("/auth/password-reset/confirm/", {
    uid,
    token,
    new_password: newPassword,
  });
  return data.detail;
}
