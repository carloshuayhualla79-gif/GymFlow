import axios, { type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/store/authStore";
import { useGymContext } from "@/store/gymContext";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL ?? ""}/api/v1`,
  headers: { "Content-Type": "application/json" },
});

// ── Request: inyecta Bearer token ─────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const { token, user } = useAuthStore.getState();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Superadmin "dentro" de un gimnasio: inyecta gym_id para scopear el backend.
  if (user?.role === "superadmin") {
    const activeGym = useGymContext.getState().activeGym;
    if (activeGym) {
      config.params = { ...(config.params || {}), gym_id: activeGym.id };
    }
  }
  return config;
});

// ── Refresh token queue ───────────────────────────────────────────────────────
type QueueItem = { resolve: (token: string) => void; reject: (err: unknown) => void };

let isRefreshing = false;
let failedQueue: QueueItem[] = [];

function processQueue(error: unknown, newToken: string | null) {
  failedQueue.forEach((item) => {
    if (error) item.reject(error);
    else item.resolve(newToken!);
  });
  failedQueue = [];
}

function forceLogout() {
  useAuthStore.getState().logout();
  // La navegación recarga la app y perdería un toast: el login lee este parámetro.
  window.location.replace("/login?sesion=expirada");
}

// ── Response: manejo de 401 con refresh automático ────────────────────────────
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const isAuthEndpoint = originalRequest.url?.includes("/auth/");

    if (error.response?.status !== 401 || isAuthEndpoint || originalRequest._retry) {
      return Promise.reject(error);
    }

    // Si ya hay un refresh en curso, encolar este request
    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((newToken) => {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    const refreshToken = useAuthStore.getState().refreshToken;

    if (!refreshToken) {
      isRefreshing = false;
      forceLogout();
      return Promise.reject(error);
    }

    try {
      // Llamada directa con axios base para evitar el interceptor de request.
      // Usa la URL absoluta del backend: en producción el frontend vive en otro
      // dominio, así que una ruta relativa apuntaría al sitio estático y fallaría.
      const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL ?? ""}/api/v1/auth/token/refresh/`,
        { refresh: refreshToken }
      );

      // El backend rota el refresh token en cada llamada; data.refresh trae
      // el nuevo (el viejo queda en blacklist y ya no sirve).
      useAuthStore.getState().setToken(data.access, data.refresh);
      processQueue(null, data.access);

      originalRequest.headers.Authorization = `Bearer ${data.access}`;
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      forceLogout();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;
