import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleDraftFormulirDocx } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleDraftFormulirDocx(req, res);
}
