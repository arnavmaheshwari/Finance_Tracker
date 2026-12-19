/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fragment, useCallback, useEffect, useState } from 'react';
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
type AuthUser = {
  id: string;
  email: string;
  role: 'ADMIN' | 'USER';
  mustChangePassword: boolean;
};
type Source = {
  id: string;
  name: string;
  type: string;
  currentBalance?: number | string | null;
  creditLimit?: number | string | null;
};
type BankAccount = {
  id: string;
  bank: string;
  nickname?: string | null;
  currentBalance: number | string;
  minimumBalance?: number | string;
};

export const DEFAULT_MY_MONEY_PANEL_ORDER = [
  'savings',
  'cash',
  'pluxee',
  'credit-cards',
  'other-balances',
  'fixed-deposits',
  'closed-fixed-deposits',
  'other-assets',
  'insurance',
  'mutual-funds',
  'transfer-history',
];

export const reorderMyMoneyPanelOrder = (
  panelOrder: string[],
  draggedPanel: string,
  targetPanel: string,
) => {
  const from = panelOrder.indexOf(draggedPanel);
  const to = panelOrder.indexOf(targetPanel);
  if (from < 0 || to < 0 || from === to) return panelOrder;
  const next = [...panelOrder];
  next.splice(from, 1);
  next.splice(to, 0, draggedPanel);
  return next;
};

export const dashboardLiquidBalanceBreakdown = (data: {
  accounts?: Array<{ currentBalance: number | string }>;
  paymentSources?: Source[];
}) => {
  const paymentSources = data.paymentSources || [];
  return {
    savings: (data.accounts || []).reduce(
      (total, account) => total + Number(account.currentBalance || 0),
      0,
    ),
    cash: paymentSources
      .filter((source) => source.type === 'CASH')
      .reduce((total, source) => total + Number(source.currentBalance || 0), 0),
    pluxee: paymentSources
      .filter((source) => source.type === 'PREPAID_CARD')
      .reduce((total, source) => total + Number(source.currentBalance || 0), 0),
  };
};

const sourceBalanceTotal = (sources: Source[]) =>
  sources.reduce(
    (total, source) => total + Number(source.currentBalance || 0),
    0,
  );

const normalizeOptionName = (value: string) =>
  value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const nameAppearsInText = (text: string, name: string) => {
  const normalizedText = ` ${normalizeOptionName(text)} `;
  const normalizedName = normalizeOptionName(name);
  return Boolean(
    normalizedName && normalizedText.includes(` ${normalizedName} `),
  );
};

export const matchPaymentSource = (
  text: string,
  suggestedName: string,
  sources: Source[],
) => {
  const match = [...sources]
    .filter(
      (source) =>
        nameAppearsInText(text, source.name) ||
        normalizeOptionName(source.name) === normalizeOptionName(suggestedName),
    )
    .sort(
      (left, right) =>
        normalizeOptionName(right.name).length -
        normalizeOptionName(left.name).length,
    )[0];
  return match || (sources.length === 1 ? sources[0] : undefined);
};

export const matchBankAccount = (text: string, accounts: BankAccount[]) => {
  const match = [...accounts]
    .filter(
      (account) =>
        nameAppearsInText(text, account.bank) ||
        Boolean(account.nickname && nameAppearsInText(text, account.nickname)),
    )
    .sort((left, right) => {
      const leftLength = Math.max(
        normalizeOptionName(left.bank).length,
        normalizeOptionName(left.nickname || '').length,
      );
      const rightLength = Math.max(
        normalizeOptionName(right.bank).length,
        normalizeOptionName(right.nickname || '').length,
      );
      return rightLength - leftLength;
    })[0];
  return match || (accounts.length === 1 ? accounts[0] : undefined);
};

const isBankBackedSource = (source?: Source) =>
  Boolean(
    source && ['UPI', 'DEBIT_CARD', 'BANK_TRANSFER'].includes(source.type),
  );

const supportsLinkedAccount = (source?: Source) =>
  isBankBackedSource(source) || source?.type === 'CREDIT_CARD';

export const sourceLabel = (source: Source) => {
  const name = source.type === 'CASH' ? `${source.name} (Cash)` : source.name;
  if (isBankBackedSource(source) || source.currentBalance == null) {
    return name;
  }
  if (source.type === 'CREDIT_CARD' && source.creditLimit != null) {
    const available =
      Number(source.creditLimit) - Number(source.currentBalance);
    return `${name} · available ${currency(available)} of ${currency(source.creditLimit)}`;
  }
  const balanceType = source.type === 'CREDIT_CARD' ? 'owed' : 'available';
  return `${name} · ${balanceType} ${currency(source.currentBalance)}`;
};

const creditLimitWarning = (source: Source, projectedOwed: number) => {
  if (
    source.type !== 'CREDIT_CARD' ||
    source.creditLimit == null ||
    projectedOwed <= Number(source.creditLimit)
  ) {
    return '';
  }
  return `${source.name} would exceed its ${currency(source.creditLimit)} limit by ${currency(projectedOwed - Number(source.creditLimit))}. Continue anyway?`;
};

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
const indianNumber = (value: number | string) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
    Number(value),
  );
const currencyAxis = (value: number | string) => `₹${indianNumber(value)}`;

export type MutualFundValuation = {
  amount: number | string;
  units?: number | string | null;
  currentNav?: number | string | null;
};

export const mutualFundCurrentValue = (fund: MutualFundValuation) => {
  const units =
    fund.units === null || fund.units === undefined ? null : Number(fund.units);
  const nav =
    fund.currentNav === null || fund.currentNav === undefined
      ? null
      : Number(fund.currentNav);
  if (
    units === null ||
    nav === null ||
    !Number.isFinite(units) ||
    !Number.isFinite(nav)
  ) {
    return Number(fund.amount) || 0;
  }
  return units * nav;
};

export const formatInsightAmounts = (text: string) => {
  const formatAmount = (_match: string, amount: string) =>
    currency(Number(amount.replace(/,/g, '')));
  return text
    .replace(/(?:US\s*)?\$\s*([\d,]+(?:\.\d+)?)/gi, formatAmount)
    .replace(/\bUSD\s*([\d,]+(?:\.\d+)?)/gi, formatAmount)
    .replace(
      /([\d,]+(?:\.\d+)?)\s*(?:USD|US dollars?|dollars?)\b/gi,
      formatAmount,
    )
    .replace(/₹\s*([\d,]+(?:\.\d+)?)/g, formatAmount);
};

const dateKey = (value: string | Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  }).formatToParts(new Date(value));
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

type TransactionRow = {
  id?: string;
  amount: number | string;
  date: string | Date;
  category: string;
  subCategory: string;
  type: string;
  note?: string | null;
  paymentSourceId?: string;
  paymentSource?: { id?: string; name?: string };
  account?: { id?: string; nickname?: string | null; bank: string } | null;
};

export const groupTransactionRows = (rows: TransactionRow[]) => {
  const grouped = new Map<
    string,
    {
      date: string;
      category: string;
      subCategory: string;
      type: string;
      paymentSourceId: string;
      paymentSourceName: string;
      amountCents: number;
      count: number;
      accounts: Set<string>;
      transactions: TransactionRow[];
    }
  >();
  for (const row of rows) {
    const day = dateKey(row.date);
    const subCategoryKey = row.subCategory.trim().toLocaleLowerCase();
    const sourceId = row.paymentSourceId || row.paymentSource?.id || '';
    const key = JSON.stringify([
      day,
      row.category,
      subCategoryKey,
      sourceId || row.paymentSource?.name || '',
      row.type,
    ]);
    let group = grouped.get(key);
    if (!group) {
      group = {
        date: day,
        category: row.category,
        subCategory: row.subCategory,
        type: row.type,
        paymentSourceId: sourceId,
        paymentSourceName: row.paymentSource?.name || '—',
        amountCents: 0,
        count: 0,
        accounts: new Set<string>(),
        transactions: [],
      };
      grouped.set(key, group);
    }
    group.amountCents += Math.round(Number(row.amount) * 100);
    group.count += 1;
    group.transactions.push(row);
    if (row.account) {
      group.accounts.add(row.account.nickname || row.account.bank);
    }
  }
  return [...grouped.values()].map(({ amountCents, accounts, ...group }) => ({
    ...group,
    amount: amountCents / 100,
    accounts: [...accounts],
  }));
};

export const matchesTransactionFilters = (
  row: TransactionRow & {
    account?: { id?: string; nickname?: string | null; bank: string } | null;
  },
  filters: {
    month?: string;
    from?: string;
    to?: string;
    description?: string;
    category?: string;
    type?: string;
    sourceName?: string;
    accountId?: string;
    minAmount?: string;
    maxAmount?: string;
  },
) => {
  const transactionDate = dateKey(row.date);
  const description = `${row.subCategory} ${row.note || ''}`.toLowerCase();
  const amount = Number(row.amount);
  return (
    (!filters.month || transactionDate.startsWith(filters.month)) &&
    (!filters.from || transactionDate >= filters.from) &&
    (!filters.to || transactionDate <= filters.to) &&
    (!filters.description ||
      description.includes(filters.description.toLocaleLowerCase())) &&
    (!filters.category || row.category === filters.category) &&
    (!filters.type || row.type === filters.type) &&
    (!filters.sourceName || row.paymentSource?.name === filters.sourceName) &&
    (!filters.accountId || row.account?.id === filters.accountId) &&
    (!filters.minAmount || amount >= Number(filters.minAmount)) &&
    (!filters.maxAmount || amount <= Number(filters.maxAmount))
  );
};

export const transactionSpendingTotals = (
  transactions: Array<Pick<TransactionRow, 'amount' | 'category' | 'type'>>,
) => {
  const amountsInCents = {
    WANTS: 0,
    NEEDS: 0,
    INVESTMENTS: 0,
  };
  for (const transaction of transactions) {
    if (
      transaction.type === 'DEBIT' &&
      transaction.category in amountsInCents
    ) {
      amountsInCents[transaction.category as keyof typeof amountsInCents] +=
        Math.round(Number(transaction.amount) * 100);
    }
  }
  const categoryTotals = {
    WANTS: amountsInCents.WANTS / 100,
    NEEDS: amountsInCents.NEEDS / 100,
    INVESTMENTS: amountsInCents.INVESTMENTS / 100,
  };
  return {
    categoryTotals,
    total:
      Object.values(amountsInCents).reduce((sum, amount) => sum + amount, 0) /
      100,
  };
};

