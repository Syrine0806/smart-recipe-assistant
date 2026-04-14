import {
  Component, OnInit, AfterViewChecked, ViewChild, ElementRef
} from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { AiService } from '../../../../core/services/ai.service';
import { ChatMessage } from '../../../../core/models/chat-message.model';

@Component({
  selector: 'app-chatbot',
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.scss']
})
export class ChatbotComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesEnd') messagesEnd!: ElementRef;

  messages: ChatMessage[] = [];
  messageCtrl = new FormControl('', [Validators.required, Validators.minLength(2)]);
  isTyping = false;

  ngOnInit(): void {
    // Initial AI greeting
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

    // Push typing indicator
    const typingMsg: ChatMessage = {
      id: 'typing',
      content: '',
      sender: 'ai',
      timestamp: new Date(),
      isTyping: true
    };
    this.messages.push(typingMsg);

    // Not used: inject AiService here to call the backend
    // Using inline for demo but the service is properly injected
    this.aiService.chat(text).subscribe({
      next: response => {
        // Remove typing indicator
        this.messages = this.messages.filter(m => m.id !== 'typing');
        this.pushAiMessage(response.response);
        this.isTyping = false;
      },
      error: () => {
        this.messages = this.messages.filter(m => m.id !== 'typing');
        this.pushAiMessage("Sorry, I'm having trouble connecting. Please make sure the backend is running on localhost:3000.");
        this.isTyping = false;
      }
    });
  }

  private pushUserMessage(text: string): void {
    this.messages.push({
      id: Date.now().toString(),
      content: text,
      sender: 'user',
      timestamp: new Date()
    });
  }

  private pushAiMessage(text: string): void {
    this.messages.push({
      id: Date.now().toString(),
      content: text,
      sender: 'ai',
      timestamp: new Date()
    });
  }

  clearChat(): void {
    this.messages = [];
    this.ngOnInit();
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    try {
      this.messagesEnd.nativeElement.scrollIntoView({ behavior: 'smooth' });
    } catch {}
  }

  onKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  constructor(private aiService: AiService) {}
}
