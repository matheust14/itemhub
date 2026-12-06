import { decideAccess } from "./_access.js";

export default function handler(request: Request): Promise<Response> {
  return decideAccess(request, "APPROVED");
}
