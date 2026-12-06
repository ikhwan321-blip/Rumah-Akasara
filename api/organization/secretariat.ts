import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleSecretariatGet } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleSecretariatGet(req, res);
}
