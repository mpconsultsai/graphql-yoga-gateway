/**
 * Service wrapper for Petstore API using Hey API generated clients
 * This provides a compatible interface with the old static method API
 */

import {
  findPetsByStatus as findPetsByStatusFn,
  getPetById as getPetByIdFn,
  addPet as addPetFn,
  updatePet as updatePetFn,
  deletePet as deletePetFn,
  type Pet,
} from './generated/petstore';
import type { Client } from './generated/petstore/client';

/**
 * PetService wrapper that matches the old API interface
 */
export class PetService {
  constructor(private client: Client) {}

  async findPetsByStatus(status: 'available' | 'pending' | 'sold'): Promise<Pet[]> {
    const result = await findPetsByStatusFn({
      client: this.client,
      query: { status },
      throwOnError: true,
    });
    return result.data as Pet[];
  }

  async getPetById(id: number): Promise<Pet | null> {
    try {
      const result = await getPetByIdFn({
        client: this.client,
        path: { petId: id },
        throwOnError: true,
      });
      return result.data as Pet;
    } catch (error: any) {
      // Handle 404 as null (not found)
      if (error?.response?.status === 404) {
        return null;
      }
      throw error;
    }
  }

  async addPet(pet: Omit<Pet, 'id'>): Promise<Pet> {
    const result = await addPetFn({
      client: this.client,
      body: pet,
      throwOnError: true,
    });
    return result.data as Pet;
  }

  async updatePet(pet: Pet): Promise<Pet> {
    const result = await updatePetFn({
      client: this.client,
      body: pet,
      throwOnError: true,
    });
    return result.data as Pet;
  }

  async deletePet(id: number): Promise<void> {
    await deletePetFn({
      client: this.client,
      path: { petId: id },
      throwOnError: true,
    });
  }
}

