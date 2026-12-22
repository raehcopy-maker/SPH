
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  disablePush,
  enablePush,
  getPushState,
  type PushState,
} from "../lib/push";

// ==========================================
// TYPES & CONSTANTS
// ==========================================

type Report = {
  id: string;
  school_id: string;
  tracking_code: string | null;
  category: string;
  person_involved: string | null;
  description: string;
  location: string | null;
  date_occurred: string | null;
  urgent: boolean;
  status: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string | null;
};

type ReportEvent = {
  id: string;
  action: string;
  actor_email: string | null;
  created_at: string;
};

type AdminDashboardProps = {
  schoolId: string;
  schoolName: string;
  onLogout: () => void | Promise<void>;
};

const PAGE_SIZE = 50;

const REVIEW_STATUSES = ["Reviewing", "Investigating"];

const categoryLabels: Record<string, string> = {
  harcelement: "Harcèlement",
  violence: "Violence / Menace",
  enseignant: "Enseignant / Personnel",
  discrimination: "Discrimination",
  infrastructure: "Infrastructure",
  academique: "Académique",
  autre: "Autre",
};

const eventLabels: Record<string, string> = {
  status_changed: "Statut modifié",
  notes_updated: "Notes administratives modifiées",
  status_and_notes_updated: "Statut et notes modifiés",
};

// ==========================================
// HELPERS
// ==========================================

