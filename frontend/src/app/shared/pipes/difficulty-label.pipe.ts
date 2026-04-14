import { Pipe, PipeTransform } from '@angular/core';

interface DifficultyMeta {
  label: string;
  icon: string;
  cssClass: string;
}

/**
 * DifficultyLabelPipe — maps a difficulty string to a display label, icon, and CSS class.
 * Usage: {{ recipe.difficulty | difficultyLabel }}  → 'Easy'
 *        {{ recipe.difficulty | difficultyLabel:'icon' }} → 'star_outline'
 *        {{ recipe.difficulty | difficultyLabel:'class' }} → 'chip-easy'
 */
@Pipe({ name: 'difficultyLabel' })
export class DifficultyLabelPipe implements PipeTransform {
  private readonly map: Record<string, DifficultyMeta> = {
    easy:   { label: 'Easy',   icon: 'sentiment_satisfied', cssClass: 'chip-easy'   },
    medium: { label: 'Medium', icon: 'sentiment_neutral',   cssClass: 'chip-medium' },
    hard:   { label: 'Hard',   icon: 'sentiment_very_dissatisfied', cssClass: 'chip-hard' },
  };

  transform(value: string, field: 'label' | 'icon' | 'class' = 'label'): string {
    const meta = this.map[value?.toLowerCase()] ?? this.map['medium'];
    switch (field) {
      case 'icon':  return meta.icon;
      case 'class': return meta.cssClass;
      default:      return meta.label;
    }
  }
}
