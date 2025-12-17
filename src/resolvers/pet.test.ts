import { petResolvers } from './pet';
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

describe('pet resolvers', () => {
  const baseContext = {
    requestId: 'req-1',
    correlationId: 'corr-1',
  };

  it('findPetsByStatus maps pets and filters missing names', async () => {
    const ctx = {
      ...baseContext,
      services: {
        petService: {
          findPetsByStatus: vi.fn().mockResolvedValue([
            { id: 1, name: 'Fido', category: { id: 2, name: 'Dog' }, photoUrls: ['a'], tags: [{ id: 3, name: 'tag' }], status: 'available' },
            { id: 2, name: null },
          ]),
        },
      },
    };

    const result = (await callResolver(
      petResolvers.Query?.findPetsByStatus,
      {},
      { status: 'available' },
      ctx as any,
      {} as any
    )) as any[];

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: '1',
      name: 'Fido',
      category: { id: '2', name: 'Dog' },
      photoUrls: ['a'],
      tags: [{ id: '3', name: 'tag' }],
      status: 'available',
    });
  });

  it('pet returns null on 404', async () => {
    const ctx = {
      ...baseContext,
      services: {
        petService: {
          getPetById: vi.fn().mockRejectedValue({ statusCode: 404 }),
        },
      },
    };

    const result = await callResolver(
      petResolvers.Query?.pet,
      {},
      { id: '123' },
      ctx as any,
      {} as any
    );

    expect(result).toBeNull();
  });
});

