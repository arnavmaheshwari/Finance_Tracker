import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { App, groupTransactionRows } from './App';

describe('App', () => {
  it('renders the application name', () => {
    const markup = renderToStaticMarkup(<App />);
    expect(markup).toContain('Finance Tracker');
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
