"use client";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabase";
import { AuthForm } from "@/components/AuthForm";
import { AnnouncementsPanel } from "@/components/AnnouncementsPanel";
import { TeamsPanel } from "@/components/TeamsPanel";
import { TasksPanel } from "@/components/TasksPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LogOut,
  Users,
  CheckSquare,
  Clock,
  Megaphone,
  ShieldCheck,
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

  return (
    <div className="min-h-screen bg-slate-50">
      {/* TOP NAVBAR */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight">EventOps Hub</h1>
            {currentUserProfile?.is_admin ? (
              <Badge className="bg-purple-600">Global Admin</Badge>
            ) : (
              <Badge variant="secondary">Member</Badge>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium">
                {currentUserProfile?.name || authUser.email}
              </p>
              <p className="text-xs text-slate-500">{authUser.email}</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-1.5" />
              Log Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* LIVE STATS HEADER */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Total Teams
                </p>
                <p className="text-2xl font-bold">{teams.length}</p>
              </div>
              <Users className="w-6 h-6 text-blue-500" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Registered Members
                </p>
                <p className="text-2xl font-bold">{profiles.length}</p>
              </div>
              <ShieldCheck className="w-6 h-6 text-purple-500" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Pending Tasks
                </p>
                <p className="text-2xl font-bold">{pendingTasksCount}</p>
              </div>
              <Clock className="w-6 h-6 text-amber-500" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Completed Tasks
                </p>
                <p className="text-2xl font-bold">{completedTasksCount}</p>
              </div>
              <CheckSquare className="w-6 h-6 text-emerald-500" />
            </CardContent>
          </Card>
        </div>

        {/* MAIN NAVIGATION TABS */}
        <Tabs defaultValue="tasks" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="tasks">Tasks ({tasks.length})</TabsTrigger>
            <TabsTrigger value="teams">Teams ({teams.length})</TabsTrigger>
            <TabsTrigger value="announcements">
              Announcements ({announcements.length})
            </TabsTrigger>
            <TabsTrigger value="directory">
              Directory ({profiles.length})
            </TabsTrigger>
          </TabsList>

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

          {/* 4. USER DIRECTORY TAB */}
          <TabsContent value="directory">
            <Card>
              <CardContent className="pt-6 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b text-slate-500">
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3">Phone</th>
                      <th className="py-2 px-3">Teams & Roles</th>
                      <th className="py-2 px-3">System Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profiles.map((p) => {
                      const memberships = teamMembers.filter(
                        (m) => m.user_id === p.id,
                      );
                      return (
                        <tr key={p.id} className="border-b last:border-0">
                          <td className="py-3 px-3 font-medium">{p.name}</td>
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
                                variant={p.is_admin ? "default" : "outline"}
                                className="h-7 text-xs"
                                onClick={() => toggleAdminStatus(p)}
                              >
                                {p.is_admin ? "Global Admin" : "Make Admin"}
                              </Button>
                            ) : (
                              <Badge
                                variant={p.is_admin ? "default" : "secondary"}
                              >
                                {p.is_admin ? "Admin" : "User"}
                              </Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
