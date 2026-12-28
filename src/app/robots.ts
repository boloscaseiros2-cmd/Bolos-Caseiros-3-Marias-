import type { MetadataRoute } from "next";
import { urlDoSite } from "@/lib/site";


export default function robots(): MetadataRoute.Robots {
  const base = urlDoSite();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/conta", "/checkout"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
