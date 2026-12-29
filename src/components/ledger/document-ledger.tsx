import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  FileCode2,
  History,
  ShieldAlert,
} from "lucide-react";

export type LedgerDocumentStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "SCHEDULED"
  | "PUBLISHED"
  | "SUPERSEDED"
  | "EXPIRED"
  | "WITHDRAWN"
  | "REJECTED"
  | string;

export interface StatusPresentation {
  label: string;
  fg: string;
  bg: string;
  border: string;
}

export function getContentStatusPresentation(
  status: LedgerDocumentStatus,
): StatusPresentation {
  switch (status) {
    case "PUBLISHED":
      return {
        label: "HIỆN HÀNH",
        fg: "var(--status-effective-fg)",
        bg: "var(--status-effective-bg)",
        border: "var(--status-effective-border)",
      };
    case "APPROVED":
      return {
        label: "ĐÃ DUYỆT",
        fg: "var(--status-effective-fg)",
        bg: "var(--status-effective-bg)",
        border: "var(--status-effective-border)",
      };
    case "IN_REVIEW":
      return {
        label: "CHỜ DUYỆT",
        fg: "var(--status-info-fg)",
        bg: "var(--status-info-bg)",
        border: "var(--status-info-border)",
      };
    case "SCHEDULED":
      return {
        label: "CHỜ XUẤT BẢN",
        fg: "var(--status-info-fg)",
        bg: "var(--status-info-bg)",
        border: "var(--status-info-border)",
      };
    case "SUPERSEDED":
      return {
        label: "ĐÃ THAY THẾ",
        fg: "var(--status-warning-fg)",
        bg: "var(--status-warning-bg)",
        border: "var(--status-warning-border)",
      };
    case "CHANGES_REQUESTED":
      return {
        label: "CẦN CHỈNH SỬA",
        fg: "var(--status-warning-fg)",
        bg: "var(--status-warning-bg)",
        border: "var(--status-warning-border)",
      };
    case "EXPIRED":
      return {
        label: "HẾT HIỆU LỰC",
        fg: "var(--status-urgent-fg)",
        bg: "var(--status-urgent-bg)",
        border: "var(--status-urgent-border)",
      };
    case "WITHDRAWN":
      return {
        label: "ĐÃ THU HỒI",
        fg: "var(--status-urgent-fg)",
        bg: "var(--status-urgent-bg)",
        border: "var(--status-urgent-border)",
      };
    case "REJECTED":
      return {
        label: "TỪ CHỐI",
        fg: "var(--status-urgent-fg)",
        bg: "var(--status-urgent-bg)",
        border: "var(--status-urgent-border)",
      };
    case "DRAFT":
    default:
      return {
        label: "BẢN NHÁP",
        fg: "var(--text-secondary)",
        bg: "var(--bg-surface-subtle)",
        border: "var(--border-strong)",
      };
  }
}

