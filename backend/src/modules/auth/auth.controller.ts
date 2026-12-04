import { Request, Response } from 'express';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { ValidateRequest } from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { authService } from './auth.service';
import { loginSchema } from './auth.validation';

class AuthController {
  @ValidateRequest(loginSchema)
  async login(req: Request, res: Response) {
    const data = await authService.login(req.body);
    sendSuccess(res, 200, 'Login successful', data);
  }

  @Authenticated()
  async logout(req: Request, res: Response) {
    await authService.logout(req.auth!.token_id);
    sendSuccess(res, 200, 'Logged out');
  }

  @Authenticated()
  async me(req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await authService.profile(req.auth!.user.id));
  }
}

export const authController = new AuthController();
