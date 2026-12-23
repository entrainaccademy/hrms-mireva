"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";
import styles from "./login.module.css";

export default function LoginPage() {
  const { login, loginWithPhone, employee } = useAuth();
  const router = useRouter();
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (employee) {
      router.replace("/dashboard");
    }
  }, [employee, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (method === "email") await login(email, password);
      else await loginWithPhone(phone);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.brandPanel} aria-label="Mireva Café">
          <div className={styles.brandHeader}>
            <Image src="/logo.png" alt="Mireva" width={96} height={131} priority className={styles.logo} />
          </div>
          <div className={styles.artwork} aria-hidden="true">
            <Image src="/login-illustration.svg" alt="" fill sizes="(max-width: 760px) 80vw, 50vw" priority />
          </div>
          <div className={styles.brandFooter}>
            <p>Great teams make great days.</p>
          </div>
        </section>
        <section className={styles.formPanel} aria-labelledby="login-heading">
          <div className={styles.formWrap}>
            <p className={styles.eyebrow}>WELCOME BACK</p>
            <h1 id="login-heading">Login</h1>
            <div role="tablist" aria-label="Login method" className={styles.methodToggle}>
              <button type="button" role="tab" aria-selected={method === "email"} onClick={() => { setMethod("email"); setError(null); }} className={styles.methodTab}>Email</button>
              <button type="button" role="tab" aria-selected={method === "phone"} onClick={() => { setMethod("phone"); setError(null); }} className={styles.methodTab}>Phone</button>
            </div>
            <form onSubmit={handleSubmit} className={styles.form}>
              {method === "email" ? (
                <>
                  <div className={styles.field}>
                    <label htmlFor="email">Email address</label>
                    <input id="email" type="email" autoComplete="email" placeholder="you@mireva.com" required value={email} onChange={(event) => setEmail(event.target.value)} />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="password">Password</label>
                    <div className={styles.passwordField}>
                      <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required value={password} onChange={(event) => setPassword(event.target.value)} />
                      <button type="button" className={styles.passwordToggle} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                        {showPassword ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className={styles.field}>
                  <label htmlFor="phone">Phone number</label>
                  <input id="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="10-digit mobile number" pattern="\d{10}" title="Phone number must be 10 digits" maxLength={10} required value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))} />
                </div>
              )}
              {error && <p className={styles.error} role="alert">{error}</p>}
              <button type="submit" disabled={submitting} className={styles.submit}>
                {submitting && <Loader2 className="size-5 animate-spin" aria-hidden="true" />}
                <span>{submitting ? "Signing in..." : "Sign in"}</span>
                {!submitting && <ArrowRight className="size-5" aria-hidden="true" />}
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
