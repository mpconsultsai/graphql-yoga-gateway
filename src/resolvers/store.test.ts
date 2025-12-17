import { storeResolvers } from './store';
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

describe('store resolvers', () => {
  const baseContext = {
    requestId: 'req-1',
    correlationId: 'corr-1',
  };

  it('inventory maps object to array', async () => {
    const ctx = {
      ...baseContext,
      services: {
        storeService: {
          getInventory: vi.fn().mockResolvedValue({ available: 2, pending: 1 }),
        },
      },
    };

    const result = (await callResolver(
      storeResolvers.Query?.inventory,
      {},
      {},
      ctx as any,
      {} as any
    )) as any[];

    expect(result).toEqual([
      { status: 'available', count: 2 },
      { status: 'pending', count: 1 },
    ]);
  });

  it('order returns null on 404', async () => {
    const ctx = {
      ...baseContext,
      services: {
        storeService: {
          getOrderById: vi.fn().mockRejectedValue({ statusCode: 404 }),
        },
      },
    };

    const result = await callResolver(
      storeResolvers.Query?.order,
      {},
      { id: '99' },
      ctx as any,
      {} as any
    );

    expect(result).toBeNull();
  });
});

