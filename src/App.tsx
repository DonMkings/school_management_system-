import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import AuthScreen from "./features/auth/AuthScreen";
import SchoolSetup from "./features/schools/SchoolSetup";
import { getUserSchool, type SchoolSummary } from "./features/schools/schoolService";
import { supabase } from "./lib/supabase";
import { sampleQuestions } from "./features/question-bank/questionBankData";
import type { NewQuestion, Question } from "./types/question";

type Page = "Overview" | "Question Bank" | "Students" | "Classes" | "Notes & AI";

const navigation: Page[] = ["Overview", "Question Bank", "Students", "Classes", "Notes & AI"];
const storageKey = "schooldesk.questions";

function readQuestions(): Question[] {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? (JSON.parse(saved) as Question[]) : sampleQuestions;
  } catch {
    return sampleQuestions;
  }
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [school, setSchool] = useState<SchoolSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let alive = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!alive) return;
      setSession(nextSession);
      setSchool(null);
      setStatusMessage("");
      setLoading(false);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setStatusMessage(error.message);
      setSession(data.session);
      setLoading(false);
    });

    return () => {
      alive = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user.id) {
      setSchool(null);
      return;
    }

    let alive = true;
    setLoading(true);
    void getUserSchool(supabase, session.user.id)
      .then((nextSchool) => {
        if (alive) {
          setSchool(nextSchool);
          setStatusMessage("");
        }
      })
      .catch((error: unknown) => {
        if (alive) setStatusMessage(error instanceof Error ? error.message : "Could not load your school.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [session]);

  if (!supabase) {
    return (
      <main className="auth-page">
        <section className="auth-card state-card">
          <span className="brand-mark">S</span>
          <p className="eyebrow">SETUP REQUIRED</p>
          <h1>Connect your Supabase project</h1>
          <p className="auth-description">Copy <code>.env.example</code> to <code>.env.local</code>, then add your project's URL and publishable key. Restart the dev server after saving.</p>
        </section>
      </main>
    );
  }

  if (loading && !session) {
    return <main className="auth-page"><section className="auth-card state-card"><p className="eyebrow">SCHOOL WORKSPACE</p><h1>Loading your account...</h1></section></main>;
  }

  if (!session) {
    return <AuthScreen client={supabase} />;
  }

  if (loading) {
    return <main className="auth-page"><section className="auth-card state-card"><p className="eyebrow">SCHOOL WORKSPACE</p><h1>Loading your school...</h1></section></main>;
  }

  if (statusMessage) {
    return (
      <main className="auth-page">
        <section className="auth-card state-card">
          <p className="eyebrow">SCHOOL WORKSPACE</p>
          <h1>We could not load your workspace</h1>
          <p className="auth-message error" role="alert">{statusMessage}</p>
          <div className="state-actions">
            <button className="secondary-button" onClick={() => window.location.reload()} type="button">Try again</button>
            <button className="primary-button" onClick={() => void supabase.auth.signOut()} type="button">Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  if (!school) {
    return <SchoolSetup client={supabase} onCreated={setSchool} />;
  }

  return (
    <SchoolWorkspace
      school={school}
      userEmail={session.user.email ?? ""}
      onSignOut={() => void supabase.auth.signOut()}
    />
  );
}

function SchoolWorkspace(props: { school: SchoolSummary; userEmail: string; onSignOut: () => void }) {
  const [activePage, setActivePage] = useState<Page>("Question Bank");
  const [questions, setQuestions] = useState<Question[]>(readQuestions);
  const [searchText, setSearchText] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All subjects");
  const [showForm, setShowForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [notice, setNotice] = useState("");

  function saveQuestions(nextQuestions: Question[]) {
    setQuestions(nextQuestions);
    localStorage.setItem(storageKey, JSON.stringify(nextQuestions));
  }

  const subjects = useMemo(
    () => ["All subjects", ...new Set(questions.map((question) => question.subject))],
    [questions],
  );

  const visibleQuestions = questions.filter((question) => {
    const search = searchText.trim().toLowerCase();
    const matchesSearch =
      search.length === 0 ||
      [question.prompt, question.topic, question.subject].some((value) =>
        value.toLowerCase().includes(search),
      );
    const matchesSubject =
      subjectFilter === "All subjects" || question.subject === subjectFilter;
    return matchesSearch && matchesSubject;
  });

  function saveQuestion(question: NewQuestion) {
    if (editingQuestion) {
      const updatedQuestions = questions.map((savedQuestion) =>
        savedQuestion.id === editingQuestion.id
          ? { ...question, id: editingQuestion.id }
          : savedQuestion,
      );
      saveQuestions(updatedQuestions);
      setNotice("Question updated in this browser.");
    } else {
      const newQuestion: Question = {
        ...question,
        id: crypto.randomUUID(),
      };
      saveQuestions([newQuestion, ...questions]);
      setNotice("Question added to this browser.");
    }

    setShowForm(false);
    setEditingQuestion(null);
    window.setTimeout(() => setNotice(""), 3000);
  }

  function deleteQuestion(id: string) {
    const nextQuestions = questions.filter((question) => question.id !== id);
    saveQuestions(nextQuestions);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="SchoolDesk home">
          <span className="brand-mark">S</span>
          <span>School<span className="brand-light">Desk</span></span>
        </a>

        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map((page) => (
            <button
              className={activePage === page ? "nav-item active" : "nav-item"}
              key={page}
              onClick={() => setActivePage(page)}
              type="button"
            >
              <span className="nav-icon" aria-hidden="true">{iconFor(page)}</span>
              <span>{page}</span>
              {page === "Question Bank" && <span className="nav-count">{questions.length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-note">
          <span className="note-spark">✦</span>
          <p>Built for clear, simple school work.</p>
          <span>More tools will be added step by step.</span>
        </div>
        <div className="profile">
          <div className="avatar">{props.userEmail.slice(0, 2).toUpperCase() || "S"}</div>
          <div>
            <strong>{props.userEmail || "School user"}</strong>
            <span>{props.school.name} · {props.school.role}</span>
          </div>
          <button className="sign-out-button" onClick={props.onSignOut} type="button">Sign out</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">{props.school.name} <span>/</span> {activePage}</div>
          <div className="topbar-actions">
            <span className="prototype-badge"><span /> Prototype</span>
            <button className="help-button" type="button" aria-label="Help">?</button>
          </div>
        </header>

        {activePage === "Question Bank" ? (
          <QuestionBankPage
            questions={visibleQuestions}
            questionCount={questions.length}
            searchText={searchText}
            subjectFilter={subjectFilter}
            subjects={subjects}
            showForm={showForm}
            notice={notice}
            onSearch={setSearchText}
            onSubjectChange={setSubjectFilter}
            onAddClick={() => {
              setEditingQuestion(null);
              setShowForm(true);
            }}
            onCloseForm={() => {
              setShowForm(false);
              setEditingQuestion(null);
            }}
            onAddQuestion={saveQuestion}
            onEditQuestion={(question) => {
              setEditingQuestion(question);
              setShowForm(true);
            }}
            editingQuestion={editingQuestion}
            onDelete={deleteQuestion}
          />
        ) : (
          <ComingSoonPage page={activePage} onOpenQuestionBank={() => setActivePage("Question Bank")} />
        )}
      </main>
    </div>
  );
}

function QuestionBankPage(props: {
  questions: Question[];
  questionCount: number;
  searchText: string;
  subjectFilter: string;
  subjects: string[];
  showForm: boolean;
  editingQuestion: Question | null;
  notice: string;
  onSearch: (value: string) => void;
  onSubjectChange: (value: string) => void;
  onAddClick: () => void;
  onCloseForm: () => void;
  onAddQuestion: (question: NewQuestion) => void;
  onEditQuestion: (question: Question) => void;
  onDelete: (id: string) => void;
}) {
  const objectiveCount = props.questions.filter((question) => question.kind === "Objective").length;
  const theoryCount = props.questions.filter((question) => question.kind === "Theory").length;

  return (
    <section className="page-wrap">
      <div className="page-heading">
        <div>
          <p className="eyebrow">TEACHING TOOLS</p>
          <h1>Question bank</h1>
          <p className="page-description">Keep questions organized and ready for your next test or examination.</p>
        </div>
        <button className="primary-button" onClick={props.onAddClick} type="button">
          <span aria-hidden="true">＋</span> Add question
        </button>
      </div>

      <div className="stats-grid">
        <StatCard label="Saved questions" value={props.questionCount} icon="▤" tone="blue" />
        <StatCard label="Objective" value={objectiveCount} icon="☷" tone="purple" />
        <StatCard label="Theory" value={theoryCount} icon="✎" tone="orange" />
        <StatCard label="Subjects" value={new Set(props.questions.map((question) => question.subject)).size} icon="▦" tone="green" />
      </div>

      <div className="content-card">
        <div className="card-heading">
          <div>
            <h2>All questions</h2>
            <p>Search by question, subject, or topic.</p>
          </div>
          <span className="result-count">{props.questions.length} shown</span>
        </div>

        <div className="filters">
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="Search questions"
              onChange={(event) => props.onSearch(event.target.value)}
              placeholder="Search questions..."
              value={props.searchText}
            />
          </label>
          <label className="select-wrap">
            <span className="sr-only">Filter by subject</span>
            <select onChange={(event) => props.onSubjectChange(event.target.value)} value={props.subjectFilter}>
              {props.subjects.map((subject) => <option key={subject}>{subject}</option>)}
            </select>
          </label>
        </div>

        {props.questions.length > 0 ? (
          <div className="question-list">
            {props.questions.map((question, index) => (
              <article className="question-row" key={question.id}>
                <div className="question-number">{String(index + 1).padStart(2, "0")}</div>
                <div className="question-main">
                  <div className="question-tags">
                    <span className="tag tag-subject">{question.subject}</span>
                    <span className="tag">{question.className}</span>
                    <span className={question.kind === "Objective" ? "tag tag-objective" : "tag tag-theory"}>{question.kind}</span>
                  </div>
                  <h3>{question.prompt}</h3>
                  <p>{question.term} <span>·</span> {question.topic}</p>
                  <details className="answer-details">
                    <summary>View answer</summary>
                    <p>{question.answer}</p>
                  </details>
                </div>
                <div className="row-actions">
                  <button
                    className="edit-button"
                    onClick={() => props.onEditQuestion(question)}
                    type="button"
                    aria-label={`Edit question: ${question.prompt}`}
                    title="Edit question"
                  >Edit</button>
                  <button
                    className="delete-button"
                    onClick={() => props.onDelete(question.id)}
                    type="button"
                    aria-label={`Delete question: ${question.prompt}`}
                    title="Delete question"
                  >×</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span>⌕</span>
            <h3>No questions found</h3>
            <p>Try another search or add a question to this bank.</p>
          </div>
        )}
      </div>

      <p className="local-storage-note"><span>ⓘ</span> Prototype data is saved in this browser only. Shared school storage will be connected in a later step.</p>
      {props.notice && <div className="toast" role="status">{props.notice}</div>}
      {props.showForm && (
        <QuestionForm
          initialQuestion={props.editingQuestion}
          onCancel={props.onCloseForm}
          onSave={props.onAddQuestion}
        />
      )}
    </section>
  );
}

function StatCard(props: { label: string; value: number; icon: string; tone: string }) {
  return (
    <div className="stat-card">
      <span className={`stat-icon ${props.tone}`}>{props.icon}</span>
      <div><span>{props.label}</span><strong>{props.value}</strong></div>
      <span className="stat-arrow" aria-hidden="true">↗</span>
    </div>
  );
}

function QuestionForm(props: {
  initialQuestion: Question | null;
  onCancel: () => void;
  onSave: (question: NewQuestion) => void;
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    props.onSave({
      prompt: String(formData.get("prompt")).trim(),
      subject: String(formData.get("subject")).trim(),
      className: String(formData.get("className")).trim(),
      term: String(formData.get("term")),
      topic: String(formData.get("topic")).trim(),
      kind: String(formData.get("kind")) as NewQuestion["kind"],
      answer: String(formData.get("answer")).trim(),
    });
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) props.onCancel();
    }}>
      <section className="modal" aria-labelledby="form-title" aria-modal="true" role="dialog">
        <div className="modal-heading">
          <div><p className="eyebrow">QUESTION BANK</p><h2 id="form-title">{props.initialQuestion ? "Edit question" : "Add a question"}</h2></div>
          <button className="close-button" onClick={props.onCancel} type="button" aria-label="Close">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <label className="form-field full-field">Question
            <textarea autoFocus name="prompt" defaultValue={props.initialQuestion?.prompt} placeholder="Type the question here..." required rows={3} />
          </label>
          <div className="form-grid">
            <label className="form-field">Subject<input name="subject" defaultValue={props.initialQuestion?.subject} placeholder="e.g. Basic Science" required /></label>
            <label className="form-field">Class<input name="className" defaultValue={props.initialQuestion?.className} placeholder="e.g. Basic 4" required /></label>
            <label className="form-field">Term
              <select name="term" defaultValue={props.initialQuestion?.term ?? "First term"}><option>First term</option><option>Second term</option><option>Third term</option></select>
            </label>
            <label className="form-field">Question type
              <select name="kind" defaultValue={props.initialQuestion?.kind ?? "Objective"}><option>Objective</option><option>Theory</option></select>
            </label>
            <label className="form-field full-field">Topic<input name="topic" defaultValue={props.initialQuestion?.topic} placeholder="e.g. Uses of soil" required /></label>
            <label className="form-field full-field">Answer or answer guide
              <textarea name="answer" defaultValue={props.initialQuestion?.answer} placeholder="Add the correct answer or marking guide..." required rows={2} />
            </label>
          </div>
          <div className="modal-actions">
            <button className="secondary-button" onClick={props.onCancel} type="button">Cancel</button>
            <button className="primary-button" type="submit">{props.initialQuestion ? "Update question" : "Save question"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ComingSoonPage(props: { page: Exclude<Page, "Question Bank">; onOpenQuestionBank: () => void }) {
  const descriptions: Record<Exclude<Page, "Question Bank">, string> = {
    Overview: "A quick view of school activity will appear here as records are connected.",
    Students: "Student profiles, guardian contacts, and class placement will be built in this section.",
    Classes: "Set up classes, arms, subjects, and teachers in one place.",
    "Notes & AI": "Upload class notes and create draft questions from the content with AI.",
  };
  return (
    <section className="page-wrap coming-soon">
      <p className="eyebrow">SCHOOL WORKSPACE</p>
      <h1>{props.page}</h1>
      <p>{descriptions[props.page]}</p>
      <div className="coming-card">
        <span className="coming-icon">✦</span>
        <div><strong>This section is planned for the next build step.</strong><p>We are building one clear workflow at a time.</p></div>
      </div>
      <button className="secondary-button" onClick={props.onOpenQuestionBank} type="button">Open question bank</button>
    </section>
  );
}

function iconFor(page: Page) {
  const icons: Record<Page, string> = {
    Overview: "⌂",
    "Question Bank": "▤",
    Students: "♙",
    Classes: "▦",
    "Notes & AI": "✦",
  };
  return icons[page];
}

export default App;