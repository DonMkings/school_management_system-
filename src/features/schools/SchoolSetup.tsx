import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SchoolSummary } from "./schoolService";

type SchoolSetupProps = {
  client: SupabaseClient;
  onCreated: (school: SchoolSummary) => void;
};

function isSetupResult(value: unknown): value is { new_school_id: string; new_school_name: string } {
  if (typeof value !== "object" || value === null) return false;
  return (
    "new_school_id" in value &&
    typeof value.new_school_id === "string" &&
    "new_school_name" in value &&
    typeof value.new_school_name === "string"
  );
}

export default function SchoolSetup({ client, onCreated }: SchoolSetupProps) {
  const [schoolName, setSchoolName] = useState("");
  const [message, setMessage] = useState("");
  const [isWorking, setIsWorking] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsWorking(true);

    try {
      const { data, error } = await client.rpc("create_school_with_owner", {
        _school_name: schoolName.trim(),
      });
      if (error) throw error;

      const result = Array.isArray(data) ? data[0] : data;
      if (!isSetupResult(result)) {
        throw new Error("School setup returned an unexpected response. Please try again.");
      }

      onCreated({
        id: result.new_school_id,
        name: result.new_school_name,
        role: "owner",
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not create the school.");
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card school-setup-card" aria-labelledby="school-setup-title">
        <a className="brand auth-brand" href="#" aria-label="SchoolDesk">
          <span className="brand-mark">S</span>
          <span>School<span className="brand-light">Desk</span></span>
        </a>

        <p className="eyebrow">FIRST STEP</p>
        <h1 id="school-setup-title">Set up your school</h1>
        <p className="auth-description">
          The first account becomes the school owner. Owner invitations and additional administrator accounts will be added in a later step.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="form-field">
            School name
            <input
              autoFocus
              onChange={(event) => setSchoolName(event.target.value)}
              placeholder="e.g. Flourish Seeds School"
              required
              value={schoolName}
            />
          </label>
          <button className="primary-button auth-submit" disabled={isWorking} type="submit">
            {isWorking ? "Setting up..." : "Create school"}
          </button>
        </form>

        {message && <p className="auth-message error" role="alert">{message}</p>}
        <p className="auth-footnote">School records are separated by database access rules.</p>
      </section>
    </main>
  );
}
