"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  LayoutDashboard,
  Building2,
  Megaphone,
  Handshake,
  ListTodo,
  BarChart3,
  Bot,
  Search,
  Bell,
  UserCircle,
  LogOut,
  X,
  Menu,
  CalendarDays,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

const navigation = [
  { name: "Overview", icon: LayoutDashboard, href: "/" },
  { name: "Sponsors", icon: Building2, href: "/sponsors" },
  { name: "Campaigns", icon: Megaphone, href: "/campaigns" },
  { name: "Opportunities", icon: Handshake, href: "/opportunities" },
  { name: "Tasks", icon: ListTodo, href: "/tasks" },
  { name: "Analytics", icon: BarChart3, href: "/analytics" },
  { name: "AI Growth Analyst", icon: Bot, href: "/ai-analyst" },
];

type TaskReminder = {
  task_id: string;
  title: string;
  assigned_to: string | null;
  priority: string;
  status: string;
  due_date: string;
};

function getReminderType(dueDate: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const due = new Date(`${dueDate}T00:00:00`);
  const daysUntilDue = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (daysUntilDue < 0) return "Overdue";
  if (daysUntilDue === 0) return "Due today";
  return "Upcoming";
}

type AppShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export default function AppShell({
  title,
  subtitle,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [notifications, setNotifications] = useState<TaskReminder[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setUserEmail(data.session?.user?.email ?? "");
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? "");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const searchResults = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return navigation;

    return navigation.filter((item) =>
      item.name.toLowerCase().includes(term)
    );
  }, [search]);

  async function handleSignOut() {
    setSigningOut(true);
    setAccountError("");

    const { error } = await supabase.auth.signOut();

    setSigningOut(false);

    if (error) {
      setAccountError(error.message);
      return;
    }

    setProfileOpen(false);
    router.refresh();
  }

  async function loadNotifications() {
  setNotificationsLoading(true);
  setNotificationError("");

  const { data, error } = await supabase
    .from("tasks")
    .select("task_id, title, assigned_to, priority, status, due_date")
    .not("due_date", "is", null)
    .in("status", ["todo", "in_progress"])
    .order("due_date", { ascending: true })
    .limit(50);

  if (error) {
    setNotificationError(error.message);
    setNotifications([]);
    setNotificationsLoading(false);
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const reminders = ((data ?? []) as TaskReminder[]).filter((task) => {
    if (!task.due_date) return false;

    const due = new Date(`${task.due_date}T00:00:00`);
    const daysUntilDue = Math.round(
      (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    return daysUntilDue <= 7;
  });

  setNotifications(reminders);
  setNotificationsLoading(false);
}

  function closeHeaderPanels() {
    setSearchOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-[#172033]">
      <div className="flex min-h-screen">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-[#dde3ea] bg-[#fbfcfd] md:sticky md:top-0 md:flex md:h-screen">
          <div className="px-6 pb-5 pt-7">
            <h1 className="text-[17px] font-bold tracking-[0.08em] text-[#172033]">
              FEST<span className="text-[#2f67b1]">GROW</span>
            </h1>
            <p className="mt-1.5 text-[11px] font-medium text-[#8a95a5]">
              Sponsorship Growth Center
            </p>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4">
            <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a1aaba]">
              Workspace
            </p>

            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium ${
                    isActive
                      ? "bg-[#172033] text-white shadow-[0_6px_16px_rgba(23,32,51,0.12)]"
                      : "text-[#667085] hover:bg-[#eef2f6] hover:text-[#172033]"
                  }`}
                >
                  <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="mx-3 mb-4 rounded-xl border border-[#e2e7ed] bg-white p-3">
            <p className="text-[11px] font-semibold text-[#596579]">FESTGROW workspace</p>
            <p className="mt-1 text-[10px] leading-4 text-[#98a2b3]">
              Sponsorship operations
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="relative z-20 flex min-h-20 flex-wrap items-center justify-between gap-4 border-b border-[#dde3ea] bg-[#fbfcfd]/95 px-5 py-4 backdrop-blur md:px-8">
            <div className="flex min-w-0 items-center gap-3">
  <button
    type="button"
    onClick={() => setMobileNavOpen((open) => !open)}
    aria-label="Toggle navigation menu"
    aria-expanded={mobileNavOpen}
    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 md:hidden"
  >
    {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
  </button>

  <div className="min-w-0">
    <h2 className="text-lg font-semibold">{title}</h2>
    <p className="text-xs text-slate-500">{subtitle}</p>
  </div>
</div>

            <div className="flex items-center gap-2">
              {/* Workspace navigation search */}
              <div className="relative">
                <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                  <Search size={16} className="shrink-0 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onFocus={() => {
                      setSearchOpen(true);
                      setNotificationsOpen(false);
                      setProfileOpen(false);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setSearchOpen(false);
                      if (event.key === "Enter" && searchResults.length > 0) {
                        router.push(searchResults[0].href);
                        setSearch("");
                        setSearchOpen(false);
                      }
                    }}
                    placeholder="Search pages..."
                    aria-label="Search workspace pages"
                    className="h-10 w-32 bg-transparent pl-2 text-sm outline-none placeholder:text-slate-400 sm:w-44"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {searchOpen && (
                  <div className="absolute right-0 top-12 z-30 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    <p className="px-2 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {search.trim() ? "Matching pages" : "Workspace pages"}
                    </p>
                    {searchResults.length > 0 ? (
                      searchResults.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => {
                              setSearch("");
                              setSearchOpen(false);
                            }}
                            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-100"
                          >
                            <Icon size={17} className="text-slate-500" />
                            {item.name}
                          </Link>
                        );
                      })
                    ) : (
                      <p className="px-3 py-3 text-sm text-slate-500">
                        No matching pages found.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs text-slate-400 hover:bg-slate-50"
                    >
                      Close search
                    </button>
                  </div>
                )}
              </div>

              {/* Notification status panel */}
              
{/* Live task notifications */}
<div className="relative">
  <button
    type="button"
    onClick={() => {
      const nextOpen = !notificationsOpen;

      setNotificationsOpen(nextOpen);
      setSearchOpen(false);
      setProfileOpen(false);

      if (nextOpen) {
        loadNotifications();
      }
    }}
    aria-label={`Notifications${notifications.length ? `, ${notifications.length} reminders` : ""}`}
    aria-expanded={notificationsOpen}
    className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100"
  >
    <Bell size={18} />

    {notifications.length > 0 && (
      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
        {notifications.length > 9 ? "9+" : notifications.length}
      </span>
    )}
  </button>

  {notificationsOpen && (
    <div className="absolute right-0 top-12 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:w-96">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-900">
            Task Notifications
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Overdue tasks and upcoming deadlines
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadNotifications()}
          disabled={notificationsLoading}
          aria-label="Refresh notifications"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={notificationsLoading ? "animate-spin" : ""}
          />
        </button>
      </div>

      {notificationsLoading ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Loading task reminders...
        </div>
      ) : notificationError ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load notifications: {notificationError}
        </div>
      ) : notifications.length === 0 ? (
        <div className="py-8 text-center">
          <CalendarDays
            size={28}
            className="mx-auto mb-2 text-slate-300"
          />
          <p className="text-sm font-medium text-slate-700">
            No upcoming task reminders
          </p>
          <p className="mt-1 text-xs text-slate-500">
            You have no overdue tasks or deadlines within seven days.
          </p>
        </div>
      ) : (
        <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          {notifications.map((task) => {
            const reminderType = getReminderType(task.due_date);
            const isOverdue = reminderType === "Overdue";
            const isToday = reminderType === "Due today";

            return (
              <Link
                key={task.task_id}
                href="/tasks"
                onClick={() => setNotificationsOpen(false)}
                className="block rounded-lg border border-slate-100 p-3 transition hover:bg-slate-50"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 rounded-lg p-2 ${
                      isOverdue
                        ? "bg-red-50 text-red-600"
                        : isToday
                        ? "bg-amber-50 text-amber-600"
                        : "bg-blue-50 text-blue-600"
                    }`}
                  >
                    {isOverdue ? (
                      <AlertTriangle size={17} />
                    ) : (
                      <CalendarDays size={17} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          isOverdue
                            ? "text-red-600"
                            : isToday
                            ? "text-amber-600"
                            : "text-blue-600"
                        }`}
                      >
                        {reminderType}
                      </span>

                      <span className="text-[11px] text-slate-400">
                        {new Date(
                          `${task.due_date}T00:00:00`
                        ).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    </div>

                    <p className="mt-1 break-words text-sm font-medium text-slate-800">
                      {task.title}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {task.assigned_to || "Unassigned"} ·{" "}
                      {task.priority} priority
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Link
        href="/tasks"
        onClick={() => setNotificationsOpen(false)}
        className="mt-3 block rounded-lg bg-slate-100 px-3 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
      >
        Open Task Management
      </Link>
    </div>
  )}
</div>


              {/* Account and sign-out menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((open) => !open);
                    setSearchOpen(false);
                    setNotificationsOpen(false);
                    setAccountError("");
                  }}
                  aria-label="Account menu"
                  aria-expanded={profileOpen}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100"
                >
                  <UserCircle size={19} />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-12 z-30 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                    <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Signed-in account
                    </p>
                    <p className="break-all px-2 py-2 text-sm text-slate-700">
                      {userEmail || "Loading account..."}
                    </p>
                    {accountError && (
                      <p className="px-2 py-2 text-xs text-red-600">
                        {accountError}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={signingOut}
                      className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <LogOut size={16} />
                      {signingOut ? "Signing out..." : "Sign out"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

{mobileNavOpen && (
  <div className="border-b border-slate-200 bg-white p-3 shadow-md md:hidden">
    <nav className="space-y-1">
      {navigation.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileNavOpen(false)}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium ${
              isActive
                ? "bg-blue-600 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Icon size={18} />
            {item.name}
          </Link>
        );
      })}
    </nav>
  </div>
)}

<div onClick={closeHeaderPanels}>{children}</div>
        </main>
      </div>
    </div>
  );
}
