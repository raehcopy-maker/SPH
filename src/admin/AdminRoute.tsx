
import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";

interface AdminRouteProps {
  schoolId: string;
  schoolName: string;
  logoUrl?: string | null;
  primaryColor?: string;
}

type AccessState =
  | "loading"
  | "authorized"
  | "unauthorized"
  | "error";

// Seuls ces événements nécessitent une nouvelle vérification.
const CHECK_EVENTS = [
  "INITIAL_SESSION",
  "SIGNED_IN",
  "SIGNED_OUT",
];

export default function AdminRoute({
  schoolId,
  schoolName,
  logoUrl = null,
  primaryColor,
}: AdminRouteProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [accessState, setAccessState] = useState<AccessState>("loading");
  const [retryKey, setRetryKey] = useState(0);

  // Empêche les anciennes réponses de remplacer les nouvelles.
  const requestCounter = useRef(0);

  useEffect(() => {
    let active = true;

    async function checkAuthorization(
      currentSession: Session | null,
    ) {
      const requestId = ++requestCounter.current;

      const isStale = () =>
        !active || requestId !== requestCounter.current;

      setSession(currentSession);

      if (!currentSession) {
        setAccessState("unauthorized");
        return;
      }

      try {
        const { data, error } = await supabase.rpc(
          "is_school_admin",
          {
            p_school_id: schoolId,
          },
        );

        if (isStale()) return;

        if (error) {
          console.error(
            "School authorization error:",
            error,
          );

          setAccessState((previous) =>
            previous === "authorized"
              ? previous
              : "error",
          );

          return;
        }

        setAccessState(
          data === true ? "authorized" : "unauthorized",
        );
      } catch (error) {
        console.error(
          "Authorization check failed:",
          error,
        );

        if (!isStale()) {
          setAccessState((previous) =>
            previous === "authorized"
              ? previous
              : "error",
          );
        }
      }
    }

    // Listen for authentication changes.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, currentSession) => {
        // Keep the session updated without unnecessarily
        // rechecking school membership on token refresh.
        if (event === "TOKEN_REFRESHED") {
          setSession(currentSession);
          return;
        }

        if (!CHECK_EVENTS.includes(event)) return;

        // Run the authorization RPC after the auth callback.
        queueMicrotask(() => {
          if (active) {
            void checkAuthorization(currentSession);
          }
        });
      },
    );

    // Explicitly retrieve the initial session.
    async function initializeSession() {
      try {
        const {
          data: { session: currentSession },
          error,
        } = await supabase.auth.getSession();

        if (!active) return;

        if (error) {
          console.error(
            "Session initialization error:",
            error,
          );

          setAccessState("error");
          return;
        }

        // INITIAL_SESSION may already have started a check.
        // Avoid starting a duplicate initial request.
        if (requestCounter.current === 0) {
          void checkAuthorization(currentSession);
        }
      } catch (error) {
        console.error(
          "Session initialization failed:",
          error,
        );

        if (active) {
          setAccessState("error");
        }
      }
    }

    void initializeSession();

    return () => {
      active = false;
      requestCounter.current++;
      subscription.unsubscribe();
    };
  }, [schoolId, retryKey]);

  async function handleLogout() {
    try {
      const { error } = await supabase.auth.signOut({
        scope: "local",
      });

      if (error) {
        console.error("Logout error:", error);
        return;
      }

      setSession(null);
      setAccessState("unauthorized");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  function handleRetry() {
    setAccessState("loading");
    setRetryKey((key) => key + 1);
  }

  // Loading state.
  if (accessState === "loading") {
    return (
      <div className="admin-loading">
        Vérification des accès...
      </div>
    );
  }

  // Authorization service or network error.
  if (accessState === "error") {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <h1>Connexion temporairement indisponible</h1>

          <p>
            Nous ne pouvons pas vérifier vos autorisations
            pour le moment. Veuillez réessayer.
          </p>

          <button
            type="button"
            className="admin-login-button"
            onClick={handleRetry}
          >
            Réessayer
          </button>

          {session && (
            <button
              type="button"
              className="admin-link-button"
              onClick={handleLogout}
            >
              Se déconnecter
            </button>
          )}
        </div>
      </main>
    );
  }

  // No session or no membership in this school.
  if (accessState === "unauthorized" || !session) {
    return (
      <AdminLogin
        schoolId={schoolId}
        schoolName={schoolName}
        logoUrl={logoUrl}
        primaryColor={primaryColor}
        // SIGNED_IN automatically triggers authorization.
        onLogin={() => {}}
      />
    );
  }

  // Only authorized school administrators reach the dashboard.
  return (
    <AdminDashboard
      schoolId={schoolId}
      schoolName={schoolName}
      onLogout={handleLogout}
    />
  );
}
