/* eslint-disable @typescript-eslint/no-explicit-any */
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

type Route =
  | 'dashboard'
  | 'transactions'
  | 'reminders'
  | 'money'
  | 'plan'
  | 'settings'
  | 'ai';
type AuthUser = { id: string; email: string; role: 'ADMIN' | 'USER' };
type Source = { id: string; name: string; type: string };

const NAV: Array<{ id: Route; label: string; icon: string }> = [
  { id: 'dashboard', label: 'Dashboard', icon: '◫' },
  { id: 'transactions', label: 'Transactions', icon: '↕' },
  { id: 'reminders', label: 'Reminders', icon: '◷' },
  { id: 'money', label: 'My Money', icon: '◆' },
  { id: 'plan', label: 'Monthly Plan', icon: '▦' },
  { id: 'settings', label: 'Settings / Users', icon: '⚙' },
  { id: 'ai', label: 'AI Assistant', icon: '✦' },
];

const currency = (value: unknown) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export function App() {
  const [token, setToken] = useState(() =>
    typeof window === 'undefined' ? '' : localStorage.getItem('ft_token') || '',
  );
  const [refreshToken, setRefreshToken] = useState(() =>
    typeof window === 'undefined'
      ? ''
      : localStorage.getItem('ft_refresh') || '',
  );
  const [user, setUser] = useState<AuthUser | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const stored = localStorage.getItem('ft_token');
    if (!stored) return undefined;
    try {
      const payload = JSON.parse(
        atob(stored.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
      );
      return { id: payload.sub, email: payload.email, role: payload.role };
    } catch {
      return undefined;
    }
  });
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [dark, setDark] = useState(() =>
    typeof window === 'undefined'
      ? false
      : localStorage.getItem('ft_theme') === 'dark',
  );
  const [route, setRoute] = useState<Route>(() => {
    const path =
      typeof window === 'undefined'
        ? '/dashboard'
        : window.location.pathname.slice(1);
    return (NAV.some((n) => n.id === path) ? path : 'dashboard') as Route;
  });
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    if (!token) return;
    api<AuthUser>(token, '/api/auth/session')
      .then(setUser)
      .catch(() => undefined);
  }, [token]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('ft_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => setNeedsSetup(Boolean(d.needsSetup)))
      .catch(() => setNeedsSetup(false))
      .finally(() => setAuthLoading(false));
    if (token) {
      fetch('/api/dashboard?range=MONTHLY', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((response) => {
          if (response.status === 401) {
            localStorage.removeItem('ft_token');
            localStorage.removeItem('ft_refresh');
            setToken('');
            setRefreshToken('');
            setUser(undefined);
          }
        })
        .catch(() => undefined);
    }
    const onPop = () => {
      const path = window.location.pathname.slice(1);
      setRoute((NAV.some((n) => n.id === path) ? path : 'dashboard') as Route);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (next: Route) => {
    setRoute(next);
    setMobileNav(false);
    window.history.pushState({}, '', `/${next}`);
  };

  const saveSession = (data: any) => {
    if (data.accessToken) {
      localStorage.setItem('ft_token', data.accessToken);
      localStorage.setItem('ft_refresh', data.refreshToken || '');
      setToken(data.accessToken);
      setRefreshToken(data.refreshToken || '');
      setUser(data.user);
    }
  };

  const logout = async () => {
    if (token)
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => undefined);
    localStorage.removeItem('ft_token');
    localStorage.removeItem('ft_refresh');
    setToken('');
    setRefreshToken('');
    setUser(undefined);
    navigate('dashboard');
  };

  if (authLoading) return <LoadingScreen />;
  if (!token)
    return (
      <AuthScreen
        needsSetup={needsSetup}
        onSession={saveSession}
        dark={dark}
        setDark={setDark}
      />
    );

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">FT</span>
          <span>Finance Tracker</span>
        </div>
        <nav aria-label="Main navigation">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${route === item.id ? 'active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button
            type="button"
            className="theme-button"
            onClick={() => setDark((v) => !v)}
          >
            {dark ? '☀' : '◐'} <span>{dark ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button type="button" className="logout-button" onClick={logout}>
            ↪ <span>Log out</span>
          </button>
        </div>
      </aside>
      {mobileNav && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        />
      )}
      <div className="main-column">
        <header className="topbar">
          <button
            type="button"
            className="menu-button"
            aria-label="Open navigation"
            onClick={() => setMobileNav((v) => !v)}
          >
            ☰
          </button>
          <div className="breadcrumb">
            <span>Workspace</span>
            <b>/</b>
            <strong>{NAV.find((n) => n.id === route)?.label}</strong>
          </div>
          <div className="top-actions">
            {route === 'transactions' && <CsvExport token={token} />}
            <QuickAdd
              token={token}
              onAdded={() => window.dispatchEvent(new Event('ft-refresh'))}
            />
            <div className="avatar" title={user?.email || 'Signed in'}>
              {(user?.email?.[0] || 'U').toUpperCase()}
            </div>
          </div>
        </header>
        <main className="content">
          {route === 'dashboard' && (
            <DashboardPage token={token} navigate={navigate} />
          )}
          {route === 'transactions' && <TransactionsPage token={token} />}
          {route === 'reminders' && <RemindersPage token={token} />}
          {route === 'money' && <MyMoneyPage token={token} />}
          {route === 'plan' && <MonthlyPlanPage token={token} />}
          {route === 'settings' && <SettingsPage token={token} user={user} />}
          {route === 'ai' && <AIPage token={token} />}
        </main>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="auth-shell">
      <div className="loading-card">
        <span className="spinner" />
        <h1>Finance Tracker</h1>
        <p>Loading your workspace…</p>
      </div>
    </div>
  );
}

function AuthScreen({
  needsSetup,
  onSession,
  dark,
  setDark,
}: {
  needsSetup: boolean;
  onSession: (data: any) => void;
  dark: boolean;
  setDark: (v: any) => void;
}) {
  const [mode, setMode] = useState<'login' | 'setup'>(
    needsSetup ? 'setup' : 'login',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!needsSetup) setMode('login');
  }, [needsSetup]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(
        mode === 'setup' ? '/api/auth/setup' : '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            mode === 'setup'
              ? { name, email, password }
              : { email, password, rememberMe: true },
          ),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Authentication failed');
      onSession(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-shell">
      <div className="auth-brand">
        <span className="brand-mark large">FT</span>
        <span>Finance Tracker</span>
      </div>
      <button
        type="button"
        className="auth-theme"
        onClick={() => setDark((v: boolean) => !v)}
        aria-label="Toggle theme"
      >
        {dark ? '☀' : '◐'}
      </button>
      <section className="auth-card">
        <div className="auth-icon">{mode === 'setup' ? '✓' : '◇'}</div>
        <h1>{mode === 'setup' ? 'Create your workspace' : 'Welcome back'}</h1>
        <p>
          {mode === 'setup'
            ? 'Set up the first administrator account.'
            : 'Sign in to manage your finances.'}
        </p>
        <form onSubmit={submit}>
          {mode === 'setup' && (
            <label>
              Full name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Your name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'setup' ? 12 : 1}
              placeholder="••••••••••••"
            />
          </label>
          {error && <div className="error-box">{error}</div>}
          <button className="primary-button wide" type="submit" disabled={busy}>
            {busy
              ? 'Please wait…'
              : mode === 'setup'
                ? 'Create administrator'
                : 'Sign in'}
          </button>
        </form>
        {needsSetup && (
          <button
            type="button"
            className="text-button"
            onClick={() => setMode(mode === 'setup' ? 'login' : 'setup')}
          >
            {mode === 'setup' ? 'Back to sign in' : 'First-run setup'}
          </button>
        )}
      </section>
    </div>
  );
}

async function api<T>(
  token: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(data.message || 'Request failed');
  }
  return res.json();
}

