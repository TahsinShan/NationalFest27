"use client";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabase";
import { AuthForm } from "@/components/AuthForm";
import { AnnouncementsPanel } from "@/components/AnnouncementsPanel";
import { TeamsPanel } from "@/components/TeamsPanel";
import { TasksPanel } from "@/components/TasksPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LogOut,
  Users,
  CheckSquare,
  Clock,
  ShieldCheck,
  Search,
  Trash2,
  Phone,
  Mail,
} from "lucide-react";

export default function EventDashboard() {
  const [authUser, setAuthUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // App state
  const [profiles, setProfiles] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // Directory search state
  const [directorySearch, setDirectorySearch] = useState("");

  const fetchAllData = useCallback(async () => {
    const [pRes, tRes, tmRes, taskRes, annRes] = await Promise.all([
      supabase.from("profiles").select("*").order("name"),
      supabase.from("teams").select("*").order("created_at"),
      supabase.from("team_members").select("*"),
      supabase
        .from("tasks")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("announcements")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (pRes.data) setProfiles(pRes.data);
    if (tRes.data) setTeams(tRes.data);
    if (tmRes.data) setTeamMembers(tmRes.data);
    if (taskRes.data) setTasks(taskRes.data);
    if (annRes.data) setAnnouncements(annRes.data);
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setAuthUser(data.user);
      if (data.user) fetchAllData();
      setLoading(false);
    });
  }, [fetchAllData]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setAuthUser(null);
  };

  const toggleAdminStatus = async (targetUser: any) => {
    if (targetUser.id === authUser.id)
      return alert("You can't remove your own admin access.");
    const { error } = await supabase
      .from("profiles")
      .update({ is_admin: !targetUser.is_admin })
      .eq("id", targetUser.id);
    if (error) return alert(error.message);
    fetchAllData();
  };

  const handleDeleteUser = async (targetUser: any) => {
    if (targetUser.id === authUser.id)
      return alert("You cannot delete your own account.");
    if (
      !confirm(
        `Permanently delete ${targetUser.name} (${targetUser.email}) from the system?`,
      )
    )
      return;

    const res = await fetch("/api/delete-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId: targetUser.id,
        requesterId: authUser.id,
      }),
    });

    const result = await res.json();
    if (!res.ok) return alert(result.error);
    fetchAllData();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading EventOps...
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthForm
        onSuccess={(user) => {
          setAuthUser(user);
          fetchAllData();
        }}
      />
    );
  }

  const currentUserProfile = profiles.find((p) => p.id === authUser.id);
  const pendingTasksCount = tasks.filter((t) => t.status !== "done").length;
  const completedTasksCount = tasks.filter((t) => t.status === "done").length;

  const query = directorySearch.trim().toLowerCase();
  const filteredProfiles = profiles.filter((p) => {
    if (!query) return true;
    const userTeams = teamMembers
      .filter((m) => m.user_id === p.id)
      .map((m) => teams.find((t) => t.id === m.team_id)?.name || "")
      .join(" ")
      .toLowerCase();

    return (
      (p.name || "").toLowerCase().includes(query) ||
      (p.email || "").toLowerCase().includes(query) ||
      (p.phone || "").toLowerCase().includes(query) ||
      userTeams.includes(query)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      {/* MOBILE-FRIENDLY TOP NAVBAR */}
      <header className="bg-white border-b sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
              EventOps Hub
            </h1>
            {currentUserProfile?.is_admin ? (
              <Badge className="bg-purple-600 text-[10px] sm:text-xs shrink-0">
                Admin
              </Badge>
            ) : (
              <Badge
                variant="secondary"
                className="text-[10px] sm:text-xs shrink-0"
              >
                Member
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <div className="text-right">
              <p className="text-xs sm:text-sm font-medium max-w-[110px] sm:max-w-none truncate">
                {currentUserProfile?.name || authUser.email}
              </p>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {authUser.email}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 sm:px-3"
              onClick={handleLogout}
            >
              <LogOut className="w-3.5 h-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Log Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {/* LIVE STATS HEADER (2x2 on Mobile, 4x1 on Desktop) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <Card>
            <CardContent className="p-4 sm:pt-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                  Total Teams
                </p>
                <p className="text-xl sm:text-2xl font-bold">{teams.length}</p>
              </div>
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500 shrink-0" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:pt-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                  Members
                </p>
                <p className="text-xl sm:text-2xl font-bold">
                  {profiles.length}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-purple-500 shrink-0" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:pt-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                  Pending
                </p>
                <p className="text-xl sm:text-2xl font-bold">
                  {pendingTasksCount}
                </p>
              </div>
              <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-amber-500 shrink-0" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:pt-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                  Completed
                </p>
                <p className="text-xl sm:text-2xl font-bold">
                  {completedTasksCount}
                </p>
              </div>
              <CheckSquare className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-500 shrink-0" />
            </CardContent>
          </Card>
        </div>

        {/* RESPONSIVE NAVIGATION TABS (Scrollable on mobile, full grid on desktop) */}
        <Tabs defaultValue="tasks" className="w-full">
          <div className="overflow-x-auto pb-1 -mx-3 px-3 sm:mx-0 sm:px-0">
            <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-4 mb-3">
              <TabsTrigger value="tasks" className="text-xs sm:text-sm px-3">
                Tasks ({tasks.length})
              </TabsTrigger>
              <TabsTrigger value="teams" className="text-xs sm:text-sm px-3">
                Teams ({teams.length})
              </TabsTrigger>
              <TabsTrigger
                value="announcements"
                className="text-xs sm:text-sm px-3"
              >
                Announcements ({announcements.length})
              </TabsTrigger>
              <TabsTrigger
                value="directory"
                className="text-xs sm:text-sm px-3"
              >
                Directory ({profiles.length})
              </TabsTrigger>
            </TabsList>
          </div>

          {/* 1. TASKS TAB */}
          <TabsContent value="tasks">
            <TasksPanel
              tasks={tasks}
              teams={teams}
              teamMembers={teamMembers}
              profiles={profiles}
              currentUser={currentUserProfile}
              onRefresh={fetchAllData}
            />
          </TabsContent>

          {/* 2. TEAMS TAB */}
          <TabsContent value="teams">
            <TeamsPanel
              teams={teams}
              teamMembers={teamMembers}
              profiles={profiles}
              currentUser={currentUserProfile}
              onRefresh={fetchAllData}
            />
          </TabsContent>

          {/* 3. ANNOUNCEMENTS TAB */}
          <TabsContent value="announcements">
            <AnnouncementsPanel
              announcements={announcements}
              profiles={profiles}
              currentUser={currentUserProfile}
              onRefresh={fetchAllData}
            />
          </TabsContent>

          {/* 4. USER DIRECTORY TAB (Cards on Mobile, Table on Desktop) */}
          <TabsContent value="directory">
            <Card>
              <CardContent className="p-4 sm:pt-6 space-y-4">
                {/* Directory Search Bar */}
                <div className="relative w-full sm:max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <Input
                    placeholder="Search name, email, phone, or team..."
                    className="pl-9"
                    value={directorySearch}
                    onChange={(e) => setDirectorySearch(e.target.value)}
                  />
                </div>

                {filteredProfiles.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    No members found matching &ldquo;{directorySearch}&rdquo;.
                  </p>
                ) : (
                  <>
                    {/* MOBILE CARD VIEW (< 768px) */}
                    <div className="space-y-3 md:hidden">
                      {filteredProfiles.map((p) => {
                        const memberships = teamMembers.filter(
                          (m) => m.user_id === p.id,
                        );
                        return (
                          <div
                            key={p.id}
                            className="rounded-lg border bg-white p-3.5 space-y-2.5 shadow-2xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-semibold text-sm text-slate-900">
                                  {p.name}
                                </p>
                                <a
                                  href={`mailto:${p.email}`}
                                  className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"
                                >
                                  <Mail className="w-3 h-3" /> {p.email}
                                </a>
                                {p.phone && (
                                  <a
                                    href={`tel:${p.phone}`}
                                    className="text-xs text-blue-600 flex items-center gap-1 mt-0.5"
                                  >
                                    <Phone className="w-3 h-3" /> {p.phone}
                                  </a>
                                )}
                              </div>

                              <Badge
                                variant={p.is_admin ? "default" : "secondary"}
                                className="text-[10px]"
                              >
                                {p.is_admin ? "Admin" : "User"}
                              </Badge>
                            </div>

                            {/* Team Badges */}
                            <div className="flex flex-wrap gap-1">
                              {memberships.length === 0 ? (
                                <span className="text-xs text-slate-400">
                                  Unassigned
                                </span>
                              ) : (
                                memberships.map((m) => {
                                  const t = teams.find(
                                    (team) => team.id === m.team_id,
                                  );
                                  return (
                                    <Badge
                                      key={m.id}
                                      variant="outline"
                                      className="text-[11px]"
                                    >
                                      {t?.name}: {m.role}
                                    </Badge>
                                  );
                                })
                              )}
                            </div>

                            {/* Admin Controls on Mobile */}
                            {currentUserProfile?.is_admin && (
                              <div className="pt-2 border-t flex items-center justify-between gap-2">
                                <Button
                                  size="sm"
                                  variant={p.is_admin ? "default" : "outline"}
                                  className="h-8 text-xs flex-1"
                                  onClick={() => toggleAdminStatus(p)}
                                >
                                  {p.is_admin ? "Global Admin" : "Make Admin"}
                                </Button>
                                {p.id !== authUser.id && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs text-red-600 border-red-200 hover:bg-red-50"
                                    onClick={() => handleDeleteUser(p)}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                                    Remove
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* DESKTOP TABLE VIEW (>= 768px) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="py-2 px-3">Name</th>
                            <th className="py-2 px-3">Email</th>
                            <th className="py-2 px-3">Phone</th>
                            <th className="py-2 px-3">Teams & Roles</th>
                            <th className="py-2 px-3">System Access</th>
                            {currentUserProfile?.is_admin && (
                              <th className="py-2 px-3 text-right">Actions</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredProfiles.map((p) => {
                            const memberships = teamMembers.filter(
                              (m) => m.user_id === p.id,
                            );
                            return (
                              <tr key={p.id} className="border-b last:border-0">
                                <td className="py-3 px-3 font-medium">
                                  {p.name}
                                </td>
                                <td className="py-3 px-3 text-slate-600">
                                  {p.email}
                                </td>
                                <td className="py-3 px-3 text-slate-600">
                                  {p.phone || "—"}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="flex flex-wrap gap-1">
                                    {memberships.length === 0 ? (
                                      <span className="text-xs text-slate-400">
                                        Unassigned
                                      </span>
                                    ) : (
                                      memberships.map((m) => {
                                        const t = teams.find(
                                          (team) => team.id === m.team_id,
                                        );
                                        return (
                                          <Badge
                                            key={m.id}
                                            variant="outline"
                                            className="text-xs"
                                          >
                                            {t?.name}: {m.role}
                                          </Badge>
                                        );
                                      })
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-3">
                                  {currentUserProfile?.is_admin ? (
                                    <Button
                                      size="sm"
                                      variant={
                                        p.is_admin ? "default" : "outline"
                                      }
                                      className="h-7 text-xs"
                                      onClick={() => toggleAdminStatus(p)}
                                    >
                                      {p.is_admin
                                        ? "Global Admin"
                                        : "Make Admin"}
                                    </Button>
                                  ) : (
                                    <Badge
                                      variant={
                                        p.is_admin ? "default" : "secondary"
                                      }
                                    >
                                      {p.is_admin ? "Admin" : "User"}
                                    </Badge>
                                  )}
                                </td>
                                {currentUserProfile?.is_admin && (
                                  <td className="py-3 px-3 text-right">
                                    {p.id !== authUser.id && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-red-500 hover:text-red-700 h-8 w-8"
                                        title="Delete User"
                                        onClick={() => handleDeleteUser(p)}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    )}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
