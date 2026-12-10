import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { mcpOther, mcpPost } from "./mcp";
import {
  authorizationServer,
  authorize,
  preflight,
  protectedResource,
  register,
  RESOURCE_METADATA_PATH,
  token,
} from "./oauthHttp";

const http = httpRouter();

auth.addHttpRoutes(http);

// Custom connector for the Claude app (see mcp.ts) and its sign-in
// (OAuth, see oauth.ts / oauthHttp.ts).
http.route({ path: "/mcp", method: "POST", handler: mcpPost });
http.route({ path: "/mcp", method: "GET", handler: mcpOther });
http.route({ path: "/mcp", method: "DELETE", handler: mcpOther });

for (const path of [RESOURCE_METADATA_PATH, "/.well-known/oauth-protected-resource"]) {
  http.route({ path, method: "GET", handler: protectedResource });
  http.route({ path, method: "OPTIONS", handler: preflight });
}
http.route({ path: "/.well-known/oauth-authorization-server", method: "GET", handler: authorizationServer });
http.route({ path: "/.well-known/oauth-authorization-server", method: "OPTIONS", handler: preflight });
http.route({ path: "/oauth/register", method: "POST", handler: register });
http.route({ path: "/oauth/authorize", method: "GET", handler: authorize });
http.route({ path: "/oauth/token", method: "POST", handler: token });
http.route({ path: "/oauth/token", method: "OPTIONS", handler: preflight });

export default http;
