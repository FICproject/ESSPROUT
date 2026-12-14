import { HttpError } from '../middleware/error.middleware.js';

export function assertValidTransition<T extends string>(
  transitions: Record<T, T[]>,
  from: T,
  to: T,
  entityName: string
): void {
  const allowed = transitions[from] ?? [];
  if (!allowed.includes(to)) {
    throw new HttpError(
      400,
      `Invalid ${entityName} status transition from '${from}' to '${to}'`
    );
  }
}
