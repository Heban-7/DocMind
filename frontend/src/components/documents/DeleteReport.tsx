"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useConversations } from "@/context/ChatContext";
import { deleteDocument } from "@/lib/api";

/** Deletes a report for good, after asking; then opens a new chat. */
export default function DeleteReport({ docId, fileName }: { docId: string; fileName: string }) {
  const router = useRouter();
  const { forget } = useConversations();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (deleting) return;
    setAsking(false);
    setError(null);
  };

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteDocument(docId);
      forget(docId);
      // replaced, so that Back does not lead to a report that is gone
      router.replace("/dashboard");
    } catch (e) {
      setError((e as Error).message);
      setDeleting(false);
    }
  };

  return (
    <>
      <Button variant="secondary" size="sm" icon="delete" onClick={() => setAsking(true)}>
        Delete report
      </Button>
      <Modal open={asking} onClose={close} title="Delete this report?" className="w-full max-w-md space-y-4 p-6">
        <p className="text-body text-graphite">
          <span className="font-bold break-words text-ink">{fileName}</span> is removed with its fields and the chats about it. This cannot be undone.
        </p>
        {error && (
          <p role="alert" className="rounded-md bg-query-wash px-4 py-3 text-small text-query">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="quiet" onClick={close} disabled={deleting}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => void remove()} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete report"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
