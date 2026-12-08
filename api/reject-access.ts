import { decideAccess } from "./_access.js";

export default {
  fetch(request: Request): Promise<Response> {
    return decideAccess(request, "REJECTED");
  }
};
