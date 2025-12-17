/**
 * HTTP Client for REST API microservices
 * Provides a typed, consistent interface for making API calls
 */

export interface ApiClientConfig {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
  getTracingHeaders?: () => { 'x-request-id'?: string; 'x-correlation-id'?: string };
}

export interface ApiError extends Error {
  statusCode?: number;
  response?: unknown;
  apiCode?: string;
  apiMessage?: string;
}

// Capture original fetch at module load time, before any overrides
const originalFetch = globalThis.fetch;

export class ApiClient {
  private readonly baseURL: string;
  private readonly timeout: number;
  private readonly defaultHeaders: Record<string, string>;
  private readonly getTracingHeaders?: () => { 'x-request-id'?: string; 'x-correlation-id'?: string };

  constructor(config: ApiClientConfig) {
    this.baseURL = config.baseURL.replace(/\/$/, '');
    this.timeout = config.timeout ?? 10000;
    this.getTracingHeaders = config.getTracingHeaders;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      ...config.headers,
    };
  }

  async get<T>(path: string, options?: RequestInit): Promise<T> {
    return this.request<T>('GET', path, undefined, options);
  }

  async post<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
    return this.request<T>('POST', path, body, options);
  }

  async put<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
    return this.request<T>('PUT', path, body, options);
  }

  async patch<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
    return this.request<T>('PATCH', path, body, options);
  }

  async delete<T>(path: string, options?: RequestInit): Promise<T> {
    return this.request<T>('DELETE', path, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestInit
  ): Promise<T> {
    const url = `${this.baseURL}${path.startsWith('/') ? path : `/${path}`}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await originalFetch(url, {
        method,
        headers: {
          ...this.defaultHeaders,
          ...this.getTracingHeaders?.(),
          ...options?.headers,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        ...options,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw await this.createError(response);
      }

      return await this.parseResponse<T>(response);
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && 'statusCode' in error) {
        throw error; // Already an ApiError
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw this.createTimeoutError();
      }
      throw error instanceof Error ? error : new Error('Unknown error occurred during API request');
    }
  }

  private async createError(response: Response): Promise<ApiError> {
    const errorData = await this.parseErrorResponse(response);
    const error: ApiError = new Error(
      `API request failed: ${response.status} ${response.statusText}`
    ) as ApiError;
    
    error.statusCode = response.status;
    error.response = errorData;
    
    if (errorData) {
      const { code, message } = this.extractErrorFields(errorData);
      if (code) error.apiCode = code;
      if (message) error.apiMessage = message;
    }
    
    return error;
  }

  private extractErrorFields(data: unknown): { code?: string; message?: string } {
    if (typeof data === 'string') {
      return { message: data };
    }
    
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {};
    }

    const obj = data as Record<string, unknown>;
    const nested = obj.error as Record<string, unknown> | undefined;

    return {
      code: this.getString(obj.code) || 
            this.getString(obj.errorCode) || 
            this.getString(nested?.code) || 
            this.getString(nested?.errorCode),
      message: this.getString(obj.message) || 
               this.getString(obj.errorMessage) || 
               this.getString(obj.detail) ||
               this.getString(nested?.message) || 
               this.getString(nested?.errorMessage),
    };
  }

  private getString(value: unknown): string | undefined {
    return typeof value === 'string' ? value : undefined;
  }

  private createTimeoutError(): ApiError {
    const error: ApiError = new Error(`Request timeout after ${this.timeout}ms`) as ApiError;
    error.statusCode = 408;
    return error;
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      return (await response.json()) as T;
    }
    return {} as T;
  }

  private async parseErrorResponse(response: Response): Promise<unknown> {
    try {
      const contentType = response.headers.get('content-type');
      return contentType?.includes('application/json') 
        ? await response.json() 
        : await response.text();
    } catch {
      return null;
    }
  }
}

