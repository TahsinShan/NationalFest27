"use client";
import { useState } from "react";
import { supabase } from "../supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, UserPlus, Trash2, Shield, Search, X } from "lucide-react";

export function TeamsPanel({
  teams,
  teamMembers,
  profiles,
  currentUser,
  onRefresh,
}: {
  teams: any[];
  teamMembers: any[];
  profiles: any[];
  currentUser: any;
  onRefresh: () => void;
}) {
  // New Team state (Admin)
  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [maxAsst, setMaxAsst] = useState("2");

  // Searchable Assign Member state per team (Admin)
  const [userSearch, setUserSearch] = useState<Record<string, string>>({});
  const [dropdownOpen, setDropdownOpen] = useState<Record<string, boolean>>({});
  const [selectedUser, setSelectedUser] = useState<Record<string, string>>({});
  const [selectedRole, setSelectedRole] = useState<Record<string, string>>({});

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName) return;
    const { error } = await supabase.from("teams").insert({
      name: teamName,
      description: teamDesc,
      max_asst_leads: parseInt(maxAsst) || 2,
    });
    if (error) return alert(error.message);
    setTeamName("");
    setTeamDesc("");
    setMaxAsst("2");
    onRefresh();
  };

  const handleUpdateMaxAsst = async (teamId: string, newMax: number) => {
    if (newMax < 0) return;
    const { error } = await supabase
      .from("teams")
      .update({ max_asst_leads: newMax })
      .eq("id", teamId);
    if (error) return alert(error.message);
    onRefresh();
  };

  const handleAssignMember = async (team: any) => {
    const userId = selectedUser[team.id];
    const role = selectedRole[team.id] || "volunteer";
    if (!userId)
      return alert("Please click a user from the search list first.");

    const membersOfTeam = teamMembers.filter((m) => m.team_id === team.id);

    // Enforce 1 Team Lead rule (allow updating if it's the same user)
    if (
      role === "lead" &&
      membersOfTeam.some((m) => m.role === "lead" && m.user_id !== userId)
    ) {
      return alert(
        "This team already has a Team Lead. Remove the current lead first.",
      );
    }

    // Enforce changeable max_asst_leads rule
    const currentAsstCount = membersOfTeam.filter(
      (m) => m.role === "asst_lead" && m.user_id !== userId,
    ).length;
    if (role === "asst_lead" && currentAsstCount >= team.max_asst_leads) {
      return alert(
        `This team already has the maximum (${team.max_asst_leads}) Assistant Leads.`,
      );
    }

    const { error } = await supabase
      .from("team_members")
      .upsert(
        { team_id: team.id, user_id: userId, role },
        { onConflict: "team_id,user_id" },
      );
    if (error) return alert(error.message);

    // Clear input after adding
    setSelectedUser((prev) => ({ ...prev, [team.id]: "" }));
    setUserSearch((prev) => ({ ...prev, [team.id]: "" }));
    setDropdownOpen((prev) => ({ ...prev, [team.id]: false }));
    onRefresh();
  };

  const handleRemoveMember = async (memberId: string) => {
    await supabase.from("team_members").delete().eq("id", memberId);
    onRefresh();
  };

  const handleDeleteTeam = async (teamId: string) => {
    if (!confirm("Delete this team and all its tasks?")) return;
    await supabase.from("teams").delete().eq("id", teamId);
    onRefresh();
  };

  const roleBadge = (role: string) => {
    if (role === "lead")
      return <Badge className="bg-amber-600">Team Lead</Badge>;
    if (role === "asst_lead")
      return <Badge className="bg-blue-600">Asst. Lead</Badge>;
    return <Badge variant="secondary">Volunteer</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* ADMIN ONLY: Create Team Form */}
      {currentUser?.is_admin && (
        <Card className="border-slate-300 bg-slate-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" />
              Create New Event Team
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateTeam}
              className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
            >
              <div>
                <Label className="text-xs">Team Name</Label>
                <Input
                  placeholder="e.g., Stage & Sound"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label className="text-xs">Description</Label>
                <Input
                  placeholder="Audio, mics, lighting..."
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">Max Asst. Leads</Label>
                <Input
                  type="number"
                  min={0}
                  max={10}
                  value={maxAsst}
                  onChange={(e) => setMaxAsst(e.target.value)}
                />
              </div>
              <Button type="submit">Create Team</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TEAMS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {teams.map((team) => {
          const members = teamMembers.filter((m) => m.team_id === team.id);
          const asstCount = members.filter(
            (m) => m.role === "asst_lead",
          ).length;

          // Filter all profiles by name, email, or phone
          const query = (userSearch[team.id] || "").trim().toLowerCase();
          const matchingUsers = profiles.filter((p) => {
            if (!query) return true;
            const nameMatch = (p.name || "").toLowerCase().includes(query);
            const emailMatch = (p.email || "").toLowerCase().includes(query);
            const phoneMatch = (p.phone || "").toLowerCase().includes(query);
            return nameMatch || emailMatch || phoneMatch;
          });

          const isUserSelected = Boolean(selectedUser[team.id]);

          return (
            <Card
              key={team.id}
              className="flex flex-col justify-between overflow-visible"
            >
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Users className="w-4 h-4 text-slate-600" />
                      {team.name}
                    </CardTitle>
                    {team.description && (
                      <CardDescription>{team.description}</CardDescription>
                    )}
                  </div>
                  {currentUser?.is_admin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-500 h-8 w-8"
                      onClick={() => handleDeleteTeam(team.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>

                {/* Asst Lead Slot Counter + Admin Slot Adjuster */}
                <div className="flex items-center gap-2 pt-2 text-xs text-slate-500">
                  <span>
                    Asst. Leads:{" "}
                    <b>
                      {asstCount} / {team.max_asst_leads}
                    </b>
                  </span>
                  {currentUser?.is_admin && (
                    <div className="flex items-center gap-1 ml-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() =>
                          handleUpdateMaxAsst(team.id, team.max_asst_leads - 1)
                        }
                      >
                        -
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() =>
                          handleUpdateMaxAsst(team.id, team.max_asst_leads + 1)
                        }
                      >
                        +
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Member List */}
                <div className="space-y-2">
                  {members.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No members assigned yet.
                    </p>
                  ) : (
                    members.map((m) => {
                      const person = profiles.find((p) => p.id === m.user_id);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-md border text-sm"
                        >
                          <div>
                            <p className="font-medium">
                              {person?.name || "Unknown"}
                            </p>
                            <p className="text-xs text-slate-400">
                              {person?.phone || person?.email}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {roleBadge(m.role)}
                            {currentUser?.is_admin && (
                              <button
                                onClick={() => handleRemoveMember(m.id)}
                                className="text-xs text-red-500 hover:underline"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* ADMIN ONLY: Searchable User Picker + Role Assign */}
                {currentUser?.is_admin && (
                  <div className="pt-3 border-t space-y-2">
                    <Label className="text-xs text-slate-500">
                      Assign / Update Member in {team.name}
                    </Label>

                    <div className="flex flex-col sm:flex-row gap-2">
                      {/* Searchable User Input */}
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
                        <Input
                          placeholder="Type name, email, or phone..."
                          className={`pl-8 pr-7 h-9 text-xs ${
                            isUserSelected
                              ? "border-emerald-500 bg-emerald-50/40 font-medium"
                              : ""
                          }`}
                          value={userSearch[team.id] || ""}
                          onFocus={() =>
                            setDropdownOpen((prev) => ({
                              ...prev,
                              [team.id]: true,
                            }))
                          }
                          onBlur={() => {
                            // Delay closing slightly so onMouseDown on an item registers first
                            setTimeout(() => {
                              setDropdownOpen((prev) => ({
                                ...prev,
                                [team.id]: false,
                              }));
                            }, 150);
                          }}
                          onChange={(e) => {
                            setSelectedUser((prev) => ({
                              ...prev,
                              [team.id]: "",
                            }));
                            setUserSearch((prev) => ({
                              ...prev,
                              [team.id]: e.target.value,
                            }));
                            setDropdownOpen((prev) => ({
                              ...prev,
                              [team.id]: true,
                            }));
                          }}
                        />
                        {userSearch[team.id] && (
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedUser((prev) => ({
                                ...prev,
                                [team.id]: "",
                              }));
                              setUserSearch((prev) => ({
                                ...prev,
                                [team.id]: "",
                              }));
                              setDropdownOpen((prev) => ({
                                ...prev,
                                [team.id]: true,
                              }));
                            }}
                            className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Search Results Dropdown */}
                        {dropdownOpen[team.id] && (
                          <div className="absolute left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-xl">
                            {matchingUsers.length === 0 ? (
                              <p className="p-3 text-xs text-slate-400">
                                No users found matching &ldquo;
                                {userSearch[team.id]}&rdquo;
                              </p>
                            ) : (
                              matchingUsers.map((p) => {
                                const existingMember = members.find(
                                  (m) => m.user_id === p.id,
                                );
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setSelectedUser((prev) => ({
                                        ...prev,
                                        [team.id]: p.id,
                                      }));
                                      setUserSearch((prev) => ({
                                        ...prev,
                                        [team.id]: p.name,
                                      }));
                                      if (existingMember) {
                                        setSelectedRole((prev) => ({
                                          ...prev,
                                          [team.id]: existingMember.role,
                                        }));
                                      }
                                      setDropdownOpen((prev) => ({
                                        ...prev,
                                        [team.id]: false,
                                      }));
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 border-b last:border-0 flex items-center justify-between"
                                  >
                                    <div>
                                      <p className="font-medium text-slate-800">
                                        {p.name}
                                      </p>
                                      <p className="text-[11px] text-slate-500">
                                        {p.email}{" "}
                                        {p.phone ? `• ${p.phone}` : ""}
                                      </p>
                                    </div>
                                    {existingMember && (
                                      <Badge
                                        variant="outline"
                                        className="text-[10px]"
                                      >
                                        In team ({existingMember.role})
                                      </Badge>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>

                      {/* Clean Styled Role Select */}
                      <select
                        value={selectedRole[team.id] || "volunteer"}
                        onChange={(e) =>
                          setSelectedRole((prev) => ({
                            ...prev,
                            [team.id]: e.target.value,
                          }))
                        }
                        className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-xs focus:outline-none focus:ring-2 focus:ring-slate-400"
                      >
                        <option value="lead">Team Lead</option>
                        <option value="asst_lead">Asst. Lead</option>
                        <option value="volunteer">Volunteer</option>
                      </select>

                      <Button
                        size="sm"
                        className="h-9 text-xs"
                        onClick={() => handleAssignMember(team)}
                      >
                        <UserPlus className="w-3.5 h-3.5 mr-1" />
                        Assign
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
