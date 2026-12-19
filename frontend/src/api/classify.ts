export type IssueType = 'bug' | 'task' | 'feature' | 'unknown';

export interface ClassifyPayload {
  title: string;
  body: string;
}

export interface ClassifyResult {
  title: string;
  type: IssueType;
  confidence: number;
  classifiedAt: string;
}

interface ClassifyErrorResponse {
  error?: string;
}

const VALID_TYPES: ReadonlySet<string> = new Set(['bug', 'task', 'feature', 'unknown']);

export const API_URL = import.meta.env.VITE_API_URL || '/api/classify';

export async function classifyIssue(
  payload: ClassifyPayload,
  signal?: AbortSignal,
): Promise<ClassifyResult> {
  let response: Response;

  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: payload.title.trim(),
        body: payload.body.trim(),
      }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('Не удалось связаться с сервером классификации. Проверьте соединение.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errorPayload = (data ?? {}) as ClassifyErrorResponse;
    const message =
      typeof errorPayload.error === 'string' && errorPayload.error.trim().length > 0
        ? errorPayload.error.trim()
        : `Ошибка классификации (HTTP ${response.status})`;
    throw new Error(message);
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Сервер вернул некорректный ответ.');
  }

  const record = data as Partial<ClassifyResult>;
  const rawType = typeof record.type === 'string' ? record.type.toLowerCase() : 'unknown';
  const normalizedType: IssueType = VALID_TYPES.has(rawType) ? (rawType as IssueType) : 'unknown';
  const confidenceNumber = Number(record.confidence);
  const clampedConfidence = Number.isFinite(confidenceNumber)
    ? Math.min(1, Math.max(0, confidenceNumber))
    : 0;

  return {
    title: typeof record.title === 'string' ? record.title : payload.title.trim(),
    type: normalizedType,
    confidence: clampedConfidence,
    classifiedAt:
      typeof record.classifiedAt === 'string' && record.classifiedAt.length > 0
        ? record.classifiedAt
        : new Date().toISOString(),
  };
}
