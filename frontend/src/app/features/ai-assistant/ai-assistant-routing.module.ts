import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AIAssistantComponent } from './ai-assistant.component';

const routes: Routes = [{ path: '', component: AIAssistantComponent }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AIAssistantRoutingModule {}
