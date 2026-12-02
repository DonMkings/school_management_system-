import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type AuthMode = "sign-in" | "sign-up";

type AuthScreenProps = {
  client: SupabaseClient;
};

export default function AuthScreen({ client }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isWorking, setIsWorking] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    setIsWorking(true);

    try {
      if (mode === "sign-in") {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return;
      }

      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;

      if (data.session) {
        setMessage("Your account is ready. Set up your school next.");
      } else {
        setMessage("Check your email to confirm your account, then return here and sign in.");
      }
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "We could not complete sign-in.");
    } finally {
      setIsWorking(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setIsError(false);
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="brand auth-brand" href="#" aria-label="SchoolDesk">
          <span className="brand-mark">S</span>
          <span>School<span className="brand-light">Desk</span></span>
        </a>

        <p className="eyebrow">SCHOOL WORKSPACE</p>
        <h1 id="auth-title">{mode === "sign-in" ? "Welcome back" : "Create your admin account"}</h1>
        <p className="auth-description">
          {mode === "sign-in"
            ? "Sign in to open your school's question bank."
            : "Create the first account for your school, then set up the workspace."}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Account action">
          <button
            aria-selected={mode === "sign-in"}
            className={mode === "sign-in" ? "auth-tab selected" : "auth-tab"}
            onClick={() => changeMode("sign-in")}
            role="tab"
            type="button"
          >Sign in</button>
          <button
            aria-selected={mode === "sign-up"}
            className={mode === "sign-up" ? "auth-tab selected" : "auth-tab"}
            onClick={() => changeMode("sign-up")}
            role="tab"
            type="button"
          >Create account</button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="form-field">
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label className="form-field">
            Password
            <input
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              required
              type="password"
              value={password}
            />
          </label>
          <button className="primary-button auth-submit" disabled={isWorking} type="submit">
            {isWorking ? "Please wait..." : mode === "sign-in" ? "Sign in" : "Create account"}
          </button>
        </form>

        {message && (
          <p className={isError ? "auth-message error" : "auth-message"} role={isError ? "alert" : "status"}>
            {message}
          </p>
        )}
        <p className="auth-footnote">
          This school system has its own app accounts. Your Supabase dashboard account is separate.
        </p>
      </section>
    </main>
  );
}
