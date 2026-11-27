
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  BarChart3,
  Users,
  Handshake,
  Target,
  IndianRupee,
  MessageSquare,
  CalendarCheck,
  RefreshCw,
  Loader2,
  AlertCircle,
} from "lucide-react";
import AppShell from "../components/AppShell";

type Brand = {
  brand_id: string;
  brand_name: string;
};

type Qualification = {
  history_id: string;
  brand_id: string;
  qualification_status: string;
  effective_at: string;
};

type Campaign = {
  sponsor_campaign_id: string;
  campaign_name: string;
  channel: string | null;
  owner_name: string | null;
};

type Interaction = {
  interaction_id: string;
  brand_id: string;
  sponsor_campaign_id: string | null;
  event_type: string;
};

type Opportunity = {
  opportunity_id: string;
};

type OpportunityHistory = {
  history_id: string;
  opportunity_id: string;
  stage: string;
  proposed_value_inr: number | null;
  confirmed_value_inr: number | null;
  owner_name: string | null;
  effective_at: string;
};

type Target = {
  qualified_brands_goal: number;
  confirmed_partnerships_goal: number;
  effective_at: string;
};

const COLORS = [
  "#4F46E5",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#64748B",
];

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatCompactINR(value: number) {
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }

  if (value >= 1000) {
    return `₹${(value / 1000).toFixed(0)}K`;
  }

  return `₹${value}`;
}

