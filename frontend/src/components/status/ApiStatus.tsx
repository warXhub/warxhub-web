"use client";

import { useEffect, useState } from "react";

type ApiStatusValue = "checking" | "online" | "offline";

interface ApiStatusLabels {
  title: string;
  checking: string;
  online: string;
  offline: string;
  detail: string;
}

interface ApiStatusProps {
  labels: ApiStatusLabels;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHealthyResponse(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.data)) {
    return false;
  }

  return (
    value.data.status === "ok" && value.data.service === "warxhub-api"
  );
}

export function ApiStatus({ labels }: ApiStatusProps) {
  const [status, setStatus] = useState<ApiStatusValue>("checking");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3500);
    const apiBaseUrl =
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
      "http://localhost:4000/api/v1";

    async function checkApi(): Promise<void> {
      try {
        const response = await fetch(`${apiBaseUrl}/health`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          if (active) {
            setStatus("offline");
          }
          return;
        }

        const payload: unknown = await response.json();
        if (active) {
          setStatus(isHealthyResponse(payload) ? "online" : "offline");
        }
      } catch {
        if (active) {
          setStatus("offline");
        }
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void checkApi();

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  const statusLabel = labels[status];

  return (
    <aside
      aria-label={labels.title}
      aria-live="polite"
      className={`api-status-card api-status-${status}`}
      role="status"
    >
      <div className="api-status-heading">
        <span className="api-status-dot" aria-hidden="true" />
        <span>{labels.title}</span>
      </div>
      <strong>{statusLabel}</strong>
      <p>{labels.detail}</p>
    </aside>
  );
}
