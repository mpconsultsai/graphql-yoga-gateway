/**
 * Service wrapper for Store API using Hey API generated clients
 * This provides a compatible interface with the old static method API
 */

import {
  getInventory as getInventoryFn,
  placeOrder as placeOrderFn,
  getOrderById as getOrderByIdFn,
  deleteOrder as deleteOrderFn,
  type Order,
} from './generated/petstore';
import type { Client } from './generated/petstore/client';

/**
 * StoreService wrapper that matches the old API interface
 */
export class StoreService {
  constructor(private client: Client) {}

  async getInventory(): Promise<Record<string, number>> {
    const result = await getInventoryFn({
      client: this.client,
      throwOnError: true,
    });
    return result.data as Record<string, number>;
  }

  async placeOrder(order: Omit<Order, 'id'>): Promise<Order> {
    const result = await placeOrderFn({
      client: this.client,
      body: order,
      throwOnError: true,
    });
    return result.data as Order;
  }

  async getOrderById(id: number): Promise<Order | null> {
    try {
      const result = await getOrderByIdFn({
        client: this.client,
        path: { orderId: id },
        throwOnError: true,
      });
      return result.data as Order;
    } catch (error: any) {
      // Handle 404 as null (not found)
      if (error?.response?.status === 404) {
        return null;
      }
      throw error;
    }
  }

  async deleteOrder(id: number): Promise<void> {
    await deleteOrderFn({
      client: this.client,
      path: { orderId: id },
      throwOnError: true,
    });
  }
}

