import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Punto de entrada de los enlaces que Supabase envía por correo
 * (recuperar contraseña, confirmar registro, etc.).
 *
 * Soporta los dos formatos de enlace:
 *  - `?token_hash=...&type=recovery` → plantilla de correo personalizada
 *    (funciona aunque el correo se abra en otro navegador/dispositivo).
 *  - `?code=...` → plantilla por defecto con flujo PKCE
 *    (requiere abrir el enlace en el mismo navegador donde se solicitó).
 *
 * Si la verificación es correcta, deja la sesión en cookies y redirige a `next`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  // Solo permitir rutas internas para evitar open redirects
  const nextParam = searchParams.get("next") ?? (type === "recovery" ? "/reset-password" : "/");
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const supabase = await createServerSupabaseClient();
  let errorMessage: string | null = searchParams.get("error_description");

  if (!errorMessage) {
    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (!error) return NextResponse.redirect(`${origin}${next}`);
      errorMessage = error.message;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(`${origin}${next}`);
      errorMessage = error.message;
    } else {
      errorMessage = "Enlace inválido o incompleto.";
    }
  }

  const fallback = new URL(next === "/reset-password" ? "/reset-password" : "/login", origin);
  fallback.searchParams.set("error", errorMessage);
  return NextResponse.redirect(fallback);
}
