import type { Metadata } from "next";
import { Toaster } from "sonner";
import { SwRegister } from "@/components/pwa/sw-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cổng Thông Tin Nội Bộ Nhà Máy | Factory Employee Information Hub",
  description:
    "Cổng thông tin, chính sách, quy định và thông báo chính thức dành cho cán bộ công nhân viên nhà máy.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased">
        <SwRegister />
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
