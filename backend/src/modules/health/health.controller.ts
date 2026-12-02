import { Request, Response } from 'express';
import { isDatabaseReachable } from '../../config/database.config';
import { ApiResponse } from '../../types/apiResponse.type';

interface HealthData {
  api: 'up';
  database: 'up' | 'down';
  time: string;
}

class HealthController {
  async getHealth(_req: Request, res: Response) {
    const databaseUp = await isDatabaseReachable();
    const status = databaseUp ? 200 : 503;
    const body: ApiResponse<HealthData> = {
      status,
      message: databaseUp ? 'OK' : 'Database unreachable',
      data: {
        api: 'up',
        database: databaseUp ? 'up' : 'down',
        time: new Date().toISOString(),
      },
    };
    res.status(status).json(body);
  }
}

export const healthController = new HealthController();
