
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  RefreshCw,
  X,
  Pencil,
  History,
  TrendingUp,
  Handshake,
  IndianRupee,
  Target,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import AppShell from "../components/AppShell";

type Opportunity = {
  opportunity_id: string;
  opportunity_name: string;
  brand_name: string;
  brand_id: string;
  primary_contact_name: string | null;
  primary_contact_id: string | null;
  originating_campaign_name: string | null;
  sponsor_campaign_id: string | null;
  support_type: string;
  created_at: string;
};

type HistoryRecord = {
  history_id: string;
  opportunity_id: string;
  brand_id: string;
  opportunity_name: string;
  brand_name: string;
  stage: string;
  proposed_value_inr: number | null;
  confirmed_value_inr: number | null;
  owner_name: string | null;
  effective_at: string;
};

type Brand = {
  brand_id: string;
  brand_name: string;
};

type Contact = {
  contact_id: string;
  brand_id: string;
  contact_name: string;
};

type Campaign = {
  sponsor_campaign_id: string;
  campaign_name: string;
};

const STAGES = [
  "prospecting",
  "contacted",
  "proposal_sent",
  "negotiating",
  "partner_confirmed",
  "lost",
  "withdrawn",
];

const formatINR = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const stageLabel = (stage: string) =>
  stage.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

