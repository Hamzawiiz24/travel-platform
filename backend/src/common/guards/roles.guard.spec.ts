import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../enums/role.enum';
import { RolesGuard } from './roles.guard';

function contextWithUser(user: any): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function guardRequiring(roles: Role[] | undefined) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(roles) } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows any logged-in user when no roles are required', () => {
    expect(guardRequiring(undefined).canActivate(contextWithUser({ role: Role.USER }))).toBe(true);
  });

  it('allows an admin on an admin-only route', () => {
    expect(guardRequiring([Role.ADMIN]).canActivate(contextWithUser({ role: Role.ADMIN }))).toBe(true);
  });

  it('blocks a normal user on an admin-only route (403)', () => {
    expect(() => guardRequiring([Role.ADMIN]).canActivate(contextWithUser({ role: Role.USER }))).toThrow(
      ForbiddenException,
    );
  });

  it('blocks a hotel moderator on an airline-moderator route (403)', () => {
    const guard = guardRequiring([Role.AIRLINE_MODERATOR]);
    expect(() => guard.canActivate(contextWithUser({ role: Role.HOTEL_MODERATOR }))).toThrow(ForbiddenException);
  });
});
