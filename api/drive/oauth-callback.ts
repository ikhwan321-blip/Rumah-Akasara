import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleDriveOAuthCallback } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleDriveOAuthCallback(req, res);
}
