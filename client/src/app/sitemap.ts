import type { MetadataRoute } from "next";
import { products, solutions } from "@/lib/site-data";
import { fetchSitemapOpportunities } from "@/lib/opportunities/public-supabase";

/**
 * sitemap.ts — Auto-generated sitemap for Mealiez marketing site.
 * Revalidates hourly so newly opened opportunities appear without a redeploy.
 */

export const revalidate = 3600;

const BASE = "https://mealiez.in";

const staticRoutes = [
  { url: "/",                                    priority: 1.0,  freq: "weekly" },
  { url: "/why-mealiez",                         priority: 0.9,  freq: "monthly" },
  { url: "/pricing",                             priority: 0.9,  freq: "monthly" },
  { url: "/customers",                           priority: 0.8,  freq: "monthly" },
  { url: "/company",                             priority: 0.7,  freq: "monthly" },
  { url: "/book-demo",                           priority: 0.95, freq: "monthly" },
  { url: "/reviews-faqs",                        priority: 0.8,  freq: "monthly" },
  { url: "/campus-ambassador",                   priority: 0.8,  freq: "monthly" },

  // Product Landing Pages
  { url: "/product",                             priority: 0.85, freq: "monthly" },
  { url: "/product/overview",                    priority: 0.8,  freq: "monthly" },

  // Solutions Landing Page
  { url: "/solutions",                           priority: 0.85, freq: "monthly" },

  // Resources & Content
  { url: "/resources",                           priority: 0.75, freq: "weekly" },
  { url: "/resources/roi-calculator",            priority: 0.8,  freq: "monthly" },
  { url: "/resources/cost-leakage-calculator",   priority: 0.8,  freq: "monthly" },
  { url: "/blog",                                priority: 0.7,  freq: "weekly" },
  { url: "/guides",                              priority: 0.7,  freq: "weekly" },
  { url: "/reports",                             priority: 0.7,  freq: "monthly" },

  // Security & Legal
  { url: "/security",                            priority: 0.5,  freq: "yearly" },
  { url: "/legal/privacy",                       priority: 0.4,  freq: "yearly" },
  { url: "/legal/terms",                         priority: 0.4,  freq: "yearly" },
  { url: "/legal/data-infrastructure",           priority: 0.4,  freq: "yearly" },

  // Public Opportunities Pages
  { url: "/opportunities",                       priority: 0.8,  freq: "monthly" },
  { url: "/opportunities/campus-ambassador",     priority: 0.8,  freq: "monthly" },
  { url: "/opportunities/internships",           priority: 0.8,  freq: "monthly" },
] as const;

function toValidDate(value: string | null, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // Map static routes
  const routes: MetadataRoute.Sitemap = staticRoutes.map(({ url, priority, freq }) => ({
    url: `${BASE}${url}`,
    lastModified: now,
    changeFrequency: freq as MetadataRoute.Sitemap[number]["changeFrequency"],
    priority,
  }));

  // Dynamically map product routes
  products.forEach((product) => {
    routes.push({
      url: `${BASE}/product/${product.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  });

  // Dynamically map solutions routes
  solutions.forEach((solution) => {
    routes.push({
      url: `${BASE}/solutions/${solution.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  });

  // Dynamically map open opportunities from Supabase using the anon key
  const routeIndexByUrl = new Map(routes.map((entry, idx) => [entry.url, idx]));
  const openOpportunities = await fetchSitemapOpportunities();

  openOpportunities.forEach((row) => {
    const url = `${BASE}/opportunities/${row.slug}`;
    const lastModified = toValidDate(row.updated_at, now);
    const existingIndex = routeIndexByUrl.get(url);

    if (existingIndex !== undefined) {
      routes[existingIndex] = {
        ...routes[existingIndex],
        lastModified,
      };
      return;
    }

    routeIndexByUrl.set(url, routes.length);
    routes.push({
      url,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  });

  return routes;
}
