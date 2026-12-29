import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Check,
  FileCode2,
  GitCompare,
  Minus,
  Plus,
} from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import {
  ContentNotFoundError,
  getAdminContentById,
} from "@/modules/content/content.service";
import { compareContentVersions } from "@/modules/content/content-diff";
import {
  formatLedgerDate,
  getContentStatusPresentation,
} from "@/components/ledger/document-ledger";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";
import { CompareActions } from "./_components/compare-actions";

export const metadata = {
  title: "So sánh phiên bản & Phê duyệt | Quản trị nội dung",
};

const WORKFLOW_STEPS = [
  { key: "DRAFT", label: "Bản nháp" },
  { key: "IN_REVIEW", label: "Chờ duyệt" },
  { key: "APPROVED", label: "Đã duyệt" },
  { key: "PUBLISHED", label: "Xuất bản" },
] as const;

const METADATA_FIELD_LABELS: Record<string, string> = {
  title: "Tiêu đề",
  summary: "Tóm tắt",
  effectiveFrom: "Ngày hiệu lực",
  effectiveUntil: "Ngày hết hạn",
  changeSummary: "Ghi chú thay đổi",
};

function getWorkflowStepIndex(status: string): number {
  switch (status) {
    case "DRAFT":
    case "CHANGES_REQUESTED":
      return 0;
    case "IN_REVIEW":
      return 1;
    case "APPROVED":
    case "SCHEDULED":
      return 2;
    case "PUBLISHED":
    case "SUPERSEDED":
      return 3;
    default:
      return 0;
  }
}

function formatMetadataDisplay(field: string, value: string | null): string {
  if (!value) return "—";
  if (field === "effectiveFrom" || field === "effectiveUntil") {
    return formatLedgerDate(value);
  }
  return value;
}

