// Client API helper holding optional Bearer token in JS memory (never localStorage)
let memoryToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryToken = token;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'fetch');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/calendar')) {
    if (!response.ok) {
      throw new ApiError(response.status, 'Calendar export failed.');
    }
    return (await response.blob()) as unknown as T;
  }

  const data = (await response.json().catch(() => ({}))) as {error?: string} & T;
  if (!response.ok) {
    throw new ApiError(response.status, data.error || `Request failed (${response.status})`);
  }
  return data;
}
