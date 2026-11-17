import { createParamDecorator, ExecutionContext } from '@nestjs/common';

// Usage: myMethod(@CurrentUser() user: UserDocument)
// Returns the user the guard attached to the request (or null if not logged in)
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user ?? null;
  },
);
