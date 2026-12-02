
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, Building2, UserRound, Save } from "lucide-react";

export default function AddSponsorPage() {
  const router = useRouter();

  const [brandName, setBrandName] = useState("");
  const [industry, setIndustry] = useState("");
  const [ownerName, setOwnerName] = useState("");

  const [contactName, setContactName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!brandName.trim() || !contactName.trim()) {
      setError("Brand name and contact name are required.");
      return;
    }

    setLoading(true);

    try {
      // Public visitors can browse sponsor data but cannot add records.
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !sessionData.session) {
        throw new Error("This public app is read-only.");
      }

      // Check for an existing brand name, ignoring capitalization.
      const { data: existingBrands, error: lookupError } = await supabase
        .from("brands")
        .select("brand_id, brand_name")
        .ilike("brand_name", brandName.trim())
        .limit(1);

      if (lookupError) throw lookupError;

      if (existingBrands && existingBrands.length > 0) {
        throw new Error(
          `A sponsor named "${existingBrands[0].brand_name}" already exists.`
        );
      }

      // Save brand and contact together through the database function.
      const { error: saveError } = await supabase.rpc(
        "create_sponsor_with_contact",
        {
          p_brand_id: crypto.randomUUID(),
          p_brand_name: brandName.trim(),
          p_industry: industry.trim(),
          p_owner_name: ownerName.trim(),
          p_contact_id: crypto.randomUUID(),
          p_contact_name: contactName.trim(),
          p_job_title: jobTitle.trim(),
          p_email: email.trim(),
          p_phone: phone.trim(),
        }
      );

      if (saveError) {
        if (saveError.code === "23505") {
          throw new Error("This sponsor already exists. Check the brand name.");
        }
        throw saveError;
      }

      setSuccess("Sponsor and primary contact added successfully!");

      setTimeout(() => {
        router.push("/sponsors");
        router.refresh();
      }, 1000);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-blue-500";

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-8 text-white">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/sponsors"
          className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft size={17} />
          Back to Sponsors
        </Link>

        <div className="mb-8">
          <p className="text-sm font-medium text-blue-400">
            SPONSOR MANAGEMENT
          </p>
          <h1 className="mt-2 text-3xl font-bold">Add New Sponsor</h1>
          <p className="mt-2 text-slate-400">
            Add a brand and its primary contact to your sponsor directory.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="mb-6 flex items-center gap-3">
              <Building2 className="text-blue-400" size={22} />
              <div>
                <h2 className="font-semibold">Brand Information</h2>
                <p className="text-sm text-slate-400">
                  Details about the sponsoring organization
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-sm text-slate-300">
                  Brand Name *
                </label>
                <input
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Acme Technologies"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-sm text-slate-300">Industry</label>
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
                <label className="text-sm text-slate-300">
                  Relationship Owner
                </label>
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="mb-6 flex items-center gap-3">
              <UserRound className="text-blue-400" size={22} />
              <div>
                <h2 className="font-semibold">Primary Contact</h2>
                <p className="text-sm text-slate-400">
                  The person your team will contact
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="text-sm text-slate-300">
                  Contact Name *
                </label>
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Rahul Mehta"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-sm text-slate-300">Job Title</label>
                <input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Marketing Manager"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-sm text-slate-300">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contact@company.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-sm text-slate-300">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {error && (
            <div className="rounded-lg border border-red-800 bg-red-950/50 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg border border-green-800 bg-green-950/50 p-4 text-sm text-green-300">
              {success}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/sponsors"
              className="rounded-lg border border-slate-700 px-6 py-3 text-center text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={18} />
              {loading ? "Saving Sponsor..." : "Save Sponsor"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
