import { Pipe, PipeTransform } from '@angular/core';

/**
 * TruncatePipe — truncates a string to a given length and appends an ellipsis.
 * Usage: {{ text | truncate:100 }}  or  {{ text | truncate:50:'...' }}
 */
@Pipe({ name: 'truncate' })
export class TruncatePipe implements PipeTransform {
  transform(value: string, limit = 120, trail = '…'): string {
    if (!value) return '';
    return value.length > limit ? value.substring(0, limit).trimEnd() + trail : value;
  }
}
