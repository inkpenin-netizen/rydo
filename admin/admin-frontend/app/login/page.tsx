"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "../../components/brand-logo";
import { api } from "../../lib/api";
const schema = z.object({
  email: z.email(),
  password: z.string().min(1, "Enter your password"),
});
export default function Login() {
  const router = useRouter(),
    client = useQueryClient(),
    [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  return (
    <main className="login">
      <section className="login-art">
        <div className="login-art-brand">
          <BrandLogo />
        </div>
        <div>
          <span className="badge">OPERATIONS WORKSPACE</span>
          <h1 style={{ marginTop: 24 }}>
            Care in motion.
            <br />
            Control in one place.
          </h1>
          <p>
            Manage your team and access securely as you build your medical
            delivery operations.
          </p>
        </div>
        <small>Authorized administrators only</small>
      </section>
      <section className="login-form">
        <div className="login-form-brand">
          <BrandLogo />
        </div>
        <h1>Welcome back</h1>
        <p className="muted" style={{ marginBottom: 28 }}>
          Sign in to your administration workspace.
        </p>
        <form
          className="stack"
          onSubmit={handleSubmit(async (body) => {
            setError("");
            try {
              await api("/auth/login", {
                method: "POST",
                body: JSON.stringify(body),
              });
              client.clear();
              router.replace("/");
            } catch (e) {
              setError((e as Error).message);
            }
          })}
        >
          <label>
            Email address
            <input
              autoComplete="username"
              type="email"
              {...register("email")}
            />
            {errors.email && <span role="alert">{errors.email.message}</span>}
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              type="password"
              {...register("password")}
            />
            {errors.password && (
              <span role="alert">{errors.password.message}</span>
            )}
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
            <ArrowRight size={17} />
          </button>
          <p className="muted" style={{ fontSize: 12, lineHeight: 1.7 }}>
            Need access or password recovery? Contact your Super Admin. Public
            admin registration is disabled.
          </p>
        </form>
      </section>
    </main>
  );
}