const stageColor = (stage: string) => {
  switch (stage) {
    case "partner_confirmed":
      return "bg-green-100 text-green-700";
    case "negotiating":
      return "bg-blue-100 text-blue-700";
    case "proposal_sent":
      return "bg-purple-100 text-purple-700";
    case "contacted":
      return "bg-amber-100 text-amber-700";
    case "lost":
    case "withdrawn":
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

export default function OpportunitiesPage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<Opportunity | null>(null);
  const [historyOpportunity, setHistoryOpportunity] =
    useState<Opportunity | null>(null);

  const [form, setForm] = useState({
    opportunity_name: "",
    brand_id: "",
    primary_contact_id: "",
    sponsor_campaign_id: "",
    support_type: "cash",
    stage: "prospecting",
    proposed_value_inr: "0",
    confirmed_value_inr: "0",
    owner_name: "",
  });

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        opportunityResult,
        historyResult,
        brandResult,
        contactResult,
        campaignResult,
      ] = await Promise.all([
        supabase
          .from("partner_opportunities")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase
          .from("opportunity_history")
          .select("*")
          .order("effective_at", { ascending: false }),

        supabase
          .from("brands")
          .select("brand_id, brand_name")
          .order("brand_name"),

        supabase
          .from("sponsor_contacts")
          .select("contact_id, brand_id, contact_name")
          .order("contact_name"),

        supabase
          .from("sponsor_campaigns")
          .select("sponsor_campaign_id, campaign_name")
          .order("campaign_name"),
      ]);

      if (opportunityResult.error) throw opportunityResult.error;
      if (historyResult.error) throw historyResult.error;
      if (brandResult.error) throw brandResult.error;
      if (contactResult.error) throw contactResult.error;
      if (campaignResult.error) throw campaignResult.error;

      setOpportunities(opportunityResult.data || []);
      setHistory(historyResult.data || []);
      setBrands(brandResult.data || []);
      setContacts(contactResult.data || []);
      setCampaigns(campaignResult.data || []);
    } catch (err: any) {
      setError(err.message || "Could not load opportunity data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Keep the latest history record for each opportunity.
  const latestHistory = useMemo(() => {
    const map = new Map<string, HistoryRecord>();

    [...history]
      .sort(
        (a, b) =>
          new Date(b.effective_at).getTime() -
          new Date(a.effective_at).getTime()
      )
      .forEach((record) => {
        if (!map.has(record.opportunity_id)) {
          map.set(record.opportunity_id, record);
        }
      });

    return map;
  }, [history]);

  const rows = useMemo(() => {
    return opportunities.map((opportunity) => ({
      ...opportunity,
      latest: latestHistory.get(opportunity.opportunity_id) || null,
    }));
  }, [opportunities, latestHistory]);

  const filteredRows = rows.filter((row) => {
    const matchesSearch =
      row.opportunity_name.toLowerCase().includes(search.toLowerCase()) ||
      row.brand_name.toLowerCase().includes(search.toLowerCase()) ||
      (row.latest?.owner_name || "")
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesStage =
      stageFilter === "all" || row.latest?.stage === stageFilter;

    return matchesSearch && matchesStage;
  });

  const confirmed = rows.filter(
    (row) => row.latest?.stage === "partner_confirmed"
  );

  const openRows = rows.filter(
    (row) =>
      row.latest &&
      !["partner_confirmed", "lost", "withdrawn"].includes(
        row.latest.stage
      )
  );

  const proposedPipeline = openRows.reduce(
    (sum, row) => sum + Number(row.latest?.proposed_value_inr || 0),
    0
  );

  const confirmedValue = confirmed.reduce(
    (sum, row) => sum + Number(row.latest?.confirmed_value_inr || 0),
    0
  );

  const confirmedTarget = 28;
  const targetProgress = Math.min(
    (confirmed.length / confirmedTarget) * 100,
    100
  );

  const resetForm = () => {
    setForm({
      opportunity_name: "",
      brand_id: "",
      primary_contact_id: "",
      sponsor_campaign_id: "",
      support_type: "cash",
      stage: "prospecting",
      proposed_value_inr: "0",
      confirmed_value_inr: "0",
      owner_name: "",
    });
  };

  const openCreateForm = () => {
    setSelectedOpportunity(null);
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (opportunity: Opportunity) => {
    const latest = latestHistory.get(opportunity.opportunity_id);

    setSelectedOpportunity(opportunity);
    setForm({
      opportunity_name: opportunity.opportunity_name,
      brand_id: opportunity.brand_id,
      primary_contact_id: opportunity.primary_contact_id || "",
      sponsor_campaign_id: opportunity.sponsor_campaign_id || "",
      support_type: opportunity.support_type || "cash",
      stage: latest?.stage || "prospecting",
      proposed_value_inr: String(latest?.proposed_value_inr ?? 0),
      confirmed_value_inr: String(latest?.confirmed_value_inr ?? 0),
      owner_name: latest?.owner_name || "",
    });
    setShowForm(true);
  };

  const saveOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const brand = brands.find((b) => b.brand_id === form.brand_id);
      if (!brand) throw new Error("Please select a sponsor brand.");

      const contact = contacts.find(
        (c) => c.contact_id === form.primary_contact_id
      );

      const campaign = campaigns.find(
        (c) => c.sponsor_campaign_id === form.sponsor_campaign_id
      );

      const proposedValue = Number(form.proposed_value_inr);
      const confirmedValue = Number(form.confirmed_value_inr);

      if (
        !Number.isFinite(proposedValue) ||
        !Number.isFinite(confirmedValue) ||
        proposedValue < 0 ||
        confirmedValue < 0
      ) {
        throw new Error("Please enter valid, non-negative values.");
      }

      if (
        form.stage === "partner_confirmed" &&
        confirmedValue <= 0
      ) {
        throw new Error(
          "Enter a confirmed partnership value before confirming this opportunity."
        );
      }

      const opportunityId =
        selectedOpportunity?.opportunity_id || crypto.randomUUID();

      const opportunityPayload = {
        opportunity_name: form.opportunity_name.trim(),
        brand_name: brand.brand_name,
        brand_id: brand.brand_id,
        primary_contact_name: contact?.contact_name || null,
        primary_contact_id: contact?.contact_id || null,
        originating_campaign_name: campaign?.campaign_name || null,
        sponsor_campaign_id: campaign?.sponsor_campaign_id || null,
        support_type: form.support_type,
      };

      if (!opportunityPayload.opportunity_name) {
        throw new Error("Please enter an opportunity name.");
      }

      if (selectedOpportunity) {
        const { error: updateError } = await supabase
          .from("partner_opportunities")
          .update(opportunityPayload)
          .eq("opportunity_id", opportunityId);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("partner_opportunities")
          .insert({
            ...opportunityPayload,
            opportunity_id: opportunityId,
            created_at: new Date().toISOString(),
          });

        if (insertError) throw insertError;
      }

      const previous = selectedOpportunity
        ? latestHistory.get(opportunityId)
        : null;

      const historyChanged =
        !previous ||
        previous.stage !== form.stage ||
        Number(previous.proposed_value_inr || 0) !== proposedValue ||
        Number(previous.confirmed_value_inr || 0) !== confirmedValue ||
        (previous.owner_name || "") !== form.owner_name.trim();

      if (historyChanged) {
        const { error: historyError } = await supabase
          .from("opportunity_history")
          .insert({
            history_id: crypto.randomUUID(),
            opportunity_id: opportunityId,
            brand_id: brand.brand_id,
            opportunity_name: opportunityPayload.opportunity_name,
            brand_name: brand.brand_name,
            stage: form.stage,
            proposed_value_inr: proposedValue,
            confirmed_value_inr: confirmedValue,
            owner_name: form.owner_name.trim() || null,
            effective_at: new Date().toISOString(),
          });

        if (historyError) {
          throw new Error(
            "Opportunity details were saved, but the history update failed: " +
              historyError.message
          );
        }
      }

      setShowForm(false);
      setSelectedOpportunity(null);
      resetForm();
      await loadData();
    } catch (err: any) {
      setError(err.message || "Could not save opportunity.");
    } finally {
      setSaving(false);
    }
  };

  const selectedBrandContacts = contacts.filter(
    (contact) => contact.brand_id === form.brand_id
  );

  const opportunityHistory = historyOpportunity
    ? history
        .filter(
          (item) =>
            item.opportunity_id ===
            historyOpportunity.opportunity_id
        )
        .sort(
          (a, b) =>
            new Date(b.effective_at).getTime() -
            new Date(a.effective_at).getTime()
        )
    : [];

  return (
    <AppShell
      title="Opportunity Management"
      subtitle="Manage sponsor deals, pipeline stages and partnership value."
    >
      <div className="mx-auto w-full max-w-[1500px] space-y-6 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Pipeline workspace
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Opportunities
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Manage sponsor deals, pipeline stages and partnership value.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="flex h-10 items-center gap-2 rounded-xl border border-[#dfe5ec] bg-white px-3.5 text-xs font-semibold text-[#596579] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:border-[#ccd5df] hover:text-[#172033] disabled:opacity-60"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              onClick={openCreateForm}
              className="flex h-10 items-center gap-2 rounded-xl bg-[#172033] px-4 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(23,32,51,0.12)] hover:bg-[#263248]"
            >
              <Plus size={16} />
              New Opportunity
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Summary cards */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={<Handshake size={20} />}
            label="Total Opportunities"
            value={rows.length.toString()}
            color="purple"
          />
          <SummaryCard
            icon={<Target size={20} />}
            label="Confirmed Partnerships"
            value={`${confirmed.length} / ${confirmedTarget}`}
            color="green"
          />
          <SummaryCard
            icon={<TrendingUp size={20} />}
            label="Open Proposed Pipeline"
            value={formatINR(proposedPipeline)}
            color="blue"
          />
          <SummaryCard
            icon={<IndianRupee size={20} />}
            label="Confirmed Partnership Value"
            value={formatINR(confirmedValue)}
            color="amber"
          />
        </div>

        {/* Target progress */}
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-gray-900">
                Partnership target progress
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Confirmed partnerships against the target of 28
              </p>
            </div>
            <span className="text-lg font-bold text-purple-700">
              {targetProgress.toFixed(1)}%
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-purple-600 transition-all"
              style={{ width: `${targetProgress}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-gray-500">
            {Math.max(confirmedTarget - confirmed.length, 0)} more
            confirmed partnerships needed to reach the target.
          </p>
        </div>

        {/* Stage summary */}
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-gray-900">
            Pipeline by stage
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {STAGES.map((stage) => {
              const count = rows.filter(
                (row) => row.latest?.stage === stage
              ).length;

              return (
                <button
                  key={stage}
                  onClick={() =>
                    setStageFilter(
                      stageFilter === stage ? "all" : stage
                    )
                  }
                  className={`rounded-lg border p-3 text-left transition hover:border-purple-300 ${
                    stageFilter === stage
                      ? "border-purple-500 bg-purple-50"
                      : "border-gray-100 bg-gray-50"
                  }`}
                >
                  <p className="text-2xl font-bold text-gray-900">
                    {count}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {stageLabel(stage)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Opportunity table */}
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-900">
                All Opportunities
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {filteredRows.length} opportunities shown
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search brand, deal or owner..."
                  className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:border-purple-500 sm:w-64"
                />
              </div>

              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm outline-none focus:border-purple-500"
              >
                <option value="all">All stages</option>
                {STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stageLabel(stage)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-gray-500">
              Loading opportunities...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No opportunities found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Opportunity</th>
                    <th className="px-5 py-3">Brand</th>
                    <th className="px-5 py-3">Stage</th>
                    <th className="px-5 py-3">Proposed value</th>
                    <th className="px-5 py-3">Confirmed value</th>
                    <th className="px-5 py-3">Owner</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.opportunity_id}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900">
                          {row.opportunity_name}
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                          {row.opportunity_id}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-gray-700">
                        {row.brand_name}
                      </td>
                      <td className="px-5 py-4">
                        {row.latest ? (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${stageColor(
                              row.latest.stage
                            )}`}
                          >
                            {stageLabel(row.latest.stage)}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">
                            No history
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 font-medium text-gray-700">
                        {formatINR(
                          Number(row.latest?.proposed_value_inr || 0)
                        )}
                      </td>
                      <td className="px-5 py-4 font-medium text-green-700">
                        {formatINR(
                          Number(row.latest?.confirmed_value_inr || 0)
                        )}
                      </td>
                      <td className="px-5 py-4 text-gray-600">
                        {row.latest?.owner_name || "Unassigned"}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => openEditForm(row)}
                            className="text-purple-600 hover:text-purple-800"
                            title="Edit opportunity"
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            onClick={() => setHistoryOpportunity(row)}
                            className="text-gray-500 hover:text-gray-800"
                            title="View history"
                          >
                            <History size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs text-gray-400">
          Values represent proposed and confirmed partnership commitments,
          not payments collected. Pipeline totals use the latest recorded
          opportunity stage and value.
        </p>
      </div>

      {/* Create / Edit modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {selectedOpportunity
                    ? "Edit Opportunity"
                    : "Create Opportunity"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Update partnership details and pipeline stage.
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveOpportunity} className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Opportunity name *
                </label>
                <input
                  required
                  value={form.opportunity_name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      opportunity_name: e.target.value,
                    })
                  }
                  placeholder="e.g. Brand festival partnership"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Sponsor brand *
                  </label>
                  <select
                    required
                    value={form.brand_id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        brand_id: e.target.value,
                        primary_contact_id: "",
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="">Select brand</option>
                    {brands.map((brand) => (
                      <option
                        key={brand.brand_id}
                        value={brand.brand_id}
                      >
                        {brand.brand_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Primary contact
                  </label>
                  <select
                    value={form.primary_contact_id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        primary_contact_id: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="">No contact selected</option>
                    {selectedBrandContacts.map((contact) => (
                      <option
                        key={contact.contact_id}
                        value={contact.contact_id}
                      >
                        {contact.contact_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Originating campaign
                  </label>
                  <select
                    value={form.sponsor_campaign_id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        sponsor_campaign_id: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="">No campaign selected</option>
                    {campaigns.map((campaign) => (
                      <option
                        key={campaign.sponsor_campaign_id}
                        value={campaign.sponsor_campaign_id}
                      >
                        {campaign.campaign_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Support type
                  </label>
                  <select
                    value={form.support_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        support_type: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="cash">Cash</option>
                    <option value="in_kind">In-kind</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Pipeline stage *
                  </label>
                  <select
                    required
                    value={form.stage}
                    onChange={(e) =>
                      setForm({ ...form, stage: e.target.value })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {stageLabel(stage)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Opportunity owner
                  </label>
                  <input
                    value={form.owner_name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        owner_name: e.target.value,
                      })
                    }
                    placeholder="e.g. Riya Kapoor"
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Proposed value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.proposed_value_inr}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        proposed_value_inr: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Confirmed value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.confirmed_value_inr}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        confirmed_value_inr: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {form.stage === "partner_confirmed" && (
                <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                  A confirmed opportunity must have a confirmed partnership
                  value greater than zero.
                </p>
              )}

              <div className="flex justify-end gap-3 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : selectedOpportunity
                    ? "Save Changes"
                    : "Create Opportunity"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History modal */}
      {historyOpportunity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-6 max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">
              <div>
                <h2 className="font-bold text-gray-900">
                  Opportunity History
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {historyOpportunity.opportunity_name}
                </p>
              </div>
              <button
                onClick={() => setHistoryOpportunity(null)}
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {opportunityHistory.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No history records found.
                </p>
              ) : (
                opportunityHistory.map((item) => (
                  <div
                    key={item.history_id}
                    className="relative border-l-2 border-purple-200 pb-2 pl-4"
                  >
                    <div
                      className={`mb-2 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${stageColor(
                        item.stage
                      )}`}
                    >
                      {stageLabel(item.stage)}
                    </div>
                    <p className="text-sm font-semibold text-gray-800">
                      Proposed: {formatINR(
                        Number(item.proposed_value_inr || 0)
                      )}
                    </p>
                    <p className="mt-1 text-sm text-green-700">
                      Confirmed: {formatINR(
                        Number(item.confirmed_value_inr || 0)
                      )}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">
                      Owner: {item.owner_name || "Unassigned"}
                    </p>
                    <p className="mt-2 text-xs text-gray-400">
                      {new Date(item.effective_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  const colors: Record<string, string> = {
    purple: "bg-purple-50 text-purple-600",
    green: "bg-green-50 text-green-600",
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-[#dde4ec] bg-white p-5 shadow-[0_1px_2px_rgba(23,32,51,0.03)]">
      <div
        className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${colors[color]}`}
      >
        {icon}
      </div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 break-words text-2xl font-bold text-gray-900">
        {value}
      </p>
    </div>
  );
}
