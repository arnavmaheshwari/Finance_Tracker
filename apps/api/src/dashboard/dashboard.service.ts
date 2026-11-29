import { Injectable } from '@nestjs/common';
import { DashboardRepository } from './dashboard.repository';

export const dashboardDateKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

@Injectable()
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  async getDashboard(
    userId: string,
    input: { range?: string; from?: string; to?: string },
  ) {
    const { from, to } = this.resolveRange(input);
    const transactions = await this.repository.findTransactions(
      userId,
      from,
      to,
    );
    const byCategory = new Map<string, number>();
    const bySource = new Map<string, number>();
    const byDay = new Map<string, number>();

    for (const transaction of transactions) {
      const amount = Number(transaction.amount);
      byCategory.set(
        transaction.category,
        (byCategory.get(transaction.category) || 0) + amount,
      );
      const source = transaction.paymentSource.name;
      bySource.set(source, (bySource.get(source) || 0) + amount);
      const day = dashboardDateKey(transaction.date);
      byDay.set(day, (byDay.get(day) || 0) + amount);
    }

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      totals: {
        spend: transactions.reduce(
          (total, transaction) => total + Number(transaction.amount),
          0,
        ),
        transactionCount: transactions.length,
      },
      categoryBreakdown: [...byCategory].map(([name, value]) => ({
        name,
        value,
      })),
      sourceBreakdown: [...bySource].map(([name, value]) => ({ name, value })),
      spendTrend: [...byDay].map(([date, value]) => ({ date, value })),
      heatmap: [...byDay].map(([date, value]) => ({ date, value })),
    };
  }

  private resolveRange(input: { range?: string; from?: string; to?: string }) {
    const now = new Date();
    if (input.range === 'CUSTOM' && input.from && input.to) {
      return { from: new Date(input.from), to: new Date(input.to) };
    }
    const start = new Date(now);
    switch (input.range) {
      case 'DAILY':
        start.setHours(0, 0, 0, 0);
        break;
      case 'WEEKLY':
        start.setDate(start.getDate() - 7);
        break;
      case 'QUARTERLY':
        start.setMonth(start.getMonth() - 3);
        break;
      case 'BI_ANNUAL':
        start.setMonth(start.getMonth() - 6);
        break;
      case 'ANNUAL':
        start.setFullYear(start.getFullYear() - 1);
        break;
      case 'MONTHLY':
      default:
        start.setMonth(start.getMonth() - 1);
        break;
    }
    return { from: start, to: now };
  }
}
