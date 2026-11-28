import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

@Injectable()
export class PasswordService {
  private readonly saltRounds = 12;

  validatePolicy(password: string) {
    return (
      password.length >= 12 &&
      /[a-z]/.test(password) &&
      /[A-Z]/.test(password) &&
      /\d/.test(password)
    );
  }

  hash(password: string) {
    return bcrypt.hash(password, this.saltRounds);
  }

  verify(password: string, hash: string) {
    return bcrypt.compare(password, hash);
  }
}
