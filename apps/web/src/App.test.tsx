import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  App,
  dashboardLiquidBalanceBreakdown,
  dashboardDateRange,
  formatInsightAmounts,
  groupTransactionRows,
  matchesTransactionFilters,
  matchBankAccount,
  matchPaymentSource,
  mutualFundCurrentValue,
  reorderMyMoneyPanelOrder,
  sourceLabel,
  transactionSpendingTotals,
} from './App';

describe('App', () => {
  it('renders the application name', () => {
    const markup = renderToStaticMarkup(<App />);
    expect(markup).toContain('Finance Tracker');
  });

  it('formats AI insight amounts as Indian rupees', () => {
    expect(
      formatInsightAmounts(
        'Spent $1,250,000 and USD 8,000; balance ₹ 1,23,456.78; 2,500 dollars.',
      ),
    ).toBe(
      'Spent ₹12,50,000.00 and ₹8,000.00; balance ₹1,23,456.78; ₹2,500.00.',
    );
  });

  it('calculates mutual fund value from cached units and NAV', () => {
    expect(
      mutualFundCurrentValue({
        amount: '10000.00',
        units: '12.5',
        currentNav: '125.25',
      }),
    ).toBe(1565.625);
  });

  it('falls back to invested amount when cached NAV or units are missing', () => {
    expect(
      mutualFundCurrentValue({
        amount: '10000.00',
        units: null,
        currentNav: '125.25',
      }),
    ).toBe(10000);
    expect(
      mutualFundCurrentValue({
        amount: 5000,
        units: '10',
        currentNav: null,
      }),
    ).toBe(5000);
  });

  it('labels cash payment sources as cash in transaction source options', () => {
    expect(
      sourceLabel({
        id: 'everyday-cash',
        name: 'Everyday',
        type: 'CASH',
        currentBalance: 250,
      }),
    ).toContain('Everyday (Cash)');
  });

  it('reorders My Money panels without losing panels', () => {
    const order = ['savings', 'mutual-funds', 'transfer-history'];

    expect(reorderMyMoneyPanelOrder(order, 'mutual-funds', 'savings')).toEqual([
      'mutual-funds',
      'savings',
      'transfer-history',
    ]);
    expect(reorderMyMoneyPanelOrder(order, 'missing-panel', 'savings')).toBe(
      order,
    );
  });

  it('matches a named bank account and payment method from the AI description', () => {
    const accounts = [
      { id: 'axis', bank: 'Axis Bank', currentBalance: 0 },
      { id: 'icici', bank: 'ICICI Bank', currentBalance: 0 },
    ];
    const sources = [
      { id: 'upi', name: 'UPI', type: 'UPI' },
      { id: 'cash', name: 'Cash', type: 'CASH' },
    ];
    const description = 'Spent ₹10 via ICICI Bank, used UPI on 5th December';

    expect(matchBankAccount(description, accounts)?.id).toBe('icici');
    expect(matchPaymentSource(description, 'ICICI Bank', sources)?.id).toBe(
      'upi',
    );
  });

  it('breaks dashboard liquid balances into savings, cash, and Pluxee only', () => {
    expect(
      dashboardLiquidBalanceBreakdown({
        accounts: [{ currentBalance: '1200.50' }, { currentBalance: 300 }],
        paymentSources: [
          { id: 'cash', name: 'Cash', type: 'CASH', currentBalance: 500 },
          {
            id: 'pluxee',
            name: 'Pluxee',
            type: 'PREPAID_CARD',
            currentBalance: '800.25',
          },
          {
            id: 'card',
            name: 'Credit card',
            type: 'CREDIT_CARD',
            currentBalance: 200,
          },
          {
            id: 'wallet',
            name: 'Other wallet',
            type: 'WALLET',
            currentBalance: 100,
          },
        ],
      }),
    ).toEqual({ savings: 1500.5, cash: 500, pluxee: 800.25 });
  });

  it('resolves dashboard periods to complete calendar dates', () => {
    const shared = {
      month: '2026-12',
      week: '2026-W49',
      year: '2026',
      day: '2026-12-01',
      from: '2026-11-29',
      to: '2026-12-02',
    };

    expect(dashboardDateRange({ ...shared, period: 'MONTH' })).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(dashboardDateRange({ ...shared, period: 'WEEK' })).toEqual({
      from: '2026-11-30',
      to: '2026-12-06',
    });
    expect(dashboardDateRange({ ...shared, period: 'YEAR' })).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(dashboardDateRange({ ...shared, period: 'DAY' })).toEqual({
      from: '2026-12-01',
      to: '2026-12-01',
    });
    expect(dashboardDateRange({ ...shared, period: 'CUSTOM' })).toEqual({
      from: '2026-11-29',
      to: '2026-12-02',
    });
  });

  it('rejects invalid dashboard weeks and reversed custom ranges', () => {
    const shared = {
      month: '2026-12',
      week: '2025-W53',
      year: '2026',
      day: '2026-12-01',
      from: '2026-12-02',
      to: '2026-11-29',
    };
    expect(dashboardDateRange({ ...shared, period: 'WEEK' })).toBeNull();
    expect(dashboardDateRange({ ...shared, period: 'CUSTOM' })).toBeNull();
  });

  it('combines same-day transactions only when category, sub-category, and source match', () => {
    const grouped = groupTransactionRows([
      {
        id: 'transaction-1',
        amount: 10.1,
        date: '2026-11-07T00:00:00.000Z',
        category: 'WANTS',
        subCategory: 'Shoes',
        type: 'DEBIT',
        paymentSourceId: 'upi',
        paymentSource: { name: 'UPI' },
        account: { bank: 'ICICI Bank' },
      },
      {
        id: 'transaction-2',
        amount: 20.2,
        date: '2026-11-07T00:00:00.000Z',
        category: 'WANTS',
        subCategory: 'shoes',
        type: 'DEBIT',
        paymentSourceId: 'upi',
        paymentSource: { name: 'UPI' },
        account: { bank: 'Axis Bank' },
      },
      {
        amount: 5,
        date: '2026-11-07T00:00:00.000Z',
        category: 'WANTS',
        subCategory: 'Shoes',
        type: 'DEBIT',
        paymentSourceId: 'card',
        paymentSource: { name: 'Credit Card' },
      },
    ]);

    expect(grouped).toHaveLength(2);
    expect(grouped[0]).toMatchObject({
      amount: 30.3,
      count: 2,
      accounts: ['ICICI Bank', 'Axis Bank'],
    });
    expect(
      grouped[0].transactions.map((transaction) => transaction.id),
    ).toEqual(['transaction-1', 'transaction-2']);
  });

  it('matches date, description, category, source, type, account, and amount filters', () => {
    const transaction = {
      id: 'transaction-1',
      amount: 450,
      date: '2026-11-29T04:30:00.000Z',
      category: 'NEEDS',
      subCategory: 'Groceries',
      note: 'Weekend market',
      type: 'DEBIT',
      paymentSourceId: 'upi',
      paymentSource: { name: 'UPI' },
      account: { id: 'account-1', bank: 'ICICI Bank' },
    };

    expect(
      matchesTransactionFilters(transaction, {
        from: '2026-11-29',
        to: '2026-11-29',
        description: 'market',
        category: 'NEEDS',
        type: 'DEBIT',
        sourceName: 'UPI',
        accountId: 'account-1',
        minAmount: '400',
        maxAmount: '500',
      }),
    ).toBe(true);
    expect(
      matchesTransactionFilters(transaction, {
        from: '2026-11-30',
      }),
    ).toBe(false);
  });

  it('calculates spending totals from the filtered transaction rows', () => {
    const transactions = [
      {
        amount: 20,
        category: 'WANTS',
        type: 'DEBIT',
        subCategory: 'Selected item',
        date: '2026-11-29',
      },
      {
        amount: 7.5,
        category: 'NEEDS',
        type: 'DEBIT',
        subCategory: 'Selected bill',
        date: '2026-11-29',
      },
      {
        amount: 12,
        category: 'INVESTMENTS',
        type: 'DEBIT',
        subCategory: 'Selected SIP',
        date: '2026-11-29',
      },
      {
        amount: 100,
        category: 'WANTS',
        type: 'DEBIT',
        subCategory: 'Different item',
        date: '2026-11-29',
      },
      {
        amount: 500,
        category: 'INCOME',
        type: 'CREDIT',
        subCategory: 'Selected salary',
        date: '2026-11-29',
      },
    ];
    const visibleTransactions = transactions.filter((transaction) =>
      matchesTransactionFilters(transaction, { description: 'selected' }),
    );

    expect(transactionSpendingTotals(visibleTransactions)).toEqual({
      categoryTotals: { WANTS: 20, NEEDS: 7.5, INVESTMENTS: 12 },
      total: 39.5,
    });
  });
});
