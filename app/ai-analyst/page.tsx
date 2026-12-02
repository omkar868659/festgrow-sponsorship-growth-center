
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Send,
  Sparkles,
  User,
  Loader2,
  TrendingUp,
  Target,
  MessageSquare,
  CalendarCheck,
  Plus,
  Clock,
  Trash2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import AppShell from "../components/AppShell";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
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

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [historyLoading, setHistoryLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingConversation, setDeletingConversation] = useState<string | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const messageEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading, recommendations]);

  // Load the signed-in user's conversation list.
  async function refreshConversations() {
    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError) throw userError;

    if (!userData.user) {
      throw new Error("Conversation history requires a signed-in account.");
    }

    const { data, error } = await supabase
      .from("ai_conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", userData.user.id)
      .order("updated_at", { ascending: false });

    if (error) throw error;

    setConversations((data ?? []) as Conversation[]);
  }

  // Load messages from a selected conversation.
  async function loadConversation(conversationId: string) {
    if (loading) return;

    setError("");
    setRecommendations([]);
    setQuestion("");

    const { data, error } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (error) {
      setError("Could not load conversation: " + error.message);
      return;
    }

    setActiveConversationId(conversationId);

    setMessages(
      (data ?? []).map((item) => ({
        role: item.role as "user" | "assistant",
        content: item.content,
      }))
    );
  }

  // Restore the latest conversation when the page opens.
  useEffect(() => {
    let cancelled = false;

    async function initializeHistory() {
      setHistoryLoading(true);

      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (userError) throw userError;

        if (!userData.user) return;

        const { data, error } = await supabase
          .from("ai_conversations")
          .select("id, title, created_at, updated_at")
          .eq("user_id", userData.user.id)
          .order("updated_at", { ascending: false });

        if (error) throw error;
        if (cancelled) return;

        const savedConversations = (data ?? []) as Conversation[];

        setConversations(savedConversations);

        if (savedConversations.length > 0) {
          const latestConversation = savedConversations[0];

          const { data: savedMessages, error: messagesError } =
            await supabase
              .from("ai_messages")
              .select("role, content")
              .eq("conversation_id", latestConversation.id)
              .order("created_at", { ascending: true });

          if (messagesError) throw messagesError;
          if (cancelled) return;

          setActiveConversationId(latestConversation.id);

          setMessages(
            (savedMessages ?? []).map((item) => ({
              role: item.role as "user" | "assistant",
              content: item.content,
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load conversation history."
          );
        }
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }

    initializeHistory();

    return () => {
      cancelled = true;
    };
  }, []);

  // Create a new conversation when the user sends the first message.
  async function createConversation(firstMessage: string) {
    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError) throw userError;

    if (!userData.user) {
      throw new Error("Conversation history requires a signed-in account.");
    }

    const title =
      firstMessage.length > 55
        ? firstMessage.slice(0, 55).trim() + "..."
        : firstMessage;

    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({
        user_id: userData.user.id,
        title: title || "New conversation",
      })
      .select("id, title, created_at, updated_at")
      .single();

    if (error) throw error;

    const newConversation = data as Conversation;

    setActiveConversationId(newConversation.id);
    setConversations((previous) => [
      newConversation,
      ...previous.filter((item) => item.id !== newConversation.id),
    ]);

    return newConversation.id;
  }

  // Save an individual message.
  async function saveMessage(
    conversationId: string,
    role: "user" | "assistant",
    content: string
  ) {
    const { error } = await supabase.from("ai_messages").insert({
      conversation_id: conversationId,
      role,
      content,
    });

    if (error) throw error;

    const { error: updateError } = await supabase
      .from("ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);

    if (updateError) throw updateError;
  }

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

      qualificationBreakdown,
      opportunityStageBreakdown,
      campaignPerformance,

      opportunities: opportunities.map((item) => ({
        opportunity_id: item.opportunity_id,
        opportunity_name: item.opportunity_name,
        brand_name: item.brand_name,
        support_type: item.support_type,
      })),

      opportunityHistoryRecords: history,
      latestOpportunityHistory: Array.from(latestHistory.values()),

      totalOpportunities: opportunities.length,
      totalOpportunityHistoryRecords: history.length,
      opportunitiesWithLatestHistory: latestHistory.size,

      uniqueOpportunityBrands: new Set(
        opportunities
          .map((item) => item.brand_name?.trim().toLowerCase())
          .filter(Boolean)
      ).size,
    };
  }

  async function sendMessage(text?: string) {
    const userQuestion = (text ?? question).trim();

    if (!userQuestion || loading || historyLoading) return;

    setError("");
    setQuestion("");
    setLoading(true);
    setSaving(true);

    const userMessage: Message = {
      role: "user",
      content: userQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);

    let conversationId = activeConversationId;

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      if (userData.user) {
        if (!conversationId) {
          conversationId = await createConversation(userQuestion);
        }

        await saveMessage(conversationId, "user", userQuestion);
      } else {
        conversationId = null;
      }

      setSaving(false);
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

      const assistantMessage: Message = {
        role: "assistant",
        content: result.answer,
      };

      if (conversationId) {
        await saveMessage(conversationId, "assistant", result.answer);
      }

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);

      setRecommendations(result.recommendations ?? []);

      if (conversationId) await refreshConversations();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong.";

      setError(message);
    } finally {
      setLoading(false);
      setSaving(false);
    }
  }

  // Start a separate chat without deleting previous conversations.
  function resetChat() {
    if (loading) return;

    setActiveConversationId(null);
    setMessages([]);
    setRecommendations([]);
    setError("");
    setQuestion("");
  }

  // Delete one conversation. Its messages are removed by the database cascade.
  async function deleteConversation(conversationId: string) {
    if (loading || deletingConversation || deletingAll) return;

    const approved = window.confirm(
      "Permanently delete this conversation and all its messages?"
    );
    if (!approved) return;

    setDeletingConversation(conversationId);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("ai_conversations")
        .delete()
        .eq("id", conversationId);

      if (deleteError) throw deleteError;

      setConversations((previous) =>
        previous.filter((item) => item.id !== conversationId)
      );

      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setMessages([]);
        setRecommendations([]);
        setQuestion("");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not delete conversation: ${err.message}`
          : "Could not delete conversation."
      );
    } finally {
      setDeletingConversation(null);
    }
  }

  // Delete all conversations owned by the currently signed-in user.
  async function deleteAllConversations() {
    if (loading || deletingConversation || deletingAll || conversations.length === 0) {
      return;
    }

    const approved = window.confirm(
      `Permanently delete all ${conversations.length} conversations and their messages? This cannot be undone.`
    );
    if (!approved) return;

    setDeletingAll(true);
    setError("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) {
        throw new Error("Conversation history requires a signed-in account.");
      }

      const { error: deleteError } = await supabase
        .from("ai_conversations")
        .delete()
        .eq("user_id", userData.user.id);

      if (deleteError) throw deleteError;

      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
      setRecommendations([]);
      setQuestion("");
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not delete chat history: ${err.message}`
          : "Could not delete chat history."
      );
    } finally {
      setDeletingAll(false);
    }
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
        throw new Error("This public app is read-only.");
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

      alert(
        "Task created successfully! You can find it in Task Management."
      );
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
      subtitle="Use live sponsorship data to investigate performance and decide what to do next."
    >
      <div className="mx-auto w-full max-w-[1500px] space-y-5 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Strategy workspace
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Growth conversation
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Ask a question, review the evidence, and turn useful advice into a task.
            </p>
          </div>

          <button
            onClick={resetChat}
            disabled={loading || historyLoading}
            className="flex h-10 items-center justify-center gap-2 rounded-xl border border-[#dfe5ec] bg-white px-3.5 text-xs font-semibold text-[#596579] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:border-[#ccd5df] hover:text-[#172033] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus size={14} />
            New chat
          </button>
        </section>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid items-stretch gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="flex min-h-[300px] flex-col rounded-2xl border border-[#dde3ea] bg-white lg:h-[calc(100vh-210px)] lg:min-h-[620px] lg:max-h-[820px]">
            <div className="flex items-center justify-between border-b border-[#edf0f3] px-4 py-4">
              <div>
                <p className="text-sm font-semibold text-[#172033]">Chat history</p>
                <p className="mt-0.5 text-xs text-[#98a2b3]">
                  {conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}
                </p>
              </div>
              {conversations.length > 0 && (
                <button
                  onClick={deleteAllConversations}
                  disabled={loading || deletingConversation !== null || deletingAll}
                  title="Delete all conversations"
                  aria-label="Delete all conversations"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#98a2b3] hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                >
                  {deletingAll ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                </button>
              )}
            </div>

            <div className="p-3">
              <button
                onClick={resetChat}
                disabled={loading || historyLoading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#dfe5ec] bg-[#fbfcfd] text-sm font-semibold text-[#596579] hover:border-[#ccd5df] hover:bg-white disabled:opacity-50"
              >
                <Plus size={15} />
                Start new conversation
              </button>
            </div>

            {historyLoading ? (
              <div className="flex items-center gap-2 px-4 py-3 text-sm text-[#98a2b3]">
                <Loader2 size={15} className="animate-spin" />
                Loading history...
              </div>
            ) : conversations.length === 0 ? (
              <div className="mx-3 mt-1 rounded-xl border border-dashed border-[#dde3ea] px-4 py-6 text-center">
                <MessageSquare size={18} className="mx-auto text-[#a1aaba]" />
                <p className="mt-2 text-xs leading-5 text-[#98a2b3]">
                  Your saved conversations will appear here.
                </p>
              </div>
            ) : (
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3">
                {conversations.map((conversation) => (
                  <div
                    key={conversation.id}
                    className={`group flex items-stretch rounded-xl border transition ${
                      activeConversationId === conversation.id
                        ? "border-[#cbd6e5] bg-[#f1f5f9]"
                        : "border-transparent hover:border-[#e2e7ed] hover:bg-[#f8fafb]"
                    }`}
                  >
                    <button
                      onClick={() => loadConversation(conversation.id)}
                      disabled={loading || deletingConversation !== null || deletingAll}
                      className="min-w-0 flex-1 px-3 py-3 text-left disabled:opacity-50"
                    >
                      <p className="line-clamp-2 text-[13px] font-semibold leading-5 text-[#596579]">
                        {conversation.title}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#98a2b3]">
                        <Clock size={11} />
                        {new Date(conversation.updated_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </div>
                    </button>

                    <button
                      onClick={() => deleteConversation(conversation.id)}
                      disabled={loading || deletingConversation !== null || deletingAll}
                      title="Delete conversation"
                      aria-label={`Delete ${conversation.title}`}
                      className="mr-2 flex h-8 w-8 shrink-0 self-center items-center justify-center rounded-lg text-[#a1aaba] opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 disabled:opacity-40"
                    >
                      {deletingConversation === conversation.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>

          <section className="flex h-[650px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#dde3ea] bg-white shadow-[0_8px_24px_rgba(23,32,51,0.05)] lg:h-[calc(100vh-210px)] lg:min-h-[620px] lg:max-h-[820px]">
            <div className="flex items-center gap-3 border-b border-[#edf0f3] px-4 py-3.5 md:px-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef3f8] text-[#3569a8]">
                <Bot size={19} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#172033]">FESTGROW Growth Analyst</p>
                <p className="text-xs text-[#98a2b3]">Gemini + live workspace data</p>
              </div>
              <span className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Ready
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6">
              {messages.length === 0 && !historyLoading && (
                <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center py-3 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#dde3ea] bg-[#f8fafb] text-[#3569a8]">
                    <Sparkles size={23} />
                  </div>
                  <h2 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-[#172033]">
                    What should we improve next?
                  </h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#737f91]">
                    Explore campaign performance, partnership pipeline, or your team&apos;s next priorities.
                  </p>

                  <div className="mt-6 grid gap-2.5 text-left sm:grid-cols-2">
                    {suggestions.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.title}
                          onClick={() => sendMessage(item.question)}
                          disabled={loading || historyLoading}
                          className="group flex items-start gap-3 rounded-xl border border-[#e2e7ed] px-4 py-3.5 text-left transition hover:border-[#bac8d8] hover:bg-[#f8fafb] disabled:opacity-50"
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef3f8] text-[#3569a8]">
                            <Icon size={16} />
                          </div>
                          <p className="text-[13px] font-semibold leading-5 text-[#596579] group-hover:text-[#172033]">
                            {item.title}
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
                  className={`mb-5 flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {message.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef3f8] text-[#3569a8]">
                      <Bot size={16} />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[13px] leading-6 ${
                      message.role === "user"
                        ? "rounded-br-md bg-[#172033] text-white"
                        : "rounded-tl-md border border-[#e2e7ed] bg-[#f8fafb] text-[#596579]"
                    }`}
                  >
                    {message.content}
                  </div>

                  {message.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#edf0f3] text-[#596579]">
                      <User size={16} />
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-3 text-sm text-[#737f91]">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eef3f8] text-[#3569a8]">
                    <Bot size={16} />
                  </div>
                  <span className="flex items-center gap-2">
                    <Loader2 size={15} className="animate-spin" />
                    Reviewing your sponsorship data...
                  </span>
                </div>
              )}

              {saving && (
                <p className="text-right text-[11px] text-[#98a2b3]">Saving conversation...</p>
              )}

              <div ref={messageEndRef} />
            </div>

            {recommendations.length > 0 && (
              <div className="max-h-[270px] overflow-y-auto border-t border-[#edf0f3] bg-[#f8fafb] px-4 py-4 md:px-5">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles size={16} className="text-[#3569a8]" />
                  <h3 className="text-sm font-semibold text-[#172033]">Recommended actions</h3>
                  <span className="rounded-full bg-[#edf3f8] px-2 py-0.5 text-[11px] font-semibold text-[#596579]">
                    {recommendations.length}
                  </span>
                </div>

                <div className="grid gap-2.5 xl:grid-cols-2">
                  {recommendations.map((item, index) => (
                    <div
                      key={`${item.title}-${index}`}
                      className="rounded-xl border border-[#e2e7ed] bg-white p-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="text-[13px] font-semibold leading-5 text-[#172033]">{item.title}</h4>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.priority === "high"
                              ? "bg-red-50 text-red-700"
                              : item.priority === "medium"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.priority}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-[#737f91]">{item.description}</p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#98a2b3]">Due in {item.dueInDays} days</span>
                        <button
                          onClick={() => createTask(item)}
                          disabled={creatingTask !== null}
                          className="rounded-lg bg-[#172033] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#263249] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {creatingTask === item.title ? "Creating..." : "Create task"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-[#edf0f3] bg-white px-4 py-3.5 md:px-5">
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
                  placeholder="Ask about sponsorship growth..."
                  rows={2}
                  disabled={historyLoading || loading}
                  className="min-h-[52px] flex-1 resize-none rounded-xl border border-[#dfe5ec] bg-[#fbfcfd] px-4 py-3 text-sm text-[#172033] outline-none focus:border-[#9fb0c5] focus:bg-white focus:ring-2 focus:ring-[#edf2f7] disabled:bg-[#f4f6f8]"
                />
                <button
                  type="submit"
                  disabled={loading || historyLoading || !question.trim()}
                  className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-[#172033] text-white transition hover:bg-[#263249] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send message"
                >
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </form>
              <p className="mt-2 text-[11px] text-[#98a2b3]">
                Review recommendations before taking action.
              </p>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
