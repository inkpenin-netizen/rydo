"use client";
import { useMutation } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { ErrorMessage } from "../../components/shell";

export function TestDeviceForm() {
  const send = useMutation({
    mutationFn: (body: { token: string; title: string; description: string }) =>
      api<{ accepted: boolean }>("/admin/notifications/test-device", {
        method: "POST", body: JSON.stringify(body),
      }),
    retry: false,
  });
  return <section className="card stack">
    <h2>Send to test device</h2>
    <p>Send a manual notification to a device you own. Paste its Firebase Messaging registration token. Firebase acceptance does not confirm phone delivery.</p>
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      if (send.isPending) return;
      const data = new FormData(event.currentTarget);
      send.mutate({ token: String(data.get("token")).trim(), title: String(data.get("title")).trim(), description: String(data.get("description")).trim() });
    }}>
      <label>FCM device token<input name="token" required minLength={20} maxLength={4096} autoComplete="off" /></label>
      <label>Title<input name="title" required maxLength={100} /></label>
      <label>Message<textarea name="description" required maxLength={500} /></label>
      <ErrorMessage error={send.error} />
      {send.isSuccess && <p role="status">Firebase accepted the test notification. Check your phone.</p>}
      <button className="btn" type="submit" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send test notification"}</button>
    </form>
  </section>;
}
