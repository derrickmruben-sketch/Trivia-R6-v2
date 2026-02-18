"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ================= THEME =================
const theme = {
  bg: "bg-[#0b1220]",
  panel: "bg-[#111a2e]",
  panelAlt: "bg-[#16213a]",
  border: "border-[#22304f]",
  text: "text-white",
  textDim: "text-blue-200",
  accent: "bg-blue-600 hover:bg-blue-500",
  danger: "bg-red-600 hover:bg-red-500",
};

// ================= SUPABASE (Next.js client) =================
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

// ================= TIERS + WEIGHTS =================
const TIERS = [
  { id: "tier1", name: "Tier 1", points: 4 },
  { id: "tier2", name: "Tier 2", points: 3 },
  { id: "tier3", name: "Tier 3", points: 2 },
  { id: "tier4", name: "Tier 4", points: 1 },
];

const TIER_POINTS = {
  tier1: 4,
  tier2: 3,
  tier3: 2,
  tier4: 1,
};

// Weighted mix for a chosen tier.
const WEIGHT_MATRIX = {
  tier1: { tier1: 0.6, tier2: 0.25, tier3: 0.1, tier4: 0.05 },
  tier2: { tier2: 0.55, tier1: 0.2, tier3: 0.2, tier4: 0.05 },
  tier3: { tier3: 0.55, tier2: 0.25, tier4: 0.15, tier1: 0.05 },
  tier4: { tier4: 0.6, tier3: 0.25, tier2: 0.1, tier1: 0.05 },
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickWeightedTiers(targetTier, n) {
  const weights = WEIGHT_MATRIX[targetTier] ?? WEIGHT_MATRIX.tier3;
  const entries = Object.entries(weights);
  const out = [];
  const cum = [];
  let total = 0;
  for (const [tier, w] of entries) {
    total += w;
    cum.push([tier, total]);
  }
  for (let i = 0; i < n; i++) {
    const r = Math.random() * total;
    const hit = cum.find(([, c]) => r <= c);
    out.push((hit ? hit[0] : targetTier) || targetTier);
  }
  return out;
}

function getPointsForTier(tier) {
  return TIER_POINTS[tier] ?? 0;
}

// ================= LIGHTWEIGHT DEV TESTS =================
function isDev() {
  const nodeEnv = globalThis?.process?.env?.NODE_ENV;
  return nodeEnv ? nodeEnv !== "production" : true;
}

function runDevTests() {
  const w = WEIGHT_MATRIX.tier2;
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  console.assert(Math.abs(sum - 1) < 0.0001, "weight sum != 1");
  const picks = pickWeightedTiers("tier2", 25);
  console.assert(picks.length === 25, "pickWeightedTiers length mismatch");
  const original = [1, 2, 3, 4, 5];
  const shuffled = shuffle(original);
  console.assert(shuffled.length === original.length, "shuffle length mismatch");
  console.assert(original.every((x) => shuffled.includes(x)), "shuffle lost elements");
  console.assert(getPointsForTier("tier1") === 4, "tier1 points wrong");
  console.assert(getPointsForTier("tier4") === 1, "tier4 points wrong");
}

if (typeof window !== "undefined" && isDev()) runDevTests();

// =================================================================================
// UI ATOMS — defined OUTSIDE the main component so React never remounts them
// =================================================================================
function BigTitle({ children }) {
  return (
    <h1 className={`text-5xl md:text-6xl font-extrabold tracking-tight ${theme.text}`}>
      {children}
    </h1>
  );
}

function Panel({ children, className = "" }) {
  return (
    <Card className={`${theme.panel} ${theme.border} border rounded-2xl shadow-xl ${className}`}>
      <CardContent className="p-6">{children}</CardContent>
    </Card>
  );
}

function Pill({ children }) {
  return (
    <div className={`inline-flex items-center px-3 py-1 rounded-full ${theme.panelAlt} ${theme.border} border text-sm font-bold ${theme.text}`}>
      {children}
    </div>
  );
}

// =================================================================================
// PAGE COMPONENTS — defined OUTSIDE the main component.
//
// KEY FIX: Previously these were defined as functions INSIDE R6TriviaApp.
// Every time R6TriviaApp re-rendered (e.g. when typing updates registerForm state),
// React saw these as brand-new component types and fully unmounted + remounted them,
// causing inputs to lose focus on every keystroke.
//
// Moving them outside means React sees the same stable component type across
// renders and only updates props/state — inputs keep focus correctly.
// =================================================================================

function AuthGateNotice({ supabaseReady }) {
  if (supabaseReady) return null;
  return (
    <Panel>
      <div className="text-lg font-extrabold">Supabase not configured</div>
      <div className={`mt-2 ${theme.textDim} font-semibold`}>
        Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
      </div>
    </Panel>
  );
}

// Auth form state is local here — it never needs to live in the parent,
// and keeping it local means typing only re-renders this component, not the whole app.
function AuthPage({ supabaseReady, onRegister, onLogin, setPage }) {
  const [registerForm, setRegisterForm] = useState({ username: "", email: "", password: "" });
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });

  function handleRegister(e) {
    e.preventDefault();
    onRegister(registerForm);
  }

  function handleLogin(e) {
    e.preventDefault();
    onLogin(loginForm);
  }

  return (
    <div className={`min-h-screen p-6 ${theme.bg} ${theme.text}`}>
      <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-6 items-start">
        <Panel>
          <h2 className="text-3xl font-extrabold mb-4">Create Account</h2>
          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              className="text-lg font-semibold"
              placeholder="Username"
              value={registerForm.username}
              onChange={(e) => setRegisterForm((f) => ({ ...f, username: e.target.value }))}
            />
            <Input
              className="text-lg font-semibold"
              placeholder="Email"
              value={registerForm.email}
              onChange={(e) => setRegisterForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              className="text-lg font-semibold"
              placeholder="Password"
              type="password"
              value={registerForm.password}
              onChange={(e) => setRegisterForm((f) => ({ ...f, password: e.target.value }))}
            />
            <Button disabled={!supabaseReady} className={`w-full text-lg font-extrabold rounded-xl ${theme.accent}`}>
              Register
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="text-3xl font-extrabold mb-4">Log In</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              className="text-lg font-semibold"
              placeholder="Email"
              value={loginForm.email}
              onChange={(e) => setLoginForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              className="text-lg font-semibold"
              placeholder="Password"
              type="password"
              value={loginForm.password}
              onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
            />
            <Button disabled={!supabaseReady} className={`w-full text-lg font-extrabold rounded-xl ${theme.accent}`}>
              Log In
            </Button>
          </form>
        </Panel>

        <div className="md:col-span-2">
          <AuthGateNotice supabaseReady={supabaseReady} />
          <div className="mt-4 flex gap-3 flex-wrap">
            <Button className="rounded-xl font-extrabold" onClick={() => setPage("landing")}>Back</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfilePage({ authUser, scoreRow, username, questionCache, onRefreshQuestions, setPage, onLogout }) {
  if (!authUser) return null;

  const answered = scoreRow?.answered ?? 0;
  const correct = scoreRow?.correct ?? 0;
  const accuracy = answered ? Math.round((correct / answered) * 100) : 0;

  return (
    <div className={`min-h-screen p-6 ${theme.bg} ${theme.text}`}>
      <div className="max-w-4xl mx-auto space-y-6">
        <BigTitle>Player Profile</BigTitle>

        <Panel>
          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <div className={`${theme.textDim} font-bold`}>Username</div>
              <div className="text-2xl font-extrabold">{username || "(loading...)"}</div>
            </div>
            <div>
              <div className={`${theme.textDim} font-bold`}>Total Points</div>
              <div className="text-2xl font-extrabold">{scoreRow?.total_points ?? 0}</div>
            </div>
            <div>
              <div className={`${theme.textDim} font-bold`}>Accuracy</div>
              <div className="text-2xl font-extrabold">{accuracy}%</div>
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="text-xl font-extrabold mb-4">Question Bank</div>
          <div className={`${theme.textDim} font-bold`}>
            Ranked: {questionCache.ranked.length} • Fun: {questionCache.fun.length} • Callouts: {questionCache.callouts.length}
          </div>
          <div className="mt-3">
            <Button className={`rounded-xl font-extrabold ${theme.accent}`} onClick={onRefreshQuestions}>
              Refresh Questions
            </Button>
          </div>
        </Panel>

        <div className="flex gap-3 flex-wrap">
          <Button className={`rounded-xl font-extrabold ${theme.accent}`} onClick={() => setPage("landing")}>Home</Button>
          <Button className="rounded-xl font-extrabold" onClick={() => setPage("leaderboard")}>Leaderboard</Button>
          <Button className={`rounded-xl font-extrabold ${theme.danger}`} onClick={onLogout}>Log out</Button>
        </div>
      </div>
    </div>
  );
}

function LeaderboardPage({ leaderboard, setPage }) {
  return (
    <div className={`min-h-screen p-6 ${theme.bg} ${theme.text}`}>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <BigTitle>Leaderboard</BigTitle>
          <Button className="rounded-xl font-extrabold" onClick={() => setPage("landing")}>Home</Button>
        </div>

        <Panel>
          <div className={`${theme.textDim} font-bold mb-3`}>Top 50</div>
          <div className="space-y-2">
            {leaderboard.map((row, i) => (
              <div key={row.username} className={`flex justify-between items-center p-3 rounded-xl ${theme.panelAlt} ${theme.border} border`}>
                <div className="text-lg font-extrabold">#{i + 1} {row.username}</div>
                <div className="text-lg font-extrabold">{row.total_points} pts</div>
              </div>
            ))}
            {leaderboard.length === 0 && (
              <div className={`${theme.textDim} font-bold`}>No scores yet.</div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Landing({ authUser, setPage, onLogout, onStartSession, supabaseReady }) {
  return (
    <div className={`min-h-screen p-6 ${theme.bg} ${theme.text}`}>
      <div className="max-w-5xl mx-auto space-y-10">
        <div className="space-y-3">
          <BigTitle>Tactical Trivia</BigTitle>
          <div className={`${theme.textDim} text-lg font-bold`}>
            Ranked runs use a weighted mix of tiers. Fun mode doesn't count points.
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {!authUser ? (
            <Button className={`rounded-xl text-lg font-extrabold ${theme.accent}`} onClick={() => setPage("auth")}>
              Create Account / Log In
            </Button>
          ) : (
            <>
              <Button className={`rounded-xl text-lg font-extrabold ${theme.accent}`} onClick={() => setPage("profile")}>
                Profile
              </Button>
              <Button className="rounded-xl text-lg font-extrabold" onClick={() => setPage("leaderboard")}>
                Leaderboard
              </Button>
              <Button className={`rounded-xl text-lg font-extrabold ${theme.danger}`} onClick={onLogout}>
                Log out
              </Button>
            </>
          )}
        </div>

        {!authUser && <AuthGateNotice supabaseReady={supabaseReady} />}

        <Panel>
          <div className="text-2xl font-extrabold mb-4">Ranked (Weighted Mix)</div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
            {TIERS.map((t) => (
              <Button
                key={t.id}
                disabled={!authUser}
                className={`rounded-xl text-lg font-extrabold ${theme.accent}`}
                onClick={() => onStartSession("ranked", t.id)}
              >
                {t.name}
              </Button>
            ))}
          </div>
          {!authUser && (
            <div className={`mt-4 ${theme.textDim} font-bold`}>
              Log in to play ranked runs and save your score.
            </div>
          )}
        </Panel>

        <Panel>
          <div className="grid md:grid-cols-2 gap-3">
            <Button
              disabled={!authUser}
              className={`rounded-xl text-lg font-extrabold ${theme.accent}`}
              onClick={() => onStartSession("callouts")}
            >
              Map Callouts
            </Button>
            <Button
              disabled={!authUser}
              className={`rounded-xl text-lg font-extrabold ${theme.accent}`}
              onClick={() => onStartSession("fun")}
            >
              Fun Mode (No Points)
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function QuizPage({
  session,
  currentQuestion,
  beginTimerIfNeeded,
  submitAnswer,
  nextQuestion,
  exitSession,
  retrySameTier,
  setSession,
  setPage,
}) {
  if (!session) return null;
  const q = currentQuestion(session);
  if (!q) return null;

  useEffect(() => {
    beginTimerIfNeeded(session);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canSubmit = session.selectedIndex !== null && !session.submitted && !session.finished;

  return (
    <div className={`min-h-screen p-6 ${theme.bg} ${theme.text} relative`}>
      <div className="fixed top-4 left-4 z-40">
        <Pill>⏱ {session.timeLeft}s</Pill>
      </div>

      <div className="fixed top-4 right-4 z-40">
        <Button className={`rounded-xl font-extrabold ${theme.danger}`} onClick={exitSession}>
          Exit
        </Button>
      </div>

      {session.finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/70">
          <Panel className="w-full max-w-xl">
            <div className="text-4xl font-extrabold mb-2">Time's up</div>
            <div className={`${theme.textDim} text-lg font-bold mb-6`}>
              Score this run: <span className="text-white">{session.points}</span>
              <span className="mx-3">•</span>
              Answered: <span className="text-white">{session.answered}</span>
              <span className="mx-3">•</span>
              Correct: <span className="text-white">{session.correct}</span>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <Button className={`rounded-xl text-lg font-extrabold ${theme.accent}`} onClick={retrySameTier}>
                Try Again
              </Button>
              <Button className="rounded-xl text-lg font-extrabold" onClick={() => { setSession(null); setPage("landing"); }}>
                Home
              </Button>
            </div>
          </Panel>
        </div>
      )}

      <div className="max-w-2xl mx-auto space-y-6">
        <Panel>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="text-xl font-extrabold">
              {session.mode === "ranked"
                ? `Ranked • target ${session.tier}`
                : session.mode === "callouts"
                ? "Map Callouts"
                : "Fun Mode"}
            </div>
            <div className="text-xl font-extrabold">Run Score: {session.points}</div>
          </div>
          {session.mode === "ranked" && (
            <div className={`${theme.textDim} font-bold mt-2`}>
              Current question tier: <span className="text-white">{q.tier}</span> • Worth{" "}
              <span className="text-white">{q.points}</span>
            </div>
          )}
        </Panel>

        <Panel>
          <div className="text-2xl md:text-3xl font-extrabold mb-5">{q.q}</div>
          <div className="space-y-3">
            {q.choices.map((c, idx) => {
              const selected = session.selectedIndex === idx;
              const locked = session.submitted;

              let extra = "";
              if (locked) {
                if (idx === q.correctIndex) extra = "ring-2 ring-green-400";
                else if (selected && idx !== q.correctIndex) extra = "ring-2 ring-red-400";
              } else if (selected) {
                extra = "ring-2 ring-blue-400";
              }

              return (
                <button
                  key={`${q.id}-${idx}`}
                  disabled={locked || session.finished}
                  onClick={() => setSession((s) => (s ? { ...s, selectedIndex: idx } : s))}
                  className={`w-full text-left p-4 rounded-2xl ${theme.panelAlt} ${theme.border} border text-lg font-extrabold focus:outline-none ${extra} disabled:opacity-70`}
                >
                  {c}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid md:grid-cols-2 gap-3">
            <Button
              disabled={!canSubmit}
              className={`rounded-xl text-lg font-extrabold ${theme.accent}`}
              onClick={submitAnswer}
            >
              Submit
            </Button>
            {!session.submitted ? (
              <Button className="rounded-xl text-lg font-extrabold" onClick={exitSession}>
                Back
              </Button>
            ) : (
              <Button className={`rounded-xl text-lg font-extrabold ${theme.accent}`} onClick={nextQuestion}>
                Next
              </Button>
            )}
          </div>

          {session.submitted && (
            <div className="mt-6">
              {session.wasCorrect ? (
                <div className="text-green-300 text-lg font-extrabold">
                  Correct! +{session.mode === "fun" ? 0 : q.points} points
                </div>
              ) : (
                <div className="text-red-300 text-lg font-extrabold">
                  Incorrect. Correct answer: {session.lastCorrectAnswer}
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

// =================================================================================
// MAIN APP — manages all state and logic, passes data down as props
// =================================================================================
export default function R6TriviaApp() {
  const [page, setPage] = useState("landing");

  // auth state
  const [authUser, setAuthUser] = useState(null);
  const [username, setUsername] = useState("");

  // profile/score state
  const [scoreRow, setScoreRow] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);

  // session state (1-minute runs)
  const [session, setSession] = useState(null);
  const timerRef = useRef(null);

  // questions cache
  const [questionCache, setQuestionCache] = useState({ ranked: [], fun: [], callouts: [] });

  const supabaseReady = !!supabase;

  // ================= AUTH + BOOTSTRAP =================
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      setAuthUser(data.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_evt, sess) => {
      setAuthUser(sess?.user ?? null);
    });

    return () => {
      sub?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !authUser) {
      setScoreRow(null);
      setUsername("");
      return;
    }

    (async () => {
      const { data: p } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", authUser.id)
        .maybeSingle();

      if (p?.username) setUsername(p.username);

      const { data: s } = await supabase
        .from("scores")
        .select("*")
        .eq("user_id", authUser.id)
        .maybeSingle();

      setScoreRow(s ?? null);

      await prefetchQuestions();
    })();
  }, [authUser]);

  useEffect(() => {
    if (!supabase) return;
    if (page !== "leaderboard") return;

    (async () => {
      const { data } = await supabase
        .from("leaderboard")
        .select("username,total_points")
        .order("total_points", { ascending: false })
        .limit(50);
      setLeaderboard(data ?? []);
    })();
  }, [page]);

  // ================= QUESTIONS FETCH =================
  // Returns the fresh cache so callers can use it immediately without waiting
  // for React state to propagate (fixes question pool stale-closure bug).
  async function prefetchQuestions() {
    if (!supabase) return { ranked: [], fun: [], callouts: [] };

    const [rankedRes, funRes, callRes] = await Promise.all([
      supabase
        .from("questions")
        .select("id,mode,tier,question,choices,correct_index,map")
        .eq("mode", "ranked")
        .eq("is_active", true)
        .limit(500),
      supabase
        .from("questions")
        .select("id,mode,tier,question,choices,correct_index,map")
        .eq("mode", "fun")
        .eq("is_active", true)
        .limit(500),
      supabase
        .from("questions")
        .select("id,mode,tier,question,choices,correct_index,map")
        .eq("mode", "callouts")
        .eq("is_active", true)
        .limit(500),
    ]);

    const norm = (rows) =>
      (rows ?? []).map((r) => {
        const choices = Array.isArray(r.choices) ? [...r.choices] : [];
        const correctAnswer = choices[r.correct_index];

        // Shuffle choices so the correct answer isn't always in the same position
        for (let i = choices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [choices[i], choices[j]] = [choices[j], choices[i]];
        }

        return {
          id: r.id,
          mode: r.mode,
          tier: r.tier,
          q: r.question,
          choices,
          correctIndex: choices.indexOf(correctAnswer),
          map: r.map,
        };
      });

    const freshCache = {
      ranked: norm(rankedRes.data),
      fun: norm(funRes.data),
      callouts: norm(callRes.data),
    };

    // Update state for future renders AND return for immediate use
    setQuestionCache(freshCache);
    return freshCache;
  }

  // ================= API ACTIONS =================
  async function registerWithSupabase({ username: uname, email, password }) {
    if (!supabase) return;
    if (!uname || !email || !password) return;

    // Pass username as metadata so the database trigger can create the
    // profile + scores rows server-side. This avoids RLS issues that occur
    // when email confirmation is enabled (user is not yet authenticated
    // at the moment of signup, so client-side inserts get rejected).
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username: uname },
      },
    });

    if (error) return alert(error.message);

    // Profile and scores rows are created automatically by the
    // handle_new_user trigger — no manual inserts needed here.
    alert("Account created! Please check your email to confirm your account, then log in.");
    setPage("landing");
  }

  async function loginWithSupabase({ email, password }) {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return alert(error.message);
    setPage("landing");
  }

  async function logout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setPage("landing");
  }

  async function applyScoreDelta({ mode, tier, pointsEarned, answeredDelta, correctDelta }) {
    if (!supabase || !authUser) return;

    const { data: current } = await supabase
      .from("scores")
      .select("*")
      .eq("user_id", authUser.id)
      .maybeSingle();

    const cur = current ?? {
      total_points: 0,
      tier1_points: 0,
      tier2_points: 0,
      tier3_points: 0,
      tier4_points: 0,
      callout_points: 0,
      answered: 0,
      correct: 0,
    };

    const patch = {
      total_points: cur.total_points + (mode === "ranked" ? pointsEarned : 0),
      callout_points: cur.callout_points + (mode === "callouts" ? pointsEarned : 0),
      answered: cur.answered + answeredDelta,
      correct: cur.correct + correctDelta,
      updated_at: new Date().toISOString(),
    };

    if (mode === "ranked") {
      if (tier === "tier1") patch.tier1_points = cur.tier1_points + pointsEarned;
      if (tier === "tier2") patch.tier2_points = cur.tier2_points + pointsEarned;
      if (tier === "tier3") patch.tier3_points = cur.tier3_points + pointsEarned;
      if (tier === "tier4") patch.tier4_points = cur.tier4_points + pointsEarned;
    }

    await supabase.from("scores").update(patch).eq("user_id", authUser.id);
    setScoreRow({ ...cur, ...patch });
  }

  async function saveSessionToDB(sess) {
    if (!supabase || !authUser) return;
    await supabase.from("sessions").insert({
      user_id: authUser.id,
      mode: sess.mode,
      tier: sess.tier,
      points_earned: sess.points,
      answered: sess.answered,
      correct: sess.correct,
      duration_seconds: sess.durationSeconds,
    });
  }

  // ================= QUESTION SELECTION (WEIGHTED MIX) =================
  // Accepts an optional `cache` param so startSession can pass fresh data
  // directly instead of relying on a potentially stale React state snapshot.
  function buildRankedRunPool(targetTier, desiredCount = 200, cache = null) {
    const rankedCache = cache ? cache.ranked : questionCache.ranked;
    const poolSource = rankedCache.length ? rankedCache : [];

    const tierPlan = pickWeightedTiers(targetTier, desiredCount);

    const byTier = {
      tier1: poolSource.filter((q) => q.tier === "tier1"),
      tier2: poolSource.filter((q) => q.tier === "tier2"),
      tier3: poolSource.filter((q) => q.tier === "tier3"),
      tier4: poolSource.filter((q) => q.tier === "tier4"),
    };

    for (const k of Object.keys(byTier)) byTier[k] = shuffle(byTier[k]);

    const counters = { tier1: 0, tier2: 0, tier3: 0, tier4: 0 };
    const out = [];
    for (const t of tierPlan) {
      const list = byTier[t] || [];
      if (!list.length) continue;
      const idx = counters[t] % list.length;
      counters[t] += 1;
      out.push({ ...list[idx], points: getPointsForTier(list[idx].tier) });
    }

    return out.length
      ? out
      : shuffle(poolSource).map((q) => ({ ...q, points: getPointsForTier(q.tier) }));
  }

  function buildModePool(mode, desiredCount = 200, cache = null) {
    const modeCache = cache
      ? mode === "fun" ? cache.fun : cache.callouts
      : mode === "fun" ? questionCache.fun : questionCache.callouts;

    const src = modeCache.length ? modeCache : [];
    return shuffle(src)
      .slice(0, desiredCount)
      .map((q) => ({ ...q, points: mode === "fun" ? 0 : getPointsForTier(q.tier) }));
  }

  // ================= QUIZ ENGINE =================
  async function startSession(mode, tier = null) {
    // Always pass fresh cache directly to pool builders.
    // React's setQuestionCache is async — the updated state won't be visible
    // in this closure until the next render, so we capture the return value instead.
    let cache = questionCache;
    const needsFetch =
      (mode === "ranked" && cache.ranked.length === 0) ||
      (mode === "fun" && cache.fun.length === 0) ||
      (mode === "callouts" && cache.callouts.length === 0);

    if (needsFetch) {
      cache = await prefetchQuestions();
    }

    let pool = [];
    if (mode === "ranked") pool = buildRankedRunPool(tier, 250, cache);
    if (mode === "fun") pool = buildModePool("fun", 250, cache);
    if (mode === "callouts") pool = buildModePool("callouts", 250, cache);

    setSession({
      mode,
      tier,
      pool,
      poolIndex: 0,
      points: 0,
      answered: 0,
      correct: 0,
      durationSeconds: 60,
      timeLeft: 60,
      started: false,
      finished: false,
      selectedIndex: null,
      submitted: false,
      wasCorrect: null,
      lastCorrectAnswer: null,
    });

    setPage("quiz");
  }

  function currentQuestion(sess) {
    if (!sess || !sess.pool || !sess.pool.length) return null;
    return sess.pool[sess.poolIndex % sess.pool.length];
  }

  function beginTimerIfNeeded(sess) {
    if (!sess || sess.started || sess.finished) return;

    setSession((s) => (s ? { ...s, started: true } : s));

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSession((s) => {
        if (!s || s.finished) return s;
        const next = s.timeLeft - 1;
        if (next <= 0) {
          clearInterval(timerRef.current);
          return { ...s, timeLeft: 0, finished: true };
        }
        return { ...s, timeLeft: next };
      });
    }, 1000);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!session || !session.finished) return;
    saveSessionToDB(session);
  }, [session?.finished]);

  async function submitAnswer() {
    if (!session || session.finished) return;

    const q = currentQuestion(session);
    if (!q) return;
    if (session.selectedIndex === null || session.selectedIndex === undefined) return;

    const correct = session.selectedIndex === q.correctIndex;
    const earned = correct ? (session.mode === "fun" ? 0 : q.points) : 0;

    await applyScoreDelta({
      mode: session.mode === "callouts" ? "callouts" : session.mode,
      tier: q.tier,
      pointsEarned: earned,
      answeredDelta: 1,
      correctDelta: correct ? 1 : 0,
    });

    setSession((s) =>
      s
        ? {
            ...s,
            submitted: true,
            wasCorrect: correct,
            answered: s.answered + 1,
            correct: s.correct + (correct ? 1 : 0),
            points: s.points + earned,
            lastCorrectAnswer: q.choices[q.correctIndex],
          }
        : s
    );
  }

  function nextQuestion() {
    setSession((s) =>
      s
        ? {
            ...s,
            poolIndex: s.poolIndex + 1,
            selectedIndex: null,
            submitted: false,
            wasCorrect: null,
            lastCorrectAnswer: null,
          }
        : s
    );
  }

  function exitSession() {
    if (!session) {
      setPage("landing");
      return;
    }
    const ok = confirm("Leave this run? You will keep any points earned so far.");
    if (!ok) return;

    if (timerRef.current) clearInterval(timerRef.current);
    saveSessionToDB({ ...session, finished: true });
    setSession(null);
    setPage("landing");
  }

  function retrySameTier() {
    if (!session) return;
    startSession(session.mode, session.tier);
  }

  // ================= ROUTES =================
  if (page === "auth") return (
    <AuthPage
      supabaseReady={supabaseReady}
      onRegister={registerWithSupabase}
      onLogin={loginWithSupabase}
      setPage={setPage}
    />
  );

  if (page === "profile") return (
    <ProfilePage
      authUser={authUser}
      scoreRow={scoreRow}
      username={username}
      questionCache={questionCache}
      onRefreshQuestions={prefetchQuestions}
      setPage={setPage}
      onLogout={logout}
    />
  );

  if (page === "leaderboard") return (
    <LeaderboardPage
      leaderboard={leaderboard}
      setPage={setPage}
    />
  );

  if (page === "quiz") return (
    <QuizPage
      session={session}
      currentQuestion={currentQuestion}
      beginTimerIfNeeded={beginTimerIfNeeded}
      submitAnswer={submitAnswer}
      nextQuestion={nextQuestion}
      exitSession={exitSession}
      retrySameTier={retrySameTier}
      setSession={setSession}
      setPage={setPage}
    />
  );

  return (
    <Landing
      authUser={authUser}
      setPage={setPage}
      onLogout={logout}
      onStartSession={startSession}
      supabaseReady={supabaseReady}
    />
  );
}
