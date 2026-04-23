import {
  Component, OnInit, ViewChild, ElementRef
} from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { AiService } from '../../../../core/services/ai.service';
import { ChatMessage, ChatHistoryEntry } from '../../../../core/models/chat-message.model';

@Component({
  selector: 'app-chatbot',
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.scss']
})
export class ChatbotComponent implements OnInit {
  @ViewChild('messagesEnd') messagesEnd!: ElementRef;

  messages: ChatMessage[] = [];
  messageCtrl = new FormControl('', [Validators.required, Validators.minLength(2)]);
  isTyping = false;
  aiSource: 'openai' | 'fallback' | null = null;

  ngOnInit(): void {
    this.pushAiMessage(
      "Hi there! I'm your Smart Recipe Assistant. Tell me what's on your mind — I can suggest recipes, give cooking tips, or help with dietary questions. How can I help you cook something amazing today?"
    );
  }

  sendMessage(): void {
    const text = this.messageCtrl.value?.trim();
    if (!text || this.isTyping) return;

    this.pushUserMessage(text);
    this.messageCtrl.reset();
    this.isTyping = true;

    const typingMsg: ChatMessage = {
      id: 'typing',
      content: '',
      sender: 'ai',
      timestamp: new Date(),
      isTyping: true
    };
    this.messages.push(typingMsg);
    this.scrollToBottom();

    const history = this.buildHistory();

    this.aiService.chat(text, history).subscribe({
      next: response => {
        this.messages = this.messages.filter(m => m.id !== 'typing');
        this.pushAiMessage(response.response);
        this.aiSource = response.source;
        this.isTyping = false;
      },
      error: () => {
        this.messages = this.messages.filter(m => m.id !== 'typing');
        this.pushAiMessage("Sorry, I'm having trouble connecting. Please make sure the backend is running on localhost:3000.");
        this.aiSource = null;
        this.isTyping = false;
      }
    });
  }

  private buildHistory(): ChatHistoryEntry[] {
    return this.messages
      .filter(m => !m.isTyping && m.id !== 'typing')
      .map(m => ({
        role: m.sender === 'user' ? 'user' as const : 'assistant' as const,
        content: m.content,
      }));
  }

  private pushUserMessage(text: string): void {
    this.messages.push({
      id: Date.now().toString(),
      content: text,
      sender: 'user',
      timestamp: new Date()
    });
    this.scrollToBottom();
  }

  private pushAiMessage(text: string): void {
    this.messages.push({
      id: Date.now().toString(),
      content: text,
      sender: 'ai',
      timestamp: new Date()
    });
    this.scrollToBottom();
  }

  clearChat(): void {
    this.messages = [];
    this.aiSource = null;
    this.ngOnInit();
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      try {
        this.messagesEnd.nativeElement.scrollIntoView({ behavior: 'smooth' });
      } catch {}
    });
  }

  onKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  trackByMessage(_: number, msg: ChatMessage): string { return msg.id; }

  constructor(private aiService: AiService) {}
}
