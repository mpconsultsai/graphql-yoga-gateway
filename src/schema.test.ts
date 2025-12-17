import { createYoga } from 'graphql-yoga';
import { schema } from './schema';
import type { GraphQLContext } from './types';

const mockPetService = {
  findPetsByStatus: vi.fn().mockResolvedValue([
    { id: 1, name: 'Fido', category: { id: 2, name: 'Dog' }, photoUrls: ['a'], tags: [{ id: 3, name: 'tag' }], status: 'available' },
  ]),
  getPetById: vi.fn().mockResolvedValue({ id: 10, name: 'Buddy', status: 'pending' }),
  addPet: vi.fn().mockResolvedValue({ id: 20, name: 'New Pet', status: 'available' }),
};

const mockStoreService = {
  getInventory: vi.fn().mockResolvedValue({ available: 2, pending: 1 }),
  getOrderById: vi.fn().mockResolvedValue({ id: 99, petId: 10, status: 'placed' }),
};

const yoga = createYoga<GraphQLContext>({
  schema,
  context: () =>
    ({
      request: new Request('http://localhost'),
      requestId: 'req-1',
      correlationId: 'corr-1',
      services: {
        petService: mockPetService as any,
        storeService: mockStoreService as any,
      },
    } satisfies GraphQLContext),
});

async function executeGraphQL(query: string) {
  const response = await yoga.fetch('http://localhost/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });

  return response.json();
}

describe('GraphQL Schema', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Query', () => {
    it('should return health status', async () => {
      const query = `
        query {
          health {
            status
            timestamp
          }
        }
      `;

      const result = await executeGraphQL(query);
      expect(result.errors).toBeUndefined();
      expect(result.data?.health).toBeDefined();
      expect(result.data?.health.status).toBe('ok');
      expect(result.data?.health.timestamp).toBeDefined();
    });

    it('should return pets by status', async () => {
      const query = `
        query {
          findPetsByStatus(status: available) {
            id
            name
            status
          }
        }
      `;

      const result = await executeGraphQL(query);
      expect(result.errors).toBeUndefined();
      expect(result.data?.findPetsByStatus).toHaveLength(1);
      expect(result.data?.findPetsByStatus[0].name).toBe('Fido');
    });

    it('should return a pet by id', async () => {
      const query = `
        query {
          pet(id: "10") {
            id
            name
            status
          }
        }
      `;

      const result = await executeGraphQL(query);
      expect(result.errors).toBeUndefined();
      expect(result.data?.pet.name).toBe('Buddy');
    });

    it('should map inventory object to array', async () => {
      const query = `
        query {
          inventory {
            status
            count
          }
        }
      `;

      const result = await executeGraphQL(query);
      expect(result.errors).toBeUndefined();
      expect(result.data?.inventory).toEqual([
        { status: 'available', count: 2 },
        { status: 'pending', count: 1 },
      ]);
    });
  });

  describe('Mutation', () => {
    it('should add a pet', async () => {
      const mutation = `
        mutation {
          addPet(input: {
            name: "New Pet"
            photoUrls: ["a"]
            tags: [{ name: "tag" }]
            status: available
          }) {
            id
            name
            status
          }
        }
      `;

      const result = await executeGraphQL(mutation);
      expect(result.errors).toBeUndefined();
      expect(result.data?.addPet.name).toBe('New Pet');
      expect(mockPetService.addPet).toHaveBeenCalled();
    });
  });
});

