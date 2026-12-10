"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Plus, ShieldCheck, X } from "lucide-react";
import { api, type Role, type Admin } from "../../../lib/api";
import { Guard, ErrorMessage } from "../../../components/shell";
function Roles() {
  const client = useQueryClient(),
    dialog = useRef<HTMLDialogElement>(null),
    [edit, setEdit] = useState<Role | null>(null);
  const me = useQuery<Admin>({ queryKey: ["me"] }),
    roles = useQuery({
      queryKey: ["roles"],
      queryFn: () => api<Role[]>("/roles"),
    }),
    permissions = useQuery({
      queryKey: ["permissions"],
      queryFn: () => api<string[]>("/permissions"),
    });
  const save = useMutation({
    mutationFn: (body: { name: string; permissions: string[] }) =>
      api(edit ? `/roles/${edit.id}` : "/roles", {
        method: edit ? "PATCH" : "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["roles"] });
      dialog.current?.close();
    },
  });
  return (
    <div className="stack">
      <div className="row between">
        <div>
          <h1>Roles & permissions</h1>
          <p className="muted">
            Give each administrator the access their work requires.
          </p>
        </div>
        {me.data?.superAdmin && (
          <button
            className="btn"
            onClick={() => {
              setEdit(null);
              save.reset();
              dialog.current?.showModal();
            }}
          >
            <Plus size={16} />
            Create role
          </button>
        )}
      </div>
      <ErrorMessage error={roles.error} />
      {roles.isPending ? (
        <div className="skeleton" />
      ) : roles.data?.length === 0 ? (
        <div className="card">
          <h2>No custom roles yet</h2>
          <p className="muted">
            Create a role and choose its permissions to get started.
          </p>
        </div>
      ) : (
        <div className="two-col">
          {roles.data?.map((r) => (
            <section className="card stack" key={r.id}>
              <div className="row between">
                <h2 className="row">
                  <ShieldCheck size={20} />
                  {r.name}
                </h2>
                {me.data?.superAdmin && (
                  <button
                    className="btn secondary"
                    onClick={() => {
                      setEdit(r);
                      save.reset();
                      dialog.current?.showModal();
                    }}
                  >
                    Edit role
                  </button>
                )}
              </div>
              <div className="permission-grid">
                {r.permissions.map((p) => (
                  <span className="badge" key={p}>
                    {p.replaceAll(".", " / ")}
                  </span>
                ))}
              </div>
              {!r.permissions.length && (
                <p className="muted">No permissions assigned.</p>
              )}
            </section>
          ))}
        </div>
      )}
      <dialog ref={dialog}>
        <div className="row between">
          <h2>{edit ? "Edit role" : "Create role"}</h2>
          <button
            className="btn secondary"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={16} />
          </button>
        </div>
        <form
          key={edit?.id ?? `new-${dialog.current?.open}`}
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            save.mutate({
              name: String(data.get("name")),
              permissions: data.getAll("permissions").map(String),
            });
          }}
        >
          <label>
            Role name
            <input
              name="name"
              minLength={2}
              maxLength={80}
              required
              defaultValue={edit?.name}
            />
          </label>
          <fieldset>
            <legend>Permission matrix</legend>
            <ErrorMessage error={permissions.error} />
            <div className="permission-grid">
              {permissions.data?.map((p) => (
                <label className="permission" key={p}>
                  <input
                    type="checkbox"
                    name="permissions"
                    value={p}
                    defaultChecked={edit?.permissions.includes(p)}
                  />
                  {p.replaceAll(".", " / ")}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="muted">
            Creating accounts and changing access remain restricted to Super
            Admins. Permissions are enforced on the server.
          </p>
          <ErrorMessage error={save.error} />
          <button
            className="btn"
            disabled={save.isPending || !permissions.data}
          >
            Save role
          </button>
        </form>
      </dialog>
    </div>
  );
}
export default function Page() {
  return (
    <Guard permission="roles.view">
      <Roles />
    </Guard>
  );
}
