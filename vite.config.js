import { defineConfig, loadEnv } from "vite";
import { handleChat } from "./server/chat.js";

export default defineConfig(({ mode }) => {
  const { DEEPSEEK_API_KEY: apiKey, OPENAI_API_KEY: openAiKey } = loadEnv(
    mode, process.cwd(), ["DEEPSEEK_API_KEY", "OPENAI_API_KEY"],
  );
  const installChat = (server) => {
    server.middlewares.use("/api/chat", (request, response) => {
      void handleChat(request, response, apiKey, openAiKey);
    });
  };
  return {
    plugins: [{
      name: "field-ops-chat",
      configureServer: installChat,
      configurePreviewServer: installChat,
    }],
  };
});
