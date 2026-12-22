import { useCallback, useEffect, useRef, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";

export type AccessState = "loading" | "authorized" | "unauthorized" | "error";

// Seuls ces événements justifient une nouvelle vérification d'accès.
const CHECK_EVENTS = ["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"];

/**
 * Vérifie qu'une session existe ET que la fonction RPC (ex. is_school_admin,
 * is_platform_admin) confirme l'accès. Partagé par toutes les routes protégées.
 */
export function useAccessGuard(
  client: SupabaseClient,
  rpcName: string,
  rpcParams?: Record<string, unknown>,
) {
  const [session, setSession] = useState<Session | null>(null);
  const [accessState, setAccessState] = useState<AccessState>("loading");
  const [checking, setChecking] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // Chaque vérification reçoit un numéro : une réponse en retard
  // ne peut jamais écraser une réponse plus récente.
  const requestCounter = useRef(0);
  const paramsKey = JSON.stringify(rpcParams ?? {});

  useEffect(() => {
    let active = true;
    setAccessState("loading");

    async function check(currentSession: Session | null) {
      const requestId = ++requestCounter.current;
      const isStale = () => !active || requestId !== requestCounter.current;

      setSession(currentSession);

      if (!currentSession) {
        setChecking(false);
        setAccessState("unauthorized");
        return;
      }

      // Pas de passage par "loading" : une revérification silencieuse
      // ne doit jamais démonter l'écran affiché.
      setChecking(true);

      try {
        const { data, error } = await client.rpc(
          rpcName,
          JSON.parse(paramsKey),
        );

        if (isStale()) return;

        if (error) {
          console.error(`${rpcName} error:`, error);
          // Une panne réseau passagère n'éjecte pas un admin déjà connecté.
          setAccessState((previous) =>
            previous === "authorized" ? previous : "error",
          );
        } else {
          setAccessState(data === true ? "authorized" : "unauthorized");
        }
      } catch (error) {
        console.error(`${rpcName} failed:`, error);

        if (!isStale()) {
          setAccessState((previous) =>
            previous === "authorized" ? previous : "error",
          );
        }
      } finally {
        if (!isStale()) setChecking(false);
      }
    }

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, currentSession) => {
      if (event === "TOKEN_REFRESHED") {
        setSession(currentSession);
        return;
      }

      if (!CHECK_EVENTS.includes(event)) return;

      // On sort du callback d'authentification avant le RPC
      // (évite un blocage connu de supabase-js).
      queueMicrotask(() => {
        if (active) void check(currentSession);
      });
    });

    return () => {
      active = false;
      requestCounter.current++;
      subscription.unsubscribe();
    };
  }, [client, rpcName, paramsKey, retryKey]);

  const retry = useCallback(() => setRetryKey((key) => key + 1), []);

  // Quoi qu'il arrive côté réseau, l'écran reflète toujours la déconnexion.
  const logout = useCallback(async () => {
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) console.error("Logout error:", error);
    } catch (error) {
      console.error("Logout failed:", error);
    }

    setSession(null);
    setAccessState("unauthorized");
  }, [client]);

  return { session, accessState, checking, retry, logout };
}
