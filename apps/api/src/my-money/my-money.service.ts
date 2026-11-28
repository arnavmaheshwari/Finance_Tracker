import { BadRequestException, Injectable } from '@nestjs/common';
import { MyMoneyRepository } from './my-money.repository';

@Injectable()
export class MyMoneyService {
  constructor(private readonly repository: MyMoneyRepository) {}

  async overview(userId: string) {
    const [funds, deposits, accounts] = await Promise.all([
      this.repository.funds(userId),
      this.repository.deposits(userId),
      this.repository.accounts(userId),
    ]);
    const fundTotal = funds.reduce((sum, fund) => sum + Number(fund.amount), 0);
    const depositTotal = deposits
      .filter((deposit) => !deposit.closed)
      .reduce((sum, deposit) => sum + Number(deposit.principal), 0);
    const savingsTotal = accounts.reduce(
      (sum, account) => sum + Number(account.currentBalance),
      0,
    );
    const lowBalanceAlerts = accounts
      .filter(
        (account) =>
          Number(account.currentBalance) < Number(account.minimumBalance),
      )
      .map((account) => ({
        accountId: account.id,
        bank: account.bank,
        nickname: account.nickname,
        balance: Number(account.currentBalance),
        minimumBalance: Number(account.minimumBalance),
      }));

    return {
      totals: {
        mutualFunds: fundTotal,
        fixedDeposits: depositTotal,
        savings: savingsTotal,
        allAssets: fundTotal + depositTotal + savingsTotal,
      },
      funds,
      deposits,
      accounts,
      lowBalanceAlerts,
    };
  }

  async createFund(userId: string, input: Record<string, unknown>) {
    return this.repository.createFund(userId, {
      name: String(input.name || '').trim(),
      folio: input.folio ? String(input.folio) : null,
      amc: input.amc ? String(input.amc) : null,
      amount: Number(input.amount),
      startedAt: new Date(String(input.startedAt)),
      sipEnabled: Boolean(input.sipEnabled),
      sipAmount: input.sipAmount ? Number(input.sipAmount) : null,
      sipDate: input.sipDate ? Number(input.sipDate) : null,
    });
  }

  async createDeposit(userId: string, input: Record<string, unknown>) {
    return this.repository.createDeposit(userId, {
      bank: String(input.bank || '').trim(),
      principal: Number(input.principal),
      interestRate: Number(input.interestRate),
      startDate: new Date(String(input.startDate)),
      maturityDate: new Date(String(input.maturityDate)),
      maturityAmount: Number(input.maturityAmount),
    });
  }

  async createAccount(userId: string, input: Record<string, unknown>) {
    return this.repository.createAccount(userId, {
      bank: String(input.bank || '').trim(),
      nickname: input.nickname ? String(input.nickname) : null,
      currentBalance: Number(input.currentBalance),
      minimumBalance: Number(input.minimumBalance),
    });
  }

  async transfer(
    userId: string,
    input: {
      fromAccountId: string;
      toAccountId: string;
      amount: number;
      description?: string;
    },
  ) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException(
        'Transfer amount must be greater than zero',
      );
    }
    try {
      return await this.repository.transfer(userId, input);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Transfer failed',
      );
    }
  }
}
