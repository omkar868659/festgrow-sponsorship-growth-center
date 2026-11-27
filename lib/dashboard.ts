
import { supabase } from "./supabase";

export type DashboardMetrics = {
  total_brands: number;
  qualified_brands: number;
  qualified_brands_goal: number;
  qualified_goal_percent: number;
  total_opportunities: number;
  confirmed_partnerships: number;
  confirmed_partnerships_goal: number;
  partnership_goal_percent: number;
  proposed_pipeline_value_inr: number;
  confirmed_partnership_value_inr: number;
  outreach_sent_events: number;
  replies_recorded: number;
  meetings_held: number;
};

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const { data, error } = await supabase
    .from("dashboard_metrics")
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as DashboardMetrics;
}

export function formatINR(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}
