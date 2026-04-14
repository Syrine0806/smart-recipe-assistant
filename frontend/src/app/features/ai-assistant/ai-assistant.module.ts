import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { AIAssistantRoutingModule } from './ai-assistant-routing.module';

import { AIAssistantComponent }      from './ai-assistant.component';
import { IngredientInputComponent }  from './components/ingredient-input/ingredient-input.component';
import { AiSuggestionsComponent }    from './components/ai-suggestions/ai-suggestions.component';
import { ChatbotComponent }          from './components/chatbot/chatbot.component';

@NgModule({
  declarations: [
    AIAssistantComponent,
    IngredientInputComponent,
    AiSuggestionsComponent,
    ChatbotComponent,
  ],
  imports: [SharedModule, AIAssistantRoutingModule],
})
export class AIAssistantModule {}
