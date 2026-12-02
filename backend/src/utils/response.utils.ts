import { Response } from 'express';
import { ApiResponse } from '../types/apiResponse.type';

export const sendSuccess = <T>(
  res: Response,
  status: number,
  message: string,
  data?: T,
  meta?: ApiResponse<T>['meta']
) => {
  const body: ApiResponse<T> = { status, message };
  if (data !== undefined) body.data = data;
  if (meta) body.meta = meta;
  res.status(status).json(body);
};
