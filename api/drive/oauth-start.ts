import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleDriveOAuthStart } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleDriveOAuthStart(req, res);
}
