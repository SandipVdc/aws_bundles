import { useLocation, useNavigate, useRevalidator } from "@remix-run/react";
import { useEffect, useRef, useState, useCallback } from "react";
import { Banner, Text } from "@shopify/polaris";
import { authenticatedFetch } from "../lib/shopify-client";

const STORAGE_KEY = "aiBundleBatchWork";

/** @returns {{ batchKey: string, firstTitle: string | null, remainingIds: number[], firstToastShown: boolean } | null} */
function loadWork() {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const w = JSON.parse(raw);
    if (!w || typeof w !== "object") return null;
    return {
      batchKey: String(w.batchKey || ""),
      firstTitle: w.firstTitle != null ? String(w.firstTitle) : null,
      remainingIds: Array.isArray(w.remainingIds)
        ? w.remainingIds.map((n) => parseInt(n, 10)).filter((id) => Number.isFinite(id) && id > 0)
        : [],
      firstToastShown: Boolean(w.firstToastShown),
    };
  } catch {
    return null;
  }
}

function saveWork(work) {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(work));
  } catch (e) {
    console.warn("aiBundleBatch: sessionStorage save failed", e);
  }
}

function clearWork() {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn("aiBundleBatch: sessionStorage clear failed", e);
  }
}

/** Only one async runner at a time (extra navigations / effects won't start a duplicate loop). */
let runnerChain = Promise.resolve();

/**
 * Finishes bulk AI bundle Shopify setup via sequential POSTs after the first bundle
 * completes in the form action. Lives in root; persists queue in sessionStorage so work
 * continues after full page reload and alongside other app activity.
 */
export function AiBundleBatchBannerProcessor() {
  const location = useLocation();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const processingRef = useRef(false);
  const [toastQueue, setToastQueue] = useState([]);

  const enqueueToast = useCallback((message, isError = false) => {
    setToastQueue((q) => [...q, { message, isError }]);
  }, []);

  const dismissHeadToast = useCallback(() => {
    setToastQueue((q) => q.slice(1));
  }, []);

  const runProcessor = useCallback(async () => {
    if (processingRef.current) return;
    const work = loadWork();
    if (!work) return;

    const hasRemaining = work.remainingIds.length > 0;
    const needsFirstToast = Boolean(work.firstTitle) && !work.firstToastShown;
    if (!hasRemaining && !needsFirstToast) {
      clearWork();
      return;
    }

    const refreshBundleTables = () => {
      try {
        revalidator.revalidate();
      } catch (e) {
        console.warn("aiBundleBatch: revalidate failed", e);
      }
    };

    processingRef.current = true;
    try {
      if (needsFirstToast && work.firstTitle) {
        enqueueToast(`"${work.firstTitle}" bundle created successfully`, false);
        saveWork({ ...work, firstToastShown: true });
        refreshBundleTables();
      }

      let current = loadWork();
      if (!current) return;

      const ids = [...current.remainingIds];
      if (ids.length === 0) {
        clearWork();
        return;
      }

      for (const id of ids) {
        const snap = loadWork();
        if (!snap?.remainingIds?.includes(id)) continue;

        try {
          const res = await authenticatedFetch("/api/bundle/process-ai-pending", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bundleId: id }),
          });
          const data = await res.json().catch(() => ({}));
          if (data.success && data.title) {
            enqueueToast(`"${data.title}" bundle created successfully`, false);
            refreshBundleTables();
          } else if (data.error) {
            enqueueToast(data.error, true);
          } else {
            enqueueToast("Bundle could not be completed", true);
          }
        } catch (e) {
          enqueueToast(String(e?.message || e), true);
        }

        const next = loadWork();
        if (!next) break;
        const rest = (next.remainingIds || []).filter((x) => x !== id);
        if (rest.length === 0) {
          clearWork();
        } else {
          saveWork({ ...next, remainingIds: rest });
        }
      }
    } finally {
      processingRef.current = false;
    }
  }, [enqueueToast, revalidator]);

  useEffect(() => {
    const state = location.state;
    const fromStateIds = Array.isArray(state?.aiBatchRemainingIds) ? [...state.aiBatchRemainingIds] : [];
    const fromStateTitle = state?.aiFirstBundleTitle;

    if (fromStateTitle != null || fromStateIds.length > 0) {
      const firstTitle = fromStateTitle != null ? String(fromStateTitle) : null;
      const remainingIds = fromStateIds
        .map((n) => parseInt(n, 10))
        .filter((id) => Number.isFinite(id) && id > 0);
      const batchKey = `${firstTitle || ""}:${remainingIds.join(",")}`;
      saveWork({
        batchKey,
        firstTitle,
        remainingIds,
        firstToastShown: false,
      });
      navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: {} }
      );
    }

    runnerChain = runnerChain
      .then(() => runProcessor())
      .catch((e) => console.warn("aiBundleBatch processor", e));
  }, [location.state, location.pathname, location.search, location.key, navigate, runProcessor]);

  const head = toastQueue[0];

  useEffect(() => {
    if (!head) return undefined;
    const t = setTimeout(() => dismissHeadToast(), 4500);
    return () => clearTimeout(t);
  }, [head, dismissHeadToast]);

  if (!head) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 24,
        left: 16,
        right: 16,
        zIndex: 520,
        maxWidth: 560,
        marginLeft: "auto",
        marginRight: "auto",
        pointerEvents: "auto",
      }}
    >
      <Banner tone={head.isError ? "critical" : "success"} onDismiss={dismissHeadToast}>
        <Text as="p" variant="bodyMd">
          {head.message}
        </Text>
      </Banner>
    </div>
  );
}
