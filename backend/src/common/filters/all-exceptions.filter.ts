import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

// Makes EVERY error look the same: { statusCode, message, error, path, timestamp }
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response: any = ctx.getResponse();
    const request: any = ctx.getRequest();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      // Normal Nest errors (BadRequest, NotFound, Forbidden, Conflict, validation...)
      status = exception.getStatus();
      const body: any = exception.getResponse();
      message = typeof body === 'string' ? body : (body.message ?? exception.message);
    } else if (exception?.code === 11000) {
      // MongoDB duplicate key (unique index)
      status = HttpStatus.CONFLICT;
      message = `Already exists: ${Object.keys(exception.keyValue ?? {}).join(', ')}`;
    } else if (exception?.name === 'CastError') {
      // Invalid ObjectId like /api/posts/123
      status = HttpStatus.BAD_REQUEST;
      message = `Invalid ${exception.path}: ${exception.value}`;
    } else if (exception?.name === 'ValidationError') {
      // Mongoose schema validation
      status = HttpStatus.BAD_REQUEST;
      message = Object.values(exception.errors).map((e: any) => e.message);
    } else {
      this.logger.error(exception);
    }

    response.status(status).json({
      statusCode: status,
      message,
      error: HttpStatus[status],
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
