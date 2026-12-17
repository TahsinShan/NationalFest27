"use client";
import { useState } from "react";
import { supabase } from "../supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Megaphone, Trash2 } from "lucide-react";

export function AnnouncementsPanel({
  announcements,
  profiles,
  currentUser,
  onRefresh,
}: {
  announcements: any[];
  profiles: any[];
  currentUser: any;
  onRefresh: () => void;
}) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;
    setPosting(true);
    const { error } = await supabase.from("announcements").insert({
      title,
      content,
      created_by: currentUser.id,
    });
    setPosting(false);
    if (error) return alert(error.message);
    setTitle("");
    setContent("");
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("announcements").delete().eq("id", id);
    onRefresh();
  };

  const getAuthorName = (userId: string) =>
    profiles.find((p) => p.id === userId)?.name || "Admin";

  return (
    <div className="space-y-6">
      {/* ADMIN ONLY: Post Announcement Form */}
      {currentUser?.is_admin && (
        <Card className="border-slate-300 bg-slate-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-blue-600" />
              Post Event Announcement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePost} className="space-y-3">
              <Input
                placeholder="Announcement headline (e.g., Stage Check at 3:00 PM)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Input
                placeholder="Write details for all teams and volunteers..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
              <Button type="submit" size="sm" disabled={posting}>
                {posting ? "Posting..." : "Broadcast Announcement"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ANNOUNCEMENTS FEED */}
      <div className="space-y-3">
        {announcements.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">
            No announcements posted yet.
          </p>
        ) : (
          announcements.map((item) => (
            <Card key={item.id}>
              <CardContent className="pt-5 flex justify-between items-start gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-base">{item.title}</h3>
                    <Badge variant="secondary" className="text-xs">
                      By {getAuthorName(item.created_by)}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600">{item.content}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>

                {currentUser?.is_admin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-500 hover:text-red-700"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
