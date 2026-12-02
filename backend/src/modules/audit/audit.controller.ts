import { Request, Response } from 'express';
import { PERMISSION } from '../../constants/permissions.constant';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { OutletScope } from '../../decorators/auth/outletScope.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  ValidateParams,
  ValidateQuery,
} from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { auditService } from './audit.service';
import { listAuditQuerySchema, outletSlugParamSchema } from './audit.validation';

class AuditController {
  @Authenticated()
  @RequirePermission(PERMISSION.AUDIT_VIEW_ALL)
  @ValidateQuery(listAuditQuerySchema)
  async listAll(req: Request, res: Response) {
    const { items, meta } = await auditService.listAll(req.query as never);
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_AUDIT_VIEW)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateQuery(listAuditQuerySchema)
  async listForOutlet(req: Request, res: Response) {
    const { items, meta } = await auditService.listForOutlet(
      req.outlet!,
      req.query as never
    );
    sendSuccess(res, 200, 'OK', items, meta);
  }
}

export const auditController = new AuditController();
