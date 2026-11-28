import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { App, formatInsightAmounts, groupTransactionRows } from './App';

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

  it('combines same-day transactions only when category, sub-category, and source match', () => {
    const grouped = groupTransactionRows([
      {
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
  });
});
