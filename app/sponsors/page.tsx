
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  Building2,
  Users,
  X,
  RefreshCw,
  ExternalLink,
  Pencil,
  Save,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import AppShell from "@/app/components/AppShell";


type Brand = {
  brand_id: string;
  brand_name: string;
  industry: string | null;
  owner_name: string | null;
  created_at: string | null;
  qualification_status: string;
};

type Contact = {
  contact_id: string;
  contact_name: string;
  job_title: string | null;
  email: string | null;
  phone: string | null;
};

const statuses = [
  "all",
  "qualified",
  "engaged",
  "dormant",
  "unqualified",
  "unreviewed",
];

const statusStyles: Record<string, string> = {
  qualified: "bg-green-100 text-green-700",
  engaged: "bg-blue-100 text-blue-700",
  dormant: "bg-amber-100 text-amber-700",
  unqualified: "bg-red-100 text-red-700",
  unreviewed: "bg-slate-100 text-slate-600",
};

const inputClass =
  "mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function SponsorsPage() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [industryFilter, setIndustryFilter] = useState("all");

  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);
  const [editing, setEditing] = useState(false);

  const [contact, setContact] = useState<Contact | null>(null);
  const [brandName, setBrandName] = useState("");
  const [industry, setIndustry] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [contactName, setContactName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [contactLoading, setContactLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  async function loadSponsors() {
    setLoading(true);
    setError("");

    try {
      const [brandsResult, qualificationResult] = await Promise.all([
        supabase
          .from("brands")
          .select("brand_id, brand_name, industry, owner_name, created_at")
          .order("brand_name"),

        supabase
          .from("brand_qualification")
          .select("brand_id, qualification_status, effective_at")
          .order("effective_at", { ascending: true }),
      ]);

      if (brandsResult.error) throw brandsResult.error;
      if (qualificationResult.error) throw qualificationResult.error;

      const latestStatus = new Map<string, string>();

      for (const record of qualificationResult.data ?? []) {
        latestStatus.set(record.brand_id, record.qualification_status);
      }

      const formattedBrands: Brand[] = (brandsResult.data ?? []).map(
        (brand) => ({
          ...brand,
          qualification_status:
            latestStatus.get(brand.brand_id) ?? "unreviewed",
        })
      );

      setBrands(formattedBrands);
    } catch (err: unknown) {
      console.error("Sponsor loading error:", err);

      const dbError = err as {
        message?: string;
        details?: string;
        hint?: string;
        code?: string;
      };

      setError(
        [
          dbError.message || "Unknown database error",
          dbError.code ? `Code: ${dbError.code}` : "",
          dbError.details || "",
          dbError.hint || "",
        ]
          .filter(Boolean)
          .join(" | ")
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSponsors();
  }, []);

  const industries = useMemo(
    () =>
      Array.from(
        new Set(
          brands
            .map((brand) => brand.industry)
            .filter((value): value is string => Boolean(value))
        )
      ).sort(),
    [brands]
  );

  const filteredBrands = useMemo(() => {
    return brands.filter((brand) => {
      const searchMatch =
        brand.brand_name.toLowerCase().includes(search.toLowerCase()) ||
        (brand.industry ?? "").toLowerCase().includes(search.toLowerCase()) ||
        (brand.owner_name ?? "").toLowerCase().includes(search.toLowerCase());

      const statusMatch =
        statusFilter === "all" ||
        brand.qualification_status === statusFilter;

      const industryMatch =
        industryFilter === "all" || brand.industry === industryFilter;

      return searchMatch && statusMatch && industryMatch;
    });
  }, [brands, search, statusFilter, industryFilter]);

  const qualifiedCount = brands.filter(
    (brand) => brand.qualification_status === "qualified"
  ).length;

  const engagedCount = brands.filter(
    (brand) => brand.qualification_status === "engaged"
  ).length;

  function startEditing(brand: Brand) {
    setBrandName(brand.brand_name);
    setIndustry(brand.industry ?? "");
    setOwnerName(brand.owner_name ?? "");

    setContact(null);
    setContactName("");
    setJobTitle("");
    setEmail("");
    setPhone("");

    setEditError("");
    setEditSuccess("");
    setEditing(true);

    loadContact(brand.brand_id);
  }

  async function loadContact(brandId: string) {
    setContactLoading(true);

    const { data, error } = await supabase
      .from("sponsor_contacts")
      .select("contact_id, contact_name, job_title, email, phone")
      .eq("brand_id", brandId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      setEditError("Could not load contact: " + error.message);
      setContactLoading(false);
      return;
    }

    if (data) {
      setContact(data);
      setContactName(data.contact_name ?? "");
      setJobTitle(data.job_title ?? "");
      setEmail(data.email ?? "");
      setPhone(data.phone ?? "");
    }

    setContactLoading(false);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedBrand) return;

    setEditError("");
    setEditSuccess("");

    if (!brandName.trim() || !contactName.trim()) {
      setEditError("Brand name and contact name are required.");
      return;
    }

    setSaving(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();

      if (!sessionData.session) {
        throw new Error("Please sign in before editing sponsors.");
      }

      // Check for another brand with the same name.
      const { data: duplicates, error: duplicateError } = await supabase
        .from("brands")
        .select("brand_id, brand_name")
        .ilike("brand_name", brandName.trim())
        .neq("brand_id", selectedBrand.brand_id)
        .limit(1);

      if (duplicateError) throw duplicateError;

      if (duplicates && duplicates.length > 0) {
        throw new Error(
          `Another sponsor named "${duplicates[0].brand_name}" already exists.`
        );
      }

      // Update brand details.
      const { error: brandError } = await supabase
        .from("brands")
        .update({
          brand_name: brandName.trim(),
          industry: industry.trim() || null,
          owner_name: ownerName.trim() || null,
        })
        .eq("brand_id", selectedBrand.brand_id);

      if (brandError) throw brandError;

      // Update the existing contact or create one if none exists.
      if (contact) {
        const { error: contactError } = await supabase
          .from("sponsor_contacts")
          .update({
            contact_name: contactName.trim(),
            job_title: jobTitle.trim() || null,
            email: email.trim() || null,
            phone: phone.trim() || null,
            brand_name: brandName.trim(),
          })
          .eq("contact_id", contact.contact_id);

        if (contactError) throw contactError;
      } else {
        const { error: contactError } = await supabase
          .from("sponsor_contacts")
          .insert({
            contact_id: crypto.randomUUID(),
            brand_id: selectedBrand.brand_id,
            brand_name: brandName.trim(),
            contact_name: contactName.trim(),
            job_title: jobTitle.trim() || null,
            email: email.trim() || null,
            phone: phone.trim() || null,
            created_at: new Date().toISOString(),
          });

        if (contactError) throw contactError;
      }

      setEditSuccess("Sponsor details updated successfully!");

      await loadSponsors();

      const updatedBrand: Brand = {
        ...selectedBrand,
        brand_name: brandName.trim(),
        industry: industry.trim() || null,
        owner_name: ownerName.trim() || null,
      };

      setSelectedBrand(updatedBrand);
      setEditing(false);
    } catch (err: unknown) {
      console.error("Sponsor update error:", err);
      setEditError(
        err instanceof Error ? err.message : "Could not update sponsor."
      );
    } finally {
      setSaving(false);
    }
  }

  function closeDetails() {
    setSelectedBrand(null);
    setEditing(false);
    setContact(null);
    setEditError("");
    setEditSuccess("");
  }

  return (
    <AppShell
        title="Sponsor Management"
        subtitle="College Fest Growth Workspace"
    >

      <main className="mx-auto w-full max-w-[1500px] space-y-6 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Sponsor workspace
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Sponsors
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Manage and explore your sponsorship brand database.
            </p>
          </div>

          <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700">
            <Building2 className="mr-2 inline" size={17} />
            {loading ? "Loading..." : `${brands.length} brands in database`}
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-semibold">Could not load sponsors.</p>
            <p className="mt-1">{error}</p>
            <button
              onClick={loadSponsors}
              className="mt-2 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total brands</p>
            <p className="mt-2 text-3xl font-bold">
              {loading ? "—" : brands.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Qualified brands</p>
            <p className="mt-2 text-3xl font-bold text-green-700">
              {loading ? "—" : qualifiedCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Engaged brands</p>
            <p className="mt-2 text-3xl font-bold text-blue-700">
              {loading ? "—" : engagedCount}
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
                placeholder="Search brand, industry, owner..."
                className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status === "all"
                    ? "All qualification statuses"
                    : status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"
            >
              <option value="all">All industries</option>
              {industries.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h3 className="font-semibold">Brand Directory</h3>
              <p className="mt-1 text-xs text-slate-500">
                Showing {filteredBrands.length} of {brands.length} brands
              </p>
            </div>
            <Users size={20} className="text-blue-600" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Brand</th>
                  <th className="px-5 py-4">Industry</th>
                  <th className="px-5 py-4">Relationship owner</th>
                  <th className="px-5 py-4">Qualification</th>
                  <th className="px-5 py-4">Details</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading sponsor records...
                    </td>
                  </tr>
                ) : filteredBrands.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No brands match your search or filters.
                    </td>
                  </tr>
                ) : (
                  filteredBrands.map((brand) => (
                    <tr key={brand.brand_id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold">{brand.brand_name}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {brand.brand_id}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {brand.industry || "—"}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {brand.owner_name || "Unassigned"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            statusStyles[brand.qualification_status] ??
                            statusStyles.unreviewed
                          }`}
                        >
                          {brand.qualification_status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          onClick={() => {
                            setSelectedBrand(brand);
                            setEditing(false);
                            setEditError("");
                            setEditSuccess("");
                          }}
                          className="flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800"
                        >
                          View <ExternalLink size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {selectedBrand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          onClick={closeDetails}
        >
          <div
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                  {editing ? "Edit sponsor" : "Sponsor details"}
                </p>
                <h3 className="mt-2 text-xl font-bold">
                  {editing ? "Update sponsor" : selectedBrand.brand_name}
                </h3>
              </div>

              <button
                onClick={closeDetails}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            {editError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {editError}
              </div>
            )}

            {editSuccess && (
              <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                {editSuccess}
              </div>
            )}

            {editing ? (
              <form onSubmit={handleSave} className="mt-5 space-y-4">
                <div>
                  <h4 className="mb-3 font-semibold">Brand information</h4>

                  <label className="text-sm font-medium text-slate-600">
                    Brand name *
                  </label>
                  <input
                    required
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600">
                    Industry
                  </label>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select industry</option>
                    {[
                      "Technology",
                      "Finance",
                      "Education",
                      "Food & Beverage",
                      "Fashion & Lifestyle",
                      "Healthcare",
                      "Automotive",
                      "Media & Entertainment",
                      "Consumer Goods",
                      "Other",
                    ].map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600">
                    Relationship owner
                  </label>
                  <input
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Enter owner name"
                    className={inputClass}
                  />
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <h4 className="mb-3 font-semibold">Primary contact</h4>

                  {contactLoading ? (
                    <p className="text-sm text-slate-500">
                      Loading contact details...
                    </p>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-slate-600">
                          Contact name *
                        </label>
                        <input
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600">
                          Job title
                        </label>
                        <input
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600">
                          Email
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600">
                          Phone
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditError("");
                    }}
                    className="flex-1 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving || contactLoading}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Save size={16} />
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="mt-6 space-y-4">
                  <div>
                    <p className="text-xs text-slate-500">Brand ID</p>
                    <p className="mt-1 break-all font-medium">
                      {selectedBrand.brand_id}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Industry</p>
                    <p className="mt-1 font-medium">
                      {selectedBrand.industry || "Not recorded"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Relationship owner
                    </p>
                    <p className="mt-1 font-medium">
                      {selectedBrand.owner_name || "Unassigned"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Qualification status
                    </p>
                    <span
                      className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium ${
                        statusStyles[selectedBrand.qualification_status] ??
                        statusStyles.unreviewed
                      }`}
                    >
                      {selectedBrand.qualification_status}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Created at</p>
                    <p className="mt-1 font-medium">
                      {selectedBrand.created_at
                        ? new Date(
                            selectedBrand.created_at
                          ).toLocaleDateString("en-IN")
                        : "Not recorded"}
                    </p>
                  </div>
                </div>

                <div className="mt-7 flex gap-3">
                  <button
                    onClick={() => startEditing(selectedBrand)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Pencil size={16} />
                    Edit Sponsor
                  </button>

                  <button
                    onClick={closeDetails}
                    className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        )}
    </AppShell>
  );
}
