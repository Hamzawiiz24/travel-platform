import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AccountStatus } from '../enums/role.enum';
import { JwtAuthGuard } from './jwt-auth.guard';

function contextWithRequest(request: any): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

function activeUser(overrides: Record<string, any> = {}) {
  return {
    _id: 'user1',
    status: AccountStatus.ACTIVE,
    refreshTokenHash: 'stored-hash',
    lastActivityAt: new Date(),
    mustChangePassword: false,
    ...overrides,
  };
}

function loggedInRequest(url = '/api/notifications'): any {
  return { cookies: { access_token: 'good-token' }, originalUrl: url };
}

describe('JwtAuthGuard', () => {
  const jwtService = { verifyAsync: jest.fn() };
  const userModel = { findById: jest.fn(), updateOne: jest.fn() };
  const guard = new JwtAuthGuard(jwtService as any, userModel as any);

  beforeEach(() => {
    jest.resetAllMocks();
    jwtService.verifyAsync.mockResolvedValue({ sub: 'user1', role: 'user' });
  });

  it('rejects a request without the access_token cookie (401)', async () => {
    await expect(guard.canActivate(contextWithRequest({ cookies: {} }))).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an invalid or expired token (401)', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    await expect(guard.canActivate(contextWithRequest(loggedInRequest()))).rejects.toThrow(UnauthorizedException);
  });

  it('ACC-16: rejects a suspended user immediately, even with a valid token (403)', async () => {
    userModel.findById.mockResolvedValue(activeUser({ status: AccountStatus.SUSPENDED }));
    await expect(guard.canActivate(contextWithRequest(loggedInRequest()))).rejects.toThrow(ForbiddenException);
  });

  it('ACC-06: rejects a user who logged out (refresh token revoked on the server)', async () => {
    userModel.findById.mockResolvedValue(activeUser({ refreshTokenHash: null }));
    await expect(guard.canActivate(contextWithRequest(loggedInRequest()))).rejects.toThrow(UnauthorizedException);
  });

  it('ACC-06: ends the session after 30 minutes without activity', async () => {
    userModel.findById.mockResolvedValue(activeUser({ lastActivityAt: new Date(Date.now() - 31 * 60000) }));
    await expect(guard.canActivate(contextWithRequest(loggedInRequest()))).rejects.toThrow(UnauthorizedException);
    expect(userModel.updateOne).toHaveBeenCalledWith(
      { _id: 'user1' },
      { refreshTokenHash: null, refreshTokenExpiresAt: null },
    );
  });

  it('ACC-07a: blocks other routes while the password is temporary', async () => {
    userModel.findById.mockResolvedValue(activeUser({ mustChangePassword: true }));
    await expect(guard.canActivate(contextWithRequest(loggedInRequest('/api/notifications')))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('ACC-07a: still allows change-password while the password is temporary', async () => {
    userModel.findById.mockResolvedValue(activeUser({ mustChangePassword: true }));
    await expect(guard.canActivate(contextWithRequest(loggedInRequest('/api/auth/change-password')))).resolves.toBe(true);
  });

  it('attaches the active user to the request', async () => {
    const user = activeUser();
    userModel.findById.mockResolvedValue(user);
    const request = loggedInRequest();
    await expect(guard.canActivate(contextWithRequest(request))).resolves.toBe(true);
    expect(request.user).toBe(user);
  });
});
