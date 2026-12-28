import React from "react";
import { ARTICLES } from "@/data/articles";
import BlogSearchSection from "@/components/blog/BlogSearchSection";
import BlogHero from "@/components/blog/BlogHero";
import BlogToolsCTA from "@/components/blog/BlogToolsCTA";
import BlogNewsletterCTA from "@/components/blog/BlogNewsletterCTA";

export const metadata = {
  title: "Rahvana Immigration Blog & Guides | U.S. Visa Research & Consular Insights",
  description:
    "Expert U.S. immigration guides for IR-1, CR-1, and IR-5 visas in Pakistan. Complete NVC document checklists, NADRA Nikah Nama rules, and US Embassy Islamabad interview guides.",
  openGraph: {
    title: "Rahvana Immigration Blog & Guides",
    description:
      "Actionable U.S. spouse and parent visa guides optimized for Pakistani applicants and U.S. Citizen sponsors.",
    images: ["/assets/images/blog/blog1-image.png"],
  },
};

export default function BlogIndexPage() {
  const sortedArticles = [...ARTICLES]
    .map((article, index) => ({ article, index }))
    .sort((a, b) => {
      const dateDiff =
        new Date(b.article.publishedAt).getTime() - new Date(a.article.publishedAt).getTime();
      if (!Number.isNaN(dateDiff) && dateDiff !== 0) return dateDiff;
      return b.index - a.index;
    })
    .map(({ article }) => article);

  return (
    <div className="bg-background text-foreground min-h-screen pt-[55px] pb-20">
      {/* ── Knowledge Center Hero Banner ── */}
      <BlogHero />

      {/* ── Main Content Container ── */}
      <div className="py-8">
        {/* Search, Popular Searches, Feature Badges, Categories & Articles */}
        <BlogSearchSection articles={sortedArticles} />

        {/* ── Tools CTA Banner ── */}
        <div className="mx-auto mt-12 max-w-6xl px-5 sm:px-8 lg:px-10">
          <BlogToolsCTA />
        </div>

        {/* ── Newsletter Subscription Banner ── */}
        <div className="mx-auto mt-8 max-w-6xl px-5 sm:px-8 lg:px-10">
          <BlogNewsletterCTA />
        </div>
      </div>
    </div>
  );
}
