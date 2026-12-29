import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cổng Thông Tin Nội Bộ Nhà Máy",
    short_name: "Factory Hub",
    description:
      "Cổng thông tin, chính sách, quy định và thông báo chính thức dành cho cán bộ công nhân viên nhà máy.",
    start_url: "/home",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f172a",
    lang: "vi",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
