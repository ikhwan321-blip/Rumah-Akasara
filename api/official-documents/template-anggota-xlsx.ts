import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleTemplateAnggotaXlsx } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleTemplateAnggotaXlsx(req, res);
}