function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">◇</div>
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
function ErrorState({ message }: { message: string }) {
  return <div className="error-box">Could not load data: {message}</div>;
}

function QuickAdd({ token, onAdded }: { token: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [sources, setSources] = useState<Source[]>([]);
  const [amount, setAmount] = useState('450');
  const [category, setCategory] = useState('NEEDS');
  const [sub, setSub] = useState('Groceries');
  const [source, setSource] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (open)
      api<Source[]>(token, '/api/payment-sources')
        .then((s) => {
          setSources(s);
          setSource(s[0]?.id || '');
        })
        .catch((e) => setError(e.message));
  }, [open, token]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api(token, '/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          date: new Date().toISOString(),
          category,
          subCategory: sub,
          paymentSourceId: source,
          type: 'DEBIT',
          note: 'Quick add',
        }),
      });
      setOpen(false);
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add transaction');
    }
  };
  return (
    <>
      {
        <button
          type="button"
          className="primary-button"
          onClick={() => setOpen(true)}
        >
          ＋ <span>Quick add</span>
        </button>
      }
      {open && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-title"
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">Transaction</p>
                <h2 id="quick-title">Quick add</h2>
              </div>
              <button className="icon-button" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
            <form onSubmit={submit} className="form-grid">
              <label>
                Amount (₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </label>
              <label>
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option>NEEDS</option>
                  <option>WANTS</option>
                  <option>INVESTMENTS</option>
                </select>
              </label>
              <label>
                Sub-category
                <input
                  value={sub}
                  onChange={(e) => setSub(e.target.value)}
                  required
                />
              </label>
              <label>
                Payment source
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  required
                >
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              {error && <div className="error-box">{error}</div>}
              <button
                className="primary-button wide"
                type="submit"
                disabled={!source}
              >
                Add transaction
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function MonthlyPlanPage({ token }: { token: string }) {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const fields = [
    'pluxeeSalary',
    'savingsSalary',
    'rent',
    'food',
    'medicines',
    'investments',
    'transport',
    'utilities',
    'other',
  ] as const;
  const [form, setForm] = useState<Record<string, number>>({
    pluxeeSalary: 0,
    savingsSalary: 0,
    rent: 0,
    food: 0,
    medicines: 0,
    investments: 0,
    transport: 0,
    utilities: 0,
    other: 0,
  });
  const [remaining, setRemaining] = useState<number>();
  const [error, setError] = useState('');
  useEffect(() => {
    void api<any>(token, `/api/monthly-plan?month=${month}`)
      .then((p) => {
        if (p) {
          setRemaining(p.remaining);
          setForm(
            Object.fromEntries(fields.map((f) => [f, Number(p[f] || 0)])),
          );
        }
      })
      .catch((e) => setError(e.message));
  }, [token]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const p = await api<any>(token, `/api/monthly-plan?month=${month}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setRemaining(p.remaining);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save plan');
    }
  };
  const planned = fields
    .slice(2)
    .reduce((sum, f) => sum + (Number(form[f]) || 0), 0);
  const income = Number(form.pluxeeSalary) + Number(form.savingsSalary);
  const labels: Record<string, string> = {
    pluxeeSalary: 'Pluxee salary',
    savingsSalary: 'Savings salary',
    rent: 'Rent',
    food: 'Food',
    medicines: 'Medicines',
    investments: 'Investments',
    transport: 'Transport',
    utilities: 'Utilities',
    other: 'Other',
  };
  return (
    <>
      <PageHeader
        title="Monthly Plan"
        subtitle={new Date().toLocaleDateString('en-IN', {
          month: 'long',
          year: 'numeric',
        })}
      />
      {error && <ErrorState message={error} />}
      <div className="plan-layout">
        <section className="panel">
          <h2>Plan budget</h2>
          <form className="form-grid plan-form" onSubmit={save}>
            {fields.map((f) => (
              <label key={f}>
                {labels[f]}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form[f] || 0}
                  onChange={(e) =>
                    setForm({ ...form, [f]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
            <button className="primary-button wide" type="submit">
              Save monthly plan
            </button>
          </form>
        </section>
        <aside className="plan-summary">
          <p>Monthly income</p>
          <h2>{currency(income)}</h2>
          <hr />
          <p>Planned spending</p>
          <h3>{currency(planned)}</h3>
          <p>Remaining</p>
          <h2
            className={
              (remaining ?? income - planned) < 0 ? 'negative' : 'positive'
            }
          >
            {currency(remaining ?? income - planned)}
          </h2>
        </aside>
      </div>
    </>
  );
}

function SettingsPage({ token, user }: { token: string; user?: AuthUser }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [sourceType, setSourceType] = useState('BANK_TRANSFER');
  const [userOpen, setUserOpen] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const refreshSources = () =>
    api<Source[]>(token, '/api/payment-sources')
      .then(setSources)
      .catch((e) => setError(e.message));
  const refreshUsers = () =>
    api<any[]>(token, '/api/users')
      .then(setUsers)
      .catch((e) => setError(e.message));
  useEffect(() => {
    void refreshSources();
    if (user?.role === 'ADMIN') void refreshUsers();
  }, [token, user?.role]);
  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, '/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      setMessage('Password changed successfully.');
      setCurrent('');
      setNext('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change password');
    }
  };
  const openSource = (source?: Source) => {
    setEditingSource(source || null);
    setSourceName(source?.name || '');
    setSourceType(source?.type || 'BANK_TRANSFER');
    setSourceOpen(true);
  };
  const saveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(
        token,
        editingSource
          ? `/api/payment-sources/${editingSource.id}`
          : '/api/payment-sources',
        {
          method: editingSource ? 'PATCH' : 'POST',
          body: JSON.stringify({ name: sourceName, type: sourceType }),
        },
      );
      setSourceOpen(false);
      setMessage(
        editingSource ? 'Payment source updated.' : 'Payment source added.',
      );
      refreshSources();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not save payment source',
      );
    }
  };
  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, '/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: userName,
          email: userEmail,
          temporaryPassword,
        }),
      });
      setUserOpen(false);
      setUserName('');
      setUserEmail('');
      setTemporaryPassword('');
      setMessage('User created.');
      refreshUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create user');
    }
  };
  const deactivate = async (id: string) => {
    if (!window.confirm('Deactivate this user?')) return;
    try {
      await api(token, `/api/users/${id}/deactivate`, { method: 'PATCH' });
      setMessage('User deactivated.');
      refreshUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not deactivate user');
    }
  };
  const resetPassword = async (id: string) => {
    const password = window.prompt(
      'Enter a temporary password (12+ characters, uppercase, lowercase, number):',
    );
    if (!password) return;
    try {
      await api(token, `/api/users/${id}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ temporaryPassword: password }),
      });
      setMessage('Password reset.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset password');
    }
  };
  return (
    <>
      <PageHeader
        title="Settings / Users"
        subtitle="Account and workspace preferences"
      />
      {error && <ErrorState message={error} />}
      {message && <div className="success-box">{message}</div>}
      <div className="settings-grid">
        <section className="panel">
          <h2>Account</h2>
          <div className="account-line">
            <div className="avatar">
              {(user?.email?.[0] || 'U').toUpperCase()}
            </div>
            <div>
              <strong>{user?.email || 'Signed-in user'}</strong>
              <p>
                {user?.role === 'ADMIN' ? 'Administrator' : 'User'} · Local
                account
              </p>
            </div>
          </div>
          <form className="form-grid" onSubmit={changePassword}>
            <label>
              Current password
              <input
                type="password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                required
              />
            </label>
            <label>
              New password
              <input
                type="password"
                minLength={12}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                required
              />
            </label>
            <button className="secondary-button" type="submit">
              Change password
            </button>
          </form>
        </section>
        <section className="panel">
          <div className="panel-title">
            <h2>Payment sources</h2>
            <button
              className="secondary-button"
              type="button"
              onClick={() => openSource()}
            >
              ＋ Add
            </button>
          </div>
          {sources.length ? (
            sources.map((s) => (
              <div className="asset-row" key={s.id}>
                <div>
                  <strong>{s.name}</strong>
                  <p>{s.type}</p>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => openSource(s)}
                >
                  Edit
                </button>
              </div>
            ))
          ) : (
            <EmptyState
              title="No payment sources"
              detail="Add a source for transactions."
            />
          )}
        </section>
        {user?.role === 'ADMIN' && (
          <section className="panel" style={{ gridColumn: '1/-1' }}>
            <div className="panel-title">
              <h2>Workspace users</h2>
              <button
                className="primary-button"
                type="button"
                onClick={() => setUserOpen(true)}
              >
                ＋ Create user
              </button>
            </div>
            {users.length ? (
              users.map((u) => (
                <div className="asset-row" key={u.id}>
                  <div>
                    <strong>{u.name}</strong>
                    <p>
                      {u.email} · {u.role} ·{' '}
                      {u.isActive ? 'Active' : 'Inactive'}
                    </p>
                  </div>
                  {u.id !== user.id && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => resetPassword(u.id)}
                      >
                        Reset password
                      </button>
                      {u.isActive && (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => deactivate(u.id)}
                        >
                          Deactivate
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <EmptyState title="No users" detail="Create a workspace user." />
            )}
          </section>
        )}
      </div>
      {sourceOpen && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>
                {editingSource ? 'Edit payment source' : 'Add payment source'}
              </h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setSourceOpen(false)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={saveSource}>
              <label>
                Name
                <input
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  required
                />
              </label>
              <label>
                Type
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                >
                  {[
                    'CREDIT_CARD',
                    'DEBIT_CARD',
                    'UPI',
                    'CASH',
                    'BANK_TRANSFER',
                    'PREPAID_CARD',
                    'WALLET',
                    'OTHER',
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <button className="primary-button wide" type="submit">
                Save source
              </button>
            </form>
          </section>
        </div>
      )}
      {userOpen && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Create user</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setUserOpen(false)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={createUser}>
              <label>
                Name
                <input
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  required
                />
              </label>
              <label>
                Temporary password
                <input
                  type="password"
                  minLength={12}
                  value={temporaryPassword}
                  onChange={(e) => setTemporaryPassword(e.target.value)}
                  required
                />
              </label>
              <button className="primary-button wide" type="submit">
                Create user
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function AIPage({ token }: { token: string }) {
  const [text, setText] = useState('');
  const [proposal, setProposal] = useState<any>();
  const [sources, setSources] = useState<Source[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<any>();
  useEffect(() => {
    api<Source[]>(token, '/api/payment-sources')
      .then(setSources)
      .catch(() => setSources([]));
    api<any>(token, '/api/ai/status')
      .then(setStatus)
      .catch(() => setStatus({ available: false }));
  }, [token]);
  const propose = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const data = await api<any>(token, '/api/ai/propose', {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setProposal(data.proposal);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'AI proposal unavailable');
    } finally {
      setLoading(false);
    }
  };
  const confirm = async () => {
    const source =
      sources.find(
        (s) =>
          s.name.toLowerCase() ===
          String(proposal.sourceName || '').toLowerCase(),
      ) || sources[0];
    if (!source) {
      setMessage('Create a payment source before confirming.');
      return;
    }
    try {
      await api(token, '/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          amount: proposal.amount,
          date: proposal.date || new Date().toISOString(),
          category: proposal.category || 'NEEDS',
          subCategory: proposal.subCategory || 'Other',
          paymentSourceId: source.id,
          type: proposal.type || 'DEBIT',
          note: proposal.note || text,
        }),
      });
      setProposal(undefined);
      setText('');
      setMessage('Transaction saved.');
      window.dispatchEvent(new Event('ft-refresh'));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save transaction');
    }
  };
  return (
    <>
      <PageHeader
        title="AI Assistant"
        subtitle="Turn a sentence into a reviewed transaction"
      />
      <div className="ai-layout">
        <section className="panel ai-chat">
          <div className="ai-status">
            <span className={status?.available ? 'online' : 'offline'} />
            {status?.available
              ? 'Ollama available'
              : 'Ollama unavailable · manual entry still works'}
          </div>
          <div className="chat-empty">
            <div className="ai-orb">✦</div>
            <h2>What did you spend?</h2>
            <p>Describe it naturally, then review before saving.</p>
          </div>
          <form className="chat-form" onSubmit={propose}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Spent ₹450 on groceries yesterday via UPI"
              rows={3}
            />
            <button
              className="primary-button"
              type="submit"
              disabled={loading || !text.trim()}
            >
              {loading ? 'Thinking…' : 'Review with AI'}
              <span>→</span>
            </button>
          </form>
        </section>
        <aside className="panel proposal-panel">
          <h2>Review</h2>
          {proposal ? (
            <>
              <dl>
                <div>
                  <dt>Amount</dt>
                  <dd>{currency(proposal.amount)}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{proposal.category}</dd>
                </div>
                <div>
                  <dt>Sub-category</dt>
                  <dd>{proposal.subCategory}</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>{proposal.type}</dd>
                </div>
                <div>
                  <dt>Date</dt>
                  <dd>
                    {proposal.date
                      ? new Date(proposal.date).toLocaleDateString('en-IN')
                      : 'Today'}
                  </dd>
                </div>
              </dl>
              <button className="primary-button wide" onClick={confirm}>
                Confirm and save
              </button>
            </>
          ) : (
            <EmptyState
              title="No proposal yet"
              detail="Describe a transaction to see a confirm-before-save preview."
            />
          )}
          {message && (
            <div
              className={
                message.includes('saved') ? 'success-box' : 'error-box'
              }
            >
              {message}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function CsvExport({ token }: { token: string }) {
  const exportCsv = async () => {
    const res = await fetch('/api/transactions/export', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button type="button" className="secondary-button" onClick={exportCsv}>
      ↓ <span>Export CSV</span>
    </button>
  );
}

function DashboardPage({
  token,
  navigate,
}: {
  token: string;
  navigate: (r: Route) => void;
}) {
  const [data, setData] = useState<any>();
  const [error, setError] = useState('');
  const [count, setCount] = useState(0);
  const [assets, setAssets] = useState(0);
  const [due, setDue] = useState(0);
  const refresh = async () => {
    setError('');
    try {
      const [d, t, a, r] = await Promise.all([
        api<any>(token, '/api/dashboard?range=MONTHLY'),
        api<any[]>(token, '/api/transactions'),
        api<any>(token, '/api/my-money'),
        api<any[]>(token, '/api/reminders/due'),
      ]);
      setData(d);
      setCount(Array.isArray(t) ? t.length : 0);
      setAssets(Number(a?.totals?.allAssets || 0));
      setDue(Array.isArray(r) ? r.length : 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load dashboard');
    }
  };
  useEffect(() => {
    refresh();
    window.addEventListener('ft-refresh', refresh);
    return () => window.removeEventListener('ft-refresh', refresh);
  }, [token]);
  if (error)
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Your financial overview" />
        <ErrorState message={error} />
      </>
    );
  if (!data)
    return <PageHeader title="Dashboard" subtitle="Your financial overview" />;
  return (
    <>
      <PageHeader title="Dashboard" subtitle="A clear view of your month" />
      <div className="stats-grid">
        <Stat
          label="Monthly spend"
          value={currency(data.totals?.spend)}
          tone="blue"
        />
        <Stat label="Transactions" value={String(count)} tone="violet" />
        <Stat label="Total assets" value={currency(assets)} tone="green" />
        <Stat label="Due reminders" value={String(due)} tone="amber" />
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <p>Spending trend</p>
              <h2>{currency(data.totals?.spend)}</h2>
            </div>
          </div>
          <div className="chart">
            <ResponsiveContainer>
              <LineChart data={data.spendTrend}>
                <XAxis dataKey="date" hide />
                <YAxis width={48} />
                <Tooltip formatter={(v) => currency(v)} />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#2563eb"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel">
          <div className="panel-title">
            <p>Category split</p>
          </div>
          {data.categoryBreakdown?.length ? (
            <div className="chart">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data.categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={78}
                    fill="#2563eb"
                    paddingAngle={3}
                  />
                  <Tooltip formatter={(v) => currency(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No spending yet"
              detail="Quick-add a transaction to see a category breakdown."
            />
          )}
        </section>
        <section className="panel">
          <div className="panel-title">
            <p>Payment sources</p>
          </div>
          {data.sourceBreakdown?.length ? (
            <div className="chart">
              <ResponsiveContainer>
                <BarChart data={data.sourceBreakdown}>
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(v) => currency(v)} />
                  <Bar dataKey="value" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No payment data"
              detail="Add a transaction using a payment source."
            />
          )}
        </section>
        <section className="panel">
          <div className="panel-title">
            <p>Next actions</p>
          </div>
          <button
            className="action-row"
            onClick={() => navigate('transactions')}
          >
            <span>Review transactions</span>
            <b>→</b>
          </button>
          <button className="action-row" onClick={() => navigate('reminders')}>
            <span>Check reminders</span>
            <b>{due}</b>
          </button>
          <button className="action-row" onClick={() => navigate('plan')}>
            <span>Update monthly plan</span>
            <b>→</b>
          </button>
        </section>
      </div>
    </>
  );
}
function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <section className={`stat-card ${tone}`}>
      <p>{label}</p>
      <h2>{value}</h2>
    </section>
  );
}

function TransactionsPage({ token }: { token: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [sources, setSources] = useState<Source[]>([]);
  const [bulkRows, setBulkRows] = useState<any[]>([]);
  const [paste, setPaste] = useState('');
  const refresh = () => {
    setLoading(true);
    api<any[]>(token, '/api/transactions')
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    refresh();
    window.addEventListener('ft-refresh', refresh);
    return () => window.removeEventListener('ft-refresh', refresh);
  }, [token]);
  useEffect(() => {
    if (bulkOpen)
      api<Source[]>(token, '/api/payment-sources')
        .then(setSources)
        .catch((e) => setError(e.message));
  }, [bulkOpen, token]);
  const filtered = rows.filter((r) =>
    `${r.note || ''} ${r.subCategory} ${r.category} ${r.paymentSource?.name || ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const parseCsv = (text: string) => {
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    if (!lines.length) return [];
    const split = (line: string) => {
      const out: string[] = [];
      let cur = '';
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c == '"') {
          if (quoted && line[i + 1] == '"') {
            cur += '"';
            i++;
          } else quoted = !quoted;
        } else if (c === ',' && !quoted) {
          out.push(cur.trim());
          cur = '';
        } else cur += c;
      }
      out.push(cur.trim());
      return out;
    };
    const first = split(lines[0]).map((v) => v.toLowerCase());
    const header = first.some((v) =>
      ['date', 'category', 'amount'].includes(v),
    );
    const data = header ? lines.slice(1) : lines;
    return data.map((line) => {
      const c = split(line);
      if (!header)
        return {
          date: c[0] || new Date().toISOString().slice(0, 10),
          category: c[1] || 'NEEDS',
          subCategory: c[2] || '',
          type: (c[3] || 'DEBIT').toUpperCase(),
          amount: c[4] || '',
          source: c[5] || '',
          note: c[6] || '',
        };
      const get = (names: string[]) => {
        const i = names.map((n) => first.indexOf(n)).find((v) => v >= 0);
        return i == null ? '' : c[i] || '';
      };
      return {
        date: get(['date']) || new Date().toISOString().slice(0, 10),
        category: (get(['category']) || 'NEEDS').toUpperCase(),
        subCategory: get(['sub-category', 'subcategory', 'description']),
        type: (get(['type']) || 'DEBIT').toUpperCase(),
        amount: get(['amount']),
        source: get(['payment source', 'source', 'paymentsource']),
        note: get(['note']),
      };
    });
  };
  const normalizeSourceNames = (rows: any[]) =>
    rows.map((r) => ({
      ...r,
      source:
        sources.find(
          (s) =>
            s.id === r.source ||
            s.name.toLowerCase() === String(r.source || '').toLowerCase(),
        )?.id || '',
    }));
  const loadPaste = () => setBulkRows(normalizeSourceNames(parseCsv(paste)));
  const loadCsv = async (file?: File) => {
    if (file) setBulkRows(normalizeSourceNames(parseCsv(await file.text())));
  };
  const submitBulk = async () => {
    try {
      const transactions = bulkRows.map((r) => {
        const source = sources.find(
          (s) =>
            s.id === r.source ||
            s.name.toLowerCase() === String(r.source || '').toLowerCase(),
        );
        return {
          date: new Date(r.date).toISOString(),
          category: r.category,
          subCategory: r.subCategory,
          type: r.type,
          amount: Number(r.amount),
          paymentSourceId: source?.id || '',
          note: r.note || undefined,
          tags: [],
        };
      });
      if (
        !transactions.length ||
        transactions.some(
          (r) =>
            !r.subCategory ||
            !r.paymentSourceId ||
            !Number.isFinite(r.amount) ||
            r.amount <= 0,
        )
      )
        throw new Error('Complete every row and choose a valid payment source');
      await api(token, '/api/transactions/bulk', {
        method: 'POST',
        body: JSON.stringify({ transactions }),
      });
      setBulkOpen(false);
      setPaste('');
      setBulkRows([]);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add transactions');
    }
  };
  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={`${rows.length} recorded transactions`}
        action={
          <button
            className="primary-button"
            type="button"
            onClick={() => setBulkOpen(true)}
          >
            ＋ <span>Bulk entry</span>
          </button>
        }
      />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <input
            className="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transactions…"
          />
          <CsvExport token={token} />
        </div>
        {loading ? (
          <div className="loading-inline">
            <span className="spinner small" />
            Loading transactions…
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No transactions found"
            detail={
              search
                ? 'Try a different search.'
                : 'Quick-add your first transaction to get started.'
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Source</th>
                  <th className="right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.date).toLocaleDateString('en-IN')}</td>
                    <td>
                      <strong>{r.subCategory}</strong>
                      <small>{r.note || '—'}</small>
                    </td>
                    <td>
                      <span className="tag">{r.category}</span>
                    </td>
                    <td>{r.paymentSource?.name || '—'}</td>
                    <td
                      className={`right amount ${r.type === 'CREDIT' ? 'credit' : 'debit'}`}
                    >
                      {r.type === 'CREDIT' ? '+' : '−'}
                      {currency(r.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {bulkOpen && (
        <div className="modal-backdrop">
          <section className="modal" style={{ width: 'min(900px,100%)' }}>
            <div className="modal-header">
              <h2>Bulk transaction entry</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setBulkOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Upload CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => loadCsv(e.target.files?.[0])}
                />
              </label>
              <label>
                Paste CSV
                <textarea
                  rows={5}
                  value={paste}
                  onChange={(e) => setPaste(e.target.value)}
                  placeholder="Date,Category,Sub-category,Type,Amount,Payment source,Note"
                />
              </label>
              <button
                className="secondary-button"
                type="button"
                onClick={loadPaste}
              >
                Load paste into grid
              </button>
              {bulkRows.length > 0 && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Category</th>
                        <th>Sub-category</th>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Source</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkRows.map((r, i) => (
                        <tr key={i}>
                          <td>
                            <input
                              type="date"
                              value={String(r.date).slice(0, 10)}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, date: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td>
                            <select
                              value={r.category}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, category: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            >
                              <option>NEEDS</option>
                              <option>WANTS</option>
                              <option>INVESTMENTS</option>
                            </select>
                          </td>
                          <td>
                            <input
                              value={r.subCategory}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, subCategory: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td>
                            <select
                              value={r.type}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, type: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            >
                              <option>DEBIT</option>
                              <option>CREDIT</option>
                            </select>
                          </td>
                          <td>
                            <input
                              type="number"
                              value={r.amount}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, amount: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td>
                            <select
                              value={r.source}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, source: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            >
                              <option value="">Select</option>
                              {sources.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              value={r.note || ''}
                              onChange={(e) =>
                                setBulkRows((v) =>
                                  v.map((x, j) =>
                                    j === i
                                      ? { ...x, note: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <button
                className="primary-button wide"
                type="button"
                disabled={!bulkRows.length}
                onClick={submitBulk}
              >
                Add {bulkRows.length || ''} transactions
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function RemindersPage({ token }: { token: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [recurrence, setRecurrence] = useState('NONE');
  const [time, setTime] = useState('09:00');
  const [notes, setNotes] = useState('');
  const refresh = () => {
    setLoading(true);
    api<any[]>(token, '/api/reminders')
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    void refresh();
  }, [token]);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, '/api/reminders', {
        method: 'POST',
        body: JSON.stringify({
          title,
          amount: amount ? Number(amount) : undefined,
          date: new Date(date).toISOString(),
          time,
          recurrence,
          notes: notes || undefined,
        }),
      });
      setOpen(false);
      setTitle('');
      setAmount('');
      setRecurrence('NONE');
      setNotes('');
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create reminder');
    }
  };
  const done = async (id: string) => {
    try {
      await api(token, `/api/reminders/${id}/done`, { method: 'PATCH' });
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete reminder');
    }
  };
  const snooze = async (id: string) => {
    const until = window.prompt(
      'Snooze until (YYYY-MM-DD)',
      new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    );
    if (!until) return;
    try {
      await api(token, `/api/reminders/${id}/snooze`, {
        method: 'PATCH',
        body: JSON.stringify({ until: new Date(until).toISOString() }),
      });
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not snooze reminder');
    }
  };
  return (
    <>
      <PageHeader
        title="Reminders"
        subtitle="Never miss an important payment"
        action={
          <button className="primary-button" onClick={() => setOpen(true)}>
            ＋ <span>New reminder</span>
          </button>
        }
      />
      {error && <ErrorState message={error} />}
      {loading ? (
        <div className="loading-inline">
          <span className="spinner small" />
          Loading reminders…
        </div>
      ) : rows.length === 0 ? (
        <section className="panel">
          <EmptyState
            title="No reminders"
            detail="Create a reminder for an upcoming bill or payment."
          />
        </section>
      ) : (
        <div className="reminder-grid">
          {rows.map((r) => (
            <article className="reminder-card" key={r.id}>
              <div
                className={`reminder-date ${new Date(r.nextOccurrence || r.date) < new Date() ? 'overdue' : ''}`}
              >
                <strong>
                  {new Date(r.nextOccurrence || r.date).getDate()}
                </strong>
                <span>
                  {new Date(r.nextOccurrence || r.date).toLocaleDateString(
                    'en-IN',
                    { month: 'short' },
                  )}
                </span>
              </div>
              <div className="reminder-main">
                <h3>{r.title}</h3>
                <p>
                  {r.notes || r.recurrence || 'One-time reminder'}
                  {r.amount ? ` · ${currency(r.amount)}` : ''}
                  {r.snoozedUntil ? ` · Snoozed` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => snooze(r.id)}
                >
                  Snooze
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => done(r.id)}
                >
                  Done
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {open && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>New reminder</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={create}>
              <label>
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </label>
              <label>
                Amount (optional)
                <input
                  type="number"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </label>
              <label>
                Time
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label>
                Recurrence
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value)}
                >
                  <option>NONE</option>
                  <option>DAILY</option>
                  <option>WEEKLY</option>
                  <option>MONTHLY</option>
                  <option>QUARTERLY</option>
                  <option>BI_ANNUAL</option>
                  <option>ANNUALLY</option>
                </select>
              </label>
              <label>
                Notes
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              <button className="primary-button wide" type="submit">
                Create reminder
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function MyMoneyPage({ token }: { token: string }) {
  const [data, setData] = useState<any>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('account');
  const [form, setForm] = useState<Record<string, string>>({});
  const [transferOpen, setTransferOpen] = useState(false);
  const [transfer, setTransfer] = useState<Record<string, string>>({});
  const refresh = () =>
    api<any>(token, '/api/my-money')
      .then(setData)
      .catch((e) => setError(e.message));
  useEffect(() => {
    void refresh();
  }, [token]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint =
      kind === 'fund'
        ? '/funds'
        : kind === 'deposit'
          ? '/deposits'
          : '/accounts';
    const body = {
      ...form,
      amount: Number(form.amount),
      principal: Number(form.principal),
      interestRate: Number(form.interestRate),
      maturityAmount: Number(form.maturityAmount),
      currentBalance: Number(form.currentBalance),
      minimumBalance: Number(form.minimumBalance),
    };
    try {
      await api(token, `/api/my-money${endpoint}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setOpen(false);
      setForm({});
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add asset');
    }
  };
  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, '/api/my-money/transfers', {
        method: 'POST',
        body: JSON.stringify({
          fromAccountId: transfer.from,
          toAccountId: transfer.to,
          amount: Number(transfer.amount),
          description: transfer.description || undefined,
        }),
      });
      setTransferOpen(false);
      setTransfer({});
      setError('');
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not transfer money');
    }
  };
  return (
    <>
      <PageHeader
        title="My Money"
        subtitle="Assets and savings accounts"
        action={
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="secondary-button"
              type="button"
              onClick={() => setTransferOpen(true)}
            >
              ↔ <span>Transfer</span>
            </button>
            <button
              className="primary-button"
              type="button"
              onClick={() => setOpen(true)}
            >
              ＋ <span>Add asset</span>
            </button>
          </div>
        }
      />
      {error && <ErrorState message={error} />}
      {!data ? (
        <div className="loading-inline">
          <span className="spinner small" />
          Loading your money…
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <Stat
              label="Mutual funds"
              value={currency(data.totals.mutualFunds)}
              tone="violet"
            />
            <Stat
              label="Fixed deposits"
              value={currency(data.totals.fixedDeposits)}
              tone="blue"
            />
            <Stat
              label="Savings"
              value={currency(data.totals.savings)}
              tone="green"
            />
            <Stat
              label="All assets"
              value={currency(data.totals.allAssets)}
              tone="amber"
            />
          </div>
          <div className="asset-grid">
            <section className="panel">
              <h2>Savings accounts</h2>
              {data.accounts.length ? (
                data.accounts.map((a: any) => (
                  <div className="asset-row" key={a.id}>
                    <div>
                      <strong>{a.nickname || a.bank}</strong>
                      <p>{a.bank}</p>
                    </div>
                    <b>{currency(a.currentBalance)}</b>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No accounts"
                  detail="Add a savings account to track balances."
                />
              )}
            </section>
            <section className="panel">
              <h2>Fixed deposits</h2>
              {data.deposits.length ? (
                data.deposits.map((d: any) => (
                  <div className="asset-row" key={d.id}>
                    <div>
                      <strong>{d.bank}</strong>
                      <p>
                        Matures{' '}
                        {new Date(d.maturityDate).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <b>{currency(d.principal)}</b>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No deposits"
                  detail="Add a fixed deposit for a complete asset view."
                />
              )}
            </section>
            <section className="panel">
              <h2>Mutual funds</h2>
              {data.funds.length ? (
                data.funds.map((f: any) => (
                  <div className="asset-row" key={f.id}>
                    <div>
                      <strong>{f.name}</strong>
                      <p>{f.amc || 'Mutual fund'}</p>
                    </div>
                    <b>{currency(f.amount)}</b>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No funds"
                  detail="Add mutual fund holdings here."
                />
              )}
            </section>
          </div>
        </>
      )}
      {transferOpen && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Transfer between accounts</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setTransferOpen(false)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={submitTransfer}>
              <label>
                From
                <select
                  value={transfer.from || ''}
                  onChange={(e) =>
                    setTransfer({ ...transfer, from: e.target.value })
                  }
                  required
                >
                  <option value="">Select account</option>
                  {data?.accounts.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.nickname || a.bank} · {currency(a.currentBalance)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                To
                <select
                  value={transfer.to || ''}
                  onChange={(e) =>
                    setTransfer({ ...transfer, to: e.target.value })
                  }
                  required
                >
                  <option value="">Select account</option>
                  {data?.accounts.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.nickname || a.bank} · {currency(a.currentBalance)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Amount (₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={transfer.amount || ''}
                  onChange={(e) =>
                    setTransfer({ ...transfer, amount: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Description
                <input
                  value={transfer.description || ''}
                  onChange={(e) =>
                    setTransfer({ ...transfer, description: e.target.value })
                  }
                />
              </label>
              <button
                className="primary-button wide"
                type="submit"
                disabled={
                  !transfer.from ||
                  !transfer.to ||
                  transfer.from === transfer.to
                }
              >
                Complete transfer
              </button>
            </form>
          </section>
        </div>
      )}
      {open && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Add asset</h2>
              <button className="icon-button" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={submit}>
              <label>
                Asset type
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="account">Savings account</option>
                  <option value="deposit">Fixed deposit</option>
                  <option value="fund">Mutual fund</option>
                </select>
              </label>
              {kind === 'account' ? (
                <>
                  <label>
                    Bank
                    <input
                      value={form.bank || ''}
                      onChange={(e) =>
                        setForm({ ...form, bank: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Nickname
                    <input
                      value={form.nickname || ''}
                      onChange={(e) =>
                        setForm({ ...form, nickname: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Current balance
                    <input
                      type="number"
                      value={form.currentBalance || ''}
                      onChange={(e) =>
                        setForm({ ...form, currentBalance: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Minimum balance
                    <input
                      type="number"
                      value={form.minimumBalance || ''}
                      onChange={(e) =>
                        setForm({ ...form, minimumBalance: e.target.value })
                      }
                      required
                    />
                  </label>
                </>
              ) : kind === 'deposit' ? (
                <>
                  <label>
                    Bank
                    <input
                      value={form.bank || ''}
                      onChange={(e) =>
                        setForm({ ...form, bank: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Principal
                    <input
                      type="number"
                      value={form.principal || ''}
                      onChange={(e) =>
                        setForm({ ...form, principal: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Interest rate (%)
                    <input
                      type="number"
                      value={form.interestRate || ''}
                      onChange={(e) =>
                        setForm({ ...form, interestRate: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Start date
                    <input
                      type="date"
                      value={form.startDate || ''}
                      onChange={(e) =>
                        setForm({ ...form, startDate: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Maturity date
                    <input
                      type="date"
                      value={form.maturityDate || ''}
                      onChange={(e) =>
                        setForm({ ...form, maturityDate: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Maturity amount
                    <input
                      type="number"
                      value={form.maturityAmount || ''}
                      onChange={(e) =>
                        setForm({ ...form, maturityAmount: e.target.value })
                      }
                      required
                    />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Fund name
                    <input
                      value={form.name || ''}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    AMC
                    <input
                      value={form.amc || ''}
                      onChange={(e) =>
                        setForm({ ...form, amc: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Amount
                    <input
                      type="number"
                      value={form.amount || ''}
                      onChange={(e) =>
                        setForm({ ...form, amount: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Started at
                    <input
                      type="date"
                      value={form.startedAt || ''}
                      onChange={(e) =>
                        setForm({ ...form, startedAt: e.target.value })
                      }
                      required
                    />
                  </label>
                </>
              )}
              <button className="primary-button wide" type="submit">
                Save asset
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
