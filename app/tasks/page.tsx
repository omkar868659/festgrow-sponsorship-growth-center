
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  supabase,
} from "@/lib/supabase";
import {
  Plus,
  Search,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  CalendarDays,
  User,
  Link2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import AppShell from "../components/AppShell";

type Task = {
  task_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  priority: string;
  status: string;
  due_date: string | null;
  brand_id: string | null;
  sponsor_campaign_id: string | null;
  opportunity_id: string | null;
  created_at: string;
  updated_at: string;
};

type Brand = {
  brand_id: string;
  brand_name: string;
};

type Campaign = {
  sponsor_campaign_id: string;
  campaign_name: string;
};

type Opportunity = {
  opportunity_id: string;
  opportunity_name: string;
};

type RelatedOption = {
  value: string;
  label: string;
};

const statusOptions = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const priorityOptions = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const emptyForm = {
  title: "",
  description: "",
  assigned_to: "",
  priority: "medium",
  status: "todo",
  due_date: "",
  related_record: "",
};

function formatDate(date: string | null) {
  if (!date) return "No due date";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isOverdue(task: Task) {
  if (!task.due_date || task.status === "completed" || task.status === "cancelled") {
    return false;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const due = new Date(`${task.due_date}T00:00:00`);
  return due < today;
}

function statusLabel(status: string) {
  return statusOptions.find((item) => item.value === status)?.label ?? status;
}

function priorityLabel(priority: string) {
  return priorityOptions.find((item) => item.value === priority)?.label ?? priority;
}

export default function TasksPage() {
  const router = useRouter();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState(emptyForm);

  const relatedOptions = useMemo<RelatedOption[]>(() => {
    return [
      ...brands.map((item) => ({
        value: `brand:${item.brand_id}`,
        label: `Sponsor: ${item.brand_name}`,
      })),
      ...campaigns.map((item) => ({
        value: `campaign:${item.sponsor_campaign_id}`,
        label: `Campaign: ${item.campaign_name}`,
      })),
      ...opportunities.map((item) => ({
        value: `opportunity:${item.opportunity_id}`,
        label: `Opportunity: ${item.opportunity_name}`,
      })),
    ];
  }, [brands, campaigns, opportunities]);

  async function loadData() {
    setLoading(true);
    setError("");

    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
      router.replace("/login");
      return;
    }

    const [
      tasksResult,
      brandsResult,
      campaignsResult,
      opportunitiesResult,
    ] = await Promise.all([
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("brands").select("brand_id, brand_name").order("brand_name"),
      supabase
        .from("sponsor_campaigns")
        .select("sponsor_campaign_id, campaign_name")
        .order("campaign_name"),
      supabase
        .from("partner_opportunities")
        .select("opportunity_id, opportunity_name")
        .order("opportunity_name"),
    ]);

    if (tasksResult.error) {
      setError(tasksResult.error.message);
      setLoading(false);
      return;
    }

    setTasks((tasksResult.data ?? []) as Task[]);
    setBrands((brandsResult.data ?? []) as Brand[]);
    setCampaigns((campaignsResult.data ?? []) as Campaign[]);
    setOpportunities((opportunitiesResult.data ?? []) as Opportunity[]);

    if (brandsResult.error || campaignsResult.error || opportunitiesResult.error) {
      setError(
        brandsResult.error?.message ||
        campaignsResult.error?.message ||
        opportunitiesResult.error?.message ||
        "Some linked records could not be loaded."
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesSearch =
        task.title.toLowerCase().includes(search.toLowerCase()) ||
        (task.description ?? "").toLowerCase().includes(search.toLowerCase()) ||
        (task.assigned_to ?? "").toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || task.status === statusFilter;

      const matchesPriority =
        priorityFilter === "all" || task.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, search, statusFilter, priorityFilter]);

  const totalTasks = tasks.length;
  const todoTasks = tasks.filter((task) => task.status === "todo").length;
  const inProgressTasks = tasks.filter((task) => task.status === "in_progress").length;
  const completedTasks = tasks.filter((task) => task.status === "completed").length;
  const overdueTasks = tasks.filter(isOverdue).length;

  function openCreateModal() {
    setEditingTask(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function openEditModal(task: Task) {
    let relatedRecord = "";

    if (task.brand_id) relatedRecord = `brand:${task.brand_id}`;
    if (task.sponsor_campaign_id) {
      relatedRecord = `campaign:${task.sponsor_campaign_id}`;
    }
    if (task.opportunity_id) {
      relatedRecord = `opportunity:${task.opportunity_id}`;
    }

    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description ?? "",
      assigned_to: task.assigned_to ?? "",
      priority: task.priority,
      status: task.status,
      due_date: task.due_date ?? "",
      related_record: relatedRecord,
    });
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  async function saveTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const [relatedType, relatedId] = form.related_record
      ? form.related_record.split(":")
      : ["", ""];

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      assigned_to: form.assigned_to.trim() || null,
      priority: form.priority,
      status: form.status,
      due_date: form.due_date || null,
      brand_id: relatedType === "brand" ? relatedId : null,
      sponsor_campaign_id:
        relatedType === "campaign" ? relatedId : null,
      opportunity_id:
        relatedType === "opportunity" ? relatedId : null,
      updated_at: new Date().toISOString(),
    };

    let result;

    if (editingTask) {
      result = await supabase
        .from("tasks")
        .update(payload)
        .eq("task_id", editingTask.task_id);
    } else {
      result = await supabase.from("tasks").insert({
        ...payload,
        task_id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      });
    }

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setModalOpen(false);
    setEditingTask(null);
    setForm(emptyForm);
    setSuccess(editingTask ? "Task updated successfully." : "Task created successfully.");

    await loadData();
    setSaving(false);
  }

  async function updateStatus(task: Task, newStatus: string) {
    setError("");
    setSuccess("");

    const { error } = await supabase
      .from("tasks")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("task_id", task.task_id);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess("Task status updated.");
    await loadData();
  }

  async function deleteTask(task: Task) {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("task_id", task.task_id);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess("Task deleted.");
    await loadData();
  }

  function getRelatedName(task: Task) {
    if (task.brand_id) {
      return brands.find((item) => item.brand_id === task.brand_id)?.brand_name ?? "Sponsor";
    }

    if (task.sponsor_campaign_id) {
      return campaigns.find(
        (item) => item.sponsor_campaign_id === task.sponsor_campaign_id
      )?.campaign_name ?? "Campaign";
    }

    if (task.opportunity_id) {
      return opportunities.find(
        (item) => item.opportunity_id === task.opportunity_id
      )?.opportunity_name ?? "Opportunity";
    }

    return null;
  }

  return (
    <AppShell
      title="Task Management"
      subtitle="Organise sponsorship work, assign ownership and stay on top of follow-ups."
    >
      <div className="mx-auto w-full max-w-[1500px] space-y-6 px-5 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a95a5]">
              Work workspace
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#172033] md:text-[32px]">
              Tasks
            </h1>
            <p className="mt-1.5 text-sm text-[#737f91]">
              Assign ownership and keep sponsorship follow-ups moving.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="flex h-10 items-center gap-2 rounded-xl border border-[#dfe5ec] bg-white px-3.5 text-xs font-semibold text-[#596579] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:border-[#ccd5df] hover:text-[#172033] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              onClick={openCreateModal}
              className="flex h-10 items-center gap-2 rounded-xl bg-[#172033] px-4 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(23,32,51,0.12)] hover:bg-[#263248]"
            >
              <Plus size={16} />
              Create Task
            </button>
          </div>
        </section>

        {/* Notifications */}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: "Total Tasks",
              value: totalTasks,
              icon: ClipboardList,
              color: "text-indigo-600",
              bg: "bg-indigo-50",
            },
            {
              label: "To Do",
              value: todoTasks,
              icon: Clock,
              color: "text-slate-600",
              bg: "bg-slate-100",
            },
            {
              label: "In Progress",
              value: inProgressTasks,
              icon: RefreshCw,
              color: "text-blue-600",
              bg: "bg-blue-50",
            },
            {
              label: "Completed",
              value: completedTasks,
              icon: CheckCircle2,
              color: "text-green-600",
              bg: "bg-green-50",
            },
            {
              label: "Overdue",
              value: overdueTasks,
              icon: AlertCircle,
              color: "text-red-600",
              bg: "bg-red-50",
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
                    <Icon size={21} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks, descriptions or assignees..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-400"
            >
              <option value="all">All statuses</option>
              {statusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-400"
            >
              <option value="all">All priorities</option>
              {priorityOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Task list */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">All Tasks</h2>
              <p className="mt-1 text-xs text-slate-500">
                Showing {filteredTasks.length} of {totalTasks} tasks
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 p-14 text-sm text-slate-500">
              <Loader2 size={20} className="animate-spin" />
              Loading tasks...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="p-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <ClipboardList size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-900">
                {tasks.length === 0 ? "No tasks created yet" : "No matching tasks"}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {tasks.length === 0
                  ? "Create your first task to start managing sponsorship work."
                  : "Try changing your search or filters."}
              </p>
              {tasks.length === 0 && (
                <button
                  onClick={openCreateModal}
                  className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Create your first task
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Task</th>
                    <th className="px-5 py-4 font-semibold">Assignee</th>
                    <th className="px-5 py-4 font-semibold">Priority</th>
                    <th className="px-5 py-4 font-semibold">Due Date</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredTasks.map((task) => {
                    const overdue = isOverdue(task);
                    const relatedName = getRelatedName(task);

                    return (
                      <tr key={task.task_id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {task.title}
                          </p>
                          {task.description && (
                            <p className="mt-1 max-w-xs truncate text-xs text-slate-500">
                              {task.description}
                            </p>
                          )}
                          {relatedName && (
                            <p className="mt-2 flex items-center gap-1 text-xs text-indigo-600">
                              <Link2 size={12} />
                              {relatedName}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-600">
                          <span className="flex items-center gap-2">
                            <User size={15} className="text-slate-400" />
                            {task.assigned_to || "Unassigned"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              task.priority === "urgent"
                                ? "bg-red-100 text-red-700"
                                : task.priority === "high"
                                ? "bg-orange-100 text-orange-700"
                                : task.priority === "medium"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {priorityLabel(task.priority)}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`flex items-center gap-2 text-sm ${
                              overdue ? "font-semibold text-red-600" : "text-slate-600"
                            }`}
                          >
                            <CalendarDays size={15} />
                            {formatDate(task.due_date)}
                          </span>
                          {overdue && (
                            <span className="mt-1 block text-xs text-red-500">
                              Overdue
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <select
                            value={task.status}
                            onChange={(e) => updateStatus(task, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
                          >
                            {statusOptions.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEditModal(task)}
                              title="Edit task"
                              className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              onClick={() => deleteTask(task)}
                              title="Delete task"
                              className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {editingTask ? "Edit Task" : "Create New Task"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Add details and assign responsibility.
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveTask} className="space-y-5 p-6">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Task title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Follow up with marketing head"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Add task details or next steps..."
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Assigned to
                  </label>
                  <input
                    value={form.assigned_to}
                    onChange={(e) =>
                      setForm({ ...form, assigned_to: e.target.value })
                    }
                    placeholder="Team member name"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Due date
                  </label>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={(e) =>
                      setForm({ ...form, due_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400"
                  >
                    {priorityOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400"
                  >
                    {statusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Link to sponsor, campaign or opportunity
                </label>
                <select
                  value={form.related_record}
                  onChange={(e) =>
                    setForm({ ...form, related_record: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400"
                >
                  <option value="">No linked record</option>
                  {relatedOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-400">
                  Optional. Link this task to an existing FESTGROW record.
                </p>
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving
                    ? "Saving..."
                    : editingTask
                    ? "Save Changes"
                    : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
