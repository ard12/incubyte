import type { ErrorRequestHandler } from 'express';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const errors: Record<string, [number, string]> = {
    '23505': [409, 'Event code already exists.'],
    '23503': [409, 'An event with booking history must be kept.'],
    '22P02': [400, 'Invalid identifier or value.'],
    '22003': [400, 'Quantity exceeds the supported range.'],
    '22021': [400, 'Invalid text value.'],
  };
  const mapped = errors[error.code];
  if (mapped) res.status(mapped[0]).json({ error: mapped[1] });
  else if (error.status === 400 || error.status === 413)
    res.status(error.status).json({ error: 'Invalid request body.' });
  else {
    console.error(error);
    res.status(500).json({ error: 'Request could not be completed.' });
  }
};

export function quantity(value: unknown, label: string, minimum = 1): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < minimum ||
    value > 2147483647
  ) {
    throw new HttpError(400, label + ' must be a whole number from ' + minimum + ' to 2147483647.');
  }
  return value;
}
