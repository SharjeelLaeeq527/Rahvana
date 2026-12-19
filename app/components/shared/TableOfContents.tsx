"use client";

import React, { useEffect, useState } from "react";
import { List } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TableOfContentsItem {
  id: string;
  title: string;
}

interface TableOfContentsProps {
  items: TableOfContentsItem[];
  title?: string;
  className?: string;
}

export default function TableOfContents({
  items,
  title = "Table of Contents",
  className,
}: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id || "");

  useEffect(() => {
    if (!items.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible?.target?.id) {
          setActiveId(visible.target.id);
        }
      },
      {
        rootMargin: "-18% 0px -68% 0px",
        threshold: 0,
      }
    );

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    elements.forEach((el) => observer.observe(el));

    return () => {
      elements.forEach((el) => observer.unobserve(el));
    };
  }, [items]);

  const handleClick = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (!items.length) return null;

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-muted-foreground">
        <List className="h-3.5 w-3.5 text-primary" />
        <span>{title}</span>
      </div>
      <nav
        aria-label={title}
        className="space-y-1 border-l border-border/70 pl-2.5 text-[13px] leading-snug"
      >
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleClick(item.id)}
              aria-current={isActive ? "location" : undefined}
              className={cn(
                "block w-full rounded-md px-2.5 py-1.5 text-left transition-colors duration-150",
                isActive
                  ? "bg-primary/10 font-semibold text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              {item.title}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
