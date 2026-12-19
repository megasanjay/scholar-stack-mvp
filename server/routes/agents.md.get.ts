/** Instructions for agents, as Markdown they can read directly */
export default defineEventHandler((event) => {
  setResponseHeader(event, "Content-Type", "text/markdown; charset=utf-8");

  return agentGuide();
});
