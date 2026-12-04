"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";
import {
  API_BASE_URL,
  USE_POSTGRES_API,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "@/lib/api";

type UserRole = "comprador" | "vendedor" | "admin";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  role: UserRole;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type Props = {
  children: ReactNode;
};

function getRoleFromUser(user: User | null): UserRole {
  if (!user) return "comprador";
  let role = user.user_metadata?.role || "comprador";
  if (role === "buyer") role = "comprador";
  if (role === "seller") role = "vendedor";
  if (role !== "admin" && role !== "comprador" && role !== "vendedor") {
    role = "comprador";
  }
  return role as UserRole;
}

function toCompatUser(apiUser: any): User {
  return {
    id: apiUser.id,
    email: apiUser.email,
    aud: "authenticated",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {
      role: apiUser.role || "comprador",
      name: apiUser.nombre,
      full_name: apiUser.nombre,
      username: apiUser.username,
      avatar_url: apiUser.avatar_url,
    },
    created_at: new Date().toISOString(),
  } as User;
}

export function AuthProvider({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (USE_POSTGRES_API) {
      const loadJwtSession = async () => {
        const token = getStoredToken();
        if (!token) {
          setUser(null);
          setLoading(false);
          return;
        }
        try {
          const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            clearStoredToken();
            setUser(null);
          } else {
            const json = await res.json();
            setUser(json?.user ? toCompatUser(json.user) : null);
          }
        } catch {
          setUser(null);
        } finally {
          setLoading(false);
        }
      };
      void loadJwtSession();
      return;
    }

    const supabase = createClient();

    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      setUser(user ?? null);
      setLoading(false);
    };

    void getUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
        setUser(session?.user ?? null);

        if (
          event === "PASSWORD_RECOVERY" &&
          window.location.pathname !== "/reset-password"
        ) {
          window.location.assign("/reset-password");
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (USE_POSTGRES_API) {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.access_token) {
        throw new Error(json.detail || "Correo o contraseña incorrectos.");
      }
      setStoredToken(json.access_token);
      setUser(json.user ? toCompatUser(json.user) : null);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
  };

  const signOut = async () => {
    if (USE_POSTGRES_API) {
      clearStoredToken();
      setUser(null);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const role = getRoleFromUser(user);

  return (
    <AuthContext.Provider value={{ user, loading, role, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }

  return context;
}
