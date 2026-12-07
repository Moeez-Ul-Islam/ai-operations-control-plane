"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isLiveSource, type DashboardSource } from "@/lib/dashboard";
import { authenticatedFetch } from "@/lib/neon/browser";

export interface DashboardResource<T> {
  data: T;
  source: DashboardSource | "loading";
  live: boolean;
  loading: boolean;
  authenticated: boolean;
  databaseConfigured?: boolean;
  workspaceName?: string;
  error: string | null;
  refresh: () => void;
}

export function useDashboardResource<T>(
  path: string,
  fallback: () => T,
  select: (payload: Record<string, unknown>) => T,
): DashboardResource<T> {
  const [data, setData] = useState<T>(() => fallback());
  const [source, setSource] = useState<DashboardSource | "loading">("loading");
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [databaseConfigured, setDatabaseConfigured] = useState<boolean | undefined>(undefined);
  const [workspaceName, setWorkspaceName] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const fallbackRef = useRef(fallback);
  const selectRef = useRef(select);
  fallbackRef.current = fallback;
  selectRef.current = select;

  const refresh = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const response = await authenticatedFetch(path, { cache: "no-store" });
        const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        if (cancelled) return;
        setAuthenticated(Boolean(payload.authenticated));
        setDatabaseConfigured(typeof payload.databaseConfigured === "boolean" ? payload.databaseConfigured : undefined);
        const workspace = payload.workspace as { workspaceName?: string } | undefined;
        setWorkspaceName(workspace?.workspaceName);
        if (!response.ok) {
          // A 404 detail payload still carries source/task:null; honour it
          // instead of showing an unrelated seed record.
          if (payload.source) {
            setSource(isLiveSource(payload.source) ? "database" : "local-seed-demo");
            setData(selectRef.current(payload));
          } else {
            setSource("local-seed-demo");
            setData(fallbackRef.current());
          }
          setError(typeof payload.message === "string" ? payload.message : `Request failed (${response.status})`);
          return;
        }
        setSource(isLiveSource(payload.source) ? "database" : "local-seed-demo");
        setData(selectRef.current(payload));
        setError(null);
      } catch (caught) {
        if (cancelled) return;
        setSource("local-seed-demo");
        setData(fallbackRef.current());
        setError(caught instanceof Error ? caught.message : "Live API unavailable");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [path, nonce]);

  return {
    data,
    source,
    live: source === "database",
    loading,
    authenticated,
    databaseConfigured,
    workspaceName,
    error,
    refresh,
  };
}
