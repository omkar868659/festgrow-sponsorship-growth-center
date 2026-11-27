
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Pencil,
  X,
  Megaphone,
  Send,
  MessageCircle,
  CalendarDays,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import AppShell from "../components/AppShell";

type Campaign = {
  sponsor_campaign_id: string;
  campaign_name: string;
  channel: string;
  objective: string | null;
  audience: string | null;
  owner_name: string | null;
  planned_start_at: string | null;
  planned_end_at: string | null;
};

type CampaignStats = {
  interactions: number;
  brands: number;
  outreach: number;
  replies: number;
  meetings: number;
};

type CampaignForm = {
  campaign_name: string;
  channel: string;
  objective: string;
  audience: string;
  owner_name: string;
  planned_start_at: string;
  planned_end_at: string;
};

const emptyForm: CampaignForm = {
  campaign_name: "",
  channel: "email",
  objective: "",
  audience: "",
  owner_name: "",
  planned_start_at: "",
  planned_end_at: "",
};

const channels = [
  "email",
  "linkedin",
  "introduction",
  "web_inbound",
  "phone",
  "event",
  "other",
];

function getCampaignStatus(campaign: Campaign) {
  const now = new Date();

  if (
    campaign.planned_start_at &&
    new Date(campaign.planned_start_at) > now
  ) {
    return "Upcoming";
  }

  if (
    campaign.planned_end_at &&
    new Date(campaign.planned_end_at) < now
  ) {
    return "Ended";
  }

  return "Active";
}

function formatDate(value: string | null) {
  if (!value) return "Not set";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTimeInput(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 16);
}

