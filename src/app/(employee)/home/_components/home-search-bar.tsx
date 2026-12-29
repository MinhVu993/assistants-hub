"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

export interface HomeSearchBarProps {
  initialQuery: string;
}

export function HomeSearchBar({ initialQuery }: HomeSearchBarProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = value.trim();
    if (trimmed) {
      router.push(`/home?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/home");
    }
  }

  function handleClear() {
    setValue("");
    router.push("/home");
  }

  return (
    <form
      role="search"
      aria-label="Tìm kiếm thông tin nội bộ"
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 sm:flex-row"
    >
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <label htmlFor="home-search-input" className="sr-only">
          Tìm quy định, biểu mẫu, thông báo hoặc ứng dụng
        </label>
        <input
          id="home-search-input"
          name="q"
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Tìm quy định, biểu mẫu, thông báo, ứng dụng (vd: cham cong, bao com)..."
          className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 pr-12 pl-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-offset-0 focus:outline-[var(--brand-action)]"
        />
        {value ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute top-1/2 right-0.5 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <button
        type="submit"
        className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        <span>Tìm kiếm</span>
      </button>
    </form>
  );
}
