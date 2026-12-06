import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleDriveServerStatus } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleDriveServerStatus(req, res);
}