export default function AnalyticsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [brands, setBrands] = useState<Brand[]>([]);
  const [qualifications, setQualifications] = useState<Qualification[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [opportunityHistory, setOpportunityHistory] = useState<OpportunityHistory[]>([]);
  const [target, setTarget] = useState<Target | null>(null);

  async function loadAnalytics() {
    setLoading(true);
    setError("");

    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
      router.replace("/login");
      return;
    }

    const [
      brandsResult,
      qualificationResult,
      campaignResult,
      interactionResult,
      opportunityResult,
      historyResult,
      targetResult,
    ] = await Promise.all([
      supabase
        .from("brands")
        .select("brand_id, brand_name"),

      supabase
        .from("brand_qualification")
        .select("history_id, brand_id, qualification_status, effective_at"),

      supabase
        .from("sponsor_campaigns")
        .select("sponsor_campaign_id, campaign_name, channel, owner_name"),

      supabase
        .from("sponsor_interactions")
        .select("interaction_id, brand_id, sponsor_campaign_id, event_type"),

      supabase
        .from("partner_opportunities")
        .select("opportunity_id"),

      supabase
        .from("opportunity_history")
        .select("history_id, opportunity_id, stage, proposed_value_inr, confirmed_value_inr, owner_name, effective_at"),

      supabase
        .from("targets")
        .select("qualified_brands_goal, confirmed_partnerships_goal, effective_at")
        .order("effective_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const firstError =
      brandsResult.error ||
      qualificationResult.error ||
      campaignResult.error ||
      interactionResult.error ||
      opportunityResult.error ||
      historyResult.error ||
      targetResult.error;

    if (firstError) {
      setError(firstError.message);
      setLoading(false);
      return;
    }

    setBrands(brandsResult.data ?? []);
    setQualifications(qualificationResult.data ?? []);
    setCampaigns(campaignResult.data ?? []);
    setInteractions(interactionResult.data ?? []);
    setOpportunities(opportunityResult.data ?? []);
    setOpportunityHistory(historyResult.data ?? []);
    setTarget(targetResult.data as Target | null);

    setLoading(false);
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  // Latest qualification record for each brand
  const latestQualifications = useMemo(() => {
    const sorted = [...qualifications].sort((a, b) => {
      const dateDifference =
        new Date(b.effective_at).getTime() -
        new Date(a.effective_at).getTime();

      return dateDifference || b.history_id.localeCompare(a.history_id);
    });

    const latest = new Map<string, Qualification>();

    sorted.forEach((item) => {
      if (!latest.has(item.brand_id)) {
        latest.set(item.brand_id, item);
      }
    });

    return Array.from(latest.values());
  }, [qualifications]);

  // Latest opportunity stage and value for each opportunity
  const latestOpportunities = useMemo(() => {
    const sorted = [...opportunityHistory].sort((a, b) => {
      const dateDifference =
        new Date(b.effective_at).getTime() -
        new Date(a.effective_at).getTime();

      return dateDifference || b.history_id.localeCompare(a.history_id);
    });

    const latest = new Map<string, OpportunityHistory>();

    sorted.forEach((item) => {
      if (!latest.has(item.opportunity_id)) {
        latest.set(item.opportunity_id, item);
      }
    });

    return Array.from(latest.values());
  }, [opportunityHistory]);

  // Qualification status breakdown
  const qualificationData = useMemo(() => {
    const counts: Record<string, number> = {};

    latestQualifications.forEach((item) => {
      counts[item.qualification_status] =
        (counts[item.qualification_status] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name: name.replaceAll("_", " "),
      value,
    }));
  }, [latestQualifications]);

  // Campaign performance based on interaction events
  const campaignData = useMemo(() => {
    return campaigns.map((campaign) => {
      const campaignInteractions = interactions.filter(
        (item) =>
          item.sponsor_campaign_id === campaign.sponsor_campaign_id
      );

      const uniqueBrands = new Set(
        campaignInteractions
          .map((item) => item.brand_id)
          .filter(Boolean)
      );

      const countEvents = (eventType: string) =>
        campaignInteractions.filter(
          (item) => item.event_type === eventType
        ).length;

      return {
        name:
          campaign.campaign_name.length > 20
            ? campaign.campaign_name.slice(0, 20) + "..."
            : campaign.campaign_name,
        fullName: campaign.campaign_name,
        owner: campaign.owner_name || "Unassigned",
        brands: uniqueBrands.size,
        outreach: countEvents("outreach_sent"),
        replies: countEvents("replied"),
        meetings: countEvents("meeting_held"),
      };
    });
  }, [campaigns, interactions]);

  // Latest opportunity stage breakdown
  const stageData = useMemo(() => {
    const counts: Record<string, number> = {};

    latestOpportunities.forEach((item) => {
      counts[item.stage] = (counts[item.stage] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name: name.replaceAll("_", " "),
      value,
    }));
  }, [latestOpportunities]);

  // Pipeline values from latest opportunity records
  const proposedPipeline = latestOpportunities.reduce(
    (sum, item) => sum + Number(item.proposed_value_inr || 0),
    0
  );

  const confirmedValue = latestOpportunities.reduce(
    (sum, item) => sum + Number(item.confirmed_value_inr || 0),
    0
  );

  const qualifiedBrands = latestQualifications.filter(
    (item) => item.qualification_status === "qualified"
  ).length;

  const confirmedPartnerships = latestOpportunities.filter(
    (item) => item.stage === "partner_confirmed"
  ).length;

  const outreachCount = interactions.filter(
    (item) => item.event_type === "outreach_sent"
  ).length;

  const replyCount = interactions.filter(
    (item) => item.event_type === "replied"
  ).length;

  const meetingCount = interactions.filter(
    (item) => item.event_type === "meeting_held"
  ).length;

  const qualificationGoal = Number(target?.qualified_brands_goal || 0);
  const partnershipGoal = Number(target?.confirmed_partnerships_goal || 0);

  const qualificationProgress =
    qualificationGoal > 0
      ? Math.min((qualifiedBrands / qualificationGoal) * 100, 100)
      : 0;

  const partnershipProgress =
    partnershipGoal > 0
      ? Math.min((confirmedPartnerships / partnershipGoal) * 100, 100)
      : 0;

  const activityData = [
    { name: "Outreach sent", value: outreachCount },
    { name: "Replies", value: replyCount },
    { name: "Meetings held", value: meetingCount },
  ];

  if (loading) {
    return (
      <AppShell
        title="Analytics"
        subtitle="Understand sponsorship performance and identify growth opportunities."
      >
        <div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-500">
          <Loader2 className="animate-spin" size={24} />
          Loading analytics...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Analytics"
      subtitle="Understand sponsorship performance and identify growth opportunities."
    >
      <div className="mx-auto w-full max-w-[1500px] space-y-6 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Performance workspace
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Analytics
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Understand sponsorship performance and identify growth opportunities.
            </p>
          </div>

          <button
            onClick={loadAnalytics}
            disabled={loading}
            className="flex h-10 items-center justify-center gap-2 rounded-xl border border-[#dfe5ec] bg-white px-3.5 text-xs font-semibold text-[#596579] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:border-[#ccd5df] hover:text-[#172033] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </section>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Total Brands",
              value: brands.length,
              icon: Users,
              color: "text-indigo-600",
              bg: "bg-indigo-50",
            },
            {
              label: "Qualified Brands",
              value: qualifiedBrands,
              icon: Target,
              color: "text-blue-600",
              bg: "bg-blue-50",
            },
            {
              label: "Confirmed Partnerships",
              value: confirmedPartnerships,
              icon: Handshake,
              color: "text-green-600",
              bg: "bg-green-50",
            },
            {
              label: "Proposed Pipeline",
              value: formatCompactINR(proposedPipeline),
              icon: IndianRupee,
              color: "text-purple-600",
              bg: "bg-purple-50",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{item.label}</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                      {item.value}
                    </p>
                  </div>

                  <div className={`rounded-xl p-3 ${item.bg} ${item.color}`}>
                    <Icon size={22} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Target progress */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Qualified Brand Target
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Current qualification progress
                </p>
              </div>
              <Target className="text-indigo-600" size={23} />
            </div>

            <div className="mt-6 flex items-end justify-between">
              <p className="text-3xl font-bold text-slate-900">
                {qualifiedBrands}
                <span className="text-base font-medium text-slate-400">
                  {" "}/ {qualificationGoal || "—"}
                </span>
              </p>
              <p className="text-sm font-semibold text-indigo-600">
                {qualificationGoal
                  ? `${((qualifiedBrands / qualificationGoal) * 100).toFixed(1)}%`
                  : "No target"}
              </p>
            </div>

            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${qualificationProgress}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Partnership Target
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Confirmed partnership progress
                </p>
              </div>
              <Handshake className="text-green-600" size={23} />
            </div>

            <div className="mt-6 flex items-end justify-between">
              <p className="text-3xl font-bold text-slate-900">
                {confirmedPartnerships}
                <span className="text-base font-medium text-slate-400">
                  {" "}/ {partnershipGoal || "—"}
                </span>
              </p>
              <p className="text-sm font-semibold text-green-600">
                {partnershipGoal
                  ? `${((confirmedPartnerships / partnershipGoal) * 100).toFixed(1)}%`
                  : "No target"}
              </p>
            </div>

            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-green-500 transition-all"
                style={{ width: `${partnershipProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Qualification and opportunity charts */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="font-semibold text-slate-900">
                Qualification Breakdown
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Latest recorded status for each brand
              </p>
            </div>

            {qualificationData.length === 0 ? (
              <p className="py-16 text-center text-sm text-slate-400">
                No qualification data available.
              </p>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={qualificationData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      outerRadius={95}
                      innerRadius={55}
                      paddingAngle={3}
                    >
                      {qualificationData.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="font-semibold text-slate-900">
                Opportunity Pipeline
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Latest stage for each opportunity
              </p>
            </div>

            {stageData.length === 0 ? (
              <p className="py-16 text-center text-sm text-slate-400">
                No opportunity history available.
              </p>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageData} layout="vertical" margin={{ left: 15, right: 15 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={115}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="value"
                      name="Opportunities"
                      fill="#4F46E5"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Campaign performance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="font-semibold text-slate-900">
              Campaign Performance
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Unique brands and recorded interaction events by campaign
            </p>
          </div>

          {campaignData.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">
              No campaign data available.
            </p>
          ) : (
            <>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={campaignData} margin={{ top: 10, right: 15, left: 0, bottom: 45 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                      height={70}
                      tick={{ fontSize: 10 }}
                    />
                    <YAxis allowDecimals={false} />
                    <Tooltip
                      labelFormatter={(label, payload) =>
                        payload?.[0]?.payload?.fullName || label
                      }
                    />
                    <Legend />
                    <Bar dataKey="brands" name="Unique brands" fill="#4F46E5" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="outreach" name="Outreach events" fill="#0EA5E9" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="replies" name="Replies" fill="#10B981" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="meetings" name="Meetings held" fill="#F59E0B" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Campaign</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Unique Brands</th>
                      <th className="px-4 py-3">Outreach</th>
                      <th className="px-4 py-3">Replies</th>
                      <th className="px-4 py-3">Meetings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {campaignData.map((item) => (
                      <tr key={item.fullName}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {item.fullName}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{item.owner}</td>
                        <td className="px-4 py-3">{item.brands}</td>
                        <td className="px-4 py-3">{item.outreach}</td>
                        <td className="px-4 py-3">{item.replies}</td>
                        <td className="px-4 py-3">{item.meetings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Activity and pipeline value */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="font-semibold text-slate-900">
                Sponsorship Activity
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Recorded activity events across all campaigns
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: "Outreach",
                  value: outreachCount,
                  icon: MessageSquare,
                  color: "text-blue-600",
                },
                {
                  label: "Replies",
                  value: replyCount,
                  icon: RefreshCw,
                  color: "text-indigo-600",
                },
                {
                  label: "Meetings",
                  value: meetingCount,
                  icon: CalendarCheck,
                  color: "text-green-600",
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div key={item.label} className="rounded-xl bg-slate-50 p-4">
                    <Icon size={20} className={item.color} />
                    <p className="mt-3 text-2xl font-bold text-slate-900">
                      {item.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.label}</p>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-slate-400">
              These are event counts, not necessarily unique brands or people.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="font-semibold text-slate-900">
                Sponsorship Value
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Values from the latest opportunity records
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Proposed pipeline value</p>
                  <p className="font-bold text-slate-900">
                    {formatINR(proposedPipeline)}
                  </p>
                </div>
                <div className="mt-2 h-3 rounded-full bg-slate-100">
                  <div className="h-3 w-full rounded-full bg-indigo-500" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Confirmed partnership value</p>
                  <p className="font-bold text-green-700">
                    {formatINR(confirmedValue)}
                  </p>
                </div>
                <div className="mt-2 h-3 rounded-full bg-slate-100">
                  <div
                    className="h-3 rounded-full bg-green-500"
                    style={{
                      width: `${
                        proposedPipeline > 0
                          ? Math.min((confirmedValue / proposedPipeline) * 100, 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">
              These are proposed and confirmed sponsorship values recorded
              in opportunity history. They are not verified payments or cash
              collected.
            </div>
          </div>
        </div>

        <div className="pb-4 text-center text-xs text-slate-400">
          FESTGROW Analytics · Data sourced from your Supabase workspace
        </div>
      </div>
    </AppShell>
  );
}
