"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "./components/AppShell";
import {
  Building2,
  Megaphone,
  Handshake,
  Bot,
  TrendingUp,
  Users,
  IndianRupee,
  Target,
  ArrowUpRight,
  RefreshCw,
  ArrowRight,
  CalendarCheck,
  MessageSquare,
} from "lucide-react";

import {
  getDashboardMetrics,
  formatINR,
  type DashboardMetrics,
} from "@/lib/dashboard";

export default function Home() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadMetrics() {
    try {
      setLoading(true);
      setError(null);
      const result = await getDashboardMetrics();
      setMetrics(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(loadMetrics, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const qualifiedPercent = metrics
    ? Math.min(metrics.qualified_goal_percent, 100)
    : 0;
  const partnershipPercent = metrics
    ? Math.min(metrics.partnership_goal_percent, 100)
    : 0;

  const cards = [
    {
      title: "Brands in database",
      value: metrics?.total_brands.toLocaleString("en-IN") ?? "—",
      detail: "Sponsor records",
      icon: Building2,
      tone: "bg-[#edf3f9] text-[#315e91]",
    },
    {
      title: "Qualified brands",
      value: metrics?.qualified_brands.toLocaleString("en-IN") ?? "—",
      detail: metrics
        ? `${qualifiedPercent}% of ${metrics.qualified_brands_goal} goal`
        : "Loading target...",
      progress: qualifiedPercent,
      icon: Target,
      tone: "bg-[#edf6f1] text-[#47745c]",
    },
    {
      title: "Confirmed partnerships",
      value: metrics?.confirmed_partnerships.toLocaleString("en-IN") ?? "—",
      detail: metrics
        ? `${partnershipPercent}% of ${metrics.confirmed_partnerships_goal} goal`
        : "Loading target...",
      progress: partnershipPercent,
      icon: Handshake,
      tone: "bg-[#f4eff8] text-[#73508a]",
    },
    {
      title: "Proposed pipeline",
      value: metrics
        ? formatINR(metrics.proposed_pipeline_value_inr)
        : "—",
      detail: metrics
        ? `${formatINR(metrics.confirmed_partnership_value_inr)} confirmed`
        : "Loading financial data...",
      icon: IndianRupee,
      tone: "bg-[#f8f2e9] text-[#986b35]",
    },
  ];

  const pipeline = metrics
    ? [
        {
          label: "Brands in database",
          value: metrics.total_brands,
          width: 100,
        },
        {
          label: "Outreach sent",
          value: metrics.outreach_sent_events,
          width:
            (metrics.outreach_sent_events /
              Math.max(metrics.total_brands, metrics.outreach_sent_events, 1)) *
            100,
        },
        {
          label: "Qualified brands",
          value: metrics.qualified_brands,
          width:
            (metrics.qualified_brands / Math.max(metrics.total_brands, 1)) *
            100,
        },
        {
          label: "Confirmed partnerships",
          value: metrics.confirmed_partnerships,
          width:
            (metrics.confirmed_partnerships / Math.max(metrics.total_brands, 1)) *
            100,
        },
      ]
    : [];

  const activity = [
    {
      title: "Outreach events",
      value: metrics?.outreach_sent_events,
      icon: Megaphone,
    },
    {
      title: "Replies recorded",
      value: metrics?.replies_recorded,
      icon: MessageSquare,
    },
    {
      title: "Meetings held",
      value: metrics?.meetings_held,
      icon: CalendarCheck,
    },
  ];

  return (
    <AppShell
      title="Overview"
      subtitle="Sponsorship growth workspace"
    >
      <div className="mx-auto w-full max-w-[1500px] space-y-6 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Workspace overview
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Sponsorship growth
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Track pipeline movement and the work that is moving it.
            </p>
          </div>

          <button
            onClick={loadMetrics}
            disabled={loading}
            className="flex h-10 items-center gap-2 rounded-xl border border-[#dfe5ec] bg-white px-3.5 text-xs font-semibold text-[#596579] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:border-[#ccd5df] hover:text-[#172033] disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </section>

        {error && (
          <div className="rounded-xl border border-[#eccaca] bg-[#fffafa] px-4 py-3 text-sm text-[#9a4646]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Could not load dashboard data: {error}</span>
              <button onClick={loadMetrics} className="font-semibold underline underline-offset-4">
                Try again
              </button>
            </div>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;

            return (
              <article
                key={card.title}
                className="rounded-2xl border border-[#dde4ec] bg-white p-5 shadow-[0_1px_2px_rgba(23,32,51,0.03)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <p className="pt-1 text-xs font-semibold text-[#69758a]">
                    {card.title}
                  </p>
                  <div className={`rounded-xl p-2.5 ${card.tone}`}>
                    <Icon size={17} strokeWidth={1.9} />
                  </div>
                </div>
                <p className="mt-5 text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#172033]">
                  {loading ? "Loading…" : card.value}
                </p>
                {card.progress !== undefined ? (
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#8a95a5]">
                      <span>{card.detail}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#edf1f5]">
                      <div
                        className="h-full rounded-full bg-[#657a96]"
                        style={{ width: `${card.progress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-[11px] text-[#8a95a5]">{card.detail}</p>
                )}
              </article>
            );
          })}
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.75fr)]">
          <article className="rounded-2xl border border-[#dde4ec] bg-white p-5 md:p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-[#172033]">
                  Sponsorship pipeline
                </h2>
                <p className="mt-1 text-xs text-[#8a95a5]">
                  Current recorded progress
                </p>
              </div>
              <TrendingUp size={18} className="text-[#5f7fa4]" />
            </div>

            <div className="mt-7 space-y-5">
              {loading ? (
                <p className="text-sm text-[#8a95a5]">Loading pipeline…</p>
              ) : (
                pipeline.map((item) => (
                  <div key={item.label}>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#69758a]">{item.label}</span>
                      <span className="font-semibold tabular-nums text-[#172033]">
                        {item.value.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f0f3f6]">
                      <div
                        className="h-full rounded-full bg-[#607d9f]"
                        style={{ width: `${Math.min(item.width, 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>

          <article className="rounded-2xl border border-[#dde4ec] bg-[#fbfcfd] p-5 md:p-6">
            <h2 className="text-[15px] font-semibold text-[#172033]">
              Growth priorities
            </h2>
            <p className="mt-1 text-xs text-[#8a95a5]">
              Where to focus next
            </p>

            <div className="mt-5 divide-y divide-[#edf1f5]">
              {[
                {
                  title: "Sponsor acquisition",
                  detail: "Expand the qualified brand set.",
                  icon: Users,
                  href: "/sponsors",
                },
                {
                  title: "Campaign performance",
                  detail: "Review what is creating replies.",
                  icon: Megaphone,
                  href: "/campaigns",
                },
                {
                  title: "Opportunity conversion",
                  detail: "Move active deals toward confirmation.",
                  icon: ArrowUpRight,
                  href: "/opportunities",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="group flex items-center gap-3 py-4 first:pt-1"
                  >
                    <div className="rounded-xl border border-[#e3e8ee] bg-white p-2 text-[#65758a]">
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#3f4a5c]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[#929baa]">
                        {item.detail}
                      </p>
                    </div>
                    <ArrowRight
                      size={14}
                      className="text-[#a2aaba] transition-transform group-hover:translate-x-0.5 group-hover:text-[#5f7fa4]"
                    />
                  </Link>
                );
              })}
            </div>
          </article>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {activity.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="flex items-center justify-between rounded-2xl border border-[#dde4ec] bg-white px-5 py-4"
              >
                <div>
                  <p className="text-xs font-medium text-[#7a8698]">{item.title}</p>
                  <p className="mt-2 text-xl font-semibold tabular-nums text-[#172033]">
                    {loading ? "…" : item.value?.toLocaleString("en-IN") ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-[#f1f4f7] p-2.5 text-[#69798e]">
                  <Icon size={17} />
                </div>
              </article>
            );
          })}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-[#172033] bg-[#172033] px-5 py-5 text-white md:px-7">
          <div className="flex items-center gap-4">
            <div className="rounded-xl border border-white/10 bg-white/8 p-3">
              <Bot size={21} />
            </div>
            <div>
              <h2 className="text-sm font-semibold">AI Growth Analyst</h2>
              <p className="mt-1 max-w-xl text-xs leading-5 text-[#aeb7c5]">
                Review sponsorship performance and turn workspace data into next actions.
              </p>
            </div>
          </div>
          <Link
            href="/ai-analyst"
            className="flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-semibold text-[#172033] hover:bg-[#eef2f6]"
          >
            Open analyst
            <ArrowRight size={14} />
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
