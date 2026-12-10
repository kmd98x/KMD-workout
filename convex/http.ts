import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { mcpOther, mcpPost } from "./mcp";

const http = httpRouter();

auth.addHttpRoutes(http);

// Custom connector for the Claude app (see mcp.ts).
http.route({ path: "/mcp", method: "POST", handler: mcpPost });
http.route({ path: "/mcp", method: "GET", handler: mcpOther });
http.route({ path: "/mcp", method: "DELETE", handler: mcpOther });

export default http;
