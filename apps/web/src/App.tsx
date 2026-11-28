import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface PaymentSource {
  id: string;
  name: string;
  type: string;
}

export function App() {
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [dark, setDark] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [sources, setSources] = useState<PaymentSource[]>([]);
  const [transactionCount, setTransactionCount] = useState(0);
  const [dashboard, setDashboard] = useState<{
    totals: { spend: number; transactionCount: number };
    categoryBreakdown: Array<{ name: string; value: number }>;
    sourceBreakdown: Array<{ name: string; value: number }>;
    spendTrend: Array<{ date: string; value: number }>;
  }>();
  const [reminderCount, setReminderCount] = useState(0);
  const [assetTotal, setAssetTotal] = useState(0);
  const [planRemaining, setPlanRemaining] = useState<number>();
  const [aiText, setAiText] = useState('');
  const [proposal, setProposal] = useState<Record<string, unknown>>();
  const [aiMessage, setAiMessage] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    fetch('/api/payment-sources', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json())
      .then(setSources);
    fetch('/api/transactions', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json())
      .then((rows) =>
        setTransactionCount(Array.isArray(rows) ? rows.length : 0),
      );
    fetch('/api/dashboard?range=MONTHLY', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json())
      .then(setDashboard);
    fetch('/api/reminders/due', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json())
      .then((rows) => setReminderCount(Array.isArray(rows) ? rows.length : 0));
    fetch('/api/my-money', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json())
      .then((overview) =>
        setAssetTotal(Number(overview?.totals?.allAssets || 0)),
      );
    fetch('/api/monthly-plan', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json())
      .then((plan) =>
        setPlanRemaining(plan ? Number(plan.remaining) : undefined),
      );
  }, [accessToken]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage('');
    const endpoint = mode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
    const body =
      mode === 'setup'
        ? { name, email, password }
        : { email, password, rememberMe: true };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Request failed');
      setAccessToken(data.accessToken || '');
      setMessage(
        data.mustChangePassword
          ? 'Password change required.'
          : `Signed in as ${data.user.email}`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Request failed');
    }
  };

  const quickAdd = async () => {
    if (!accessToken || !sources[0]) {
      setMessage('Create or seed a payment source first.');
      return;
    }
    const response = await fetch('/api/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        amount: 450,
        date: new Date().toISOString(),
        category: 'NEEDS',
        subCategory: 'Groceries',
        paymentSourceId: sources[0].id,
        type: 'DEBIT',
        note: 'Quick add',
      }),
    });
    if (!response.ok) {
      setMessage('Could not create transaction.');
      return;
    }
    setTransactionCount((count) => count + 1);
    setMessage('Transaction added.');
  };

  const propose = async () => {
    if (!accessToken || !aiText.trim()) return;
    setAiMessage('');
    const response = await fetch('/api/ai/propose', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ text: aiText }),
    });
    const data = await response.json();
    if (!response.ok) {
      setAiMessage(data.message || 'AI proposal unavailable');
      return;
    }
    setProposal(data.proposal);
  };

  const confirmProposal = async () => {
    if (!accessToken || !proposal) return;
    const source =
      sources.find(
        (item) =>
          item.name.toLowerCase() === String(proposal.sourceName).toLowerCase(),
      ) || sources[0];
    if (!source) {
      setAiMessage('Create or seed a payment source first.');
      return;
    }
    const response = await fetch('/api/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        amount: proposal.amount,
        date: proposal.date,
        category: proposal.category,
        subCategory: proposal.subCategory,
        paymentSourceId: source.id,
        type: proposal.type,
        note: proposal.note,
      }),
    });
    if (!response.ok) {
      setAiMessage('Could not save the confirmed transaction.');
      return;
    }
    setProposal(undefined);
    setAiText('');
    setAiMessage('Confirmed transaction saved.');
  };

  return (
    <main
      className={`min-h-screen px-6 py-12 ${
        dark ? 'bg-slate-950 text-slate-50' : 'bg-slate-100 text-slate-950'
      }`}
    >
      <button
        type="button"
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed right-4 top-4 rounded-lg border border-slate-500 px-3 py-2 text-sm"
        onClick={() => setDark((value) => !value)}
      >
        {dark ? 'Light mode' : 'Dark mode'}
      </button>
      <section className="mx-auto max-w-5xl rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <h1 className="text-3xl font-semibold">Finance Tracker</h1>
        <p className="mt-2 text-sm text-slate-400">
          {mode === 'setup'
            ? 'Create the first administrator account.'
            : 'Sign in to your local workspace.'}
        </p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          {mode === 'setup' ? (
            <label className="block text-sm">
              Name
              <input
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
          ) : null}
          <label className="block text-sm">
            Email
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label className="block text-sm">
            Password
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={12}
              required
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-lg bg-sky-500 px-4 py-2 font-medium text-slate-950"
          >
            {mode === 'setup' ? 'Create admin' : 'Sign in'}
          </button>
        </form>
        {message ? (
          <p className="mt-4 text-sm text-slate-300">{message}</p>
        ) : null}
        {accessToken ? (
          <div className="mt-6 border-t border-slate-800 pt-6">
            <button
              type="button"
              className="w-full rounded-lg border border-sky-500 px-4 py-2 text-sky-400"
              onClick={quickAdd}
            >
              Quick-add INR 450 groceries
            </button>
            <div className="mt-4 rounded-xl border border-slate-800 p-4">
              <label className="block text-sm text-slate-300">
                Natural-language entry
                <textarea
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
                  rows={3}
                  value={aiText}
                  onChange={(event) => setAiText(event.target.value)}
                  placeholder="Spent 450 on groceries yesterday via UPI"
                />
              </label>
              <button
                type="button"
                className="mt-3 rounded-lg bg-violet-500 px-4 py-2 text-sm font-medium"
                onClick={propose}
              >
                Review proposal
              </button>
              {proposal ? (
                <div className="mt-3 rounded-lg bg-slate-950 p-3 text-sm">
                  <pre className="overflow-auto text-slate-300">
                    {JSON.stringify(proposal, null, 2)}
                  </pre>
                  <button
                    type="button"
                    className="mt-3 rounded-lg bg-emerald-500 px-4 py-2 text-slate-950"
                    onClick={confirmProposal}
                  >
                    Confirm and save
                  </button>
                </div>
              ) : null}
              {aiMessage ? (
                <p className="mt-3 text-sm text-slate-300">{aiMessage}</p>
              ) : null}
            </div>
            <p className="mt-3 text-sm text-slate-400">
              {transactionCount} transaction(s) in history
            </p>
            <p className="mt-1 text-sm text-amber-300">
              {reminderCount} due reminder(s)
            </p>
            <p className="mt-1 text-sm text-emerald-300">
              Assets: INR {assetTotal.toFixed(2)}
            </p>
            {planRemaining !== undefined ? (
              <p className="mt-1 text-sm text-sky-300">
                Plan remaining: INR {planRemaining.toFixed(2)}
              </p>
            ) : null}
            {dashboard ? (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 p-4">
                  <p className="text-sm text-slate-400">Monthly spend</p>
                  <p className="mt-1 text-2xl font-semibold">
                    INR {dashboard.totals.spend.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 p-4">
                  <p className="text-sm text-slate-400">Category split</p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dashboard.categoryBreakdown}
                          dataKey="value"
                          nameKey="name"
                          fill="#38bdf8"
                        />
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 p-4">
                  <p className="text-sm text-slate-400">Spend over time</p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={dashboard.spendTrend}>
                        <XAxis dataKey="date" hide />
                        <YAxis />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke="#38bdf8"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 p-4">
                  <p className="text-sm text-slate-400">Payment sources</p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.sourceBreakdown}>
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="value" fill="#22c55e" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          className="mt-6 text-sm text-sky-400"
          onClick={() => setMode(mode === 'login' ? 'setup' : 'login')}
        >
          {mode === 'login' ? 'First-run setup' : 'Back to login'}
        </button>
      </section>
    </main>
  );
}
