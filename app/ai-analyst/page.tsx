
"use client";

import { useState } from "react";
import {
  Bot,
  Send,
  Sparkles,
  User,
  Loader2,
  RefreshCw,
  TrendingUp,
  Target,
  MessageSquare,
  CalendarCheck,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import AppShell from "../components/AppShell";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Recommendation = {
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  dueInDays: number;
};

type AIResponse = {
  answer: string;
  recommendations: Recommendation[];
};

const suggestions = [
  {
    icon: TrendingUp,
    title: "How can we grow sponsorships?",
    question:
      "Based on our current data, what are the three highest-impact ways to grow sponsorships?",
  },
  {
    icon: Target,
    title: "Are we on track to hit our targets?",
    question:
      "Compare our current qualified brands and confirmed partnerships against their targets. What should we prioritize?",
  },
  {
    icon: MessageSquare,
    title: "Which campaigns perform best?",
    question:
      "Compare our sponsorship campaigns using outreach, replies and meetings. Which campaigns deserve more attention?",
  },
  {
    icon: CalendarCheck,
    title: "What should our team do next?",
    question:
      "Recommend five practical next actions for our sponsorship team, prioritized by impact and urgency.",
  },
];

export default function AIAnalystPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [creatingTask, setCreatingTask] = useState<string | null>(null);

  async function getBusinessContext() {
    const [
      metricsResult,
      campaignsResult,
      interactionsResult,
      opportunitiesResult,
      historyResult,
      qualificationResult,
    ] = await Promise.all([
      supabase.from("dashboard_metrics").select("*").single(),
      supabase.from("sponsor_campaigns").select(
        "sponsor_campaign_id, campaign_name, channel, objective, audience, owner_name, planned_start_at, planned_end_at"
      ),
      supabase.from("sponsor_interactions").select(
        "sponsor_campaign_id, event_type, brand_id"
      ),
      supabase.from("partner_opportunities").select(
        "opportunity_id, opportunity_name, brand_name, support_type"
      ),
      supabase.from("opportunity_history").select(
        "opportunity_id, stage, proposed_value_inr, confirmed_value_inr, effective_at, history_id"
      ),
      supabase.from("brand_qualification").select(
        "brand_id, qualification_status, effective_at, history_id"
      ),
    ]);

    const results = [
      metricsResult,
      campaignsResult,
      interactionsResult,
      opportunitiesResult,
      historyResult,
      qualificationResult,
    ];

    const failed = results.find((result) => result.error);

    if (failed?.error) {
      throw new Error(
        `Could not load business data: ${failed.error.message}`
      );
    }

    const metrics = metricsResult.data;
    const campaigns = campaignsResult.data ?? [];
    const interactions = interactionsResult.data ?? [];
    const opportunities = opportunitiesResult.data ?? [];
    const history = historyResult.data ?? [];
    const qualifications = qualificationResult.data ?? [];

    // Keep only the latest qualification record for each brand.
    const latestQualifications = new Map<string, any>();

    for (const record of qualifications) {
      const previous = latestQualifications.get(record.brand_id);

      if (
        !previous ||
        new Date(record.effective_at).getTime() >
          new Date(previous.effective_at).getTime() ||
        (record.effective_at === previous.effective_at &&
          record.history_id > previous.history_id)
      ) {
        latestQualifications.set(record.brand_id, record);
      }
    }

    // Keep only the latest stage record for each opportunity.
    const latestHistory = new Map<string, any>();

    for (const record of history) {
      const previous = latestHistory.get(record.opportunity_id);

      if (
        !previous ||
        new Date(record.effective_at).getTime() >
          new Date(previous.effective_at).getTime() ||
        (record.effective_at === previous.effective_at &&
          record.history_id > previous.history_id)
      ) {
        latestHistory.set(record.opportunity_id, record);
      }
    }

    const campaignPerformance = campaigns.map((campaign) => {
      const campaignInteractions = interactions.filter(
        (item) =>
          item.sponsor_campaign_id === campaign.sponsor_campaign_id
      );

      return {
        campaign: campaign.campaign_name,
        channel: campaign.channel,
        owner: campaign.owner_name,
        uniqueBrandsReached: new Set(
          campaignInteractions
            .filter((item) => item.event_type === "outreach_sent")
            .map((item) => item.brand_id)
            .filter(Boolean)
        ).size,
        outreachEvents: campaignInteractions.filter(
          (item) => item.event_type === "outreach_sent"
        ).length,
        replies: campaignInteractions.filter(
          (item) => item.event_type === "replied"
        ).length,
        meetingsHeld: campaignInteractions.filter(
          (item) => item.event_type === "meeting_held"
        ).length,
      };
    });

    const qualificationBreakdown: Record<string, number> = {};

    for (const record of latestQualifications.values()) {
      qualificationBreakdown[record.qualification_status] =
        (qualificationBreakdown[record.qualification_status] ?? 0) + 1;
    }

    const opportunityStageBreakdown: Record<string, number> = {};

    for (const record of latestHistory.values()) {
      opportunityStageBreakdown[record.stage] =
        (opportunityStageBreakdown[record.stage] ?? 0) + 1;
    }

    
    return {
      reportingNote:
        "This is historical CampusFest 2025 sponsorship data. Interaction counts are events, not necessarily unique brands. Proposed and confirmed sponsorship values are not cash collected. Recommendations should account for missing information.",

      dashboardMetrics: metrics,

      // Existing summaries
      qualificationBreakdown,
      opportunityStageBreakdown,
      campaignPerformance,

      // Detailed opportunity records
      opportunities: opportunities.map((item) => ({
        opportunity_id: item.opportunity_id,
        opportunity_name: item.opportunity_name,
        brand_name: item.brand_name,
        support_type: item.support_type,
      })),

      // All historical stage and value records
      opportunityHistoryRecords: history,

      // One latest history record per opportunity
      latestOpportunityHistory: Array.from(latestHistory.values()),

      // Useful counts for cross-checking
      totalOpportunities: opportunities.length,
      totalOpportunityHistoryRecords: history.length,
      opportunitiesWithLatestHistory: latestHistory.size,

      // Count distinct brand names associated with opportunities
      uniqueOpportunityBrands: new Set(
        opportunities
          .map((item) => item.brand_name?.trim().toLowerCase())
          .filter(Boolean)
      ).size,
    };
  }

  async function sendMessage(text?: string) {
    const userQuestion = (text ?? question).trim();

    if (!userQuestion || loading) return;

    setError("");
    setQuestion("");
    setMessages((previous) => [
      ...previous,
      { role: "user", content: userQuestion },
    ]);
    setLoading(true);

    try {
      const context = await getBusinessContext();

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
        question: userQuestion,
        context,
        history: messages.slice(-12),
        }),
      });

      const result: AIResponse = await response.json();

    if (!response.ok) {
    throw new Error(
        (result as any).error || "The AI request failed."
    );
    }

    setMessages((previous) => [
    ...previous,
    {
        role: "assistant",
        content: result.answer,
    },
    ]);

    setRecommendations(result.recommendations ?? []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  function resetChat() {
  setMessages([]);
  setRecommendations([]);
  setError("");
  setQuestion("");
}


async function createTask(recommendation: Recommendation) {
  const approved = window.confirm(
    `Create this task?\n\n${recommendation.title}\n\nPriority: ${recommendation.priority.toUpperCase()}`
  );

  if (!approved) return;

  setCreatingTask(recommendation.title);
  setError("");

  try {
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
      throw new Error("Please log in before creating a task.");
    }

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + recommendation.dueInDays);

    const formattedDueDate = [
      dueDate.getFullYear(),
      String(dueDate.getMonth() + 1).padStart(2, "0"),
      String(dueDate.getDate()).padStart(2, "0"),
    ].join("-");

    const { error: insertError } = await supabase
      .from("tasks")
      .insert({
        title: recommendation.title,
        description: recommendation.description,
        priority: recommendation.priority.toLowerCase(),
        status: "todo",
        due_date: formattedDueDate,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

    if (insertError) throw insertError;

    setRecommendations((previous) =>
      previous.filter((item) => item !== recommendation)
    );

    alert("Task created successfully! You can find it in Task Management.");
  } catch (err: any) {
  console.error("Task creation failed:", err);

  const message =
    err?.message ||
    err?.details ||
    err?.hint ||
    "Unknown error while creating task.";

  setError(`Task creation failed: ${message}`);
} finally {
    setCreatingTask(null);
  }
}


  return (
    <AppShell
      title="AI Growth Analyst"
      subtitle="Your sponsorship strategy assistant, powered by Gemini and your live business data."
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex justify-end">
          <button
            onClick={resetChat}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw size={15} />
            New conversation
          </button>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <Bot size={16} />
              AI assistant
            </div>
            <p className="font-semibold text-slate-900">Gemini 2.5 Flash</p>
            <p className="mt-1 text-xs text-slate-400">
              Connected through a server API
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <Target size={16} />
              Data source
            </div>
            <p className="font-semibold text-slate-900">Supabase</p>
            <p className="mt-1 text-xs text-slate-400">
              Live FESTGROW records
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <Sparkles size={16} />
              Recommendation mode
            </div>
            <p className="font-semibold text-slate-900">Read and advise</p>
            <p className="mt-1 text-xs text-slate-400">
              No database changes by the AI
            </p>
          </div>
        </div>

        <div className="flex min-h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Bot size={22} />
            </div>
            <div>
              <p className="font-semibold text-slate-900">
                FESTGROW Growth Assistant
              </p>
              <p className="text-xs text-slate-500">
                Ask questions about campaigns, pipeline and growth strategy
              </p>
            </div>
            <span className="ml-auto flex items-center gap-1.5 text-xs text-emerald-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Ready
            </span>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4 md:p-6">
            {messages.length === 0 && (
              <div className="mx-auto max-w-2xl py-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                  <Sparkles size={28} />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  Let's grow your sponsorship pipeline.
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  I can analyze your campaign performance, partnership
                  pipeline and targets using your current database records.
                </p>

                <div className="mt-7 grid gap-3 text-left sm:grid-cols-2">
                  {suggestions.map((item) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.title}
                        onClick={() => sendMessage(item.question)}
                        disabled={loading}
                        className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50"
                      >
                        <Icon size={19} className="mb-3 text-violet-600" />
                        <p className="text-sm font-semibold text-slate-800">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Ask the Growth Analyst
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                    <Bot size={17} />
                  </div>
                )}

                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                    message.role === "user"
                      ? "bg-violet-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {message.content}
                </div>

                {message.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600">
                    <User size={17} />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <Bot size={17} />
                </div>
                <span className="flex items-center gap-2">
                  <Loader2 size={15} className="animate-spin" />
                  Reviewing your sponsorship data...
                </span>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </div>



            {recommendations.length > 0 && (
              <div className="border-t border-slate-100 bg-violet-50/50 p-4 md:p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Sparkles size={18} className="text-violet-600" />
                  <h3 className="font-bold text-slate-900">
                    Recommended Actions
                  </h3>
                  <span className="rounded-full bg-violet-100 px-2 py-1 text-xs text-violet-700">
                    {recommendations.length} suggestions
                  </span>
                </div>

                <div className="grid gap-3">
                  {recommendations.map((item, index) => (
                    <div
                      key={`${item.title}-${index}`}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-semibold text-slate-900">
                          {item.title}
                        </h4>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            item.priority === "high"
                              ? "bg-red-100 text-red-700"
                              : item.priority === "medium"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.priority.toUpperCase()} PRIORITY
                        </span>
                      </div>

                      <p className="text-sm leading-6 text-slate-600">
                        {item.description}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-slate-500">
                          Suggested deadline: {item.dueInDays} days
                        </span>

                        <button
                          onClick={() => createTask(item)}
                          disabled={creatingTask !== null}
                          className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {creatingTask === item.title
                            ? "Creating..."
                            : "Approve & Create Task"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-slate-100 p-4">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  sendMessage();
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask about your sponsorship growth strategy..."
                  rows={2}
                  className="min-h-[52px] flex-1 resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                />

                <button
                  type="submit"
                  disabled={loading || !question.trim()}
                  className="flex h-[52px] w-[52px] items-center justify-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send message"
                >
                  {loading ? (
                    <Loader2 size={19} className="animate-spin" />
                  ) : (
                    <Send size={19} />
                  )}
                </button>
              </form>

              <p className="mt-2 text-xs text-slate-400">
                AI suggestions are decision support. Review recommendations
                before taking action.
              </p>
            </div>
          </div>
      </div>
    </AppShell>
  );
}

