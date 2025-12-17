import { type Plugin } from 'graphql-yoga';
import { GraphQLError } from 'graphql';
import { GraphQLContext } from '../types';
import { ErrorCode } from '../resolvers/error-utils';

export const errorLoggingPlugin: Plugin<GraphQLContext> = {
  onExecute() {
    return {
      onExecuteDone(payload) {
        const result: any = payload.result;
        if (!result || !('errors' in result) || !Array.isArray(result.errors)) {
          return;
        }

        const isProduction = process.env.NODE_ENV === 'production';
        const context = payload.args.contextValue as GraphQLContext;
        const requestId = context?.requestId || crypto.randomUUID();
        const correlationId = context?.correlationId || requestId;

        // Format errors to include our standard structure
        result.errors = result.errors.map((error: any) => {
          // If error already has our extensions structure, keep it
          if (error.extensions?.code && error.extensions?.requestId) {
            return error;
          }

          // Format GraphQL validation/execution errors
          const isValidationError =
            error.message.includes('Cannot return null') ||
            error.message.includes('non-nullable') ||
            error.message.includes('must not be null') ||
            error.message.includes('Expected') ||
            error.message.includes('Invalid');

          return new GraphQLError(
            isProduction && !error.extensions?.code
              ? 'Validation error'
              : error.message,
            {
              originalError: error.originalError || error,
              extensions: {
                code: error.extensions?.code || (isValidationError ? ErrorCode.BAD_USER_INPUT : ErrorCode.INTERNAL_SERVER_ERROR),
                requestId,
                correlationId,
                ...(error.extensions || {}),
                ...(process.env.NODE_ENV !== 'production' && error.originalError instanceof Error
                  ? { stack: error.originalError.stack }
                  : {}),
              },
            }
          );
        });

        // Log errors
        for (const err of result.errors) {
          const ext = err.extensions ?? {};
          const original = (err as any).originalError as Error | undefined;
          console.error(
            JSON.stringify({
              level: 'error',
              message: 'GraphQL error',
              code: ext.code,
              statusCode: ext.statusCode,
              apiCode: ext.apiCode,
              apiMessage: ext.apiMessage,
              requestId: ext.requestId,
              correlationId: ext.correlationId,
              err: original
                ? {
                    name: original.name,
                    message: original.message,
                    stack: original.stack,
                  }
                : undefined,
              timestamp: new Date().toISOString(),
            })
          );
        }
      },
    };
  },
};