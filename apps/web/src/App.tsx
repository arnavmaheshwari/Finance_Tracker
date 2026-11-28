import { useState } from 'react';

export function App() {
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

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
      setMessage(
        data.mustChangePassword
          ? 'Password change required.'
          : `Signed in as ${data.user.email}`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Request failed');
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-50">
      <section className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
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
