/**
 * lib/api.ts — Configuración de conexión hacia VINT-API (FastAPI Python)
 * y helpers para modo dual (supabase | postgres).
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production" ||
  (typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1")
    ? "https://api-vint.onrender.com"
    : "http://127.0.0.1:8000");

export const USE_POSTGRES_API =
  process.env.NEXT_PUBLIC_DB_BACKEND === "postgres";

const TOKEN_STORAGE_KEY = "vint_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {}
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {}
}

/**
 * Cabecera Authorization con el JWT de VINT-API (solo en modo postgres).
 * En modo supabase devuelve {} y las peticiones quedan igual que antes.
 */
export function apiAuthHeaders(): Record<string, string> {
  if (!USE_POSTGRES_API) return {};
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
