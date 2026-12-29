# Design System Master — Factory Employee Information Hub

> **Style Direction:** Industrial Clarity (Swiss Precision Enterprise)  
> **Primary Locale:** `vi-VN` (Ready for `en-US`, `zh-CN`)  
> **Stack:** Next.js App Router + Tailwind CSS + shadcn/ui + Lucide Icons

---

## 1. Color Tokens (CSS Variables)

All colors MUST be consumed via semantic design tokens so the company can rebrand without modifying UI components.

```css
:root {
  /* Surfaces & Borders */
  --bg-canvas: #F7F8FA;
  --bg-surface: #FFFFFF;
  --bg-surface-subtle: #F1F5F9;
  --border-subtle: #DCE1E8;
  --border-strong: #CBD5E1;

  /* Brand & Action (Overridable per company brand) */
  --brand-primary: #17365D;
  --brand-primary-hover: #102846;
  --brand-action: #1D4ED8;
  --brand-action-hover: #1E40AF;

  /* Typography */
  --text-primary: #0F172A;
  --text-secondary: #334155;
  --text-muted: #475569;

  /* Semantic Status */
  --status-effective-fg: #059669;
  --status-effective-bg: #ECFDF5;
  --status-effective-border: #A7F3D0;

  --status-urgent-fg: #DC2626;
  --status-urgent-bg: #FEF2F2;
  --status-urgent-border: #FECACA;

  --status-warning-fg: #D97706;
  --status-warning-bg: #FFFBEB;
  --status-warning-border: #FDE68A;

  --status-info-fg: #1D4ED8;
  --status-info-bg: #EFF6FF;
  --status-info-border: #BFDBFE;
}
```

---

## 2. Typography (Self-Hosted for Internal LAN Compatibility)

Do NOT load Google Fonts from external CDNs in production. Bundle via `next/font/local`:
- `--font-display`: `Be Vietnam Pro`, system-ui, sans-serif (Headings, Nav, Buttons, Badges)
- `--font-body`: `Noto Sans`, `Be Vietnam Pro`, system-ui, sans-serif (Policy body, tables, multilingual fallback)
- `--font-mono`: `JetBrains Mono`, ui-monospace, monospace (Document codes `CS-HR-012`, version tags `v2.1`, employee codes, timestamps, recipient counts)

### Scale
- Body reading text (Employee Portal): `15px–16px`, `line-height: 1.6`, max reading measure `68ch`.
- Admin tables & dense metadata: `13px–14px`, `tabular-nums` enabled on all counts/dates/percentages.

---

## 3. Signature Components

1. **Official Document Ledger Strip (`<DocumentLedgerStrip />`)**:
   - Crisp bordered metadata box (`bg-surface-subtle`, `border-subtle`) at top of every policy/announcement/document detail.
   - Displays: Monospace code, Status + Version pill, Effective date, Issuing department, Updated timestamp, and 1-tap `Xem lịch sử & So sánh`.
2. **Version Status Warning Banner (`<VersionStatusBanner />`)**:
   - Full-width amber/crimson alert locked above body whenever viewing `SUPERSEDED`, `EXPIRED`, or `WITHDRAWN` versions, with an explicit link to the currently active version.
3. **Sticky Acknowledgement Stamp Bar (`<StickyAckBar />`)**:
   - Rendered ONLY when `requiresAcknowledgement === true`.
   - Left: `Đã xem lúc HH:mm` (`VIEWED`). Right: High-contrast `Xác nhận đã đọc` button (`ACKNOWLEDGED`), transforming into an immutable green timestamp stamp after confirmation.
4. **Admin Org-Scope Chip (`<OrgScopeChip />`)**:
   - Permanently visible in Admin Topbar showing the current user's active role and organizational boundary (e.g., `Phạm vi: Nhà máy 1 · HR_APPROVER`).

---

## 4. Strict Visual & UX Anti-Patterns (Never Do)

- Never use emojis as UI icons — use `lucide-react` exclusively (`16px`–`20px`, consistent `1.75px` stroke).
- Never use gradients, glassmorphism, neon glow, or heavy drop shadows.
- Never show HR KPI charts or admin widgets on Employee Portal.
- Never use color alone to convey status (always pair icon + text badge + color).
- Never force wide horizontal tables on mobile (`< 768px`) — switch to structured mobile Card Lists.
- Never omit Loading Skeleton, Empty State, Error + Retry, Access Denied (403), or Offline states.
- Respect `prefers-reduced-motion`; keep all UI transitions subtle (`150ms–200ms` color/border transitions only, no layout-shifting hover scales).
