import type { MetadataRoute } from "next";

// Lets phones add Sports Draw to the home screen; iPhones need that for push alarms.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sports Draw",
    short_name: "Sports Draw",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f5f7fa",
    theme_color: "#2563eb",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
