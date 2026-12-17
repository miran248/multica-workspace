/** factory/mcp.js — shared workspace MCP assignment entry matching for sync.js and mcp-assign.js. */

export function mcpEntries(assigned) {
  return Array.isArray(assigned) ? assigned : assigned?.servers ?? assigned?.mcp_servers ?? [];
}

export function mcpEntryFor(entries, server, name) {
  return entries.find(x =>
    x?.id === server.id || x?.server_id === server.id || x?.mcp_server_id === server.id ||
    x?.server?.id === server.id || x?.name === name || x?.server_name === name);
}
