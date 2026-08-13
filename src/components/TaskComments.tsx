"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { formatDistanceToNow } from "date-fns";

type Comment = {
  id: string;
  text: string;
  author: { name: string; email: string };
  createdAt: string;
};

type Props = {
  taskId: string;
  canComment: boolean;
};

export function TaskComments({ taskId, canComment }: Props) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ comments: Comment[] }>({
    queryKey: ["task-comments", taskId],
    queryFn: () => apiFetch(`/api/tasks/${taskId}/comments`),
  });

  const postComment = useMutation({
    mutationFn: (text: string) =>
      apiFetch(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    onSuccess: () => {
      setText("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["task-comments", taskId] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : "failed to post comment"),
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    postComment.mutate(text);
  }

  return (
    <div className="mt-6 border-t border-border pt-4">
      <h3 className="text-sm font-semibold mb-3">comments</h3>

      {isLoading ? (
        <p className="text-xs text-muted">loading comments...</p>
      ) : data?.comments.length === 0 ? (
        <p className="text-xs text-muted mb-4">no comments yet.</p>
      ) : (
        <div className="space-y-4 mb-4 max-h-48 overflow-y-auto">
          {data?.comments.map((c) => (
            <div key={c.id} className="text-sm border border-border p-3 rounded bg-bg">
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-white">{c.author.name}</span>
                <span className="text-xs text-muted">
                  {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                </span>
              </div>
              <p className="text-gray-300 whitespace-pre-wrap">{c.text}</p>
            </div>
          ))}
        </div>
      )}

      {canComment && (
        <form onSubmit={onSubmit} className="mt-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="add a comment..."
            rows={2}
            className="w-full rounded-md bg-bg border border-border px-3 py-2 text-sm focus:border-accent focus:outline-none mb-2"
          />
          {error && <p className="text-xs text-red-400 mb-2">{error}</p>}
          <button
            type="submit"
            disabled={postComment.isPending || !text.trim()}
            className="text-xs px-3 py-1.5 rounded-md bg-accent text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {postComment.isPending ? "posting..." : "post comment"}
          </button>
        </form>
      )}
    </div>
  );
}
