
import { useCallback, useEffect, useRef, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";

export type AccessState =
  | "loading"
  | "authorized"
  | "unauthorized"
  | "error";

const CHECK_EVENTS = [
  "INITIAL_SESSION",
  "SIGNED_IN",
  "SIGNED_OUT",
  "PASSWORD_RECOVERY",
];

export function useAccessGuard(
  client: SupabaseClient,
  rpcName: string,
  rpcParams?: Record<string, unknown>,
) {
  const [session, setSession] = useState<Session | null>(null);
  const [accessState, setAccessState] =
    useState<AccessState>("loading");
  const [checking, setChecking] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const requestCounter = useRef(0);
  const paramsKey = JSON.stringify(rpcParams ?? {});

  useEffect(() => {
    let active = true;

    setAccessState("loading");

    async function check(currentSession: Session | null) {
      const requestId = ++requestCounter.current;

      const isStale = () =>
        !active || requestId !== requestCounter.current;

      setSession(currentSession);

      if (!currentSession) {
        setChecking(false);
        setAccessState("unauthorized");
        return;
      }

      // Never keep a previous user's authorization while
      // checking a newly authenticated session.
      setAccessState("loading");
      setChecking(true);

      try {
        const { data, error } = await client.rpc(
          rpcName,
          JSON.parse(paramsKey),
        );

        if (isStale()) return;

        if (error) {
          console.error(`${rpcName} error:`, error);
          setAccessState("error");
          return;
        }

        setAccessState(
          data === true ? "authorized" : "unauthorized",
        );
      } catch (error) {
        console.error(`${rpcName} failed:`, error);

        if (!isStale()) {
          setAccessState("error");
        }
      } finally {
        if (!isStale()) {
          setChecking(false);
        }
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

      // Avoid running Supabase RPCs directly inside the auth callback.
      queueMicrotask(() => {
        if (active) {
          void check(currentSession);
        }
      });
    });

    // Explicit initialization: do not depend exclusively
    // on receiving INITIAL_SESSION.
    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error) {
        console.error("Initial session check failed:", error);
        setAccessState("error");
        setChecking(false);
        return;
      }

      void check(data.session);
    }).catch((error) => {
      if (!active) return;

      console.error("Initial session retrieval failed:", error);
      setAccessState("error");
      setChecking(false);
    });

    return () => {
      active = false;
      requestCounter.current++;
      subscription.unsubscribe();
    };
  }, [client, rpcName, paramsKey, retryKey]);

  const retry = useCallback(() => {
    setRetryKey((key) => key + 1);
  }, []);

  const logout = useCallback(async () => {
    try {
      const { error } = await client.auth.signOut({
        scope: "local",
      });

      if (error) {
        console.error("Logout error:", error);
      }
    } catch (error) {
      console.error("Logout failed:", error);
    }

    setSession(null);
    setAccessState("unauthorized");
    setChecking(false);
  }, [client]);

  return {
    session,
    accessState,
    checking,
    retry,
    logout,
  };
}
