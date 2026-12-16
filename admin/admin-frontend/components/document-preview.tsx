"use client";
import { useEffect, useRef, useState } from "react";
import { API_BASE } from "../lib/api";

type DocumentSelection = { captainId: string; documentId: string; title: string };
export function DocumentPreview({ selection, onClose }: { selection: DocumentSelection; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    let objectUrl: string | undefined;
    async function load() {
      try {
        const response = await fetch(`${API_BASE}/api/admin/captains/${encodeURIComponent(selection.captainId)}/documents/${encodeURIComponent(selection.documentId)}`, {
          credentials: "include", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
        });
        if (!response.ok) throw new Error("Could not load document. Sign in again or check your permissions.");
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setFile({ url: objectUrl, type: blob.type.split(";")[0] });
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load document.");
      }
    }
    void load();
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [selection.captainId, selection.documentId]);
  const extensions: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
  const image = file && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type);
  return <dialog ref={dialog} className="document-preview" aria-labelledby="document-preview-title" onCancel={onClose} onClose={onClose}>
    <div className="row between"><h2 id="document-preview-title">{selection.title}</h2><button type="button" className="btn secondary" onClick={onClose}>Close</button></div>
    {!file && !error && <p role="status">Loading document…</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {file && <>
      <div className="document-preview-body">
        {image ? <img src={file.url} alt={selection.title} /> : file.type === "application/pdf" ? <iframe src={file.url} title={selection.title} /> : <p>Preview is unavailable for this file type. You can download it to view it.</p>}
      </div>
      <div className="row document-preview-footer"><a className="btn" href={file.url} download={`captain-document.${extensions[file.type] ?? "bin"}`}>Download document</a></div>
    </>}
  </dialog>;
}
