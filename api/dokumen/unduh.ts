import type { ApiRequest, ApiResponse } from '../../server-lib/httpTypes.ts';
import { handleDocumentDownloadProxy } from '../../server-lib/routeHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  return handleDocumentDownloadProxy(req, res);
}
