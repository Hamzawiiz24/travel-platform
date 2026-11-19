import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AccountStatus, Role } from '../common/enums/role.enum';
import { MAX_FAILED_LOGINS } from './auth.constants';
import { AuthService } from './auth.service';

function fakeUser(overrides: Record<string, any> = {}) {
  return {
    _id: { toString: () => 'user1' },
    email: 'sara@example.com',
    passwordHash: bcrypt.hashSync('travel123', 4),
    role: Role.USER,
    status: AccountStatus.ACTIVE,
    failedLoginAttempts: 0,
    lockUntil: null as Date | null,
    mustChangePassword: false,
    refreshTokenHash: null as string | null,
    refreshTokenExpiresAt: null as Date | null,
    lastActivityAt: null as Date | null,
    save: jest.fn(),
    ...overrides,
  };
}

describe('AuthService', () => {
  const userModel = { exists: jest.fn(), create: jest.fn(), findOne: jest.fn() };
  const jwtService = { signAsync: jest.fn() };
  const service = new AuthService(userModel as any, jwtService as any);

  beforeEach(() => {
    jest.resetAllMocks();
    jwtService.signAsync.mockResolvedValue('signed-access-token');
  });

  it('ACC-01: rejects registration with an email that already exists (409)', async () => {
    userModel.exists.mockResolvedValue({ _id: 'existing' });
    await expect(
      service.register({ email: 'sara@example.com', name: 'Sara', password: 'travel123', acceptTerms: true }),
    ).rejects.toThrow(ConflictException);
  });

  it('ACC-01 / GEN-13: registers as role "user", saves consent and never stores the plain password', async () => {
    userModel.exists.mockResolvedValue(null);
    userModel.create.mockImplementation(async (data: any) => data);
    const created: any = await service.register({
      email: ' Sara@Example.com ',
      name: 'Sara',
      password: 'travel123',
      acceptTerms: true,
    });
    expect(created.role).toBe(Role.USER);
    expect(created.email).toBe('sara@example.com');
    expect(created.termsAcceptedAt).toBeInstanceOf(Date);
    expect(created.passwordHash).not.toBe('travel123');
    expect(await bcrypt.compare('travel123', created.passwordHash)).toBe(true);
  });

  it('ACC-04: gives the same generic error for an unknown email', async () => {
    userModel.findOne.mockResolvedValue(null);
    await expect(service.login({ email: 'nobody@example.com', password: 'travel123' })).rejects.toThrow(
      'Invalid email or password',
    );
  });

  it('ACC-05: locks the account after 5 failed logins', async () => {
    const user = fakeUser({ failedLoginAttempts: MAX_FAILED_LOGINS - 1 });
    userModel.findOne.mockResolvedValue(user);
    await expect(service.login({ email: 'sara@example.com', password: 'wrong1234' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(user.lockUntil).toBeInstanceOf(Date);
    expect(user.lockUntil!.getTime()).toBeGreaterThan(Date.now());
  });

  it('ACC-05: refuses login while locked, even with the right password', async () => {
    userModel.findOne.mockResolvedValue(fakeUser({ lockUntil: new Date(Date.now() + 60000) }));
    await expect(service.login({ email: 'sara@example.com', password: 'travel123' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('ACC-04: refuses login for a suspended account', async () => {
    userModel.findOne.mockResolvedValue(fakeUser({ status: AccountStatus.SUSPENDED }));
    await expect(service.login({ email: 'sara@example.com', password: 'travel123' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('ACC-06: login issues an access token + refresh token and stores only the refresh token hash', async () => {
    const user = fakeUser({ failedLoginAttempts: 2 });
    userModel.findOne.mockResolvedValue(user);
    const result = await service.login({ email: 'sara@example.com', password: 'travel123' });
    expect(result.accessToken).toBe('signed-access-token');
    expect(typeof result.refreshToken).toBe('string');
    expect(user.refreshTokenHash).toBeTruthy();
    expect(user.refreshTokenHash).not.toBe(result.refreshToken);
    expect(user.failedLoginAttempts).toBe(0);
  });

  it('ACC-06: refresh fails for an unknown refresh token', async () => {
    userModel.findOne.mockResolvedValue(null);
    await expect(service.refresh('not-a-real-token')).rejects.toThrow(UnauthorizedException);
  });

  it('ACC-06: refresh fails after 30 minutes of inactivity and revokes the session', async () => {
    const user = fakeUser({
      refreshTokenHash: 'stored-hash',
      refreshTokenExpiresAt: new Date(Date.now() + 86400000),
      lastActivityAt: new Date(Date.now() - 31 * 60000),
    });
    userModel.findOne.mockResolvedValue(user);
    await expect(service.refresh('some-token')).rejects.toThrow(UnauthorizedException);
    expect(user.refreshTokenHash).toBeNull();
  });

  it('ACC-07a: changing the password clears the temporary-password flag', async () => {
    const user = fakeUser({ mustChangePassword: true });
    await service.changePassword(user as any, { currentPassword: 'travel123', newPassword: 'newpass456' });
    expect(user.mustChangePassword).toBe(false);
    expect(await bcrypt.compare('newpass456', user.passwordHash)).toBe(true);
  });
});