export default async function AdminContentComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canCreate = evaluateAccess(actor, PERMISSIONS.CONTENT_CREATE).allowed;
  const canEdit = evaluateAccess(actor, PERMISSIONS.CONTENT_EDIT_DRAFT).allowed;
  const canSubmitReview = evaluateAccess(
    actor,
    PERMISSIONS.CONTENT_SUBMIT_REVIEW,
  ).allowed;
  const canApprove = evaluateAccess(actor, PERMISSIONS.CONTENT_APPROVE).allowed;
  const canPublish = evaluateAccess(actor, PERMISSIONS.CONTENT_PUBLISH).allowed;

  if (!canCreate && !canEdit && !canApprove && !canPublish) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền so sánh hoặc phê duyệt nội dung."
            backHref="/home"
          />
        </div>
      </main>
    );
  }

  const { id } = await params;
  const sp = await searchParams;

  let content;
  try {
    content = await getAdminContentById(id, actor);
  } catch (err) {
    if (err instanceof ContentNotFoundError) {
      return (
        <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
          <div className="mx-auto max-w-xl">
            <EmptyState
              title="Không tìm thấy tài liệu"
              description={err.message}
              actionLabel="Quay lại danh sách"
              actionHref="/admin/content"
            />
          </div>
        </main>
      );
    }
    throw err;
  }

  if (content.versions.length === 0) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <EmptyState
            title="Tài liệu chưa có phiên bản nào"
            description="Không có phiên bản nào để so sánh."
            actionLabel="Quay lại danh sách"
            actionHref="/admin/content"
          />
        </div>
      </main>
    );
  }

  // content.versions is ordered by versionNumber DESC
  const latestVersion = content.versions[0];
  const previousVersion = content.versions[1] ?? latestVersion;

  const parsedFrom = sp.from ? Number.parseInt(sp.from, 10) : undefined;
  const parsedTo = sp.to ? Number.parseInt(sp.to, 10) : undefined;

  const toVersion =
    (parsedTo
      ? content.versions.find((v) => v.versionNumber === parsedTo)
      : undefined) ?? latestVersion;

  const fromVersion =
    (parsedFrom
      ? content.versions.find((v) => v.versionNumber === parsedFrom)
      : undefined) ?? previousVersion;

  const diff = compareContentVersions(fromVersion, toVersion);
  const activeStepIndex = getWorkflowStepIndex(toVersion.status);
  const toStatusStyle = getContentStatusPresentation(toVersion.status);
  const fromStatusStyle = getContentStatusPresentation(fromVersion.status);

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <Link
              href="/admin/content"
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quay lại quản trị nội dung</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
                <FileCode2
                  className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                {content.contentCode}
              </span>
              <span
                className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  color: toStatusStyle.fg,
                  backgroundColor: toStatusStyle.bg,
                  borderColor: toStatusStyle.border,
                }}
              >
                {toStatusStyle.label} · v{toVersion.versionLabel}
              </span>
            </div>

            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              <GitCompare
                className="h-5 w-5 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>{toVersion.title}</span>
            </h1>
          </div>

          <CompareActions
            contentId={content.id}
            versionId={toVersion.id}
            versionStatus={toVersion.status}
            canSubmitReview={canSubmitReview}
            canApprove={canApprove}
            canPublish={canPublish}
          />
        </header>

        {/* Workflow Stepper */}
        <section
          aria-label="Tiến trình phê duyệt tài liệu"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WORKFLOW_STEPS.map((step, idx) => {
              const isCompleted = idx < activeStepIndex;
              const isCurrent = idx === activeStepIndex;
              return (
                <li
                  key={step.key}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 ${
                    isCurrent
                      ? "border-[var(--brand-primary)] bg-[var(--status-info-bg)]"
                      : isCompleted
                        ? "border-[var(--status-effective-border)] bg-[var(--status-effective-bg)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                      isCurrent
                        ? "bg-[var(--brand-primary)] text-white"
                        : isCompleted
                          ? "bg-[var(--status-effective-fg)] text-white"
                          : "bg-[var(--border-strong)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isCurrent
                        ? "text-[var(--brand-primary)]"
                        : isCompleted
                          ? "text-[var(--status-effective-fg)]"
                          : "text-[var(--text-muted)]"
                    }`}
                  >
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Version selector */}
        {content.versions.length > 1 ? (
          <form
            method="GET"
            action={`/admin/content/${content.id}/compare`}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
          >
            <div>
              <label
                htmlFor="fromVersionSelect"
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Phiên bản gốc (Trái)
              </label>
              <select
                id="fromVersionSelect"
                name="from"
                defaultValue={String(fromVersion.versionNumber)}
                className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--text-primary)]"
              >
                {content.versions.map((v) => (
                  <option key={v.id} value={v.versionNumber}>
                    v{v.versionLabel} ({getContentStatusPresentation(v.status).label})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="toVersionSelect"
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Phiên bản đối chiếu (Phải)
              </label>
              <select
                id="toVersionSelect"
                name="to"
                defaultValue={String(toVersion.versionNumber)}
                className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--text-primary)]"
              >
                {content.versions.map((v) => (
                  <option key={v.id} value={v.versionNumber}>
                    v{v.versionLabel} ({getContentStatusPresentation(v.status).label})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
            >
              <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>So sánh</span>
            </button>
          </form>
        ) : null}

        {/* Metadata Diff Strip */}
        <section
          aria-label="Thay đổi thông tin kiểm soát"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs"
        >
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
              Thay đổi Metadata ({diff.metadataDiff.length})
            </h2>
          </div>

          {diff.metadataDiff.length === 0 ? (
            <p className="px-4 py-3 text-xs text-[var(--text-muted)]">
              Không có thay đổi về tiêu đề, tóm tắt hoặc ngày hiệu lực giữa hai phiên bản.
            </p>
          ) : (
            <dl className="divide-y divide-[var(--border-subtle)]">
              {diff.metadataDiff.map((item) => (
                <div
                  key={item.field}
                  className="grid grid-cols-1 gap-2 px-4 py-3 text-xs sm:grid-cols-12 sm:items-center"
                >
                  <dt className="font-semibold text-[var(--text-secondary)] sm:col-span-3">
                    {METADATA_FIELD_LABELS[item.field] ?? item.field}
                  </dt>
                  <dd className="sm:col-span-4">
                    <span
                      className="inline-block rounded border px-2 py-1 line-through"
                      style={{
                        color: "var(--status-urgent-fg)",
                        backgroundColor: "var(--status-urgent-bg)",
                        borderColor: "var(--status-urgent-border)",
                      }}
                    >
                      {formatMetadataDisplay(item.field, item.from)}
                    </span>
                  </dd>
                  <dd className="sm:col-span-5">
                    <span
                      className="inline-block rounded border px-2 py-1 font-medium"
                      style={{
                        color: "var(--status-effective-fg)",
                        backgroundColor: "var(--status-effective-bg)",
                        borderColor: "var(--status-effective-border)",
                      }}
                    >
                      {formatMetadataDisplay(item.field, item.to)}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* 2-Column Side-by-Side Diff */}
        <section
          aria-label="So sánh nội dung chi tiết"
          className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs"
        >
          <div className="grid grid-cols-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] md:grid-cols-2">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3 md:border-b-0 md:border-r">
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                Phiên bản gốc · v{fromVersion.versionLabel}
              </span>
              <span
                className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  color: fromStatusStyle.fg,
                  backgroundColor: fromStatusStyle.bg,
                  borderColor: fromStatusStyle.border,
                }}
              >
                {fromStatusStyle.label}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                Phiên bản mới · v{toVersion.versionLabel}
              </span>
              <span
                className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  color: toStatusStyle.fg,
                  backgroundColor: toStatusStyle.bg,
                  borderColor: toStatusStyle.border,
                }}
              >
                {toStatusStyle.label}
              </span>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {diff.blockDiffs.length === 0 ? (
              <p className="p-6 text-center text-sm text-[var(--text-muted)]">
                Không có khối nội dung nào để hiển thị.
              </p>
            ) : (
              diff.blockDiffs.map((block, index) => {
                const isRemoved =
                  block.status === "removed" || block.status === "modified";
                const isAdded =
                  block.status === "added" || block.status === "modified";

                return (
                  <div
                    key={`${block.blockType}-${index}`}
                    className="grid grid-cols-1 md:grid-cols-2"
                  >
                    {/* Left column: Old */}
                    <div
                      className="border-b border-[var(--border-subtle)] p-4 md:border-b-0 md:border-r"
                      style={
                        isRemoved
                          ? { backgroundColor: "var(--status-urgent-bg)" }
                          : undefined
                      }
                    >
                      {block.oldText !== undefined ? (
                        <div className="flex items-start gap-2">
                          {isRemoved ? (
                            <Minus
                              className="mt-1 h-4 w-4 shrink-0"
                              style={{ color: "var(--status-urgent-fg)" }}
                              aria-hidden="true"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1 space-y-1">
                            <span className="font-mono text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                              {block.blockType}
                            </span>
                            <p
                              className={`whitespace-pre-line text-sm leading-6 ${
                                isRemoved
                                  ? "line-through"
                                  : "text-[var(--text-secondary)]"
                              }`}
                              style={
                                isRemoved
                                  ? { color: "var(--status-urgent-fg)" }
                                  : undefined
                              }
                            >
                              {block.oldText}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs italic text-[var(--text-muted)]">
                          —
                        </span>
                      )}
                    </div>

                    {/* Right column: New */}
                    <div
                      className="p-4"
                      style={
                        isAdded
                          ? { backgroundColor: "var(--status-effective-bg)" }
                          : undefined
                      }
                    >
                      {block.newText !== undefined ? (
                        <div className="flex items-start gap-2">
                          {isAdded ? (
                            <Plus
                              className="mt-1 h-4 w-4 shrink-0"
                              style={{ color: "var(--status-effective-fg)" }}
                              aria-hidden="true"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1 space-y-1">
                            <span className="font-mono text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                              {block.blockType}
                            </span>
                            <p
                              className={`whitespace-pre-line text-sm leading-6 ${
                                isAdded
                                  ? "font-medium"
                                  : "text-[var(--text-secondary)]"
                              }`}
                              style={
                                isAdded
                                  ? { color: "var(--status-effective-fg)" }
                                  : undefined
                              }
                            >
                              {block.newText}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs italic text-[var(--text-muted)]">
                          —
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
