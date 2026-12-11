"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Image from "next/image";
import { Eye, EyeOff } from "lucide-react";
import { BrandLogo } from "../../components/brand-logo";
import { api } from "../../lib/api";
import riderEarnings from "../../public/rider-earnings.webp";
import everyDelivery from "../../public/every-delivery-matters.webp";
import riderJourney from "../../public/rider-journey.webp";

const posters = [
  { image: riderEarnings, title: "Your Ride. Your Earnings." },
  { image: everyDelivery, title: "Every Delivery Matters." },
  { image: riderJourney, title: "Your Journey Starts Here." },
];
const schema = z.object({
  email: z.email(),
  password: z.string().min(1, "Enter your password"),
});
export default function Login() {
  const router = useRouter(),
    client = useQueryClient(),
    [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activePoster, setActivePoster] = useState(0);
  const poster = posters[activePoster];
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  return (
    <main className="login">
      <div className="login-card">
        <section className="login-panel" aria-labelledby="login-heading">
          <div className="login-form">
            <header>
              <BrandLogo />
              <h1 id="login-heading">Welcome back</h1>
              <p className="muted">Sign in to your Pickus admin workspace.</p>
            </header>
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
              <div className="login-password">
                <label htmlFor="login-password">Password</label>
                <div className="login-password-field">
                  <input
                    id="login-password"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errors.password && (
                  <span role="alert">{errors.password.message}</span>
                )}
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="btn" disabled={isSubmitting}>
                {isSubmitting ? "Signing in…" : "Sign in"}
              </button>
              <p className="login-help muted">
                Need access or password recovery? Contact your Super Admin.
              </p>
            </form>
          </div>
        </section>
        <section className="login-art" aria-label="Pickus rider posters" aria-roledescription="carousel">
          <div className="login-poster" aria-live="polite">
            <Image
              src={poster.image}
              alt={poster.title}
              sizes="(max-width: 760px) calc(100vw - 56px), 400px"
              loading="eager"
            />
          </div>
          <div className="login-carousel-controls" role="group" aria-label="Choose a poster">
            {posters.map(({ title }, index) => (
              <button
                key={title}
                type="button"
                aria-label={title}
                aria-pressed={index === activePoster}
                onClick={() => setActivePoster(index)}
              />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
