"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Inbox,
  RefreshCw,
  ShieldAlert,
  WifiOff,
} from "lucide-react";

export interface LoadingSkeletonProps {
  rows?: number;
}

export function LoadingSkeleton({ rows = 3 }: LoadingSkeletonProps) {
  const safeRows = Math.max(1, Math.min(rows, 12));

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Đang tải dữ liệu"
      className="space-y-3"
    >
      {Array.from({ length: safeRows }).map((_, index) => (
        <div
          key={index}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
        >
          <div className="space-y-2.5 motion-safe:animate-pulse">
            <div className="h-4 w-2/3 rounded bg-[var(--bg-surface-subtle)]" />
            <div className="h-3 w-full rounded bg-[var(--bg-surface-subtle)]" />
            <div className="h-3 w-4/5 rounded bg-[var(--bg-surface-subtle)]" />
          </div>
        </div>
      ))}
      <span className="sr-only">Đang tải dữ liệu...</span>
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
        {description}
      </p>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Không thể tải dữ liệu",
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-6 py-10 text-center"
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[var(--status-urgent-fg)] shadow-xs">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
        {message}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Thử lại</span>
        </button>
      ) : null}
    </div>
  );
}

export interface AccessDeniedStateProps {
  message?: string;
  backHref?: string;
}

export function AccessDeniedState({
  message = "Bạn không có quyền truy cập nội dung này. Vui lòng liên hệ quản trị viên nếu bạn cho rằng đây là nhầm lẫn.",
  backHref = "/home",
}: AccessDeniedStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-6 py-10 text-center"
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[var(--status-warning-fg)] shadow-xs">
        <ShieldAlert className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">
        Không có quyền truy cập
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
        {message}
      </p>
      <Link
        href={backHref}
        className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Quay lại trang chủ</span>
      </Link>
    </div>
  );
}

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

export function OfflineBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2.5 text-sm text-[var(--status-warning-fg)]"
    >
      <div className="mx-auto flex max-w-5xl items-center gap-2 font-medium">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Bạn đang ngoại tuyến. Một số thông tin mới nhất có thể chưa được cập nhật.
        </span>
      </div>
    </div>
  );
}