function getStats(
  stats: Record<string, CampaignStats>,
  campaignId: string
) {
  return (
    stats[campaignId] ?? {
      interactions: 0,
      brands: 0,
      outreach: 0,
      replies: 0,
      meetings: 0,
    }
  );
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [stats, setStats] = useState<Record<string, CampaignStats>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<Campaign | null>(null);

  const [form, setForm] = useState<CampaignForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function loadCampaigns() {
    setLoading(true);
    setError("");

    try {
      const [campaignResult, interactionResult] = await Promise.all([
        supabase
          .from("sponsor_campaigns")
          .select(
            "sponsor_campaign_id, campaign_name, channel, objective, audience, owner_name, planned_start_at, planned_end_at"
          )
          .order("planned_start_at", { ascending: false }),

        supabase
          .from("sponsor_interactions")
          .select("sponsor_campaign_id, brand_id, event_type"),
      ]);

      if (campaignResult.error) throw campaignResult.error;
      if (interactionResult.error) throw interactionResult.error;

      const newStats: Record<string, CampaignStats> = {};

      for (const interaction of interactionResult.data ?? []) {
        const campaignId = interaction.sponsor_campaign_id;

        if (!campaignId) continue;

        if (!newStats[campaignId]) {
          newStats[campaignId] = {
            interactions: 0,
            brands: 0,
            outreach: 0,
            replies: 0,
            meetings: 0,
          };
        }

        const item = newStats[campaignId];

        item.interactions += 1;

        if (interaction.event_type === "outreach_sent") {
          item.outreach += 1;
        }

        if (interaction.event_type === "replied") {
          item.replies += 1;
        }

        if (interaction.event_type === "meeting_held") {
          item.meetings += 1;
        }
      }

      // Count distinct brands per campaign.
      const brandSets: Record<string, Set<string>> = {};

      for (const interaction of interactionResult.data ?? []) {
        const campaignId = interaction.sponsor_campaign_id;

        if (!campaignId || !interaction.brand_id) continue;

        if (!brandSets[campaignId]) {
          brandSets[campaignId] = new Set();
        }

        brandSets[campaignId].add(interaction.brand_id);
      }

      for (const campaignId of Object.keys(brandSets)) {
        if (newStats[campaignId]) {
          newStats[campaignId].brands = brandSets[campaignId].size;
        }
      }

      setCampaigns(campaignResult.data ?? []);
      setStats(newStats);
    } catch (err: unknown) {
      console.error("Campaign loading error:", err);

      const dbError = err as {
        message?: string;
        code?: string;
      };

      setError(
        `${dbError.message || "Could not load campaigns"}${
          dbError.code ? ` | Code: ${dbError.code}` : ""
        }`
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCampaigns();
  }, []);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((campaign) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        campaign.campaign_name.toLowerCase().includes(searchText) ||
        (campaign.owner_name ?? "").toLowerCase().includes(searchText) ||
        (campaign.objective ?? "").toLowerCase().includes(searchText);

      const matchesChannel =
        channelFilter === "all" || campaign.channel === channelFilter;

      const matchesStatus =
        statusFilter === "all" ||
        getCampaignStatus(campaign).toLowerCase() ===
          statusFilter.toLowerCase();

      return matchesSearch && matchesChannel && matchesStatus;
    });
  }, [campaigns, search, channelFilter, statusFilter]);

  const totalBrands = campaigns.reduce(
    (sum, campaign) =>
      sum + getStats(stats, campaign.sponsor_campaign_id).brands,
    0
  );

  const totalOutreach = campaigns.reduce(
    (sum, campaign) =>
      sum + getStats(stats, campaign.sponsor_campaign_id).outreach,
    0
  );

  const totalReplies = campaigns.reduce(
    (sum, campaign) =>
      sum + getStats(stats, campaign.sponsor_campaign_id).replies,
    0
  );

  const totalMeetings = campaigns.reduce(
    (sum, campaign) =>
      sum + getStats(stats, campaign.sponsor_campaign_id).meetings,
    0
  );

  function openCreateModal() {
    setEditingCampaign(null);
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(campaign: Campaign) {
    setEditingCampaign(campaign);

    setForm({
      campaign_name: campaign.campaign_name,
      channel: campaign.channel,
      objective: campaign.objective ?? "",
      audience: campaign.audience ?? "",
      owner_name: campaign.owner_name ?? "",
      planned_start_at: formatDateTimeInput(
        campaign.planned_start_at
      ),
      planned_end_at: formatDateTimeInput(campaign.planned_end_at),
    });

    setFormError("");
    setModalOpen(true);
  }

  function updateForm(field: keyof CampaignForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");

    if (!form.campaign_name.trim()) {
      setFormError("Campaign name is required.");
      return;
    }

    if (
      form.planned_start_at &&
      form.planned_end_at &&
      new Date(form.planned_end_at) < new Date(form.planned_start_at)
    ) {
      setFormError("End date cannot be earlier than start date.");
      return;
    }

    setSaving(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();

      if (!sessionData.session) {
        throw new Error("Please sign in before managing campaigns.");
      }

      const payload = {
        campaign_name: form.campaign_name.trim(),
        channel: form.channel,
        objective: form.objective.trim() || null,
        audience: form.audience.trim() || null,
        owner_name: form.owner_name.trim() || null,
        planned_start_at: form.planned_start_at
          ? new Date(form.planned_start_at).toISOString()
          : null,
        planned_end_at: form.planned_end_at
          ? new Date(form.planned_end_at).toISOString()
          : null,
      };

      if (editingCampaign) {
        const { error: updateError } = await supabase
          .from("sponsor_campaigns")
          .update(payload)
          .eq(
            "sponsor_campaign_id",
            editingCampaign.sponsor_campaign_id
          );

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("sponsor_campaigns")
          .insert({
            ...payload,
            sponsor_campaign_id: crypto.randomUUID(),
            created_at: new Date().toISOString(),
          });

        if (insertError) throw insertError;
      }

      setModalOpen(false);
      setForm(emptyForm);
      setEditingCampaign(null);

      await loadCampaigns();
    } catch (err: unknown) {
      console.error("Campaign save error:", err);

      setFormError(
        err instanceof Error
          ? err.message
          : "Could not save campaign."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
        title="Campaign Management"
        subtitle="College Fest Growth Workspace"
    >

      <main className="mx-auto w-full max-w-[1500px] space-y-6 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Campaign workspace
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Campaign Overview
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Manage sponsorship campaigns and track their recorded activity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadCampaigns}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={17} />
              Create Campaign
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-semibold">Campaign data could not load.</p>
            <p className="mt-1">{error}</p>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total campaigns"
            value={loading ? "—" : campaigns.length}
            icon={<Megaphone size={20} />}
          />

          <MetricCard
            title="Unique brands reached"
            value={loading ? "—" : totalBrands}
            icon={<Users size={20} />}
          />

          <MetricCard
            title="Outreach sent events"
            value={loading ? "—" : totalOutreach}
            icon={<Send size={20} />}
          />

          <MetricCard
            title="Meetings held events"
            value={loading ? "—" : totalMeetings}
            icon={<CalendarDays size={20} />}
          />
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <MetricCard
            title="Replies recorded"
            value={loading ? "—" : totalReplies}
            icon={<MessageCircle size={20} />}
          />

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Campaign performance note
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              Interaction totals count recorded events. A brand may appear
              in multiple campaigns, so unique brand counts are calculated
              separately for each campaign.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search campaigns..."
                className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none"
            >
              <option value="all">All channels</option>
              {channels.map((channel) => (
                <option key={channel} value={channel}>
                  {channel.replace("_", " ")}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="upcoming">Upcoming</option>
              <option value="ended">Ended</option>
            </select>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <h3 className="font-semibold">Campaign Directory</h3>
            <p className="mt-1 text-xs text-slate-500">
              Showing {filteredCampaigns.length} of {campaigns.length} campaigns
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Campaign</th>
                  <th className="px-5 py-4">Channel</th>
                  <th className="px-5 py-4">Brands</th>
                  <th className="px-5 py-4">Outreach</th>
                  <th className="px-5 py-4">Replies</th>
                  <th className="px-5 py-4">Meetings</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading campaigns...
                    </td>
                  </tr>
                ) : filteredCampaigns.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No campaigns match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredCampaigns.map((campaign) => {
                    const item = getStats(
                      stats,
                      campaign.sponsor_campaign_id
                    );

                    const status = getCampaignStatus(campaign);

                    return (
                      <tr
                        key={campaign.sponsor_campaign_id}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold">
                            {campaign.campaign_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {campaign.sponsor_campaign_id}
                          </p>
                        </td>

                        <td className="px-5 py-4 capitalize text-slate-600">
                          {campaign.channel.replace("_", " ")}
                        </td>

                        <td className="px-5 py-4 font-medium">
                          {item.brands}
                        </td>

                        <td className="px-5 py-4">{item.outreach}</td>
                        <td className="px-5 py-4">{item.replies}</td>
                        <td className="px-5 py-4">{item.meetings}</td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              status === "Active"
                                ? "bg-green-100 text-green-700"
                                : status === "Upcoming"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {status}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <button
                            onClick={() => openEditModal(campaign)}
                            className="flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          {filteredCampaigns.map((campaign) => {
            const item = getStats(stats, campaign.sponsor_campaign_id);

            return (
              <div
                key={campaign.sponsor_campaign_id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {campaign.campaign_name}
                    </h3>
                    <p className="mt-1 text-xs capitalize text-slate-500">
                      {campaign.channel.replace("_", " ")} ·{" "}
                      {campaign.owner_name || "No owner assigned"}
                    </p>
                  </div>

                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                    {getCampaignStatus(campaign)}
                  </span>
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {campaign.objective || "No objective recorded."}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <SmallStat label="Brands contacted" value={item.brands} />
                  <SmallStat label="Interaction events" value={item.interactions} />
                  <SmallStat label="Replies" value={item.replies} />
                  <SmallStat label="Meetings held" value={item.meetings} />
                </div>

                <div className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  {formatDate(campaign.planned_start_at)} –{" "}
                  {formatDate(campaign.planned_end_at)}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                  Campaign management
                </p>
                <h2 className="mt-2 text-xl font-bold">
                  {editingCampaign ? "Edit campaign" : "Create campaign"}
                </h2>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-600">
                  Campaign name *
                </label>
                <input
                  required
                  value={form.campaign_name}
                  onChange={(e) =>
                    updateForm("campaign_name", e.target.value)
                  }
                  placeholder="e.g. Campus Brand Outreach"
                  className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-600">
                  Channel *
                </label>
                <select
                  value={form.channel}
                  onChange={(e) => updateForm("channel", e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none"
                >
                  {channels.map((channel) => (
                    <option key={channel} value={channel}>
                      {channel.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-600">
                  Objective
                </label>
                <textarea
                  value={form.objective}
                  onChange={(e) => updateForm("objective", e.target.value)}
                  rows={2}
                  placeholder="What should this campaign achieve?"
                  className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-600">
                  Target audience
                </label>
                <textarea
                  value={form.audience}
                  onChange={(e) => updateForm("audience", e.target.value)}
                  rows={2}
                  placeholder="Which brands or decision makers are targeted?"
                  className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-600">
                  Campaign owner
                </label>
                <input
                  value={form.owner_name}
                  onChange={(e) => updateForm("owner_name", e.target.value)}
                  placeholder="Enter campaign owner"
                  className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-slate-600">
                    Planned start
                  </label>
                  <input
                    type="datetime-local"
                    value={form.planned_start_at}
                    onChange={(e) =>
                      updateForm("planned_start_at", e.target.value)
                    }
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600">
                    Planned end
                  </label>
                  <input
                    type="datetime-local"
                    value={form.planned_end_at}
                    onChange={(e) =>
                      updateForm("planned_end_at", e.target.value)
                    }
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingCampaign
                    ? "Save changes"
                    : "Create campaign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function MetricCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#dde4ec] bg-white p-5 shadow-[0_1px_2px_rgba(23,32,51,0.03)]">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <span className="text-blue-600">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-bold">{value}</p>
    </div>
  );
}

function SmallStat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold">{value}</p>
    </div>
  );
}
