import { commonResolvers } from './common';
import type { Resolver } from '../generated/graphql';

function callResolver<TResult>(
  resolver: Resolver<TResult, any, any, any> | undefined,
  parent: any,
  args: any,
  context: any,
  info: any
): TResult | Promise<TResult> | undefined {
  if (!resolver) return undefined;
  if (typeof resolver === 'function') {
    return resolver(parent, args, context, info);
  }
  return resolver.resolve(parent, args, context, info);
}

describe('common resolvers', () => {
  it('health returns ok and timestamp', () => {
    const result = callResolver(commonResolvers.Query?.health, {}, {}, {} as any, {} as any) as any;
    expect(result).toBeDefined();
    expect(result.status).toBe('ok');
    expect(result.timestamp).toBeDefined();
  });
});

