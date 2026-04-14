export type MessageSender = 'user' | 'ai';

export interface ChatMessage {
  id: string;
  content: string;
  sender: MessageSender;
  timestamp: Date;
  isTyping?: boolean;
}

export interface ChatResponse {
  response: string;
  timestamp: string;
}