const dateKeyFromParts = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const shiftDateKey = (key: string, days: number) => {
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

type DashboardPeriod = 'MONTH' | 'WEEK' | 'YEAR' | 'DAY' | 'CUSTOM';

type DashboardRangeSelection = {
  period: DashboardPeriod;
  month: string;
  week: string;
  year: string;
  day: string;
  from: string;
  to: string;
};

const isValidDateKey = (key: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(`${key}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key
  );
};

const isoWeekKey = (key: string) => {
  const date = new Date(`${key}T00:00:00.000Z`);
  const weekday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() + 3 - weekday);
  const year = date.getUTCFullYear();
  const januaryFourth = new Date(Date.UTC(year, 0, 4));
  const firstMonday = new Date(
    Date.UTC(year, 0, 4 - ((januaryFourth.getUTCDay() + 6) % 7)),
  );
  const week =
    Math.floor((date.getTime() - firstMonday.getTime()) / 604_800_000) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
};

export const dashboardDateRange = (
  selection: DashboardRangeSelection,
): { from: string; to: string } | null => {
  switch (selection.period) {
    case 'MONTH': {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selection.month)) return null;
      const [year, month] = selection.month.split('-').map(Number);
      return {
        from: `${selection.month}-01`,
        to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
      };
    }
    case 'WEEK': {
      const match = /^(\d{4})-W(\d{2})$/.exec(selection.week);
      if (!match) return null;
      const year = Number(match[1]);
      const week = Number(match[2]);
      if (week < 1 || week > 53) return null;
      const januaryFourth = new Date(Date.UTC(year, 0, 4));
      const monday = new Date(
        Date.UTC(
          year,
          0,
          4 - ((januaryFourth.getUTCDay() + 6) % 7) + (week - 1) * 7,
        ),
      );
      const from = monday.toISOString().slice(0, 10);
      if (isoWeekKey(from) !== selection.week) return null;
      return { from, to: shiftDateKey(from, 6) };
    }
    case 'YEAR':
      if (!/^\d{4}$/.test(selection.year)) return null;
      return { from: `${selection.year}-01-01`, to: `${selection.year}-12-31` };
    case 'DAY':
      return isValidDateKey(selection.day)
        ? { from: selection.day, to: selection.day }
        : null;
    case 'CUSTOM':
      return isValidDateKey(selection.from) &&
        isValidDateKey(selection.to) &&
        selection.from <= selection.to
        ? { from: selection.from, to: selection.to }
        : null;
  }
};

const advanceReminderDate = (key: string, recurrence: string) => {
  const date = new Date(`${key}T00:00:00.000Z`);
  switch (recurrence) {
    case 'DAILY':
      date.setUTCDate(date.getUTCDate() + 1);
      break;
    case 'WEEKLY':
      date.setUTCDate(date.getUTCDate() + 7);
      break;
    case 'MONTHLY':
      date.setUTCMonth(date.getUTCMonth() + 1);
      break;
    case 'BI_MONTHLY':
      date.setUTCMonth(date.getUTCMonth() + 2);
      break;
    case 'QUARTERLY':
      date.setUTCMonth(date.getUTCMonth() + 3);
      break;
    case 'BI_ANNUAL':
      date.setUTCMonth(date.getUTCMonth() + 6);
      break;
    case 'ANNUALLY':
      date.setUTCFullYear(date.getUTCFullYear() + 1);
      break;
    default:
      return key;
  }
  return date.toISOString().slice(0, 10);
};

const formatDateInIst = (value: string | Date) => {
  const key = dateKey(value);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(`${key}T00:00:00.000Z`));
};

const istDateToISOString = (date: string, time = '00:00') =>
  new Date(`${date}T${time}:00+05:30`).toISOString();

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
      return {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        mustChangePassword: payload.mustChangePassword === true,
      };
    } catch {
      return undefined;
    }
  });
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionLoading, setSessionLoading] = useState(Boolean(token));
  const [authMessage, setAuthMessage] = useState('');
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () =>
      typeof window !== 'undefined' &&
      localStorage.getItem('ft_sidebar_collapsed') === 'true',
  );
  const [aiPageVisited, setAiPageVisited] = useState(route === 'ai');

  useEffect(() => {
    if (!token) {
      setSessionLoading(false);
      return;
    }
    let active = true;
    setSessionLoading(true);
    api<AuthUser>(token, '/api/auth/session')
      .then((session) => {
        if (active) setUser(session);
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem('ft_token');
        localStorage.removeItem('ft_refresh');
        setToken('');
        setRefreshToken('');
        setUser(undefined);
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('ft_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem(
      'ft_sidebar_collapsed',
      sidebarCollapsed ? 'true' : 'false',
    );
  }, [sidebarCollapsed]);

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
            window.dispatchEvent(new Event('ft-session-revoked'));
          }
        })
        .catch(() => undefined);
    }
    const onPop = () => {
      const path = window.location.pathname.slice(1);
      const next = (
        NAV.some((n) => n.id === path) ? path : 'dashboard'
      ) as Route;
      if (next === 'ai') setAiPageVisited(true);
      setRoute(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const onSessionRevoked = () => {
      localStorage.removeItem('ft_token');
      localStorage.removeItem('ft_refresh');
      setToken('');
      setRefreshToken('');
      setUser(undefined);
      setAuthMessage('Your session ended. Sign in again to continue.');
      setRoute('dashboard');
      window.history.replaceState({}, '', '/dashboard');
    };
    window.addEventListener('ft-session-revoked', onSessionRevoked);
    return () =>
      window.removeEventListener('ft-session-revoked', onSessionRevoked);
  }, []);

  const navigate = (next: Route, filters?: Record<string, string>) => {
    if (next === 'ai') setAiPageVisited(true);
    setRoute(next);
    setMobileNav(false);
    const query = new URLSearchParams(filters || {}).toString();
    window.history.pushState({}, '', `/${next}${query ? `?${query}` : ''}`);
  };

  const saveSession = (data: any) => {
    if (data.accessToken) {
      localStorage.setItem('ft_token', data.accessToken);
      localStorage.setItem('ft_refresh', data.refreshToken || '');
      setToken(data.accessToken);
      setRefreshToken(data.refreshToken || '');
      setUser({
        ...data.user,
        mustChangePassword: data.mustChangePassword === true,
      });
      setAuthMessage('');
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
    setAuthMessage('');
    navigate('dashboard');
  };

  const finishPasswordChange = () => {
    localStorage.removeItem('ft_token');
    localStorage.removeItem('ft_refresh');
    setToken('');
    setRefreshToken('');
    setUser(undefined);
    setAuthMessage('Password updated. Sign in with your new password.');
  };

  if (authLoading || sessionLoading) return <LoadingScreen />;
  if (!token)
    return (
      <AuthScreen
        needsSetup={needsSetup}
        onSession={saveSession}
        dark={dark}
        setDark={setDark}
        message={authMessage}
      />
    );
  if (user?.mustChangePassword) {
    return (
      <TemporaryPasswordChange
        token={token}
        email={user.email}
        onComplete={finishPasswordChange}
      />
    );
  }

  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${mobileNav ? 'sidebar-open' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
      >
        <div className="brand">
          <span className="brand-mark">FT</span>
          <span className="brand-name">Finance Tracker</span>
        </div>
        <nav aria-label="Main navigation">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${route === item.id ? 'active' : ''}`}
              aria-label={item.label}
              title={sidebarCollapsed ? item.label : undefined}
              onClick={() => navigate(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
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
      <div
        className={`main-column ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
      >
        <header className="topbar">
          <button
            type="button"
            className="menu-button"
            aria-label={
              mobileNav
                ? 'Close navigation'
                : sidebarCollapsed
                  ? 'Expand navigation'
                  : 'Collapse navigation'
            }
            title={
              mobileNav
                ? 'Close navigation'
                : sidebarCollapsed
                  ? 'Expand navigation'
                  : 'Collapse navigation'
            }
            onClick={() => {
              if (window.matchMedia('(max-width: 820px)').matches) {
                setMobileNav((value) => !value);
              } else {
                setSidebarCollapsed((value) => !value);
              }
            }}
          >
            ☰
          </button>
          <div className="breadcrumb">
            <span>Workspace</span>
            <b>/</b>
            <strong>{NAV.find((n) => n.id === route)?.label}</strong>
          </div>
          <div className="top-actions">
            <span
              className="currency-badge"
              title="All monetary values are Indian rupees (INR)"
            >
              INR <span>₹</span>
            </span>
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
          <div>
            {route === 'dashboard' && (
              <DashboardPage token={token} navigate={navigate} />
            )}
            {route === 'transactions' && <TransactionsPage token={token} />}
            {route === 'reminders' && <RemindersPage token={token} />}
            {route === 'money' && (
              <MyMoneyPage token={token} userId={user?.id || ''} />
            )}
            {route === 'plan' && <MonthlyPlanPage token={token} />}
            {route === 'settings' && <SettingsPage token={token} user={user} />}
          </div>
          {(route === 'ai' || aiPageVisited) && (
            <div hidden={route !== 'ai'}>
              <AIPage token={token} />
            </div>
          )}
        </main>
      </div>
      <ReminderAlerts token={token} />
    </div>
  );
}

function ReminderAlerts({ token }: { token: string }) {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState(
    shiftDateKey(dateKey(new Date()), 1),
  );
  const [closing, setClosing] = useState(false);
  const [closingNotes, setClosingNotes] = useState('');
  const refresh = useCallback(async () => {
    try {
      const currentAlerts = await api<any[]>(token, '/api/reminders/alerts');
      setAlerts(currentAlerts);
      setError('');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not load reminder alerts',
      );
    }
  }, [token]);
  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener('ft-refresh', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('ft-refresh', refresh);
    };
  }, [refresh]);
  const reminder = alerts[0];
  if (!reminder) {
    return error ? (
      <div className="reminder-alert-error" role="alert">
        {error}
      </div>
    ) : null;
  }
  const missed = new Date(reminder.nextOccurrence).getTime() < Date.now();
  const runAction = async (
    endpoint: string,
    body?: Record<string, unknown>,
  ) => {
    try {
      await api(token, endpoint, {
        method: 'PATCH',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      setClosing(false);
      setClosingNotes('');
      setRescheduleDate(shiftDateKey(dateKey(new Date()), 1));
      window.dispatchEvent(new Event('ft-refresh'));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update reminder');
    }
  };
  return (
    <div className="reminder-alert-backdrop">
      <section
        className="modal reminder-alert-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reminder-alert-title"
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">
              {missed ? 'Missed reminder' : 'Upcoming reminder'}
            </p>
            <h2 id="reminder-alert-title">{reminder.title}</h2>
          </div>
          <span className="reminder-alert-count">
            {alerts.length > 1 ? `1 of ${alerts.length}` : ''}
          </span>
        </div>
        <p className="reminder-alert-detail">
          {missed
            ? `This reminder was due ${formatDateInIst(reminder.nextOccurrence)}.`
            : `Due ${formatDateInIst(reminder.nextOccurrence)}${reminder.time ? ` at ${reminder.time} IST` : ''}.`}
          {reminder.amount ? ` · ${currency(reminder.amount)}` : ''}
        </p>
        {reminder.notes && <p className="muted">{reminder.notes}</p>}
        {missed && (
          <>
            <label className="reminder-alert-date">
              Reschedule to
              <input
                type="date"
                min={shiftDateKey(dateKey(new Date()), 1)}
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
            </label>
            {closing && (
              <label className="reminder-alert-date">
                Closing notes (optional)
                <textarea
                  rows={3}
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        {error && <div className="error-box">{error}</div>}
        <div className="reminder-alert-actions">
          {missed ? (
            closing ? (
              <>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setClosing(false)}
                >
                  Back
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() =>
                    runAction(`/api/reminders/${reminder.id}/close`, {
                      closingNotes,
                    })
                  }
                >
                  Close reminder
                </button>
              </>
            ) : (
              <>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    runAction(`/api/reminders/${reminder.id}/alert-snooze`, {
                      until: new Date(
                        Date.now() + 60 * 60 * 1000,
                      ).toISOString(),
                    })
                  }
                >
                  Remind me in 1 hour
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={!rescheduleDate}
                  onClick={() =>
                    runAction(`/api/reminders/${reminder.id}/reschedule`, {
                      date: istDateToISOString(
                        rescheduleDate,
                        reminder.time || '09:00',
                      ),
                    })
                  }
                >
                  Reschedule
                </button>
                <button
                  className="primary-button danger-button"
                  type="button"
                  onClick={() => setClosing(true)}
                >
                  Close…
                </button>
              </>
            )
          ) : (
            <>
              <button
                className="secondary-button"
                type="button"
                onClick={() =>
                  runAction(`/api/reminders/${reminder.id}/alert-snooze`, {
                    until: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                  })
                }
              >
                Remind me in 1 hour
              </button>
              <button
                className="primary-button"
                type="button"
                onClick={() =>
                  runAction(`/api/reminders/${reminder.id}/alert-ack`)
                }
              >
                Okay
              </button>
            </>
          )}
        </div>
      </section>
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
  message,
}: {
  needsSetup: boolean;
  onSession: (data: any) => void;
  dark: boolean;
  setDark: (v: any) => void;
  message: string;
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
        {message && (
          <div className="info-box" role="status">
            {message}
          </div>
        )}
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
        {mode === 'login' && (
          <p>
            Forgot the administrator password? Run{' '}
            <code>recover-admin-password.bat</code> on this computer.
          </p>
        )}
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

function TemporaryPasswordChange({
  token,
  email,
  onComplete,
}: {
  token: string;
  email: string;
  onComplete: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmation) {
      setError('The new passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await api(token, '/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change password');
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
      <section className="auth-card">
        <div className="auth-icon">⌑</div>
        <h1>Set a new password</h1>
        <p>{email} must replace the temporary password before continuing.</p>
        <form onSubmit={submit}>
          <label>
            Temporary password
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </label>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              required
            />
          </label>
          <p>
            Use at least 12 characters with lowercase, uppercase, and a number.
          </p>
          {error && <div className="error-box">{error}</div>}
          <button className="primary-button wide" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : 'Update password'}
          </button>
        </form>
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
    if (res.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ft-session-revoked'));
    }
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
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [amount, setAmount] = useState('450');
  const [date, setDate] = useState(dateKey(new Date()));
  const [category, setCategory] = useState('NEEDS');
  const [sub, setSub] = useState('Groceries');
  const [source, setSource] = useState('');
  const [accountId, setAccountId] = useState('');
  const [type, setType] = useState<'DEBIT' | 'CREDIT'>('DEBIT');
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      Promise.all([
        api<Source[]>(token, '/api/payment-sources'),
        api<{ accounts: BankAccount[] }>(token, '/api/my-money'),
      ])
        .then(([sourceRows, money]) => {
          setSources(sourceRows);
          setSource(sourceRows[0]?.id || '');
          setAccounts(money.accounts);
          setAccountId(money.accounts[0]?.id || '');
          setError('');
        })
        .catch((e) => setError(e.message));
    }
  }, [open, token]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const selectedSource = sources.find((item) => item.id === source);
      if (selectedSource?.type === 'CREDIT_CARD' && type === 'DEBIT') {
        const warning = creditLimitWarning(
          selectedSource,
          Number(selectedSource.currentBalance || 0) + Number(amount),
        );
        if (warning && !window.confirm(warning)) return;
      }
      await api(token, '/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          date: istDateToISOString(date),
          category,
          subCategory: sub,
          paymentSourceId: source,
          ...(accountId &&
          isBankBackedSource(sources.find((s) => s.id === source))
            ? { accountId }
            : {}),
          type,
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
          onClick={() => {
            setDate(dateKey(new Date()));
            setOpen(true);
          }}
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
                Date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </label>
              <label>
                Amount (INR, ₹)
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
                Type
                <select
                  value={type}
                  onChange={(e) => {
                    const nextType = e.target.value as 'DEBIT' | 'CREDIT';
                    setType(nextType);
                    setCategory(nextType === 'CREDIT' ? 'INCOME' : 'NEEDS');
                  }}
                >
                  <option value="DEBIT">Debit — expense / money out</option>
                  <option value="CREDIT">Credit — income / money in</option>
                </select>
              </label>
              <label>
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={type === 'CREDIT'}
                >
                  {type === 'CREDIT' ? (
                    <option value="INCOME">INCOME</option>
                  ) : (
                    <>
                      <option>NEEDS</option>
                      <option>WANTS</option>
                      <option>INVESTMENTS</option>
                    </>
                  )}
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
                  onChange={(e) => {
                    setSource(e.target.value);
                    setAccountId(accounts[0]?.id || '');
                  }}
                  required
                >
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {sourceLabel(s)}
                    </option>
                  ))}
                </select>
              </label>
              {isBankBackedSource(sources.find((s) => s.id === source)) && (
                <label>
                  Bank account
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    required
                  >
                    <option value="">Select bank account</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.nickname || account.bank} ·{' '}
                        {currency(account.currentBalance)}
                      </option>
                    ))}
                  </select>
                  {!accounts.length && (
                    <small>Add a savings account in My Money first.</small>
                  )}
                </label>
              )}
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
  const [incomePlan, setIncomePlan] = useState({
    pluxeeSalary: 0,
    savingsSalary: 0,
  });
  const [categories, setCategories] = useState<
    Array<{ name: string; amount: number }>
  >([]);
  const [newCategory, setNewCategory] = useState('');
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    void api<any>(token, `/api/monthly-plan?month=${month}`)
      .then((p) => {
        setIncomePlan({
          pluxeeSalary: Number(p.pluxeeSalary || 0),
          savingsSalary: Number(p.savingsSalary || 0),
        });
        setCategories(
          (p.categories || []).map((category: any) => ({
            name: category.name,
            amount: Number(category.amount || 0),
          })),
        );
        setDirty(false);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token, month]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api<any>(token, `/api/monthly-plan?month=${month}`, {
        method: 'PUT',
        body: JSON.stringify({ ...incomePlan, categories }),
      });
      setDirty(false);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save plan');
    }
  };
  const addCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    if (
      categories.some(
        (category) =>
          category.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      setError('That budget category already exists.');
      return;
    }
    setCategories([...categories, { name, amount: 0 }]);
    setNewCategory('');
    setDirty(true);
    setError('');
  };
  const planned = categories.reduce(
    (sum, category) => sum + (Number(category.amount) || 0),
    0,
  );
  const remainingSavings = Number(incomePlan.savingsSalary) - planned;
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
      {loading ? (
        <div className="loading-inline">
          <span className="spinner small" />
          Loading your monthly plan…
        </div>
      ) : (
        <div className="plan-layout">
          <section className="panel">
            <h2>Plan budget</h2>
            <p>
              Set your expected income and add any budget categories you need.
            </p>
            <form className="form-grid plan-form" onSubmit={save}>
              <label>
                Pluxee salary (INR, ₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={incomePlan.pluxeeSalary}
                  onChange={(e) => {
                    setIncomePlan({
                      ...incomePlan,
                      pluxeeSalary: Number(e.target.value),
                    });
                    setDirty(true);
                  }}
                />
              </label>
              <label>
                Savings salary (INR, ₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={incomePlan.savingsSalary}
                  onChange={(e) => {
                    setIncomePlan({
                      ...incomePlan,
                      savingsSalary: Number(e.target.value),
                    });
                    setDirty(true);
                  }}
                />
              </label>
              <div className="form-grid">
                <label>
                  New budget category
                  <input
                    value={newCategory}
                    maxLength={80}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Pet care"
                  />
                </label>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={addCategory}
                  disabled={!newCategory.trim()}
                >
                  Add category
                </button>
              </div>
              {categories.length ? (
                categories.map((category, index) => (
                  <div
                    className="plan-category-row"
                    key={`${category.name}-${index}`}
                  >
                    <label>
                      {category.name} (INR, ₹)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={category.amount}
                        onChange={(e) => {
                          const amount = Number(e.target.value);
                          setCategories(
                            categories.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, amount } : item,
                            ),
                          );
                          setDirty(true);
                        }}
                      />
                    </label>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Remove ${category.name} category`}
                      onClick={() => {
                        setCategories(
                          categories.filter(
                            (_, itemIndex) => itemIndex !== index,
                          ),
                        );
                        setDirty(true);
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No budget categories yet"
                  detail="Add the categories you want to plan for."
                />
              )}
              <button
                className="primary-button wide"
                type="submit"
                disabled={!dirty}
              >
                Save monthly plan
              </button>
            </form>
          </section>
          <aside className="plan-summary">
            <p>Savings salary</p>
            <h2>{currency(incomePlan.savingsSalary)}</h2>
            <p>Planned categories (from savings salary)</p>
            <h3>{currency(planned)}</h3>
            <p>Remaining savings salary</p>
            <h2 className={remainingSavings < 0 ? 'negative' : 'positive'}>
              {currency(remainingSavings)}
            </h2>
            <hr />
            <p>Pluxee salary</p>
            <h2>{currency(incomePlan.pluxeeSalary)}</h2>
          </aside>
        </div>
      )}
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
  const [sourceBalance, setSourceBalance] = useState('0');
  const [sourceCreditLimit, setSourceCreditLimit] = useState('');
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
      setCurrent('');
      setNext('');
      window.dispatchEvent(new Event('ft-session-revoked'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change password');
    }
  };
  const openSource = (source?: Source) => {
    setEditingSource(source || null);
    setSourceName(source?.name || '');
    setSourceType(source?.type || 'BANK_TRANSFER');
    setSourceBalance(String(source?.currentBalance ?? 0));
    setSourceCreditLimit(String(source?.creditLimit ?? ''));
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
          body: JSON.stringify({
            name: sourceName,
            type: sourceType,
            ...(!isBankBackedSource({
              id: editingSource?.id || '',
              name: sourceName,
              type: sourceType,
            })
              ? { currentBalance: Number(sourceBalance) }
              : {}),
            ...(sourceType === 'CREDIT_CARD'
              ? { creditLimit: Number(sourceCreditLimit) }
              : {}),
          }),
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
                  <p>
                    {s.type}
                    {s.currentBalance != null &&
                      ` · ${s.type === 'CREDIT_CARD' ? 'Owed' : 'Available'} ${currency(s.currentBalance)}`}
                    {s.type === 'CREDIT_CARD' &&
                      ` · Limit ${s.creditLimit == null ? 'not set' : currency(s.creditLimit)}`}
                  </p>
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
              {!isBankBackedSource({
                id: editingSource?.id || '',
                name: sourceName,
                type: sourceType,
              }) && (
                <label>
                  {sourceType === 'CREDIT_CARD'
                    ? 'Current amount owed (INR, ₹)'
                    : 'Current balance (INR, ₹)'}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={sourceBalance}
                    onChange={(e) => setSourceBalance(e.target.value)}
                    required
                  />
                </label>
              )}
              {sourceType === 'CREDIT_CARD' && (
                <label>
                  Credit limit (INR, ₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={sourceCreditLimit}
                    onChange={(e) => setSourceCreditLimit(e.target.value)}
                    required
                  />
                </label>
              )}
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
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [sourceId, setSourceId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<any>();
  const [insights, setInsights] = useState('');
  const [insightSummary, setInsightSummary] = useState<{
    month: string;
    totalSpend: number;
    categoryTotals: Record<string, number>;
    topSubCategories: Record<string, number>;
  } | null>(null);
  const [insightsError, setInsightsError] = useState('');
  const [insightsLoading, setInsightsLoading] = useState(false);
  useEffect(() => {
    Promise.all([
      api<Source[]>(token, '/api/payment-sources'),
      api<{ accounts: BankAccount[] }>(token, '/api/my-money'),
    ])
      .then(([sourceRows, money]) => {
        setSources(sourceRows);
        setAccounts(money.accounts);
        setSourceId('');
        setAccountId('');
      })
      .catch((e) => setMessage(e.message));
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
        body: JSON.stringify({ text, today: dateKey(new Date()) }),
      });
      const nextProposal = {
        ...data.proposal,
        type: data.proposal.type || 'DEBIT',
      };
      setProposal(nextProposal);
      const suggestedSource = matchPaymentSource(
        text,
        String(nextProposal.sourceName || ''),
        sources,
      );
      setSourceId(suggestedSource?.id || '');
      const suggestedAccount = matchBankAccount(text, accounts);
      setAccountId(
        suggestedSource && isBankBackedSource(suggestedSource)
          ? suggestedAccount?.id || ''
          : '',
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'AI proposal unavailable');
    } finally {
      setLoading(false);
    }
  };
  const generateInsights = async () => {
    setInsightsLoading(true);
    setInsightsError('');
    setInsights('');
    setInsightSummary(null);
    try {
      const transactions = await api<TransactionRow[]>(
        token,
        '/api/transactions',
      );
      const month = dateKey(new Date()).slice(0, 7);
      const monthlyDebits = transactions.filter(
        (transaction) =>
          transaction.type === 'DEBIT' &&
          dateKey(transaction.date).slice(0, 7) === month,
      );
      const categoryTotals: Record<string, number> = {};
      const subCategoryTotals: Record<string, number> = {};
      let totalSpend = 0;
      for (const transaction of monthlyDebits) {
        const amount = Number(transaction.amount);
        totalSpend += amount;
        categoryTotals[transaction.category] =
          (categoryTotals[transaction.category] || 0) + amount;
        subCategoryTotals[transaction.subCategory] =
          (subCategoryTotals[transaction.subCategory] || 0) + amount;
      }
      const roundAmount = (amount: number) => Math.round(amount * 100) / 100;
      const topSubCategories = Object.fromEntries(
        Object.entries(subCategoryTotals)
          .sort(([, first], [, second]) => second - first)
          .slice(0, 5)
          .map(([name, amount]) => [name, roundAmount(amount)]),
      );
      const summary = {
        month,
        totalSpend: roundAmount(totalSpend),
        categoryTotals: Object.fromEntries(
          Object.entries(categoryTotals).map(([name, amount]) => [
            name,
            roundAmount(amount),
          ]),
        ),
        topSubCategories,
      };
      setInsightSummary(summary);
      const result = await api<{ insights: string }>(
        token,
        '/api/ai/insights',
        {
          method: 'POST',
          body: JSON.stringify(summary),
        },
      );
      setInsights(formatInsightAmounts(result.insights));
    } catch (e) {
      setInsightsError(
        e instanceof Error ? e.message : 'Could not generate insights',
      );
    } finally {
      setInsightsLoading(false);
    }
  };
  const confirm = async () => {
    const source = sources.find((s) => s.id === sourceId);
    if (
      !Number.isFinite(Number(proposal?.amount)) ||
      Number(proposal.amount) <= 0
    ) {
      setMessage('Enter an amount greater than zero.');
      return;
    }
    if (!proposal?.date) {
      setMessage('Choose a transaction date.');
      return;
    }
    if (!String(proposal.subCategory || '').trim()) {
      setMessage('Enter a sub-category.');
      return;
    }
    if (!source) {
      setMessage('Create a payment source before confirming.');
      return;
    }
    if (isBankBackedSource(source) && !accountId) {
      setMessage('Select a bank account for this payment source.');
      return;
    }
    if (source.type === 'CREDIT_CARD' && proposal.type !== 'CREDIT') {
      const warning = creditLimitWarning(
        source,
        Number(source.currentBalance || 0) + Number(proposal.amount),
      );
      if (warning && !window.confirm(warning)) return;
    }
    try {
      await api(token, '/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(proposal.amount),
          date: istDateToISOString(proposal.date),
          category:
            proposal.type === 'CREDIT'
              ? 'INCOME'
              : proposal.category || 'NEEDS',
          subCategory: proposal.subCategory || 'Other',
          paymentSourceId: source.id,
          ...(isBankBackedSource(source) ? { accountId } : {}),
          type: proposal.type || 'DEBIT',
          note: proposal.note || text,
        }),
      });
      setProposal(undefined);
      setSourceId('');
      setAccountId('');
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
        subtitle="Review transactions and explore local Ollama spending insights"
      />
      <div className="ai-layout">
        <section className="panel ai-chat">
          <div className="ai-status">
            <span className={status?.available ? 'online' : 'offline'} />
            {status?.available
              ? `Ollama connected · ${status.model} installed`
              : `Ollama unavailable${status?.reason ? ` · ${status.reason}` : ''} · manual entry still works`}
          </div>
          {proposal ? (
            <div className="ai-entry-summary">
              <span>Entry being reviewed</span>
              <p>{text}</p>
            </div>
          ) : (
            <div className="chat-empty">
              <div className="ai-orb">✦</div>
              <h2>What happened?</h2>
              <p>
                Describe the amount, what it was for, payment method, account,
                and date. Add a correction such as “It is a Need” if needed.
              </p>
            </div>
          )}
          <form className="chat-form" onSubmit={propose}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Spent ₹450 on groceries via UPI using ICICI Bank on 5 Dec. It is a Need."
              rows={4}
              aria-label="Describe transaction or correction"
            />
            <button
              className="primary-button"
              type="submit"
              disabled={loading || !text.trim()}
            >
              {loading
                ? 'Thinking…'
                : proposal
                  ? 'Review again'
                  : 'Review with AI'}
              <span>→</span>
            </button>
          </form>
        </section>
        <aside className="panel proposal-panel">
          <div className="proposal-heading">
            <div>
              <p className="eyebrow">AI suggestion</p>
              <h2>Review transaction</h2>
            </div>
            {proposal && (
              <span className="proposal-review-badge">Check before saving</span>
            )}
          </div>
          {proposal ? (
            <>
              <p className="proposal-edit-hint">
                Review the fields and edit anything the AI got wrong. You can
                also revise your description and ask again.
              </p>
              <div className="ai-proposal-fields">
                <label>
                  Amount (INR, ₹)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={proposal.amount}
                    onChange={(e) =>
                      setProposal({ ...proposal, amount: e.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={proposal.date || dateKey(new Date())}
                    onChange={(e) =>
                      setProposal({ ...proposal, date: e.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Transaction type
                  <select
                    value={proposal.type || 'DEBIT'}
                    onChange={(e) => {
                      const type = e.target.value as 'DEBIT' | 'CREDIT';
                      setProposal({
                        ...proposal,
                        type,
                        category: type === 'CREDIT' ? 'INCOME' : 'NEEDS',
                      });
                    }}
                  >
                    <option value="DEBIT">Debit — money out</option>
                    <option value="CREDIT">Credit — money in</option>
                  </select>
                </label>
                <label>
                  Category
                  <select
                    value={
                      proposal.type === 'CREDIT' ? 'INCOME' : proposal.category
                    }
                    disabled={proposal.type === 'CREDIT'}
                    onChange={(e) =>
                      setProposal({ ...proposal, category: e.target.value })
                    }
                  >
                    {proposal.type === 'CREDIT' ? (
                      <option value="INCOME">Income</option>
                    ) : (
                      <>
                        <option value="NEEDS">Need</option>
                        <option value="WANTS">Want</option>
                        <option value="INVESTMENTS">Investment</option>
                      </>
                    )}
                  </select>
                </label>
                <label>
                  Sub-category
                  <input
                    value={proposal.subCategory}
                    onChange={(e) =>
                      setProposal({
                        ...proposal,
                        subCategory: e.target.value,
                      })
                    }
                    required
                  />
                </label>
                <label>
                  Payment source
                  <select
                    value={sourceId}
                    onChange={(e) => {
                      setSourceId(e.target.value);
                      setAccountId(accounts.length === 1 ? accounts[0].id : '');
                    }}
                    required
                  >
                    <option value="">Select payment source</option>
                    {sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {sourceLabel(source)}
                      </option>
                    ))}
                  </select>
                </label>
                {isBankBackedSource(
                  sources.find((source) => source.id === sourceId),
                ) && (
                  <label>
                    Bank account
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      required
                    >
                      <option value="">Select bank account</option>
                      {accounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.nickname || account.bank}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="ai-note-field">
                  Note (optional)
                  <textarea
                    rows={2}
                    value={proposal.note || ''}
                    onChange={(e) =>
                      setProposal({ ...proposal, note: e.target.value })
                    }
                    placeholder="Add a note"
                  />
                </label>
              </div>
              <div className="ai-proposal-actions">
                <button
                  className="secondary-button danger-button"
                  type="button"
                  onClick={() => {
                    setProposal(undefined);
                    setSourceId('');
                    setAccountId('');
                    setMessage('');
                  }}
                >
                  Reject suggestion
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={confirm}
                >
                  Confirm and save
                </button>
              </div>
            </>
          ) : (
            <EmptyState
              title="Your review will appear here"
              detail="Nothing is saved until you confirm. Suggestions are editable before saving."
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
      <section className="panel ai-insights-panel">
        <div className="ai-insights-heading">
          <div>
            <h2>Monthly spending insights</h2>
            <p>
              Ollama analyzes this month’s debit totals and category breakdown;
              transaction notes are not sent. Exact totals are shown separately
              in INR.
            </p>
            <p>
              The first analysis may take up to 3 minutes while the model loads.
            </p>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={generateInsights}
            disabled={!status?.available || insightsLoading}
          >
            {insightsLoading ? 'Analyzing…' : 'Generate insights'}
          </button>
        </div>
        {!status?.available && (
          <p className="muted">
            Insights require Ollama to be available. Check the status above.
          </p>
        )}
        {insightsError && <div className="error-box">{insightsError}</div>}
        {insightSummary && (
          <div
            className="insight-summary"
            aria-label="Monthly INR amount summary"
          >
            <div className="insight-summary-total">
              <span>Total spend · {insightSummary.month} · INR</span>
              <strong>{currency(insightSummary.totalSpend)}</strong>
            </div>
            {Object.entries(insightSummary.categoryTotals).map(
              ([category, amount]) => (
                <div key={category}>
                  <span>{category}</span>
                  <strong>{currency(amount)}</strong>
                </div>
              ),
            )}
          </div>
        )}
        {insights && (
          <div className="insights-result" role="status">
            {insights}
          </div>
        )}
      </section>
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
  navigate: (r: Route, filters?: Record<string, string>) => void;
}) {
  const [data, setData] = useState<any>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [count, setCount] = useState(0);
  const [liquidBalances, setLiquidBalances] = useState({
    savings: 0,
    cash: 0,
    pluxee: 0,
  });
  const [due, setDue] = useState(0);
  const [period, setPeriod] = useState<DashboardPeriod>('MONTH');
  const [selectedMonth, setSelectedMonth] = useState(() =>
    dateKey(new Date()).slice(0, 7),
  );
  const [selectedWeek, setSelectedWeek] = useState(() =>
    isoWeekKey(dateKey(new Date())),
  );
  const [selectedYear, setSelectedYear] = useState(() =>
    dateKey(new Date()).slice(0, 4),
  );
  const [selectedDay, setSelectedDay] = useState(() => dateKey(new Date()));
  const [customFrom, setCustomFrom] = useState(() => dateKey(new Date()));
  const [customTo, setCustomTo] = useState(() => dateKey(new Date()));
  const range = dashboardDateRange({
    period,
    month: selectedMonth,
    week: selectedWeek,
    year: selectedYear,
    day: selectedDay,
    from: customFrom,
    to: customTo,
  });
  const from = range?.from;
  const to = range?.to;
  const periodLabel = !range
    ? 'Select a valid period'
    : period === 'MONTH'
      ? new Date(`${selectedMonth}-01T00:00:00.000Z`).toLocaleDateString(
          'en-IN',
          { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' },
        )
      : period === 'WEEK'
        ? `Week ${selectedWeek.slice(-2)} · ${selectedWeek.slice(0, 4)}`
        : period === 'YEAR'
          ? selectedYear
          : period === 'DAY'
            ? selectedDay
            : `${customFrom} – ${customTo}`;
  const spendLabel =
    period === 'MONTH'
      ? 'Monthly spend'
      : period === 'WEEK'
        ? 'Weekly spend'
        : period === 'YEAR'
          ? 'Yearly spend'
          : period === 'DAY'
            ? 'Daily spend'
            : 'Spending in range';
  const refresh = useCallback(async () => {
    if (!from || !to) {
      setLoading(false);
      return;
    }
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams({
        range: 'CUSTOM',
        from: new Date(`${from}T00:00:00.000+05:30`).toISOString(),
        to: new Date(`${to}T23:59:59.999+05:30`).toISOString(),
      });
      const [d, t, a, r] = await Promise.all([
        api<any>(token, `/api/dashboard?${params}`),
        api<any[]>(token, '/api/transactions'),
        api<any>(token, '/api/my-money'),
        api<any[]>(token, '/api/reminders/due'),
      ]);
      setData(d);
      const fromTime = new Date(d.range.from).getTime();
      const toTime = new Date(d.range.to).getTime();
      setCount(
        Array.isArray(t)
          ? t.filter((transaction) => {
              const transactionTime = new Date(transaction.date).getTime();
              return transactionTime >= fromTime && transactionTime <= toTime;
            }).length
          : 0,
      );
      setLiquidBalances(dashboardLiquidBalanceBreakdown(a || {}));
      setDue(Array.isArray(r) ? r.length : 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, [token, from, to]);
  useEffect(() => {
    void refresh();
    window.addEventListener('ft-refresh', refresh);
    return () => window.removeEventListener('ft-refresh', refresh);
  }, [refresh]);
  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Financial overview · ${periodLabel}`}
      />
      <section
        className="dashboard-range-bar"
        aria-label="Dashboard date range"
      >
        <label>
          Period
          <select
            value={period}
            onChange={(event) =>
              setPeriod(event.target.value as DashboardPeriod)
            }
          >
            <option value="MONTH">Month</option>
            <option value="WEEK">Week</option>
            <option value="YEAR">Year</option>
            <option value="DAY">Day</option>
            <option value="CUSTOM">Custom range</option>
          </select>
        </label>
        {period === 'MONTH' && (
          <label>
            Month
            <input
              type="month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
            />
          </label>
        )}
        {period === 'WEEK' && (
          <label>
            Week
            <input
              type="week"
              value={selectedWeek}
              onChange={(event) => setSelectedWeek(event.target.value)}
            />
          </label>
        )}
        {period === 'YEAR' && (
          <label>
            Year
            <input
              type="number"
              min="1900"
              max="9999"
              step="1"
              value={selectedYear}
              onChange={(event) => setSelectedYear(event.target.value)}
            />
          </label>
        )}
        {period === 'DAY' && (
          <label>
            Day
            <input
              type="date"
              value={selectedDay}
              onChange={(event) => setSelectedDay(event.target.value)}
            />
          </label>
        )}
        {period === 'CUSTOM' && (
          <>
            <label>
              From
              <input
                type="date"
                value={customFrom}
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </label>
          </>
        )}
        {period === 'CUSTOM' && !range && (
          <p className="dashboard-range-error" role="alert">
            Select a valid date range with the start on or before the end.
          </p>
        )}
      </section>
      {error && <ErrorState message={error} />}
      {!range ? null : loading || !data ? (
        <div className="loading-inline">
          <span className="spinner small" />
          Loading dashboard…
        </div>
      ) : (
        <>
          <div className="stats-grid dashboard-stats-grid">
            <Stat
              label={spendLabel}
              value={currency(data.totals?.spend)}
              tone="blue"
            />
            <Stat label="Transactions" value={String(count)} tone="violet" />
            <Stat
              label="Savings account liquid balance"
              value={currency(liquidBalances.savings)}
              tone="green"
            />
            <Stat
              label="Cash liquid balance"
              value={currency(liquidBalances.cash)}
              tone="amber"
            />
            <Stat
              label="Pluxee liquid balance"
              value={currency(liquidBalances.pluxee)}
              tone="green"
            />
            <Stat label="Due reminders" value={String(due)} tone="amber" />
          </div>
          <div className="dashboard-grid">
            <section className="panel chart-panel">
              <div className="panel-title">
                <div>
                  <p>Spending trend · click a day to view its transactions</p>
                  <h2>{currency(data.totals?.spend)}</h2>
                </div>
              </div>
              <div className="chart">
                <ResponsiveContainer>
                  <LineChart
                    data={data.spendTrend}
                    onClick={(state: any) => {
                      const date = state?.activePayload?.[0]?.payload?.date;
                      if (date) {
                        navigate('transactions', { from: date, to: date });
                      }
                    }}
                  >
                    <XAxis dataKey="date" hide />
                    <YAxis width={100} tickFormatter={currencyAxis} />
                    <Tooltip formatter={(v) => currency(v)} />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#2563eb"
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 6, cursor: 'pointer' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="panel">
              <div className="panel-title">
                <p>
                  Category split · click to view that category across all dates
                </p>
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
                        cursor="pointer"
                        onClick={(entry: any) => {
                          const category = entry?.name || entry?.payload?.name;
                          if (category) {
                            navigate('transactions', { category });
                          }
                        }}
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
                <p>
                  Payment sources · click a bar to view all matching
                  transactions
                </p>
              </div>
              {data.sourceBreakdown?.length ? (
                <div className="chart">
                  <ResponsiveContainer>
                    <BarChart data={data.sourceBreakdown}>
                      <XAxis dataKey="name" />
                      <YAxis width={100} tickFormatter={currencyAxis} />
                      <Tooltip formatter={(v) => currency(v)} />
                      <Bar
                        dataKey="value"
                        fill="#14b8a6"
                        radius={[6, 6, 0, 0]}
                        minPointSize={10}
                        cursor="pointer"
                        onClick={(entry: any) => {
                          const sourceName =
                            entry?.payload?.name || entry?.name;
                          if (sourceName) {
                            navigate('transactions', { sourceName });
                          }
                        }}
                      />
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
              <button
                className="action-row"
                onClick={() => navigate('reminders')}
              >
                <span
                  className="action-description"
                  title="Counts active reminders due now or overdue. Upcoming reminders alert separately."
                >
                  <span>Check reminders</span>
                  <small>Due now or overdue</small>
                </span>
                <b>{due}</b>
              </button>
              <button className="action-row" onClick={() => navigate('plan')}>
                <span>Update monthly plan</span>
                <b>→</b>
              </button>
            </section>
          </div>
        </>
      )}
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
  const initialParams =
    typeof window === 'undefined'
      ? new URLSearchParams()
      : new URLSearchParams(window.location.search);
  const initialFrom = initialParams.get('from') || '';
  const initialTo = initialParams.get('to') || '';
  const initialCategory = initialParams.get('category') || '';
  const initialSourceName = initialParams.get('sourceName') || '';
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [monthFilter, setMonthFilter] = useState(() =>
    initialFrom || initialTo || initialCategory || initialSourceName
      ? ''
      : initialParams.get('month') || dateKey(new Date()).slice(0, 7),
  );
  const [dateFrom, setDateFrom] = useState(initialFrom);
  const [dateTo, setDateTo] = useState(initialTo);
  const [descriptionFilter, setDescriptionFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [typeFilter, setTypeFilter] = useState('');
  const [sourceNameFilter, setSourceNameFilter] = useState(initialSourceName);
  const [accountFilter, setAccountFilter] = useState('');
  const [minAmountFilter, setMinAmountFilter] = useState('');
  const [maxAmountFilter, setMaxAmountFilter] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [sources, setSources] = useState<Source[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [bulkRows, setBulkRows] = useState<any[]>([]);
  const [paste, setPaste] = useState('');
  const [expandedGroupKey, setExpandedGroupKey] = useState('');
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionRow | null>(null);
  const [transactionForm, setTransactionForm] = useState({
    amount: '',
    date: '',
    category: 'NEEDS',
    subCategory: '',
    type: 'DEBIT' as 'DEBIT' | 'CREDIT',
    paymentSourceId: '',
    accountId: '',
    note: '',
  });
  const refresh = () => {
    setLoading(true);
    setError('');
    api<any[]>(token, '/api/transactions')
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    refresh();
    Promise.all([
      api<Source[]>(token, '/api/payment-sources'),
      api<{ accounts: BankAccount[] }>(token, '/api/my-money'),
    ])
      .then(([sourceRows, money]) => {
        setSources(sourceRows);
        setAccounts(money.accounts);
      })
      .catch((e) => setError(e.message));
    window.addEventListener('ft-refresh', refresh);
    return () => window.removeEventListener('ft-refresh', refresh);
  }, [token]);
  useEffect(() => {
    if (bulkOpen) {
      Promise.all([
        api<Source[]>(token, '/api/payment-sources'),
        api<{ accounts: BankAccount[] }>(token, '/api/my-money'),
      ])
        .then(([sourceRows, money]) => {
          setSources(sourceRows);
          setAccounts(money.accounts);
        })
        .catch((e) => setError(e.message));
    }
  }, [bulkOpen, token]);
  const editTransaction = (transaction: TransactionRow) => {
    setEditingTransaction(transaction);
    setTransactionForm({
      amount: String(transaction.amount),
      date: dateKey(transaction.date),
      category: transaction.category,
      subCategory: transaction.subCategory,
      type: transaction.type === 'CREDIT' ? 'CREDIT' : 'DEBIT',
      paymentSourceId:
        transaction.paymentSourceId || transaction.paymentSource?.id || '',
      accountId: transaction.account?.id || '',
      note: transaction.note || '',
    });
    setError('');
  };
  const saveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction?.id) {
      setError('This transaction cannot be edited because its ID is missing.');
      return;
    }
    const source = sources.find(
      (item) => item.id === transactionForm.paymentSourceId,
    );
    if (isBankBackedSource(source) && !transactionForm.accountId) {
      setError('Select the bank account used for this transaction.');
      return;
    }
    try {
      await api(token, `/api/transactions/${editingTransaction.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          amount: Number(transactionForm.amount),
          date: new Date(transactionForm.date).toISOString(),
          category:
            transactionForm.type === 'CREDIT'
              ? 'INCOME'
              : transactionForm.category,
          subCategory: transactionForm.subCategory,
          type: transactionForm.type,
          paymentSourceId: transactionForm.paymentSourceId,
          accountId: transactionForm.accountId || null,
          note: transactionForm.note,
        }),
      });
      setEditingTransaction(null);
      window.dispatchEvent(new Event('ft-refresh'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update transaction');
    }
  };
  const deleteTransaction = async (transaction: TransactionRow) => {
    if (!transaction.id) {
      setError('This transaction cannot be deleted because its ID is missing.');
      return;
    }
    if (
      !window.confirm(
        `Delete "${transaction.subCategory}" for ${currency(transaction.amount)}? Any tracked balance change will be reversed.`,
      )
    ) {
      return;
    }
    try {
      await api(token, `/api/transactions/${transaction.id}`, {
        method: 'DELETE',
      });
      window.dispatchEvent(new Event('ft-refresh'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete transaction');
    }
  };
  const filtered = rows.filter((row) => {
    return matchesTransactionFilters(row, {
      month: monthFilter,
      from: dateFrom,
      to: dateTo,
      description: descriptionFilter,
      category: categoryFilter,
      type: typeFilter,
      sourceName: sourceNameFilter,
      accountId: accountFilter,
      minAmount: minAmountFilter,
      maxAmount: maxAmountFilter,
    });
  });
  const groupedRows = groupTransactionRows(filtered);
  const { categoryTotals, total: monthlyTotal } =
    transactionSpendingTotals(filtered);
  const hasAdditionalFilters = [
    dateFrom,
    dateTo,
    descriptionFilter,
    categoryFilter,
    typeFilter,
    sourceNameFilter,
    accountFilter,
    minAmountFilter,
    maxAmountFilter,
  ].some(Boolean);
  const monthLabel = new Date(
    `${monthFilter || dateFrom.slice(0, 7) || dateKey(new Date()).slice(0, 7)}-01T00:00:00.000Z`,
  ).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const sourceNames = [
    ...new Set(
      rows
        .map((row) => row.paymentSource?.name)
        .filter((name): name is string => Boolean(name)),
    ),
  ].sort((first, second) => first.localeCompare(second));
  const clearFilters = () => {
    setMonthFilter('');
    setDateFrom('');
    setDateTo('');
    setDescriptionFilter('');
    setCategoryFilter('');
    setTypeFilter('');
    setSourceNameFilter('');
    setAccountFilter('');
    setMinAmountFilter('');
    setMaxAmountFilter('');
  };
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
      if (!header) {
        const type = (c[3] || 'DEBIT').toUpperCase();
        return {
          date: c[0] || new Date().toISOString().slice(0, 10),
          category: type === 'CREDIT' ? 'INCOME' : c[1] || 'NEEDS',
          subCategory: c[2] || '',
          type,
          amount: c[4] || '',
          source: c[5] || '',
          note: c[6] || '',
          account: c[7] || '',
        };
      }
      const get = (names: string[]) => {
        const i = names.map((n) => first.indexOf(n)).find((v) => v >= 0);
        return i == null ? '' : c[i] || '';
      };
      const type = (get(['type']) || 'DEBIT').toUpperCase();
      return {
        date: get(['date']) || new Date().toISOString().slice(0, 10),
        category:
          type === 'CREDIT'
            ? 'INCOME'
            : (get(['category']) || 'NEEDS').toUpperCase(),
        subCategory: get(['sub-category', 'subcategory', 'description']),
        type,
        amount: get(['amount']),
        source: get(['payment source', 'source', 'paymentsource']),
        note: get(['note']),
        account: get(['bank account', 'account']),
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
      accountId:
        accounts.find(
          (account) =>
            account.id === r.account ||
            (account.nickname || account.bank).toLowerCase() ===
              String(r.account || '').toLowerCase(),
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
          ...(supportsLinkedAccount(source) && r.accountId
            ? { accountId: r.accountId }
            : {}),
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
            r.amount <= 0 ||
            (isBankBackedSource(
              sources.find((source) => source.id === r.paymentSourceId),
            ) &&
              !r.accountId),
        )
      )
        throw new Error(
          'Complete every row, choose a valid source, and select a bank account for UPI/debit-card rows',
        );
      const cardDeltas = new Map<string, number>();
      for (const transaction of transactions) {
        const source = sources.find(
          (item) => item.id === transaction.paymentSourceId,
        );
        if (source?.type === 'CREDIT_CARD') {
          const direction = transaction.type === 'DEBIT' ? 1 : -1;
          cardDeltas.set(
            source.id,
            (cardDeltas.get(source.id) || 0) + direction * transaction.amount,
          );
        }
      }
      const warnings = [...cardDeltas].flatMap(([sourceId, delta]) => {
        const source = sources.find((item) => item.id === sourceId);
        if (!source) return [];
        const warning = creditLimitWarning(
          source,
          Number(source.currentBalance || 0) + delta,
        );
        return warning ? [warning] : [];
      });
      if (warnings.length && !window.confirm(warnings.join('\n\n'))) return;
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
          <div style={{ display: 'flex', gap: '8px' }}>
            <QuickAdd token={token} onAdded={refresh} />
            <button
              className="secondary-button"
              type="button"
              onClick={() => setBulkOpen(true)}
            >
              ＋ <span>Bulk entry</span>
            </button>
          </div>
        }
      />
      <section className="panel monthly-totals">
        <div className="panel-title">
          <div>
            <p>
              {hasAdditionalFilters
                ? 'Filtered spending'
                : monthFilter
                  ? `${monthLabel} spending`
                  : 'All-time spending'}
            </p>
            <h2>{currency(monthlyTotal)}</h2>
          </div>
        </div>
        <div className="category-total-grid">
          {Object.entries(categoryTotals).map(([category, amount]) => (
            <div key={category}>
              <span>{category}</span>
              <strong>{currency(amount)}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="panel table-panel">
        <div className="table-toolbar">
          <input
            type="month"
            aria-label="Filter by month"
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              setDateFrom('');
              setDateTo('');
            }}
          />
          <button
            className="secondary-button"
            type="button"
            onClick={clearFilters}
          >
            Clear filters
          </button>
          <CsvExport token={token} />
        </div>
        <div className="transaction-filters" aria-label="Transaction filters">
          <label className="transaction-filter-field">
            Date from
            <input
              type="date"
              aria-label="Filter from date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                if (e.target.value) setMonthFilter('');
              }}
            />
          </label>
          <label className="transaction-filter-field">
            Date to
            <input
              type="date"
              aria-label="Filter to date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                if (e.target.value) setMonthFilter('');
              }}
            />
          </label>
          <label className="transaction-filter-field">
            Description or note
            <input
              aria-label="Filter by description"
              placeholder="Search description or note"
              value={descriptionFilter}
              onChange={(e) => setDescriptionFilter(e.target.value)}
            />
          </label>
          <label className="transaction-filter-field">
            Category
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All categories</option>
              <option value="WANTS">Wants</option>
              <option value="NEEDS">Needs</option>
              <option value="INVESTMENTS">Investments</option>
              <option value="INCOME">Income</option>
            </select>
          </label>
          <label className="transaction-filter-field">
            Transaction type
            <select
              aria-label="Filter by transaction type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              <option value="DEBIT">Debit</option>
              <option value="CREDIT">Credit</option>
            </select>
          </label>
          <label className="transaction-filter-field">
            Payment source
            <select
              aria-label="Filter by payment source"
              value={sourceNameFilter}
              onChange={(e) => setSourceNameFilter(e.target.value)}
            >
              <option value="">All payment sources</option>
              {sourceNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="transaction-filter-field">
            Bank account
            <select
              aria-label="Filter by bank account"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
            >
              <option value="">All bank accounts</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.nickname || account.bank}
                </option>
              ))}
            </select>
          </label>
          <div className="transaction-filter-field">
            Amount (INR)
            <div className="transaction-amount-range">
              <input
                type="number"
                min="0"
                step="0.01"
                aria-label="Minimum transaction amount"
                placeholder="Min"
                value={minAmountFilter}
                onChange={(e) => setMinAmountFilter(e.target.value)}
              />
              <input
                type="number"
                min="0"
                step="0.01"
                aria-label="Maximum transaction amount"
                placeholder="Max"
                value={maxAmountFilter}
                onChange={(e) => setMaxAmountFilter(e.target.value)}
              />
            </div>
          </div>
        </div>
        {loading ? (
          <div className="loading-inline">
            <span className="spinner small" />
            Loading transactions…
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : groupedRows.length === 0 ? (
          <EmptyState
            title="No transactions found"
            detail="Try changing the date, description, category, type, source, or amount filters."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Payment source / account</th>
                  <th className="right">Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {groupedRows.map((row) => {
                  const groupKey = `${row.date}|${row.category}|${row.subCategory}|${row.paymentSourceId}|${row.type}`;
                  const expanded = expandedGroupKey === groupKey;
                  return (
                    <Fragment key={groupKey}>
                      <tr>
                        <td>{formatDateInIst(row.date)}</td>
                        <td>
                          <strong>{row.subCategory}</strong>
                          {row.count > 1 && (
                            <small>
                              {row.count} matching transactions combined
                            </small>
                          )}
                        </td>
                        <td>
                          <span className="tag">{row.category}</span>
                        </td>
                        <td>
                          {row.type === 'CREDIT'
                            ? 'Credit · income'
                            : 'Debit · expense'}
                        </td>
                        <td>
                          {row.paymentSourceName}
                          {row.accounts.length > 0 &&
                            ` · ${row.accounts.join(', ')}`}
                        </td>
                        <td
                          className={`right amount ${row.type === 'CREDIT' ? 'credit' : 'debit'}`}
                        >
                          {row.type === 'CREDIT' ? '+' : '−'}
                          {currency(row.amount)}
                        </td>
                        <td>
                          {row.count > 1 ? (
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() =>
                                setExpandedGroupKey(expanded ? '' : groupKey)
                              }
                            >
                              {expanded ? 'Hide entries' : 'Review entries'}
                            </button>
                          ) : (
                            <div className="transaction-actions">
                              <button
                                className="secondary-button"
                                type="button"
                                onClick={() =>
                                  editTransaction(row.transactions[0])
                                }
                              >
                                Edit
                              </button>
                              <button
                                className="secondary-button danger-button"
                                type="button"
                                onClick={() =>
                                  deleteTransaction(row.transactions[0])
                                }
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={7}>
                            <div className="transaction-entry-list">
                              {row.transactions.map((transaction, index) => (
                                <div
                                  className="transaction-entry"
                                  key={transaction.id || index}
                                >
                                  <div>
                                    <strong>
                                      {currency(transaction.amount)} ·{' '}
                                      {formatDateInIst(transaction.date)}
                                    </strong>
                                    <small>
                                      {transaction.paymentSource?.name ||
                                        row.paymentSourceName}
                                      {transaction.account
                                        ? ` · ${transaction.account.nickname || transaction.account.bank}`
                                        : ''}
                                      {transaction.note
                                        ? ` · ${transaction.note}`
                                        : ''}
                                    </small>
                                  </div>
                                  <div className="transaction-actions">
                                    <button
                                      className="secondary-button"
                                      type="button"
                                      disabled={!transaction.id}
                                      onClick={() =>
                                        editTransaction(transaction)
                                      }
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="secondary-button danger-button"
                                      type="button"
                                      disabled={!transaction.id}
                                      onClick={() =>
                                        deleteTransaction(transaction)
                                      }
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editingTransaction && (
        <div className="modal-backdrop">
          <section className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2>Edit transaction</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setEditingTransaction(null)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={saveTransaction}>
              <label>
                Amount (INR, ₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={transactionForm.amount}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      amount: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={transactionForm.date}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      date: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Type
                <select
                  value={transactionForm.type}
                  onChange={(e) => {
                    const type = e.target.value as 'DEBIT' | 'CREDIT';
                    setTransactionForm({
                      ...transactionForm,
                      type,
                      category: type === 'CREDIT' ? 'INCOME' : 'NEEDS',
                    });
                  }}
                >
                  <option value="DEBIT">Debit — expense / money out</option>
                  <option value="CREDIT">Credit — income / money in</option>
                </select>
              </label>
              <label>
                Category
                <select
                  value={transactionForm.category}
                  disabled={transactionForm.type === 'CREDIT'}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      category: e.target.value,
                    })
                  }
                >
                  <option value="NEEDS">Needs</option>
                  <option value="WANTS">Wants</option>
                  <option value="INVESTMENTS">Investments</option>
                  {transactionForm.type === 'CREDIT' && (
                    <option value="INCOME">Income</option>
                  )}
                </select>
              </label>
              <label>
                Sub-category
                <input
                  value={transactionForm.subCategory}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      subCategory: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Payment source
                <select
                  value={transactionForm.paymentSourceId}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      paymentSourceId: e.target.value,
                      accountId: '',
                    })
                  }
                  required
                >
                  {sources.map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.name}
                    </option>
                  ))}
                </select>
              </label>
              {supportsLinkedAccount(
                sources.find(
                  (source) => source.id === transactionForm.paymentSourceId,
                ),
              ) && (
                <label>
                  Bank account
                  <select
                    value={transactionForm.accountId}
                    onChange={(e) =>
                      setTransactionForm({
                        ...transactionForm,
                        accountId: e.target.value,
                      })
                    }
                    required={isBankBackedSource(
                      sources.find(
                        (source) =>
                          source.id === transactionForm.paymentSourceId,
                      ),
                    )}
                  >
                    <option value="">Select bank account</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.nickname || account.bank}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Note
                <input
                  value={transactionForm.note}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      note: e.target.value,
                    })
                  }
                />
              </label>
              {error && <div className="error-box">{error}</div>}
              <button className="primary-button wide" type="submit">
                Save changes
              </button>
            </form>
          </section>
        </div>
      )}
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
                  placeholder="Date,Category,Sub-category,Type,Amount,Payment source,Note,Bank account"
                />
              </label>
              <p>
                Use DEBIT for an expense and CREDIT for income. Loading creates
                editable rows only; nothing is saved until you add the
                transactions.
              </p>
              <button
                className="secondary-button"
                type="button"
                onClick={loadPaste}
              >
                Preview pasted transactions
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
                        <th>Amount (INR, ₹)</th>
                        <th>Source</th>
                        <th>Bank account</th>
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
                              {r.type === 'CREDIT' ? (
                                <option value="INCOME">INCOME</option>
                              ) : (
                                <>
                                  <option>NEEDS</option>
                                  <option>WANTS</option>
                                  <option>INVESTMENTS</option>
                                </>
                              )}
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
                                      ? {
                                          ...x,
                                          type: e.target.value,
                                          category:
                                            e.target.value === 'CREDIT'
                                              ? 'INCOME'
                                              : x.category === 'INCOME'
                                                ? 'NEEDS'
                                                : x.category,
                                        }
                                      : x,
                                  ),
                                )
                              }
                            >
                              <option value="DEBIT">Debit — expense</option>
                              <option value="CREDIT">Credit — income</option>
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
                                      ? {
                                          ...x,
                                          source: e.target.value,
                                          accountId: '',
                                        }
                                      : x,
                                  ),
                                )
                              }
                            >
                              <option value="">Select</option>
                              {sources.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {sourceLabel(s)}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {supportsLinkedAccount(
                              sources.find((s) => s.id === r.source),
                            ) ? (
                              <select
                                value={r.accountId || ''}
                                onChange={(e) =>
                                  setBulkRows((v) =>
                                    v.map((x, j) =>
                                      j === i
                                        ? { ...x, accountId: e.target.value }
                                        : x,
                                    ),
                                  )
                                }
                                required={isBankBackedSource(
                                  sources.find((s) => s.id === r.source),
                                )}
                              >
                                <option value="">
                                  {isBankBackedSource(
                                    sources.find((s) => s.id === r.source),
                                  )
                                    ? 'Select bank'
                                    : 'Optional linked bank'}
                                </option>
                                {accounts.map((account) => (
                                  <option key={account.id} value={account.id}>
                                    {account.nickname || account.bank}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              '—'
                            )}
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
  const [closedRows, setClosedRows] = useState<any[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(dateKey(new Date()));
  const [recurrence, setRecurrence] = useState('NONE');
  const [time, setTime] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [closingReminder, setClosingReminder] = useState<any>();
  const [closingNotes, setClosingNotes] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const [year, month] = dateKey(new Date()).split('-').map(Number);
    return new Date(year, month - 1, 1);
  });
  const refresh = () => {
    setLoading(true);
    Promise.all([
      api<any[]>(token, '/api/reminders'),
      api<any[]>(token, '/api/reminders/closed'),
      api<any>(token, '/api/my-money'),
    ])
      .then(([reminders, closed, money]) => {
        setRows(reminders);
        setClosedRows(closed);
        setDeposits(money.deposits.filter((deposit: any) => !deposit.closed));
        setError('');
      })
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
          date: istDateToISOString(date, time || '09:00'),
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
    const reminder = rows.find((row) => row.id === id);
    if (reminder?.recurrence === 'NONE') {
      setClosingReminder(reminder);
      setClosingNotes('');
      return;
    }
    try {
      await api(token, `/api/reminders/${id}/done`, { method: 'PATCH' });
      window.dispatchEvent(new Event('ft-refresh'));
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete reminder');
    }
  };
  const closeReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closingReminder) return;
    try {
      await api(token, `/api/reminders/${closingReminder.id}/close`, {
        method: 'PATCH',
        body: JSON.stringify({ closingNotes }),
      });
      setClosingReminder(undefined);
      setClosingNotes('');
      setError('');
      window.dispatchEvent(new Event('ft-refresh'));
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not close reminder');
    }
  };
  const snooze = async (id: string) => {
    const until = window.prompt(
      'Snooze until (YYYY-MM-DD)',
      shiftDateKey(dateKey(new Date()), 1),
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
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstKey = dateKeyFromParts(year, month, 1);
  const lastKey = dateKeyFromParts(year, month, daysInMonth);
  const reminderEvents = rows.flatMap((reminder) => {
    if (reminder.completedAt && reminder.recurrence === 'NONE') return [];
    const cadence = reminder.recurrence || 'NONE';
    let occurrence = dateKey(reminder.nextOccurrence || reminder.date);
    if (cadence === 'NONE') {
      return occurrence >= firstKey && occurrence <= lastKey
        ? [{ id: reminder.id, date: occurrence, title: reminder.title }]
        : [];
    }

    let iterations = 0;
    while (occurrence < firstKey && iterations < 2000) {
      const next = advanceReminderDate(occurrence, cadence);
      if (next <= occurrence) break;
      occurrence = next;
      iterations++;
    }
    const events: Array<{ id: string; date: string; title: string }> = [];
    while (occurrence <= lastKey && iterations < 2000) {
      events.push({
        id: `${reminder.id}-${occurrence}`,
        date: occurrence,
        title: reminder.title,
      });
      const next = advanceReminderDate(occurrence, cadence);
      if (next <= occurrence) break;
      occurrence = next;
      iterations++;
    }
    return events;
  });
  const cellCount = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const calendarCells = Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstDayOffset + 1;
    const cellDate = new Date(year, month, day);
    return {
      day: cellDate.getDate(),
      inMonth: day > 0 && day <= daysInMonth,
      date: dateKeyFromParts(
        cellDate.getFullYear(),
        cellDate.getMonth(),
        cellDate.getDate(),
      ),
    };
  });
  const monthTitle = calendarMonth.toLocaleDateString('en-IN', {
    month: 'long',
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  });
  const recurrenceLabel = (value: string) =>
    ({
      NONE: 'One time',
      DAILY: 'Daily',
      WEEKLY: 'Weekly',
      MONTHLY: 'Monthly',
      BI_MONTHLY: 'Every 2 months',
      QUARTERLY: 'Every 3 months',
      BI_ANNUAL: 'Every 6 months',
      ANNUALLY: 'Yearly',
    })[value] || value;
  return (
    <>
      <PageHeader
        title="Reminders"
        subtitle="Payments and fixed-deposit dates · India time"
        action={
          <button className="primary-button" onClick={() => setOpen(true)}>
            ＋ <span>New reminder</span>
          </button>
        }
      />
      <p className="muted reminder-completion-note">
        For recurring reminders, Done completes this occurrence and advances it
        to the next scheduled date. Close ends the reminder series. Closed
        reminders and their notes are available in history.
      </p>
      {error && <ErrorState message={error} />}
      <div className="reminder-view-tabs" role="tablist">
        <button
          type="button"
          className={`secondary-button ${!showClosed ? 'active' : ''}`}
          onClick={() => setShowClosed(false)}
        >
          Active reminders
        </button>
        <button
          type="button"
          className={`secondary-button ${showClosed ? 'active' : ''}`}
          onClick={() => setShowClosed(true)}
        >
          Closed history ({closedRows.length})
        </button>
      </div>
      {loading ? (
        <div className="loading-inline">
          <span className="spinner small" />
          Loading reminders…
        </div>
      ) : showClosed ? (
        closedRows.length ? (
          <div className="reminder-grid">
            {closedRows.map((reminder) => (
              <article
                className="reminder-card closed-reminder"
                key={reminder.id}
              >
                <div className="reminder-main">
                  <h3>{reminder.title}</h3>
                  <p>
                    Closed {formatDateInIst(reminder.completedAt)}
                    {reminder.amount ? ` · ${currency(reminder.amount)}` : ''}
                  </p>
                  <p>
                    Closing notes: {reminder.closingNotes || 'No notes added.'}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <section className="panel">
            <EmptyState
              title="No closed reminders"
              detail="Reminders you close will appear here with any closing notes."
            />
          </section>
        )
      ) : (
        <>
          <section className="panel reminder-calendar">
            <div className="calendar-toolbar">
              <div>
                <h2>Calendar</h2>
                <p>Reminders and FD maturity windows</p>
              </div>
              <div className="calendar-controls">
                <button
                  className="secondary-button"
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                >
                  ‹
                </button>
                <strong>{monthTitle}</strong>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    const [currentYear, currentMonth] = dateKey(new Date())
                      .split('-')
                      .map(Number);
                    setCalendarMonth(
                      new Date(currentYear, currentMonth - 1, 1),
                    );
                  }}
                >
                  This month
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  aria-label="Next month"
                  onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                >
                  ›
                </button>
              </div>
            </div>
            <div className="calendar-legend">
              <span>
                <i className="legend-dot reminder-dot" /> Reminder
              </span>
              <span>
                <i className="legend-dot maturity-dot" /> FD maturity
              </span>
              <span>
                <i className="legend-dot maturity-window-dot" /> Week before FD
                maturity
              </span>
            </div>
            <div className="calendar-grid">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(
                (weekday) => (
                  <div className="calendar-weekday" key={weekday}>
                    {weekday}
                  </div>
                ),
              )}
              {calendarCells.map((cell) => {
                const dayReminders = reminderEvents.filter(
                  (event) => event.date === cell.date,
                );
                const maturities = deposits.filter(
                  (deposit) => dateKey(deposit.maturityDate) === cell.date,
                );
                const maturityWindows = deposits.filter((deposit) => {
                  const maturity = dateKey(deposit.maturityDate);
                  return (
                    cell.date >= shiftDateKey(maturity, -7) &&
                    cell.date < maturity
                  );
                });
                const events = [
                  ...maturityWindows.map((deposit) => ({
                    id: `fd-window-${deposit.id}`,
                    title: `FD maturity week · ${deposit.bank} · ${currency(deposit.principal)} · matures ${formatDateInIst(deposit.maturityDate)}`,
                    label: `FD: ${deposit.bank}`,
                    type: 'maturity-window',
                  })),
                  ...maturities.map((deposit) => ({
                    id: `fd-${deposit.id}`,
                    title: `FD matures · ${deposit.bank}`,
                    label: `FD matures · ${deposit.bank}`,
                    type: 'maturity',
                  })),
                  ...dayReminders.map((event) => ({
                    id: event.id,
                    title: event.title,
                    label: event.title,
                    type: 'reminder',
                  })),
                ];
                const todayKey = dateKey(new Date());
                return (
                  <div
                    className={[
                      'calendar-day',
                      !cell.inMonth ? 'outside-month' : '',
                      cell.date === todayKey ? 'today' : '',
                      maturityWindows.length ? 'fd-window-day' : '',
                      maturities.length ? 'fd-maturity-day' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    key={cell.date}
                    title={
                      maturityWindows.length
                        ? maturityWindows
                            .map(
                              (deposit) =>
                                `FD: ${deposit.bank} · ${currency(deposit.principal)} · matures ${formatDateInIst(deposit.maturityDate)}`,
                            )
                            .join('\n')
                        : undefined
                    }
                  >
                    <span className="calendar-day-number">{cell.day}</span>
                    <div className="calendar-day-events">
                      {events.slice(0, 2).map((event) => (
                        <span
                          className={`calendar-event ${event.type}`}
                          key={event.id}
                          title={event.title}
                        >
                          {event.label}
                        </span>
                      ))}
                      {events.length > 2 && (
                        <span className="calendar-more">
                          +{events.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          {rows.length === 0 ? (
            <section className="panel">
              <EmptyState
                title="No reminders"
                detail="Create a reminder for an upcoming payment."
              />
            </section>
          ) : (
            <div className="reminder-grid">
              {rows.map((r) => {
                const dueDate = dateKey(r.nextOccurrence || r.date);
                const dateParts = dueDate.split('-').map(Number);
                return (
                  <article className="reminder-card" key={r.id}>
                    <div
                      className={`reminder-date ${dueDate < dateKey(new Date()) ? 'overdue' : ''}`}
                    >
                      <strong>{dateParts[2]}</strong>
                      <span>
                        {new Intl.DateTimeFormat('en-IN', {
                          month: 'short',
                          timeZone: 'UTC',
                        }).format(new Date(`${dueDate}T00:00:00.000Z`))}
                      </span>
                    </div>
                    <div className="reminder-main">
                      <h3>{r.title}</h3>
                      <p>
                        {r.notes ? `${r.notes} · ` : ''}
                        {recurrenceLabel(r.recurrence || 'NONE')}
                        {r.amount ? ` · ${currency(r.amount)}` : ''}
                        {r.snoozedUntil ? ' · Snoozed' : ''}
                      </p>
                    </div>
                    <div className="reminder-actions">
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
                        {r.recurrence === 'NONE' ? 'Close' : 'Done'}
                      </button>
                      {r.recurrence !== 'NONE' && (
                        <button
                          className="secondary-button danger-button"
                          type="button"
                          onClick={() => {
                            setClosingReminder(r);
                            setClosingNotes('');
                          }}
                        >
                          Close series
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
      {closingReminder && (
        <div className="modal-backdrop">
          <section className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Close reminder</p>
                <h2>{closingReminder.title}</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={() => setClosingReminder(undefined)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={closeReminder}>
              <label>
                Closing notes (optional)
                <textarea
                  rows={4}
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="Add context about why this reminder was closed"
                />
              </label>
              <div className="reminder-alert-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setClosingReminder(undefined)}
                >
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Close reminder
                </button>
              </div>
            </form>
          </section>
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
                Amount (INR, ₹, optional)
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
                Time (IST)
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
                  <option value="NONE">One time</option>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="BI_MONTHLY">Every 2 months</option>
                  <option value="QUARTERLY">Every 3 months</option>
                  <option value="BI_ANNUAL">Every 6 months</option>
                  <option value="ANNUALLY">Yearly</option>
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

type FundSchemeOption = { schemeCode: number; schemeName: string };

function FundSchemePicker({
  token,
  initialQuery,
  currentScheme,
  onChange,
}: {
  token: string;
  initialQuery: string;
  currentScheme: FundSchemeOption | null;
  onChange: (scheme: FundSchemeOption | null) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<FundSchemeOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [queryEdited, setQueryEdited] = useState(false);
  useEffect(() => {
    if (!queryEdited) setQuery(initialQuery);
  }, [initialQuery, queryEdited]);

  const search = async () => {
    if (query.trim().length < 2) {
      setError('Enter at least 2 characters to search MFapi.in.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const schemes = await api<FundSchemeOption[]>(
        token,
        `/api/my-money/funds/schemes?q=${encodeURIComponent(query.trim())}`,
      );
      setResults(schemes);
      if (schemes.length === 0) setError('No matching schemes found.');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not search MFapi.in schemes',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fund-scheme-picker">
      <label>
        Search and select the exact MFapi.in scheme
        <div className="fund-scheme-search">
          <input
            value={query}
            onChange={(event) => {
              setQueryEdited(true);
              setQuery(event.target.value);
              setResults([]);
              setError('');
            }}
            placeholder="Fund name, plan, and option"
          />
          <button
            className="secondary-button"
            type="button"
            disabled={loading || query.trim().length < 2}
            onClick={() => void search()}
          >
            {loading ? 'Searching…' : 'Search'}
          </button>
        </div>
      </label>
      {currentScheme && (
        <div className="fund-scheme-selected">
          <span>
            Linked: {currentScheme.schemeName} · Code {currentScheme.schemeCode}
          </span>
          <button
            className="text-button"
            type="button"
            onClick={() => onChange(null)}
          >
            Unlink
          </button>
        </div>
      )}
      {error && <small className="fund-scheme-message">{error}</small>}
      {results.length > 0 && (
        <div className="fund-scheme-results" role="listbox">
          {results.map((scheme) => (
            <button
              key={scheme.schemeCode}
              type="button"
              role="option"
              aria-selected={currentScheme?.schemeCode === scheme.schemeCode}
              onClick={() => {
                onChange(scheme);
                setQuery(scheme.schemeName);
                setResults([]);
                setError('');
              }}
            >
              <strong>{scheme.schemeName}</strong>
              <small>Scheme code {scheme.schemeCode}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MyMoneyPage({ token, userId }: { token: string; userId: string }) {
  const [data, setData] = useState<any>();
  const [error, setError] = useState('');
  const [panelOrder, setPanelOrder] = useState(DEFAULT_MY_MONEY_PANEL_ORDER);
  const [panelOrderLoaded, setPanelOrderLoaded] = useState(false);
  const [savingPanelOrder, setSavingPanelOrder] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('account');
  const [form, setForm] = useState<Record<string, string>>({});
  const [editingAccount, setEditingAccount] = useState<any>();
  const [editingInsurancePolicy, setEditingInsurancePolicy] = useState<any>();
  const [editingFund, setEditingFund] = useState<any>();
  const [editingOtherAsset, setEditingOtherAsset] = useState<any>();
  const [fundAmount, setFundAmount] = useState('');
  const [fundUnits, setFundUnits] = useState('');
  const [fundName, setFundName] = useState('');
  const [fundFolio, setFundFolio] = useState('');
  const [fundAmc, setFundAmc] = useState('');
  const [fundStartedAt, setFundStartedAt] = useState('');
  const [editingFundScheme, setEditingFundScheme] =
    useState<FundSchemeOption | null>(null);
  const [editingCash, setEditingCash] = useState<Source>();
  const [cashBalance, setCashBalance] = useState('');
  const [editingDeposit, setEditingDeposit] = useState<any>();
  const [depositForm, setDepositForm] = useState<Record<string, string>>({});
  const [closingDeposit, setClosingDeposit] = useState<any>();
  const [closureForm, setClosureForm] = useState({
    accountId: '',
    payoutAmount: '',
  });
  const [transferOpen, setTransferOpen] = useState(false);
  const [transfer, setTransfer] = useState<Record<string, string>>({});
  const [editingTransfer, setEditingTransfer] = useState<any>();
  const [showCurrentFundValue, setShowCurrentFundValue] = useState(false);
  const [syncingFundNav, setSyncingFundNav] = useState(false);
  const [fundNavNotice, setFundNavNotice] = useState('');
  const [fundHistory, setFundHistory] = useState<Record<string, any>>({});
  const [historyFundId, setHistoryFundId] = useState('');
  const [loadingHistoryId, setLoadingHistoryId] = useState('');
  const refresh = () =>
    api<any>(token, '/api/my-money')
      .then(setData)
      .catch((e) =>
        setError(e instanceof Error ? e.message : 'Could not load My Money'),
      );
  useEffect(() => {
    void refresh();
  }, [token]);
  useEffect(() => {
    let active = true;
    setPanelOrderLoaded(false);
    api<{ panelOrder: string[] }>(token, '/api/my-money/layout')
      .then(({ panelOrder: savedOrder }) => {
        if (active) setPanelOrder(savedOrder);
      })
      .catch((e) => {
        if (active) {
          setError(
            e instanceof Error
              ? `Could not load your saved My Money layout: ${e.message}`
              : 'Could not load your saved My Money layout',
          );
        }
      })
      .finally(() => {
        if (active) setPanelOrderLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [token, userId]);
  const savePanelOrder = async (draggedPanel: string, targetPanel: string) => {
    if (!panelOrderLoaded || savingPanelOrder) return;
    const nextOrder = reorderMyMoneyPanelOrder(
      panelOrder,
      draggedPanel,
      targetPanel,
    );
    if (nextOrder === panelOrder) return;
    setPanelOrder(nextOrder);
    setSavingPanelOrder(true);
    setError('');
    try {
      const saved = await api<{ panelOrder: string[] }>(
        token,
        '/api/my-money/layout',
        {
          method: 'PUT',
          body: JSON.stringify({ panelOrder: nextOrder }),
        },
      );
      setPanelOrder(saved.panelOrder);
    } catch (e) {
      setPanelOrder(panelOrder);
      setError(
        e instanceof Error
          ? `Could not save your My Money layout: ${e.message}`
          : 'Could not save your My Money layout',
      );
    } finally {
      setSavingPanelOrder(false);
    }
  };
  const panelOrderProps = (panelId: string) => ({
    style: { order: Math.max(0, panelOrder.indexOf(panelId)) },
    onDragOver: (event: React.DragEvent<HTMLElement>) => {
      if (panelOrderLoaded && !savingPanelOrder) event.preventDefault();
    },
    onDrop: (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      const draggedPanel = event.dataTransfer.getData('text/plain');
      if (draggedPanel) void savePanelOrder(draggedPanel, panelId);
    },
  });
  const panelControls = (panelId: string, title: string) => {
    const index = panelOrder.indexOf(panelId);
    const canMove = panelOrderLoaded && !savingPanelOrder;
    return (
      <div className="my-money-panel-controls">
        <button
          className="panel-drag-handle"
          type="button"
          draggable={canMove}
          disabled={!canMove}
          aria-label={`Drag ${title} to rearrange`}
          title="Drag to rearrange"
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', panelId);
          }}
        >
          ⠿
        </button>
        <button
          className="panel-order-button"
          type="button"
          disabled={!canMove || index <= 0}
          aria-label={`Move ${title} earlier`}
          onClick={() => void savePanelOrder(panelId, panelOrder[index - 1])}
        >
          ↑
        </button>
        <button
          className="panel-order-button"
          type="button"
          disabled={!canMove || index < 0 || index >= panelOrder.length - 1}
          aria-label={`Move ${title} later`}
          onClick={() => void savePanelOrder(panelId, panelOrder[index + 1])}
        >
          ↓
        </button>
      </div>
    );
  };
  const panelHeading = (panelId: string, title: string) => (
    <div className="my-money-panel-heading">
      <h2>{title}</h2>
      {panelControls(panelId, title)}
    </div>
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint =
      kind === 'fund'
        ? '/funds'
        : kind === 'deposit'
          ? '/deposits'
          : kind === 'otherAsset'
            ? `/other-assets${editingOtherAsset ? `/${editingOtherAsset.id}` : ''}`
            : kind === 'insurance'
              ? `/insurance-policies${editingInsurancePolicy ? `/${editingInsurancePolicy.id}` : ''}`
              : `/accounts${editingAccount ? `/${editingAccount.id}` : ''}`;
    const body =
      kind === 'fund'
        ? {
            ...form,
            amount: Number(form.amount),
            units: form.units ? Number(form.units) : null,
            schemeCode: form.schemeCode ? Number(form.schemeCode) : null,
            schemeName: form.schemeName || null,
          }
        : kind === 'otherAsset'
          ? {
              type: form.assetType,
              name: form.name,
              provider: form.provider || null,
              accountReference: form.accountReference || null,
              investedAmount: form.investedAmount
                ? Number(form.investedAmount)
                : null,
              currentValue: Number(form.currentValue),
              valueAsOf: form.valueAsOf,
              notes: form.notes || null,
            }
          : kind === 'insurance'
            ? {
                name: form.name,
                institution: form.institution,
                startDate: form.startDate,
                maturityDate: form.maturityDate,
                sumInsured: Number(form.sumInsured),
              }
            : kind === 'account'
              ? {
                  bank: form.bank,
                  nickname: form.nickname || null,
                  currentBalance: Number(form.currentBalance),
                  minimumBalance: Number(form.minimumBalance),
                }
              : {
                  ...form,
                  principal: Number(form.principal),
                  interestRate: Number(form.interestRate),
                  maturityAmount: Number(form.maturityAmount),
                  currentBalance: Number(form.currentBalance),
                  minimumBalance: Number(form.minimumBalance),
                };
    try {
      await api(token, `/api/my-money${endpoint}`, {
        method:
          editingAccount || editingOtherAsset || editingInsurancePolicy
            ? 'PATCH'
            : 'POST',
        body: JSON.stringify(body),
      });
      setOpen(false);
      setForm({});
      setEditingAccount(undefined);
      setEditingInsurancePolicy(undefined);
      setEditingOtherAsset(undefined);
      setError('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save asset');
    }
  };
  const deleteAccount = async (account: BankAccount) => {
    const accountName = account.nickname || account.bank;
    if (
      !window.confirm(
        `Remove "${accountName}" from active savings accounts? Existing transactions and transfer history will be kept.`,
      )
    ) {
      return;
    }
    try {
      await api(token, `/api/my-money/accounts/${account.id}`, {
        method: 'DELETE',
      });
      if (editingAccount?.id === account.id) {
        setEditingAccount(undefined);
        setOpen(false);
      }
      setError('');
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not remove savings account',
      );
    }
  };
  const deleteOtherAsset = async (asset: any) => {
    if (
      !window.confirm(`Remove ${asset.name}? This will hide it from My Money.`)
    ) {
      return;
    }
    try {
      await api(token, `/api/my-money/other-assets/${asset.id}`, {
        method: 'DELETE',
      });
      setError('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove asset');
    }
  };
  const deleteInsurancePolicy = async (policy: any) => {
    if (
      !window.confirm(`Remove "${policy.name}" insurance policy from My Money?`)
    ) {
      return;
    }
    try {
      await api(token, `/api/my-money/insurance-policies/${policy.id}`, {
        method: 'DELETE',
      });
      setError('');
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not remove insurance policy',
      );
    }
  };
  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const [destinationType, destinationId] = (transfer.to || '').split(':');
      const body = {
        fromAccountId: transfer.from,
        ...(destinationType === 'card'
          ? { toPaymentSourceId: destinationId }
          : { toAccountId: destinationId }),
        amount: Number(transfer.amount),
        description: transfer.description || undefined,
      };
      await api(
        token,
        editingTransfer
          ? `/api/my-money/transfers/${editingTransfer.id}`
          : '/api/my-money/transfers',
        {
          method: editingTransfer ? 'PATCH' : 'POST',
          body: JSON.stringify(body),
        },
      );
      setTransferOpen(false);
      setTransfer({});
      setEditingTransfer(undefined);
      setError('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save transfer');
    }
  };
  const cancelTransfer = async (item: any) => {
    if (
      !window.confirm(
        'Cancel this bank transfer? Balances will be reversed, and the cancelled record will remain in history.',
      )
    ) {
      return;
    }
    try {
      await api(token, `/api/my-money/transfers/${item.id}/cancel`, {
        method: 'PATCH',
      });
      setError('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not cancel transfer');
    }
  };
  const updateFundHolding = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, `/api/my-money/funds/${editingFund.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: fundName,
          folio: fundFolio || null,
          amc: fundAmc || null,
          amount: Number(fundAmount),
          units: fundUnits ? Number(fundUnits) : null,
          schemeCode: editingFundScheme?.schemeCode ?? null,
          schemeName: editingFundScheme?.schemeName ?? null,
          startedAt: fundStartedAt,
        }),
      });
      setEditingFund(undefined);
      setFundAmount('');
      setFundUnits('');
      setFundName('');
      setFundFolio('');
      setFundAmc('');
      setFundStartedAt('');
      setEditingFundScheme(null);
      setFundHistory({});
      setHistoryFundId('');
      setFundNavNotice('');
      setError('');
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not update fund holding',
      );
    }
  };
  const removeFundHolding = async (fund: any) => {
    if (
      !window.confirm(
        `Remove "${fund.name}" from your tracked mutual funds? This only removes the holding from this app.`,
      )
    ) {
      return;
    }
    try {
      await api(token, `/api/my-money/funds/${fund.id}`, {
        method: 'DELETE',
      });
      if (editingFund?.id === fund.id) {
        setEditingFund(undefined);
        setFundAmount('');
        setFundUnits('');
        setFundName('');
        setFundFolio('');
        setFundAmc('');
        setFundStartedAt('');
        setEditingFundScheme(null);
      }
      if (historyFundId === fund.id) setHistoryFundId('');
      setFundHistory((current) => {
        const next = { ...current };
        delete next[fund.id];
        return next;
      });
      setError('');
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not remove fund holding',
      );
    }
  };
  const cachedNavSummary = (offlineMode = true) => {
    const prefix = offlineMode ? 'Offline mode - ' : '';
    const cachedFunds = (data?.funds || []).filter(
      (fund: any) =>
        fund.currentNav != null && fund.navDate && fund.lastNavSyncedAt,
    );
    if (cachedFunds.length === 0) {
      return `${prefix}No cached NAV is available yet. Invested amounts are shown until a sync succeeds.`;
    }
    const latestNav = cachedFunds.reduce((latest: any, fund: any) =>
      new Date(fund.navDate) > new Date(latest.navDate) ? fund : latest,
    );
    const latestSync = cachedFunds.reduce((latest: any, fund: any) =>
      new Date(fund.lastNavSyncedAt) > new Date(latest.lastNavSyncedAt)
        ? fund
        : latest,
    );
    const days = Math.max(
      0,
      Math.floor(
        (Date.now() - new Date(latestSync.lastNavSyncedAt).getTime()) /
          86_400_000,
      ),
    );
    const age =
      days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} ago`;
    return `${prefix}Showing cached values from NAV date ${formatDateInIst(latestNav.navDate)} (last synced ${age}).`;
  };
  const syncFundNav = async () => {
    if (!navigator.onLine) {
      setFundNavNotice(
        `This device is not connected to the internet. ${cachedNavSummary()}`,
      );
      return;
    }
    setSyncingFundNav(true);
    setFundNavNotice('');
    try {
      const { results } = await api<{
        results: Array<{ fundId: string; status: string }>;
      }>(token, '/api/my-money/funds/sync-nav', { method: 'POST' });
      await refresh();
      const synced = results.filter((result) => result.status === 'synced');
      const failed = results.filter((result) => result.status === 'failed');
      const unlinked = results.filter((result) => result.status === 'unlinked');
      if (synced.length === 0 && failed.length > 0) {
        setFundNavNotice(
          `MFapi.in could not be reached. ${cachedNavSummary()}`,
        );
      } else if (synced.length === 0 && unlinked.length > 0) {
        setFundNavNotice(
          'Link each holding to its exact MFapi.in scheme before syncing NAVs.',
        );
      } else if (failed.length > 0 || unlinked.length > 0) {
        setFundNavNotice(
          `Synced ${synced.length} fund${synced.length === 1 ? '' : 's'}; ${failed.length + unlinked.length} need attention. ${cachedNavSummary(false)}`,
        );
      } else {
        setFundNavNotice(
          `NAV values synced from MFapi.in for ${synced.length} fund${synced.length === 1 ? '' : 's'}.`,
        );
      }
    } catch (e) {
      const failure =
        e instanceof TypeError
          ? 'The Finance Tracker API could not be reached'
          : `NAV sync failed${e instanceof Error ? `: ${e.message}` : ''}`;
      setFundNavNotice(`${failure}. ${cachedNavSummary()}`);
    } finally {
      setSyncingFundNav(false);
    }
  };
  const toggleFundHistory = async (fund: any, forceRefresh = false) => {
    if (historyFundId === fund.id && !forceRefresh) {
      setHistoryFundId('');
      return;
    }
    if (!fund.schemeCode) return;
    if (fundHistory[fund.id] && !forceRefresh) {
      setHistoryFundId(fund.id);
      return;
    }
    setLoadingHistoryId(fund.id);
    try {
      const result = await api<any>(
        token,
        `/api/my-money/funds/${fund.id}/nav-history${forceRefresh ? '?refresh=true' : ''}`,
      );
      setFundHistory((existing) => ({ ...existing, [fund.id]: result }));
      setHistoryFundId(fund.id);
    } catch (e) {
      setFundHistory((existing) => ({
        ...existing,
        [fund.id]: {
          ...(existing[fund.id] || {}),
          unavailable: true,
          error: e instanceof Error ? e.message : 'Could not load NAV history',
        },
      }));
      setHistoryFundId(fund.id);
    } finally {
      setLoadingHistoryId('');
    }
  };
  const updateCashBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCash) {
      setError('Select a cash balance to edit.');
      return;
    }
    try {
      await api(token, `/api/payment-sources/${editingCash.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ currentBalance: Number(cashBalance) }),
      });
      setEditingCash(undefined);
      setCashBalance('');
      setError('');
      refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not update cash balance',
      );
    }
  };
  const updateDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, `/api/my-money/deposits/${editingDeposit.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...depositForm,
          principal: Number(depositForm.principal),
          interestRate: Number(depositForm.interestRate),
          maturityAmount: Number(depositForm.maturityAmount),
        }),
      });
      setEditingDeposit(undefined);
      setDepositForm({});
      setError('');
      refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not update fixed deposit',
      );
    }
  };
  const closeDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(token, `/api/my-money/deposits/${closingDeposit.id}/close`, {
        method: 'POST',
        body: JSON.stringify({
          accountId: closureForm.accountId,
          payoutAmount: Number(closureForm.payoutAmount),
        }),
      });
      setClosingDeposit(undefined);
      setClosureForm({ accountId: '', payoutAmount: '' });
      setError('');
      refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not close fixed deposit',
      );
    }
  };
  const paymentSources: Source[] = data?.paymentSources || [];
  const cashSources = paymentSources.filter((source) => source.type === 'CASH');
  const pluxeeSources = paymentSources.filter(
    (source) => source.type === 'PREPAID_CARD',
  );
  const creditCardSources = paymentSources.filter(
    (source) => source.type === 'CREDIT_CARD',
  );
  const otherSources = paymentSources.filter(
    (source) => !['CASH', 'PREPAID_CARD', 'CREDIT_CARD'].includes(source.type),
  );
  const funds: any[] = data?.funds || [];
  const otherAssets: any[] = data?.otherAssets || [];
  const insurancePolicies: any[] = data?.insurancePolicies || [];
  const investedFundTotal = funds.reduce(
    (total, fund) => total + Number(fund.amount || 0),
    0,
  );
  const currentFundTotal = funds.reduce(
    (total, fund) => total + mutualFundCurrentValue(fund),
    0,
  );
  const fundsWithoutCurrentNav = funds.filter(
    (fund) => fund.units == null || fund.currentNav == null,
  ).length;
  const paymentSourceRows = (sources: Source[]) =>
    sources.length ? (
      sources.map((source) => {
        const owed = Number(source.currentBalance || 0);
        const limit =
          source.creditLimit == null ? null : Number(source.creditLimit);
        const overLimit = limit !== null && owed > limit;
        return (
          <div className="asset-row" key={source.id}>
            <div>
              <strong>{source.name}</strong>
              <p>
                {source.type === 'CREDIT_CARD'
                  ? limit === null
                    ? `Owed ${currency(owed)} · Set a credit limit in Settings / Users`
                    : `Owed ${currency(owed)} · Limit ${currency(limit)} · Available ${currency(limit - owed)}`
                  : source.type === 'CASH'
                    ? 'Cash · Available balance'
                    : 'Available balance'}
              </p>
              {overLimit && (
                <p className="error-box">
                  Over limit by {currency(owed - (limit || 0))}
                </p>
              )}
            </div>
            <div className="asset-row-actions">
              <b>{currency(source.currentBalance)}</b>
              {source.type === 'CASH' && (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    setEditingCash(source);
                    setCashBalance(String(source.currentBalance ?? 0));
                    setError('');
                  }}
                >
                  Edit balance
                </button>
              )}
            </div>
          </div>
        );
      })
    ) : (
      <EmptyState title="No balances" detail="No sources in this category." />
    );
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
              onClick={() => {
                setEditingTransfer(undefined);
                setTransfer({});
                setTransferOpen(true);
              }}
            >
              ↔ <span>Transfer</span>
            </button>
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                setEditingAccount(undefined);
                setEditingInsurancePolicy(undefined);
                setEditingOtherAsset(undefined);
                setKind('account');
                setForm({});
                setOpen(true);
              }}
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
            <section className="stat-card violet mutual-fund-stat">
              <p>
                Mutual funds ·{' '}
                {showCurrentFundValue ? 'Current value' : 'Invested'}
              </p>
              <h2>
                {currency(
                  showCurrentFundValue ? currentFundTotal : investedFundTotal,
                )}
              </h2>
              <button
                className="text-button mutual-fund-value-toggle"
                type="button"
                disabled={syncingFundNav || funds.length === 0}
                aria-pressed={showCurrentFundValue}
                onClick={() => {
                  if (showCurrentFundValue) {
                    setShowCurrentFundValue(false);
                  } else {
                    setShowCurrentFundValue(true);
                    void syncFundNav();
                  }
                }}
              >
                {showCurrentFundValue
                  ? 'Show invested amount'
                  : 'Sync & show current value'}
              </button>
              {showCurrentFundValue && fundsWithoutCurrentNav > 0 && (
                <small>
                  Invested amount is used for {fundsWithoutCurrentNav} fund
                  {fundsWithoutCurrentNav === 1 ? '' : 's'} without a synced NAV
                  or units.
                </small>
              )}
            </section>
            <Stat
              label="Fixed deposits"
              value={currency(data.totals.fixedDeposits)}
              tone="blue"
            />
            <Stat
              label="Other assets"
              value={currency(data.totals.otherAssets || 0)}
              tone="violet"
            />
            <Stat
              label="Savings accounts"
              value={currency(data.totals.savings)}
              tone="green"
            />
            <Stat
              label="Cash"
              value={currency(sourceBalanceTotal(cashSources))}
              tone="amber"
            />
            <Stat
              label="Pluxee"
              value={currency(sourceBalanceTotal(pluxeeSources))}
              tone="amber"
            />
            <Stat
              label="Credit card debt"
              value={currency(data.totals.creditCardDebt)}
              tone="amber"
            />
            <Stat
              label="Net assets"
              value={currency(data.totals.netWorth)}
              tone="green"
            />
          </div>
          <p className="my-money-valuation-note" role="status">
            {data.totals.mutualFundsUsingInvestedFallback > 0
              ? `Net assets use cached NAV values where available and invested amounts for ${data.totals.mutualFundsUsingInvestedFallback} fund${data.totals.mutualFundsUsingInvestedFallback === 1 ? '' : 's'} without a cached NAV or recorded units. Sync NAVs to refresh this estimate.`
              : 'Net assets use the last synced NAV values for mutual funds. NAVs may be delayed; sync NAVs to refresh this estimate.'}
          </p>
          <p className="my-money-layout-hint" role="status">
            Drag the ⠿ handle to rearrange panels, or use the arrow controls.
            Your layout is saved to your account
            {savingPanelOrder ? '…' : '.'}
          </p>
          <div className="asset-grid">
            <section
              className="panel my-money-panel"
              {...panelOrderProps('savings')}
            >
              {panelHeading('savings', 'Savings accounts')}
              {data.accounts.length ? (
                data.accounts.map((a: any) => {
                  const balance = Number(a.currentBalance);
                  const minimum = Number(a.minimumBalance);
                  const belowMinimum = balance < minimum;
                  return (
                    <div
                      className={`asset-row ${belowMinimum ? 'below-minimum' : ''}`}
                      key={a.id}
                    >
                      <div>
                        <strong>{a.nickname || a.bank}</strong>
                        <p>Minimum balance {currency(minimum)}</p>
                        {belowMinimum && (
                          <small className="asset-warning">
                            Below minimum by {currency(minimum - balance)}
                          </small>
                        )}
                      </div>
                      <div className="asset-row-actions">
                        <b>{currency(balance)}</b>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => {
                            setEditingAccount(a);
                            setEditingOtherAsset(undefined);
                            setKind('account');
                            setForm({
                              bank: a.bank,
                              nickname: a.nickname || '',
                              currentBalance: String(a.currentBalance),
                              minimumBalance: String(a.minimumBalance),
                            });
                            setError('');
                            setOpen(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="secondary-button danger-button"
                          type="button"
                          onClick={() => void deleteAccount(a)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <EmptyState
                  title="No accounts"
                  detail="Add a savings account to track balances."
                />
              )}
            </section>
            <section
              className="panel my-money-panel"
              {...panelOrderProps('cash')}
            >
              {panelHeading('cash', 'Cash')}
              {paymentSourceRows(cashSources)}
            </section>
            <section
              className="panel my-money-panel"
              {...panelOrderProps('pluxee')}
            >
              {panelHeading('pluxee', 'Pluxee')}
              {paymentSourceRows(pluxeeSources)}
            </section>
            <section
              className="panel my-money-panel"
              {...panelOrderProps('credit-cards')}
            >
              {panelHeading('credit-cards', 'Credit cards')}
              {paymentSourceRows(creditCardSources)}
            </section>
            {otherSources.length > 0 && (
              <section
                className="panel my-money-panel"
                {...panelOrderProps('other-balances')}
              >
                {panelHeading('other-balances', 'Other tracked balances')}
                {paymentSourceRows(otherSources)}
              </section>
            )}
            <section
              className="panel my-money-panel"
              {...panelOrderProps('fixed-deposits')}
            >
              {panelHeading('fixed-deposits', 'Fixed deposits')}
              {data.deposits.some((d: any) => !d.closed) ? (
                data.deposits
                  .filter((d: any) => !d.closed)
                  .map((d: any) => (
                    <div className="asset-row" key={d.id}>
                      <div>
                        <strong>{d.bank}</strong>
                        <p>
                          Matures {formatDateInIst(d.maturityDate)} ·{' '}
                          {Number(d.interestRate).toLocaleString('en-IN')}% p.a.
                        </p>
                        <p>Maturity value: {currency(d.maturityAmount)}</p>
                      </div>
                      <div className="asset-row-actions">
                        <b>{currency(d.principal)}</b>
                        <div className="inline-actions">
                          <button
                            className="secondary-button"
                            type="button"
                            onClick={() => {
                              setEditingDeposit(d);
                              setDepositForm({
                                bank: d.bank,
                                principal: String(d.principal),
                                interestRate: String(d.interestRate),
                                startDate: dateKey(d.startDate),
                                maturityDate: dateKey(d.maturityDate),
                                maturityAmount: String(d.maturityAmount),
                              });
                              setError('');
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="secondary-button"
                            type="button"
                            disabled={!data.accounts.length}
                            onClick={() => {
                              setClosingDeposit(d);
                              setClosureForm({
                                accountId: '',
                                payoutAmount: '',
                              });
                              setError('');
                            }}
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
              ) : (
                <EmptyState
                  title="No deposits"
                  detail="Add a fixed deposit for a complete asset view."
                />
              )}
            </section>
            {data.deposits.some((d: any) => d.closed) && (
              <section
                className="panel my-money-panel"
                {...panelOrderProps('closed-fixed-deposits')}
              >
                {panelHeading('closed-fixed-deposits', 'Closed fixed deposits')}
                {data.deposits
                  .filter((d: any) => d.closed)
                  .map((d: any) => (
                    <div className="asset-row" key={d.id}>
                      <div>
                        <strong>{d.bank} · Closed</strong>
                        <p>
                          Closed {d.closedAt ? formatDateInIst(d.closedAt) : ''}
                          {d.closureAccount
                            ? ` · Credited to ${d.closureAccount.nickname || d.closureAccount.bank}`
                            : ''}
                        </p>
                        <p>Payout: {currency(d.closureAmount)}</p>
                      </div>
                      <b>{currency(d.principal)}</b>
                    </div>
                  ))}
              </section>
            )}
            <section
              className="panel my-money-panel"
              {...panelOrderProps('other-assets')}
            >
              <div className="fund-panel-header">
                <div>
                  <h2>Other assets</h2>
                  <p>
                    EPF, PPF, VPF, and custom assets. Values are updated
                    manually.
                  </p>
                </div>
                {panelControls('other-assets', 'Other assets')}
              </div>
              {otherAssets.length ? (
                otherAssets.map((asset) => (
                  <div className="asset-row" key={asset.id}>
                    <div className="fund-row-details">
                      <strong>{asset.name}</strong>
                      <p>
                        {asset.type === 'CUSTOM' ? 'Custom asset' : asset.type}
                        {asset.provider ? ` · ${asset.provider}` : ''}
                        {asset.accountReference
                          ? ` · Ref ${asset.accountReference}`
                          : ''}
                      </p>
                      <p>
                        Value as of {formatDateInIst(asset.valueAsOf)}
                        {asset.investedAmount != null
                          ? ` · Contributions / invested ${currency(asset.investedAmount)}`
                          : ''}
                      </p>
                      {asset.notes && <small>{asset.notes}</small>}
                    </div>
                    <div className="asset-row-actions">
                      <b>{currency(asset.currentValue)}</b>
                      <div className="inline-actions">
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => {
                            setEditingOtherAsset(asset);
                            setKind('otherAsset');
                            setForm({
                              assetType: asset.type,
                              name: asset.name,
                              provider: asset.provider || '',
                              accountReference: asset.accountReference || '',
                              investedAmount:
                                asset.investedAmount == null
                                  ? ''
                                  : String(asset.investedAmount),
                              currentValue: String(asset.currentValue),
                              valueAsOf: dateKey(asset.valueAsOf),
                              notes: asset.notes || '',
                            });
                            setOpen(true);
                            setError('');
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="secondary-button danger-button"
                          type="button"
                          onClick={() => void deleteOtherAsset(asset)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No other assets"
                  detail="Add an EPF, PPF, VPF, or custom asset to include its current value in your net assets."
                />
              )}
            </section>
            <section
              className="panel my-money-panel"
              {...panelOrderProps('insurance')}
            >
              <div className="fund-panel-header">
                <div>
                  <h2>Insurance policies</h2>
                  <p>
                    Track coverage and maturity dates. Sum insured is not
                    included in net assets until a payout is received.
                  </p>
                </div>
                {panelControls('insurance', 'Insurance policies')}
              </div>
              {insurancePolicies.length ? (
                insurancePolicies.map((policy) => (
                  <div className="asset-row" key={policy.id}>
                    <div className="fund-row-details">
                      <strong>{policy.name}</strong>
                      <p>{policy.institution}</p>
                      <p>
                        Starts {formatDateInIst(policy.startDate)} · Matures{' '}
                        {formatDateInIst(policy.maturityDate)}
                      </p>
                    </div>
                    <div className="asset-row-actions">
                      <b>Sum insured {currency(policy.sumInsured)}</b>
                      <div className="inline-actions">
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => {
                            setEditingInsurancePolicy(policy);
                            setEditingAccount(undefined);
                            setEditingOtherAsset(undefined);
                            setKind('insurance');
                            setForm({
                              name: policy.name,
                              institution: policy.institution,
                              startDate: dateKey(policy.startDate),
                              maturityDate: dateKey(policy.maturityDate),
                              sumInsured: String(policy.sumInsured),
                            });
                            setOpen(true);
                            setError('');
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="secondary-button danger-button"
                          type="button"
                          onClick={() => void deleteInsurancePolicy(policy)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No insurance policies"
                  detail="Add a policy to track its coverage and maturity."
                />
              )}
            </section>
            <section
              className="panel my-money-panel my-money-panel-wide"
              {...panelOrderProps('mutual-funds')}
            >
              <div className="fund-panel-header">
                <div>
                  <h2>Mutual funds</h2>
                  <p>Sync NAVs only when you choose to.</p>
                </div>
                <div className="fund-panel-actions">
                  {panelControls('mutual-funds', 'Mutual funds')}
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={syncingFundNav || funds.length === 0}
                    aria-pressed={showCurrentFundValue}
                    onClick={() => {
                      if (showCurrentFundValue) {
                        setShowCurrentFundValue(false);
                      } else {
                        setShowCurrentFundValue(true);
                        void syncFundNav();
                      }
                    }}
                  >
                    {syncingFundNav
                      ? 'Syncing NAVs…'
                      : showCurrentFundValue
                        ? 'Show invested amount'
                        : 'Sync latest NAVs & show current value'}
                  </button>
                </div>
              </div>
              {fundNavNotice && (
                <p className="fund-nav-notice" role="status">
                  {fundNavNotice}
                </p>
              )}
              <p className="fund-disclaimer">
                For confirmation, please refer to the MyWealth app. NAVs may be
                delayed, and these calculations may be inaccurate.
              </p>
              {funds.length ? (
                funds.map((f: any) => {
                  const hasCurrentNav = f.units != null && f.currentNav != null;
                  const fundValue = mutualFundCurrentValue(f);
                  const history = fundHistory[f.id]?.history || [];
                  const chartHistory = history.map((point: any) => ({
                    date: dateKey(point.navDate),
                    nav: Number(point.nav),
                  }));
                  return (
                    <Fragment key={f.id}>
                      <div className="asset-row fund-row">
                        <div className="fund-row-details">
                          <strong>{f.name}</strong>
                          <p>
                            {f.schemeName || f.amc || 'Mutual fund'}
                            {f.startedAt
                              ? ` · Started ${formatDateInIst(f.startedAt)}`
                              : ''}
                            {f.folio ? ` · Folio ${f.folio}` : ''}
                          </p>
                          <p>
                            Invested {currency(f.amount)} · Units{' '}
                            {f.units == null
                              ? 'not entered'
                              : Number(f.units).toLocaleString('en-IN', {
                                  maximumFractionDigits: 8,
                                })}
                          </p>
                          {hasCurrentNav && showCurrentFundValue ? (
                            <p>
                              NAV {currency(f.currentNav)} on{' '}
                              {formatDateInIst(f.navDate)}
                              {f.lastNavSyncedAt
                                ? ` · Synced ${formatDateInIst(f.lastNavSyncedAt)}`
                                : ''}
                            </p>
                          ) : f.navDate && f.lastNavSyncedAt ? (
                            <p>
                              NAV cached for {formatDateInIst(f.navDate)} · Last
                              synced {formatDateInIst(f.lastNavSyncedAt)}
                            </p>
                          ) : (
                            <small>
                              {f.currentNav == null
                                ? 'No cached NAV yet; invested amount is shown as the fallback value.'
                                : 'Units are not entered; invested amount is shown as the fallback value.'}
                            </small>
                          )}
                        </div>
                        <div className="asset-row-actions fund-row-actions">
                          <b>
                            {currency(
                              showCurrentFundValue
                                ? fundValue
                                : Number(f.amount),
                            )}
                          </b>
                          <button
                            className="secondary-button"
                            type="button"
                            onClick={() => {
                              setEditingFund(f);
                              setFundAmount(String(f.amount));
                              setFundUnits(
                                f.units == null ? '' : String(f.units),
                              );
                              setFundName(f.name || '');
                              setFundFolio(f.folio || '');
                              setFundAmc(f.amc || '');
                              setFundStartedAt(
                                f.startedAt ? dateKey(f.startedAt) : '',
                              );
                              setEditingFundScheme(
                                f.schemeCode && f.schemeName
                                  ? {
                                      schemeCode: Number(f.schemeCode),
                                      schemeName: f.schemeName,
                                    }
                                  : null,
                              );
                              setError('');
                            }}
                          >
                            {f.schemeCode ? 'Update holding' : 'Link scheme'}
                          </button>
                          <button
                            className="text-button"
                            type="button"
                            onClick={() => void removeFundHolding(f)}
                          >
                            Remove
                          </button>
                          {f.schemeCode && (
                            <button
                              className="text-button"
                              type="button"
                              disabled={loadingHistoryId === f.id}
                              aria-expanded={historyFundId === f.id}
                              onClick={() => void toggleFundHistory(f)}
                            >
                              {loadingHistoryId === f.id
                                ? 'Loading history…'
                                : historyFundId === f.id
                                  ? 'Hide NAV history'
                                  : 'View NAV history'}
                            </button>
                          )}
                        </div>
                      </div>
                      {historyFundId === f.id && (
                        <div className="fund-history-panel">
                          <div className="fund-history-heading">
                            <div>
                              <h3>NAV history · {f.name}</h3>
                              <p>
                                Historical NAV per unit from MFapi.in. Portfolio
                                units can change as you invest more.
                              </p>
                            </div>
                            <button
                              className="text-button"
                              type="button"
                              disabled={loadingHistoryId === f.id}
                              onClick={() => void toggleFundHistory(f, true)}
                            >
                              Refresh history
                            </button>
                          </div>
                          {fundHistory[f.id]?.unavailable && (
                            <p className="fund-nav-notice" role="status">
                              MFapi.in could not be reached. Showing saved NAV
                              history where available.
                            </p>
                          )}
                          {fundHistory[f.id]?.source === 'cache' &&
                            !fundHistory[f.id]?.unavailable && (
                              <p className="fund-history-source">
                                Showing locally cached NAV history.
                              </p>
                            )}
                          {fundHistory[f.id]?.error && (
                            <p className="fund-scheme-message" role="alert">
                              {fundHistory[f.id].error}
                            </p>
                          )}
                          {chartHistory.length > 0 ? (
                            <>
                              <div className="chart fund-history-chart">
                                <ResponsiveContainer>
                                  <LineChart data={chartHistory}>
                                    <XAxis
                                      dataKey="date"
                                      tickFormatter={(value: string) =>
                                        value.slice(0, 7)
                                      }
                                      minTickGap={32}
                                    />
                                    <YAxis
                                      width={80}
                                      tickFormatter={currencyAxis}
                                    />
                                    <Tooltip
                                      labelFormatter={(value) =>
                                        formatDateInIst(String(value))
                                      }
                                      formatter={(value) => currency(value)}
                                    />
                                    <Line
                                      type="monotone"
                                      dataKey="nav"
                                      name="NAV"
                                      stroke="#7c3aed"
                                      strokeWidth={2}
                                      dot={chartHistory.length === 1}
                                      activeDot={{ r: 4 }}
                                    />
                                  </LineChart>
                                </ResponsiveContainer>
                              </div>
                              <div className="table-wrap fund-history-table">
                                <table>
                                  <thead>
                                    <tr>
                                      <th>NAV date</th>
                                      <th className="right">NAV / unit</th>
                                      <th className="right">Change</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {[...chartHistory]
                                      .reverse()
                                      .map(
                                        (
                                          point: any,
                                          index: number,
                                          rows: any[],
                                        ) => {
                                          const prior = rows[index + 1];
                                          const change = prior
                                            ? point.nav - prior.nav
                                            : null;
                                          return (
                                            <tr key={point.date}>
                                              <td>
                                                {formatDateInIst(point.date)}
                                              </td>
                                              <td className="right">
                                                {currency(point.nav)}
                                              </td>
                                              <td className="right">
                                                {change === null
                                                  ? '—'
                                                  : `${change >= 0 ? '+' : ''}${currency(change)}`}
                                              </td>
                                            </tr>
                                          );
                                        },
                                      )}
                                  </tbody>
                                </table>
                              </div>
                            </>
                          ) : (
                            <EmptyState
                              title="No cached NAV history"
                              detail="Connect to the internet and refresh this history to load the fund's NAV trend."
                            />
                          )}
                        </div>
                      )}
                    </Fragment>
                  );
                })
              ) : (
                <EmptyState
                  title="No funds"
                  detail="Add mutual fund holdings here."
                />
              )}
            </section>
            <section
              className="panel transfer-history my-money-panel my-money-panel-wide"
              {...panelOrderProps('transfer-history')}
            >
              <div className="transfer-history-header">
                <div>
                  <h2>Transfer history</h2>
                  <p>
                    Bank transfers and card repayments, including cancellations.
                  </p>
                </div>
                {panelControls('transfer-history', 'Transfer history')}
              </div>
              {data.transfers.length ? (
                data.transfers.map((item: any) => {
                  const isBankTransfer = Boolean(item.toAccountId);
                  const cancelled = Boolean(item.deletedAt);
                  const fromName =
                    item.fromAccount?.nickname ||
                    item.fromAccount?.bank ||
                    'Account';
                  const toName = isBankTransfer
                    ? item.toAccount?.nickname ||
                      item.toAccount?.bank ||
                      'Account'
                    : item.toPaymentSource?.name || 'Credit card';
                  return (
                    <article
                      className={`asset-row transfer-history-row ${cancelled ? 'transfer-cancelled' : ''}`}
                      key={item.id}
                    >
                      <div className="transfer-history-detail">
                        <strong>
                          {fromName} →{' '}
                          {isBankTransfer ? toName : `Repay ${toName}`}
                        </strong>
                        <p>
                          {formatDateInIst(item.date)}
                          {item.description ? ` · ${item.description}` : ''}
                        </p>
                        {cancelled && item.deletedAt && (
                          <p>Cancelled {formatDateInIst(item.deletedAt)}</p>
                        )}
                      </div>
                      <div className="asset-row-actions transfer-history-actions">
                        <b>{currency(item.amount)}</b>
                        {cancelled ? (
                          <span className="transfer-status">Cancelled</span>
                        ) : isBankTransfer ? (
                          <div className="inline-actions">
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() => {
                                setEditingTransfer(item);
                                setTransfer({
                                  from: item.fromAccountId,
                                  to: `account:${item.toAccountId}`,
                                  amount: String(item.amount),
                                  description: item.description || '',
                                });
                                setError('');
                                setTransferOpen(true);
                              }}
                            >
                              Edit
                            </button>
                            <button
                              className="secondary-button danger-button"
                              type="button"
                              onClick={() => void cancelTransfer(item)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="transfer-status">
                            Card repayment
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })
              ) : (
                <EmptyState
                  title="No transfers yet"
                  detail="Completed transfers and card repayments will appear here."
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
              <h2>
                {editingTransfer
                  ? 'Edit bank transfer'
                  : 'Transfer or repay card'}
              </h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => {
                  setTransferOpen(false);
                  setEditingTransfer(undefined);
                  setTransfer({});
                }}
              >
                ×
              </button>
            </div>
            {!editingTransfer && (
              <p>
                Card repayments reduce both the bank balance and the amount
                owed; they are not recorded as a second expense.
              </p>
            )}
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
                {editingTransfer
                  ? 'To savings account'
                  : 'To account or credit card'}
                <select
                  value={transfer.to || ''}
                  onChange={(e) =>
                    setTransfer({ ...transfer, to: e.target.value })
                  }
                  required
                >
                  <option value="">Select account</option>
                  {data?.accounts.map((a: any) => (
                    <option key={a.id} value={`account:${a.id}`}>
                      {a.nickname || a.bank} · {currency(a.currentBalance)}
                    </option>
                  ))}
                  {!editingTransfer &&
                    data?.paymentSources
                      .filter((source: Source) => source.type === 'CREDIT_CARD')
                      .map((source: Source) => (
                        <option key={source.id} value={`card:${source.id}`}>
                          Repay {source.name} · owed{' '}
                          {currency(source.currentBalance)}
                        </option>
                      ))}
                </select>
              </label>
              <label>
                Amount (INR, ₹)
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
                  required
                />
              </label>
              <button
                className="primary-button wide"
                type="submit"
                disabled={
                  !transfer.from ||
                  !transfer.to ||
                  transfer.to === `account:${transfer.from}`
                }
              >
                {editingTransfer ? 'Save changes' : 'Complete transfer'}
              </button>
            </form>
          </section>
        </div>
      )}
      {editingCash && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Edit {editingCash.name} cash balance</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setEditingCash(undefined)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={updateCashBalance}>
              <label>
                Current balance (INR, ₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cashBalance}
                  onChange={(e) => setCashBalance(e.target.value)}
                  required
                />
              </label>
              <button className="primary-button wide" type="submit">
                Save cash balance
              </button>
            </form>
          </section>
        </div>
      )}
      {open && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>
                {editingAccount
                  ? 'Edit savings account'
                  : editingInsurancePolicy
                    ? 'Edit insurance policy'
                    : editingOtherAsset
                      ? 'Edit other asset'
                      : 'Add asset'}
              </h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => {
                  setOpen(false);
                  setEditingAccount(undefined);
                  setEditingInsurancePolicy(undefined);
                  setEditingOtherAsset(undefined);
                }}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={submit}>
              <label>
                Asset type
                <select
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value);
                    setEditingAccount(undefined);
                    setEditingInsurancePolicy(undefined);
                    setEditingOtherAsset(undefined);
                    setForm(
                      e.target.value === 'otherAsset'
                        ? {
                            assetType: 'PPF',
                            valueAsOf: dateKey(new Date()),
                          }
                        : {},
                    );
                  }}
                  disabled={Boolean(
                    editingAccount ||
                    editingOtherAsset ||
                    editingInsurancePolicy,
                  )}
                >
                  <option value="account">Savings account</option>
                  <option value="deposit">Fixed deposit</option>
                  <option value="fund">Mutual fund</option>
                  <option value="otherAsset">
                    EPF, PPF, VPF, or custom asset
                  </option>
                  <option value="insurance">Insurance policy</option>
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
                    Current balance (INR, ₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.currentBalance || ''}
                      onChange={(e) =>
                        setForm({ ...form, currentBalance: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Minimum balance (INR, ₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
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
                    Principal (INR, ₹)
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
                    Maturity amount (INR, ₹)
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
              ) : kind === 'fund' ? (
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
                    Folio number
                    <input
                      value={form.folio || ''}
                      onChange={(e) =>
                        setForm({ ...form, folio: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    AMC (Optional)
                    <input
                      value={form.amc || ''}
                      onChange={(e) =>
                        setForm({ ...form, amc: e.target.value })
                      }
                    />
                  </label>
                  <FundSchemePicker
                    token={token}
                    initialQuery={form.name || ''}
                    currentScheme={
                      form.schemeCode && form.schemeName
                        ? {
                            schemeCode: Number(form.schemeCode),
                            schemeName: form.schemeName,
                          }
                        : null
                    }
                    onChange={(scheme) =>
                      setForm({
                        ...form,
                        schemeCode: scheme ? String(scheme.schemeCode) : '',
                        schemeName: scheme?.schemeName || '',
                      })
                    }
                  />
                  <label>
                    Total invested amount (INR, ₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.amount || ''}
                      onChange={(e) =>
                        setForm({ ...form, amount: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Units held
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      value={form.units || ''}
                      onChange={(e) =>
                        setForm({ ...form, units: e.target.value })
                      }
                    />
                    <small>
                      Used with the latest NAV to calculate current value.
                    </small>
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
              ) : kind === 'insurance' ? (
                <>
                  <label>
                    Policy name
                    <input
                      value={form.name || ''}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      maxLength={100}
                      required
                    />
                  </label>
                  <label>
                    Institution / organization
                    <input
                      value={form.institution || ''}
                      onChange={(e) =>
                        setForm({ ...form, institution: e.target.value })
                      }
                      maxLength={100}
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
                    Sum insured (INR, ₹)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={form.sumInsured || ''}
                      onChange={(e) =>
                        setForm({ ...form, sumInsured: e.target.value })
                      }
                      required
                    />
                    <small>
                      Coverage amount only; it is not counted in net assets
                      until a payout is received.
                    </small>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Provident fund or asset type
                    <select
                      value={form.assetType || 'PPF'}
                      onChange={(e) =>
                        setForm({ ...form, assetType: e.target.value })
                      }
                      required
                    >
                      <option value="EPF">EPF</option>
                      <option value="PPF">PPF</option>
                      <option value="VPF">VPF</option>
                      <option value="CUSTOM">Custom asset</option>
                    </select>
                  </label>
                  <label>
                    Asset name
                    <input
                      value={form.name || ''}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      placeholder={
                        form.assetType === 'CUSTOM'
                          ? 'e.g. National Savings Certificate'
                          : 'e.g. Employer EPF account'
                      }
                      maxLength={100}
                      required
                    />
                  </label>
                  <label>
                    Provider / institution (optional)
                    <input
                      value={form.provider || ''}
                      onChange={(e) =>
                        setForm({ ...form, provider: e.target.value })
                      }
                      maxLength={100}
                    />
                  </label>
                  <label>
                    Account reference (optional)
                    <input
                      value={form.accountReference || ''}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          accountReference: e.target.value,
                        })
                      }
                      maxLength={100}
                    />
                    <small>
                      Use a partial reference only; never enter a password, PIN,
                      or full identity number.
                    </small>
                  </label>
                  <label>
                    Total contributions / invested amount (INR, ₹, optional)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.investedAmount || ''}
                      onChange={(e) =>
                        setForm({ ...form, investedAmount: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Current value (INR, ₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.currentValue || ''}
                      onChange={(e) =>
                        setForm({ ...form, currentValue: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Value as of
                    <input
                      type="date"
                      value={form.valueAsOf || dateKey(new Date())}
                      onChange={(e) =>
                        setForm({ ...form, valueAsOf: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    Notes (optional)
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={form.notes || ''}
                      onChange={(e) =>
                        setForm({ ...form, notes: e.target.value })
                      }
                    />
                  </label>
                  <p className="muted">
                    Values are entered and updated manually. This asset is
                    included in Net assets using its current value.
                  </p>
                </>
              )}
              <button className="primary-button wide" type="submit">
                {editingAccount || editingOtherAsset || editingInsurancePolicy
                  ? 'Save changes'
                  : 'Save asset'}
              </button>
            </form>
          </section>
        </div>
      )}
      {editingFund && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Update mutual fund holding</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => {
                  setEditingFund(undefined);
                  setFundName('');
                  setFundFolio('');
                  setFundAmc('');
                  setFundStartedAt('');
                  setEditingFundScheme(null);
                }}
              >
                ×
              </button>
            </div>
            <p>
              {editingFund.name} · Folio {editingFund.folio || 'not set'}
            </p>
            <p>
              After each contribution, update the cumulative invested amount and
              total units held. Current value is calculated from units × cached
              NAV.
            </p>
            <form className="form-grid" onSubmit={updateFundHolding}>
              <label>
                Fund name
                <input
                  value={fundName}
                  onChange={(e) => setFundName(e.target.value)}
                  required
                />
              </label>
              <label>
                Folio number
                <input
                  value={fundFolio}
                  onChange={(e) => setFundFolio(e.target.value)}
                />
              </label>
              <label>
                AMC (Optional)
                <input
                  value={fundAmc}
                  onChange={(e) => setFundAmc(e.target.value)}
                />
              </label>
              <FundSchemePicker
                key={editingFund.id}
                token={token}
                initialQuery={editingFund.schemeName || editingFund.name}
                currentScheme={editingFundScheme}
                onChange={(scheme) => {
                  if (scheme?.schemeCode !== editingFundScheme?.schemeCode) {
                    setFundUnits('');
                  }
                  setEditingFundScheme(scheme);
                }}
              />
              <label>
                Total invested amount (INR, ₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={fundAmount}
                  onChange={(e) => setFundAmount(e.target.value)}
                  required
                />
              </label>
              <label>
                Total units held
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={fundUnits}
                  onChange={(e) => setFundUnits(e.target.value)}
                />
              </label>
              <label>
                Started at
                <input
                  type="date"
                  value={fundStartedAt}
                  onChange={(e) => setFundStartedAt(e.target.value)}
                  required
                />
              </label>
              <button className="primary-button wide" type="submit">
                Save holding
              </button>
            </form>
          </section>
        </div>
      )}
      {editingDeposit && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Edit fixed deposit</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setEditingDeposit(undefined)}
              >
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={updateDeposit}>
              <label>
                Bank
                <input
                  value={depositForm.bank || ''}
                  onChange={(e) =>
                    setDepositForm({ ...depositForm, bank: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Principal (INR, ₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={depositForm.principal || ''}
                  onChange={(e) =>
                    setDepositForm({
                      ...depositForm,
                      principal: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Interest rate (% p.a.)
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={depositForm.interestRate || ''}
                  onChange={(e) =>
                    setDepositForm({
                      ...depositForm,
                      interestRate: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Start date
                <input
                  type="date"
                  value={depositForm.startDate || ''}
                  onChange={(e) =>
                    setDepositForm({
                      ...depositForm,
                      startDate: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Maturity date
                <input
                  type="date"
                  value={depositForm.maturityDate || ''}
                  onChange={(e) =>
                    setDepositForm({
                      ...depositForm,
                      maturityDate: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <label>
                Maturity amount (INR, ₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={depositForm.maturityAmount || ''}
                  onChange={(e) =>
                    setDepositForm({
                      ...depositForm,
                      maturityAmount: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <button className="primary-button wide" type="submit">
                Save fixed deposit
              </button>
            </form>
          </section>
        </div>
      )}
      {closingDeposit && (
        <div className="modal-backdrop">
          <section className="modal">
            <div className="modal-header">
              <h2>Close fixed deposit</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setClosingDeposit(undefined)}
              >
                ×
              </button>
            </div>
            <p>
              Enter the actual payout and receiving account. The payout will be
              added to that account, and this FD will be removed from active
              assets.
            </p>
            <form className="form-grid" onSubmit={closeDeposit}>
              <label>
                Receiving savings account
                <select
                  value={closureForm.accountId}
                  onChange={(e) =>
                    setClosureForm({
                      ...closureForm,
                      accountId: e.target.value,
                    })
                  }
                  required
                >
                  <option value="">Select account</option>
                  {data.accounts.map((account: BankAccount) => (
                    <option key={account.id} value={account.id}>
                      {account.nickname || account.bank}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Actual payout credited (INR, ₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={closureForm.payoutAmount}
                  onChange={(e) =>
                    setClosureForm({
                      ...closureForm,
                      payoutAmount: e.target.value,
                    })
                  }
                  required
                />
              </label>
              <button
                className="primary-button wide"
                type="submit"
                disabled={!closureForm.accountId || !closureForm.payoutAmount}
              >
                Close FD and credit account
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
