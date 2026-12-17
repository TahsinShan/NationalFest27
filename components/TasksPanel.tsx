"use client";
import { useState } from "react";
import { supabase } from "../supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlusCircle, Clock, Trash2 } from "lucide-react";

export function TasksPanel({
  tasks,
  teams,
  teamMembers,
  profiles,
  currentUser,
  onRefresh,
}: {
  tasks: any[];
  teams: any[];
  teamMembers: any[];
  profiles: any[];
  currentUser: any;
  onRefresh: () => void;
}) {
  // Filter state: 'all' | 'my_teams' | 'assigned_to_me'
  const [filter, setFilter] = useState("all");

  // New Task form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [teamId, setTeamId] = useState("");
  const [priority, setPriority] = useState("medium");
  const [dueTime, setDueTime] = useState("");
  const [assignedTo, setAssignedTo] = useState("unassigned");
  const [submitting, setSubmitting] = useState(false);

  // Determine which teams this user belongs to
  const myMemberships = teamMembers.filter(
    (m) => m.user_id === currentUser?.id,
  );
  const myTeamIds = myMemberships.map((m) => m.team_id);

  const creatableTeams = currentUser?.is_admin
    ? teams
    : teams.filter((t) =>
        myMemberships.some(
          (m) =>
            m.team_id === t.id && (m.role === "lead" || m.role === "asst_lead"),
        ),
      );

  const canCreateTasks = creatableTeams.length > 0;

  // Filter members belonging to the currently selected team in the "Create Task" dropdown
  const selectedTeamMembers = teamMembers
    .filter((m) => m.team_id === teamId)
    .map((m) => profiles.find((p) => p.id === m.user_id))
    .filter(Boolean);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !teamId)
      return alert("Please enter a task title and select a team.");

    setSubmitting(true);
    const { error } = await supabase.from("tasks").insert({
      team_id: teamId,
      title,
      description,
      priority,
      due_time: dueTime || null,
      assigned_to: assignedTo === "unassigned" ? null : assignedTo,
      status: "todo",
      created_by: currentUser.id,
    });
    setSubmitting(false);

    if (error) return alert(error.message);
    setTitle("");
    setDescription("");
    setDueTime("");
    setAssignedTo("unassigned");
    onRefresh();
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    const { error } = await supabase
      .from("tasks")
      .update({ status: newStatus })
      .eq("id", taskId);
    if (error) return alert(error.message);
    onRefresh();
  };

  const handleDeleteTask = async (taskId: string) => {
    await supabase.from("tasks").delete().eq("id", taskId);
    onRefresh();
  };

  // Only Global Admins or members of that specific team can update task status
  const canUpdateStatus = (taskTeamId: string) => {
    if (currentUser?.is_admin) return true;
    return myTeamIds.includes(taskTeamId);
  };

  // Check if current user can delete a specific task (Admin or Lead/Asst Lead of that task's team)
  const canDeleteTask = (taskTeamId: string) => {
    if (currentUser?.is_admin) return true;
    return myMemberships.some(
      (m) =>
        m.team_id === taskTeamId &&
        (m.role === "lead" || m.role === "asst_lead"),
    );
  };

  // Apply selected filter
  const visibleTasks = tasks.filter((task) => {
    if (filter === "my_teams") return myTeamIds.includes(task.team_id);
    if (filter === "assigned_to_me")
      return task.assigned_to === currentUser?.id;
    return true;
  });

  const priorityBadge = (p: string) => {
    if (p === "high") return <Badge variant="destructive">High</Badge>;
    if (p === "medium") return <Badge className="bg-amber-500">Medium</Badge>;
    return <Badge variant="secondary">Low</Badge>;
  };

  const statusBadge = (status: string) => {
    if (status === "done")
      return <Badge className="bg-emerald-600">Done</Badge>;
    if (status === "in_progress")
      return <Badge className="bg-blue-600">In Progress</Badge>;
    return <Badge variant="secondary">To Do</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* LEAD / ASST LEAD / ADMIN ONLY: Create Task Form */}
      {canCreateTasks && (
        <Card className="border-slate-300 bg-slate-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-blue-600" />
              Post New Team Task
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTask} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">Team *</Label>
                  <Select
                    value={teamId}
                    onValueChange={(val) => {
                      setTeamId(val ?? "");
                      setAssignedTo("unassigned");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose team">
                        {teams.find((t) => t.id === teamId)?.name}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {creatableTeams.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Task Title *</Label>
                  <Input
                    placeholder="e.g., Test wireless mics on Main Stage"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label className="text-xs">Assign To (Optional)</Label>
                  <Select
                    value={assignedTo}
                    onValueChange={(val) => setAssignedTo(val ?? "unassigned")}
                    disabled={!teamId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Unassigned (Open to team)">
                        {assignedTo === "unassigned"
                          ? "Unassigned (Anyone)"
                          : profiles.find((p) => p.id === assignedTo)?.name}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">
                        Unassigned (Anyone)
                      </SelectItem>
                      {selectedTeamMembers.map((member: any) => (
                        <SelectItem key={member.id} value={member.id}>
                          {member.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div className="md:col-span-2">
                  <Label className="text-xs">Instructions / Notes</Label>
                  <Input
                    placeholder="Extra details, location, or checklist..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div>
                  <Label className="text-xs">Priority</Label>
                  <Select
                    value={priority}
                    onValueChange={(val) => setPriority(val ?? "medium")}
                  >
                    <SelectTrigger>
                      <SelectValue>
                        <span className="capitalize">{priority}</span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Due Time</Label>
                  <Input
                    placeholder="e.g., 2:30 PM"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Adding Task..." : "Publish Task"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
          >
            All Tasks ({tasks.length})
          </Button>
          <Button
            size="sm"
            variant={filter === "my_teams" ? "default" : "outline"}
            onClick={() => setFilter("my_teams")}
          >
            My Teams (
            {tasks.filter((t) => myTeamIds.includes(t.team_id)).length})
          </Button>
          <Button
            size="sm"
            variant={filter === "assigned_to_me" ? "default" : "outline"}
            onClick={() => setFilter("assigned_to_me")}
          >
            Assigned to Me (
            {tasks.filter((t) => t.assigned_to === currentUser?.id).length})
          </Button>
        </div>
      </div>

      {/* TASK CARDS */}
      <div className="space-y-3">
        {visibleTasks.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">
            No tasks match this filter.
          </p>
        ) : (
          visibleTasks.map((task) => {
            const team = teams.find((t) => t.id === task.team_id);
            const assignee = profiles.find((p) => p.id === task.assigned_to);

            return (
              <Card
                key={task.id}
                className={
                  task.status === "done" ? "opacity-70 bg-slate-50" : ""
                }
              >
                <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-semibold">
                        {team?.name || "Team"}
                      </Badge>
                      {priorityBadge(task.priority)}
                      {task.due_time && (
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {task.due_time}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-semibold text-base ${
                        task.status === "done"
                          ? "line-through text-slate-500"
                          : ""
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="text-sm text-slate-600">
                        {task.description}
                      </p>
                    )}

                    <p className="text-xs text-slate-500">
                      Assigned to:{" "}
                      <span className="font-medium text-slate-700">
                        {assignee ? assignee.name : "Open to anyone in team"}
                      </span>
                    </p>
                  </div>

                  {/* STATUS UPDATER (Admins + Team Members ONLY) + DELETE (Leads/Admins) */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {canUpdateStatus(task.team_id) ? (
                      <Select
                        value={task.status}
                        onValueChange={(val) =>
                          val && handleStatusChange(task.id, val)
                        }
                      >
                        <SelectTrigger className="w-[145px] h-9">
                          <SelectValue>
                            {task.status === "in_progress"
                              ? "In Progress"
                              : task.status === "done"
                                ? "Done"
                                : "To Do"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">
                            In Progress
                          </SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      statusBadge(task.status)
                    )}

                    {canDeleteTask(task.team_id) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => handleDeleteTask(task.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