export function formatLedgerDate(value: Date | string | null | undefined): string {
  if (!value) {
    return "—";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export interface DocumentLedgerStripProps {
  contentCode: string;
  status: LedgerDocumentStatus;
  versionLabel: string;
  effectiveFrom: Date | string;
  effectiveUntil?: Date | string | null;
  ownerDepartmentName?: string | null;
  updatedAt?: Date | string | null;
  versionCount?: number;
  versionHistoryHref?: string;
}

export function DocumentLedgerStrip({
  contentCode,
  status,
  versionLabel,
  effectiveFrom,
  effectiveUntil,
  ownerDepartmentName,
  updatedAt,
  versionCount,
  versionHistoryHref,
}: DocumentLedgerStripProps) {
  const statusStyle = getContentStatusPresentation(status);
  const formattedVersion = versionLabel.startsWith("v")
    ? versionLabel
    : `v${versionLabel}`;

  return (
    <section
      aria-label="Thông tin kiểm soát tài liệu ISO"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-semibold tracking-tight text-[var(--text-primary)]">
            <FileCode2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            {contentCode}
          </span>

          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide"
            style={{
              color: statusStyle.fg,
              backgroundColor: statusStyle.bg,
              borderColor: statusStyle.border,
            }}
          >
            <span>{statusStyle.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{formattedVersion}</span>
          </span>
        </div>

        {typeof versionCount === "number" && versionCount > 0 ? (
          versionHistoryHref ? (
            <Link
              href={versionHistoryHref}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[var(--brand-action)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--brand-action-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{versionCount} phiên bản</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{versionCount} phiên bản</span>
            </span>
          )
        ) : null}
      </div>

      <dl className="grid grid-cols-1 gap-3 px-4 py-3 text-xs sm:grid-cols-3">
        <div className="flex items-start gap-2">
          <Calendar
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <div>
            <dt className="font-medium text-[var(--text-muted)]">Hiệu lực từ</dt>
            <dd className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">
              {formatLedgerDate(effectiveFrom)}
              {effectiveUntil ? ` – ${formatLedgerDate(effectiveUntil)}` : ""}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Building2
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <div>
            <dt className="font-medium text-[var(--text-muted)]">
              Bộ phận ban hành
            </dt>
            <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
              {ownerDepartmentName || "Toàn công ty"}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Clock
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <div>
            <dt className="font-medium text-[var(--text-muted)]">Cập nhật</dt>
            <dd className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">
              {formatLedgerDate(updatedAt)}
            </dd>
          </div>
        </div>
      </dl>
    </section>
  );
}

export interface VersionStatusBannerProps {
  status: LedgerDocumentStatus;
  versionLabel: string;
  activeVersionLabel?: string | null;
  activeHref?: string;
}

export function VersionStatusBanner({
  status,
  versionLabel,
  activeVersionLabel,
  activeHref,
}: VersionStatusBannerProps) {
  if (
    status !== "SUPERSEDED" &&
    status !== "EXPIRED" &&
    status !== "WITHDRAWN"
  ) {
    return null;
  }

  const isUrgent = status === "EXPIRED" || status === "WITHDRAWN";
  const formattedVersion = versionLabel.startsWith("v")
    ? versionLabel
    : `v${versionLabel}`;
  const formattedActive = activeVersionLabel
    ? activeVersionLabel.startsWith("v")
      ? activeVersionLabel
      : `v${activeVersionLabel}`
    : null;

  const title =
    status === "SUPERSEDED"
      ? `Bạn đang xem phiên bản cũ (${formattedVersion}) đã được thay thế`
      : status === "EXPIRED"
        ? `Phiên bản này (${formattedVersion}) đã hết hiệu lực`
        : `Tài liệu này (${formattedVersion}) đã bị thu hồi`;

  const description =
    status === "SUPERSEDED"
      ? "Vui lòng chuyển sang phiên bản hiện hành để áp dụng đúng quy định mới nhất của nhà máy."
      : status === "EXPIRED"
        ? "Quy định trong phiên bản này không còn hiệu lực áp dụng."
        : "Tài liệu đã bị thu hồi bởi bộ phận ban hành và không còn giá trị tham chiếu.";

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
      style={{
        backgroundColor: isUrgent
          ? "var(--status-urgent-bg)"
          : "var(--status-warning-bg)",
        borderColor: isUrgent
          ? "var(--status-urgent-border)"
          : "var(--status-warning-border)",
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] shadow-xs"
          style={{
            color: isUrgent
              ? "var(--status-urgent-fg)"
              : "var(--status-warning-fg)",
          }}
        >
          {isUrgent ? (
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div>
          <p
            className="text-sm font-semibold"
            style={{
              color: isUrgent
                ? "var(--status-urgent-fg)"
                : "var(--status-warning-fg)",
            }}
          >
            {title}
          </p>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {description}
          </p>
        </div>
      </div>

      {activeHref ? (
        <Link
          href={activeHref}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
        >
          <span>
            Xem bản hiện hành{formattedActive ? ` (${formattedActive})` : ""}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

interface RawMark {
  type?: unknown;
}

interface RawNode {
  type?: unknown;
  text?: unknown;
  attrs?: Record<string, unknown>;
  marks?: RawMark[];
  content?: RawNode[];
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function renderInlineNodes(nodes: RawNode[] | undefined, keyPrefix: string): ReactNode {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return null;
  }

  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (!isObjectRecord(node)) {
      return null;
    }

    if (node.type === "text" && typeof node.text === "string") {
      let element: ReactNode = node.text;
      const marks = Array.isArray(node.marks) ? node.marks : [];
      for (const mark of marks) {
        if (!isObjectRecord(mark) || typeof mark.type !== "string") {
          continue;
        }
        switch (mark.type) {
          case "bold":
          case "strong":
            element = <strong className="font-semibold text-[var(--text-primary)]">{element}</strong>;
            break;
          case "italic":
          case "em":
            element = <em className="italic">{element}</em>;
            break;
          case "code":
            element = (
              <code className="rounded bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 font-mono text-[0.875em] text-[var(--text-primary)]">
                {element}
              </code>
            );
            break;
          case "underline":
            element = <u className="underline">{element}</u>;
            break;
          case "strike":
            element = <s className="line-through">{element}</s>;
            break;
          default:
            break;
        }
      }
      return <span key={key}>{element}</span>;
    }

    if (node.type === "hardBreak") {
      return <br key={key} />;
    }

    if (Array.isArray(node.content)) {
      return <span key={key}>{renderInlineNodes(node.content, key)}</span>;
    }

    return null;
  });
}

function renderBlockNode(node: RawNode, key: string): ReactNode {
  if (!isObjectRecord(node) || typeof node.type !== "string") {
    return null;
  }

  switch (node.type) {
    case "heading": {
      const rawLevel =
        isObjectRecord(node.attrs) && typeof node.attrs.level === "number"
          ? node.attrs.level
          : 2;
      const children = renderInlineNodes(
        Array.isArray(node.content) ? (node.content as RawNode[]) : undefined,
        key,
      );
      if (rawLevel <= 1) {
        return (
          <h2
            key={key}
            className="mt-6 first:mt-0 text-xl font-bold tracking-tight text-[var(--text-primary)]"
          >
            {children}
          </h2>
        );
      }
      if (rawLevel === 2) {
        return (
          <h2
            key={key}
            className="mt-6 first:mt-0 text-lg font-semibold tracking-tight text-[var(--text-primary)]"
          >
            {children}
          </h2>
        );
      }
      return (
        <h3
          key={key}
          className="mt-5 first:mt-0 text-base font-semibold text-[var(--text-primary)]"
        >
          {children}
        </h3>
      );
    }

    case "paragraph":
      return (
        <p
          key={key}
          className="text-[15px] leading-7 text-[var(--text-secondary)]"
        >
          {renderInlineNodes(
            Array.isArray(node.content) ? (node.content as RawNode[]) : undefined,
            key,
          )}
        </p>
      );

    case "bulletList":
      return (
        <ul
          key={key}
          className="list-disc space-y-1.5 pl-6 text-[15px] leading-7 text-[var(--text-secondary)]"
        >
          {Array.isArray(node.content)
            ? node.content.map((child, idx) =>
                renderBlockNode(child, `${key}-li-${idx}`),
              )
            : null}
        </ul>
      );

    case "orderedList":
      return (
        <ol
          key={key}
          className="list-decimal space-y-1.5 pl-6 text-[15px] leading-7 text-[var(--text-secondary)]"
        >
          {Array.isArray(node.content)
            ? node.content.map((child, idx) =>
                renderBlockNode(child, `${key}-oli-${idx}`),
              )
            : null}
        </ol>
      );

    case "listItem": {
      if (!Array.isArray(node.content)) {
        return null;
      }
      return (
        <li key={key} className="pl-1">
          {node.content.map((child, idx) => {
            if (isObjectRecord(child) && child.type === "paragraph") {
              return (
                <span key={`${key}-p-${idx}`}>
                  {renderInlineNodes(
                    Array.isArray(child.content)
                      ? (child.content as RawNode[])
                      : undefined,
                    `${key}-p-${idx}`,
                  )}
                </span>
              );
            }
            return renderBlockNode(child, `${key}-c-${idx}`);
          })}
        </li>
      );
    }

    case "blockquote":
      return (
        <blockquote
          key={key}
          className="rounded-r-lg border-l-4 border-[var(--brand-primary)] bg-[var(--bg-surface-subtle)] px-4 py-3 text-[15px] leading-7 text-[var(--text-secondary)]"
        >
          {Array.isArray(node.content)
            ? node.content.map((child, idx) =>
                renderBlockNode(child, `${key}-bq-${idx}`),
              )
            : null}
        </blockquote>
      );

    default:
      if (Array.isArray(node.content)) {
        return (
          <div key={key} className="space-y-2">
            {node.content.map((child, idx) =>
              renderBlockNode(child, `${key}-d-${idx}`),
            )}
          </div>
        );
      }
      return null;
  }
}

export interface SafeStructuredContentRendererProps {
  bodyJson: unknown;
  className?: string;
}

export function SafeStructuredContentRenderer({
  bodyJson,
  className = "",
}: SafeStructuredContentRendererProps) {
  if (!isObjectRecord(bodyJson) || !Array.isArray(bodyJson.content)) {
    return (
      <p className="text-sm italic text-[var(--text-muted)]">
        Nội dung văn bản chưa được cập nhật.
      </p>
    );
  }

  const blocks = bodyJson.content as RawNode[];
  if (blocks.length === 0) {
    return (
      <p className="text-sm italic text-[var(--text-muted)]">
        Nội dung văn bản chưa được cập nhật.
      </p>
    );
  }

  return (
    <div className={`space-y-4 ${className}`.trim()}>
      {blocks.map((block, index) => renderBlockNode(block, `block-${index}`))}
    </div>
  );
}
