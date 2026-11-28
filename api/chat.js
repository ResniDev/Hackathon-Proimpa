import { handleChat } from "../server/chat.js";

export default function handler(request, response) {
  return handleChat(request, response, process.env.DEEPSEEK_API_KEY, process.env.OPENAI_API_KEY);
}