function stripAccents(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function sanitizeSearch(text: string): string {
  return text.replace(/[,()%*\\"]/g, " ").trim();
}

function normalizePersonName(name: string | null): string {
  return (name ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("fr");
}

function formatDate(date: string): string {
  return new Date(date).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function matchesFilter(report: Report, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === "urgent") return report.urgent;
  if (filter === "review") {
    return REVIEW_STATUSES.includes(report.status ?? "");
  }
  return report.status === filter;
}

function getStatusLabel(status: string | null): string {
  switch (status) {
    case "New":
      return "Nouveau";
    case "Reviewing":
      return "En cours d'examen";
    case "Investigating":
      return "En cours d'investigation";
    case "Resolved":
      return "Résolu";
    default:
      return status ?? "Statut inconnu";
  }
}

// ==========================================
// MAIN DASHBOARD
// ==========================================

export default function AdminDashboard({
  schoolId,
  schoolName,
  onLogout,
}: AdminDashboardProps) {
  const [reports, setReports] = useState<Report[]>([]);
  const [priorityReports, setPriorityReports] = useState<Report[]>([]);

  const [stats, setStats] = useState({
    total: 0,
    new: 0,
    review: 0,
    resolved: 0,
  });

  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [newUrgent, setNewUrgent] = useState<Report | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pageCount, setPageCount] = useState(1);

  const [pushState, setPushState] = useState<PushState>("default");
  const [pushBusy, setPushBusy] = useState(false);

  const loadedOnce = useRef(false);
  const requestCounter = useRef(0);
  const dirtyRef = useRef(false);
  const hasSubscribedRef = useRef(false);

  const filterRef = useRef(filter);
  const searchRef = useRef(debouncedSearch);

  const refreshRef = useRef<() => Promise<void>>(async () => {});

  filterRef.current = filter;
  searchRef.current = debouncedSearch;

  // ==========================================
  // SEARCH DEBOUNCE
  // ==========================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPageCount(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  // ==========================================
  // LOAD REPORTS
  // ==========================================

  const loadReports = useCallback(async () => {
    const requestId = ++requestCounter.current;

    if (!loadedOnce.current) {
      setLoading(true);
    }

    try {
      let query = supabase
        .from("reports")
        .select("*")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .range(0, pageCount * PAGE_SIZE - 1);

      if (filter === "urgent") {
        query = query.eq("urgent", true);
      } else if (filter === "review") {
        query = query.in("status", REVIEW_STATUSES);
      } else if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const term = sanitizeSearch(debouncedSearch);

      if (term) {
        const like = `"%${term}%"`;

        const parts = [
          "tracking_code",
          "description",
          "person_involved",
          "location",
          "admin_notes",
        ].map((field) => `${field}.ilike.${like}`);

        const normalizedTerm = stripAccents(term);

        const matchingCategories = Object.entries(categoryLabels)
          .filter(
            ([key, label]) =>
              key.includes(normalizedTerm) ||
              stripAccents(label).includes(normalizedTerm),
          )
          .map(([key]) => key);

        if (matchingCategories.length > 0) {
          parts.push(`category.in.(${matchingCategories.join(",")})`);
        }

        query = query.or(parts.join(","));
      }

      const { data, error: reportsError } = await query;

      if (requestId !== requestCounter.current) return;

      if (reportsError) {
        console.error("Load reports error:", reportsError);
        setError("Impossible de charger les signalements.");
        return;
      }

      loadedOnce.current = true;
      setReports((data ?? []) as Report[]);
      setError("");
    } catch (loadError) {
      console.error("Unexpected load error:", loadError);

      if (requestId === requestCounter.current) {
        setError("Une erreur technique est survenue lors du chargement.");
      }
    } finally {
      if (requestId === requestCounter.current) {
        setLoading(false);
      }
    }
  }, [schoolId, filter, debouncedSearch, pageCount]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  // ==========================================
  // PRIORITY REPORTS
  // ==========================================

  const loadPriority = useCallback(async () => {
    const { data, error: priorityError } = await supabase
      .from("reports")
      .select("*")
      .eq("school_id", schoolId)
      .eq("urgent", true)
      .neq("status", "Resolved")
      .order("created_at", { ascending: false });

    if (priorityError) {
      console.error("Load priority error:", priorityError);
      return;
    }

    setPriorityReports((data ?? []) as Report[]);
  }, [schoolId]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const loadStats = useCallback(async () => {
    const base = () =>
      supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .eq("school_id", schoolId);

    try {
      const [total, fresh, review, resolved] = await Promise.all([
        base(),
        base().eq("status", "New"),
        base().in("status", REVIEW_STATUSES),
        base().eq("status", "Resolved"),
      ]);

      const errors = [
        total.error,
        fresh.error,
        review.error,
        resolved.error,
      ].filter(Boolean);

      if (errors.length > 0) {
        console.error("Statistics errors:", errors);
        return;
      }

      setStats({
        total: total.count ?? 0,
        new: fresh.count ?? 0,
        review: review.count ?? 0,
        resolved: resolved.count ?? 0,
      });
    } catch (statsError) {
      console.error("Load stats error:", statsError);
    }
  }, [schoolId]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadReports(),
      loadPriority(),
      loadStats(),
    ]);
  }, [loadReports, loadPriority, loadStats]);

  refreshRef.current = refreshAll;

  useEffect(() => {
    void loadPriority();
    void loadStats();
  }, [loadPriority, loadStats]);

  async function handleManualRefresh() {
    setRefreshing(true);
    setError("");

    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  }

  // ==========================================
  // REFRESH WHEN TAB BECOMES VISIBLE
  // ==========================================

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshRef.current();
      }
    };

    document.addEventListener("visibilitychange", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // ==========================================
  // DOCUMENT TITLE
  // ==========================================

  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      priorityReports.length > 0
        ? `(${priorityReports.length}) 🚨 Urgent · ${schoolName}`
        : `${schoolName} · Administration`;

    return () => {
      document.title = previousTitle;
    };
  }, [priorityReports.length, schoolName]);

  // ==========================================
  // PUSH NOTIFICATIONS
  // ==========================================

  useEffect(() => {
    let active = true;

    getPushState()
      .then((state) => {
        if (active) setPushState(state);
      })
      .catch((pushError) => {
        console.error("Push state error:", pushError);
      });

    return () => {
      active = false;
    };
  }, []);

  async function togglePush(enable: boolean) {
    if (pushBusy) return;

    setPushBusy(true);
    setError("");

    try {
      setPushState(enable ? await enablePush() : await disablePush());
    } catch (pushError) {
      console.error("Push error:", pushError);

      setError(
        enable
          ? "Impossible d'activer les notifications."
          : "Impossible de désactiver les notifications.",
      );
    } finally {
      setPushBusy(false);
    }
  }

  // ==========================================
  // REALTIME
  // Separate INSERT and UPDATE subscriptions.
  // No DELETE subscription with school_id filter.
  // ==========================================

  useEffect(() => {
    hasSubscribedRef.current = false;

    const handleInsert = (payload: {
      new: Record<string, unknown>;
    }) => {
      const changed = payload.new as unknown as Report;

      if (changed.school_id !== schoolId) return;

      if (changed.urgent) {
        setNewUrgent(changed);
      }

      if (
        !searchRef.current &&
        matchesFilter(changed, filterRef.current)
      ) {
        setReports((previous) => {
          if (previous.some((r) => r.id === changed.id)) {
            return previous;
          }

          return [changed, ...previous].slice(
            0,
            pageCount * PAGE_SIZE,
          );
        });
      }

      void loadPriority();
      void loadStats();
    };

    const handleUpdate = (payload: {
      new: Record<string, unknown>;
    }) => {
      const changed = payload.new as unknown as Report;

      if (changed.school_id !== schoolId) return;

      setReports((previous) =>
        previous.map((report) =>
          report.id === changed.id ? changed : report,
        ),
      );

      // Never overwrite locally edited report details.
      if (!dirtyRef.current) {
        setSelectedReport((current) =>
          current?.id === changed.id ? changed : current,
        );
      }

      void loadPriority();
      void loadStats();
    };

    const channel = supabase
      .channel(`reports-live-${schoolId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "reports",
          filter: `school_id=eq.${schoolId}`,
        },
        handleInsert,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "reports",
          filter: `school_id=eq.${schoolId}`,
        },
        handleUpdate,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (hasSubscribedRef.current) {
            void refreshRef.current();
          }

          hasSubscribedRef.current = true;
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          console.error("Realtime subscription problem:", status);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [schoolId, pageCount, loadPriority, loadStats]);

  // ==========================================
  // REPEATED REPORT DETECTION
  // Currently limited to loaded reports.
  // ==========================================

  const personReportCounts = useMemo(() => {
    const counts = new Map<string, number>();

    for (const report of reports) {
      const name = normalizePersonName(report.person_involved);

      if (name) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }

    return counts;
  }, [reports]);

  function getRepeatCount(report: Report): number {
    const name = normalizePersonName(report.person_involved);

    return name ? personReportCounts.get(name) ?? 0 : 0;
  }

  // ==========================================
  // DIRTY STATE
  // ==========================================

  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  // ==========================================
  // REPORT SELECTION
  // ==========================================

  function selectReport(report: Report) {
    if (selectedReport?.id === report.id) return;

    if (
      dirtyRef.current &&
      !window.confirm(
        "Vous avez des modifications non enregistrées. Les abandonner ?",
      )
    ) {
      return;
    }

    dirtyRef.current = false;
    setSelectedReport(report);
  }

  // ==========================================
  // UPDATE REPORT
  // Optimistic concurrency protection.
  // ==========================================

  async function updateReport(
    report: Report,
    status: string,
    adminNotes: string,
  ): Promise<boolean> {
    if (saving) return false;

    setSaving(true);
    setError("");

    try {
      let query = supabase
        .from("reports")
        .update({
          status,
          admin_notes: adminNotes,
        })
        .eq("id", report.id)
        .eq("school_id", schoolId);

      query = report.updated_at
        ? query.eq("updated_at", report.updated_at)
        : query.is("updated_at", null);

      const { data, error: updateError } = await query
        .select("*")
        .maybeSingle();

      if (updateError) {
        console.error("Update report error:", updateError);
        setError("Impossible d'enregistrer les modifications.");
        return false;
      }

      if (!data) {
        setError(
          "Ce signalement a été modifié par quelqu'un d'autre. Vos changements n'ont PAS été enregistrés. Relisez les informations avant de réessayer.",
        );

        await refreshAll();
        return false;
      }

      const saved = data as Report;

      setReports((previous) =>
        previous.map((r) =>
          r.id === saved.id ? saved : r,
        ),
      );

      setSelectedReport(saved);
      dirtyRef.current = false;

      void loadPriority();
      void loadStats();

      return true;
    } catch (updateError) {
      console.error("Unexpected update error:", updateError);

      setError(
        "Une erreur technique est survenue pendant l'enregistrement.",
      );

      return false;
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setError("");

    try {
      await onLogout();
    } catch (logoutError) {
      console.error("Logout error:", logoutError);

      setError("Impossible de se déconnecter.");
      setLoggingOut(false);
    }
  }

  // ==========================================
  // DISPLAY DATA
  // ==========================================

  const showPriority =
    filter === "all" &&
    !debouncedSearch &&
    priorityReports.length > 0;

  const priorityIds = new Set(
    priorityReports.map((report) => report.id),
  );

  const listReports = showPriority
    ? reports.filter((report) => !priorityIds.has(report.id))
    : reports;

  const hasMore = reports.length >= pageCount * PAGE_SIZE;

  function renderItem(report: Report) {
    const repeat = getRepeatCount(report);

    return (
      <div
        key={report.id}
        role="button"
        tabIndex={0}
        className={`report-item ${
          selectedReport?.id === report.id ? "selected" : ""
        }`}
        onClick={() => selectReport(report)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectReport(report);
          }
        }}
      >
        <div className="report-item-top">
          <strong>
            {report.tracking_code ?? "Sans code"}
          </strong>

          {report.urgent && (
            <span className="urgent-badge">URGENT</span>
          )}
        </div>

        <h3>
          {categoryLabels[report.category] ?? report.category}
        </h3>

        {repeat >= 2 && (
          <span
            className={`repeat-report-badge ${
              repeat >= 3 ? "repeat-report-high" : ""
            }`}
          >
            ⚠️ {repeat} signalements citant ce nom
          </span>
        )}

        <p>
          {report.description.length > 90
            ? `${report.description.slice(0, 90)}...`
            : report.description}
        </p>

        <small>{formatDate(report.created_at)}</small>
      </div>
    );
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div className="admin-brand">
          <div className="admin-brand-icon">🛡️</div>

          <div>
            <strong>{schoolName}</strong>
            <span>Administration · School Problem Hub</span>
          </div>
        </div>

        <button
          type="button"
          className="admin-logout"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? "Déconnexion..." : "Déconnexion"}
        </button>
      </header>

      <section className="admin-content">
        {newUrgent && (
          <div className="urgent-banner" role="alert">
            <strong>🚨 Nouveau signalement urgent</strong>

            <span>
              {newUrgent.tracking_code ?? "Sans code"}
            </span>

            <button
              type="button"
              onClick={() => {
                selectReport(newUrgent);
                setNewUrgent(null);
              }}
            >
              Ouvrir
            </button>

            <button
              type="button"
              onClick={() => setNewUrgent(null)}
              aria-label="Fermer l'alerte"
            >
              ✕
            </button>
          </div>
        )}

        <div className="admin-title-row">
          <div>
            <p className="admin-eyebrow">TABLEAU DE BORD</p>
            <h1>Signalements</h1>
            <p>
              Consultez, examinez et gérez les signalements reçus.
            </p>
          </div>

          <div>
            {pushState === "default" && (
              <button
                type="button"
                className="refresh-button"
                onClick={() => void togglePush(true)}
                disabled={pushBusy}
              >
                🔔 Activer les notifications
              </button>
            )}

            {pushState === "enabled" && (
              <button
                type="button"
                className="refresh-button"
                onClick={() => void togglePush(false)}
                disabled={pushBusy}
              >
                🔕 Désactiver les notifications
              </button>
            )}

            <button
              type="button"
              className="refresh-button"
              onClick={() => void handleManualRefresh()}
              disabled={refreshing}
            >
              {refreshing ? "↻ Chargement..." : "↻ Actualiser"}
            </button>
          </div>
        </div>

        {pushState === "denied" && (
          <p role="status">
            Les notifications sont bloquées. Autorisez-les dans
            les paramètres du site de votre navigateur pour être
            alerté des nouveaux signalements.
          </p>
        )}

        {pushState === "unsupported" && (
          <p role="status">
            Les notifications ne sont pas disponibles sur ce navigateur.
          </p>
        )}

        <div className="stats-grid">
          <div className="stat-card">
            <span>📋</span>
            <div>
              <strong>{stats.total}</strong>
              <p>Total</p>
            </div>
          </div>

          <div className="stat-card">
            <span>🆕</span>
            <div>
              <strong>{stats.new}</strong>
              <p>Nouveaux</p>
            </div>
          </div>

          <div className="stat-card">
            <span>🔎</span>
            <div>
              <strong>{stats.review}</strong>
              <p>En cours d'examen</p>
            </div>
          </div>

          <div className="stat-card">
            <span>✓</span>
            <div>
              <strong>{stats.resolved}</strong>
              <p>Résolus</p>
            </div>
          </div>

          <div className="stat-card urgent-stat">
            <span>🚨</span>
            <div>
              <strong>{priorityReports.length}</strong>
              <p>Urgents à traiter</p>
            </div>
          </div>
        </div>

        {error && (
          <div
            className="admin-error dashboard-error"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="reports-toolbar">
          <input
            type="search"
            placeholder="Rechercher un code, une personne, un lieu..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Rechercher un signalement"
          />

          <select
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPageCount(1);
            }}
            aria-label="Filtrer les signalements"
          >
            <option value="all">Tous les signalements</option>
            <option value="New">Nouveaux</option>
            <option value="review">En cours d'examen</option>
            <option value="Resolved">Résolus</option>
            <option value="urgent">Urgents</option>
          </select>
        </div>

        <div className="reports-layout">
          <section className="reports-list">
            {showPriority && (
              <div className="priority-section">
                <div className="reports-list-header">
                  <h2>🚨 À traiter en priorité</h2>
                  <span>{priorityReports.length}</span>
                </div>

                {priorityReports.map(renderItem)}
              </div>
            )}

            <div className="reports-list-header">
              <h2>Signalements récents</h2>
              <span>{listReports.length}</span>
            </div>

            {loading ? (
              <div className="empty-state">
                Chargement des signalements...
              </div>
            ) : listReports.length === 0 ? (
              <div className="empty-state">
                Aucun signalement trouvé.
              </div>
            ) : (
              listReports.map(renderItem)
            )}

            {hasMore && !loading && (
              <button
                type="button"
                className="load-more-button"
                onClick={() =>
                  setPageCount((count) => count + 1)
                }
              >
                Charger plus de signalements
              </button>
            )}
          </section>

          <section className="report-detail">
            {!selectedReport ? (
              <div className="detail-placeholder">
                <div>📄</div>
                <h2>Sélectionnez un signalement</h2>
                <p>
                  Les détails du signalement sélectionné apparaîtront ici.
                </p>
              </div>
            ) : (
              <ReportDetail
                key={selectedReport.id}
                report={selectedReport}
                repeatCount={getRepeatCount(selectedReport)}
                saving={saving}
                onSave={updateReport}
                onDirtyChange={handleDirtyChange}
              />
            )}
          </section>
        </div>
      </section>
    </main>
  );
}

// ==========================================
// REPORT DETAIL
// ==========================================

interface ReportDetailProps {
  report: Report;
  repeatCount: number;
  saving: boolean;
  onSave: (
    report: Report,
    status: string,
    adminNotes: string,
  ) => Promise<boolean>;
  onDirtyChange: (dirty: boolean) => void;
}

function ReportDetail({
  report,
  repeatCount,
  saving,
  onSave,
  onDirtyChange,
}: ReportDetailProps) {
  // Keep the actual database status.
  // Investigating must not silently become Reviewing.
  const [status, setStatus] = useState(
    report.status ?? "New",
  );

  const [notes, setNotes] = useState(
    report.admin_notes ?? "",
  );

  const [justSaved, setJustSaved] = useState(false);
  const [events, setEvents] = useState<ReportEvent[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const originalStatus = report.status ?? "New";
  const originalNotes = report.admin_notes ?? "";

  const dirty =
    status !== originalStatus ||
    notes.trim() !== originalNotes.trim();

  // Keep dirty-state reference synchronized.
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange(false);
  }, [onDirtyChange]);

  // Synchronize incoming report changes only when there
  // are no unsaved local edits.
  useEffect(() => {
    if (dirty) return;

    setStatus(report.status ?? "New");
    setNotes(report.admin_notes ?? "");
    setJustSaved(false);
  }, [report.updated_at, report.status, report.admin_notes]);

  // ==========================================
  // LOAD AUDIT HISTORY
  // ==========================================

  const loadEvents = useCallback(async () => {
    setHistoryLoading(true);

    try {
      const { data, error: eventsError } = await supabase
        .from("report_events")
        .select("id, action, actor_email, created_at")
        .eq("report_id", report.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (eventsError) {
        console.error("Audit history error:", eventsError);
        return;
      }

      setEvents((data ?? []) as ReportEvent[]);
    } catch (eventsError) {
      console.error("Unexpected audit history error:", eventsError);
    } finally {
      setHistoryLoading(false);
    }
  }, [report.id]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents, report.updated_at]);

  // ==========================================
  // SAVE
  // ==========================================

  async function handleSave() {
    setJustSaved(false);

    const ok = await onSave(
      report,
      status,
      notes.trim(),
    );

    if (ok) {
      setJustSaved(true);
      await loadEvents();
    }
  }

  // ==========================================
  // DETAIL UI
  // ==========================================

  return (
    <div>
      <div className="detail-header">
        <div>
          <p className="admin-eyebrow">SIGNALEMENT</p>
          <h2>{report.tracking_code ?? "Sans code"}</h2>
        </div>

        {report.urgent && (
          <span className="urgent-badge large">
            🚨 URGENT
          </span>
        )}
      </div>

      <div className="detail-section">
        <span className="detail-label">Catégorie</span>
        <strong>
          {categoryLabels[report.category] ?? report.category}
        </strong>
      </div>

      <div className="detail-section">
        <span className="detail-label">Personne concernée</span>
        <strong>
          {report.person_involved || "Non précisée"}
        </strong>
      </div>

      {repeatCount >= 2 && (
        <div
          className={`repeat-report-alert ${
            repeatCount >= 3 ? "repeat-report-high" : ""
          }`}
          role="status"
        >
          <strong>
            ⚠️{" "}
            {repeatCount >= 3
              ? "Plusieurs signalements à examiner"
              : "Signalements répétés à examiner"}
          </strong>

          <p>
            {repeatCount} signalements affichés citent un nom identique.
            Cela peut être une coïncidence ou une graphie différente :
            vérifiez les dossiers individuellement avant de tirer
            une conclusion.
          </p>
        </div>
      )}

      <div className="detail-section">
        <span className="detail-label">Description</span>
        <p className="description-box">{report.description}</p>
      </div>

      <div className="detail-two-columns">
        <div className="detail-section">
          <span className="detail-label">Lieu</span>
          <strong>{report.location || "Non précisé"}</strong>
        </div>

        <div className="detail-section">
          <span className="detail-label">Date de l'événement</span>
          <strong>
            {report.date_occurred
              ? new Date(report.date_occurred).toLocaleDateString("fr-FR")
              : "Non précisée"}
          </strong>
        </div>
      </div>

      <div className="detail-section">
        <span className="detail-label">Date du signalement</span>
        <strong>{formatDate(report.created_at)}</strong>
      </div>

      <div className="admin-controls">
        <label htmlFor="status-select">Statut</label>

        <select
          id="status-select"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setJustSaved(false);
          }}
          disabled={saving}
        >
          <option value="New">Nouveau</option>
          <option value="Reviewing">En cours d'examen</option>
          <option value="Investigating">
            En cours d'investigation
          </option>
          <option value="Resolved">Résolu</option>
        </select>

        <label htmlFor="admin-notes">Notes privées</label>

        <textarea
          id="admin-notes"
          rows={5}
          maxLength={5000}
          placeholder="Notes visibles uniquement par les administrateurs..."
          value={notes}
          onChange={(event) => {
            setNotes(event.target.value);
            setJustSaved(false);
          }}
          disabled={saving}
        />

        <button
          type="button"
          className="save-report-button"
          disabled={saving || !dirty}
          onClick={() => void handleSave()}
        >
          {saving
            ? "Enregistrement..."
            : "Enregistrer les modifications"}
        </button>

        {justSaved && !dirty && (
          <p className="save-ok" role="status">
            ✓ Modifications enregistrées
          </p>
        )}
      </div>

      {/* ======================================
          AUDIT HISTORY
      ====================================== */}

      <div className="report-history">
        <span className="detail-label">Historique des modifications</span>

        {historyLoading ? (
          <p>Chargement de l'historique...</p>
        ) : events.length === 0 ? (
          <p>Aucune modification enregistrée pour le moment.</p>
        ) : (
          <ul>
            {events.map((event) => (
              <li key={event.id}>
                <strong>
                  {eventLabels[event.action] ?? event.action}
                </strong>

                <small>
                  {event.actor_email ?? "Administrateur non identifié"}
                  {" · "}
                  {formatDate(event.created_at)}
                </small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
