import {
  Directive, ElementRef, HostListener, Input, OnInit, Renderer2
} from '@angular/core';

/**
 * HighlightDirective — adds a subtle background highlight on hover.
 * Usage: <div appHighlight>...</div>
 *        <div appHighlight highlightColor="#fff3e0">...</div>
 */
@Directive({ selector: '[appHighlight]' })
export class HighlightDirective implements OnInit {
  @Input() highlightColor = '#fff8f0';
  @Input() defaultColor   = 'transparent';

  constructor(private el: ElementRef, private renderer: Renderer2) {}

  ngOnInit(): void {
    this.renderer.setStyle(this.el.nativeElement, 'transition', 'background-color 200ms ease');
    this.renderer.setStyle(this.el.nativeElement, 'border-radius', '8px');
  }

  @HostListener('mouseenter')
  onMouseEnter(): void {
    this.renderer.setStyle(this.el.nativeElement, 'background-color', this.highlightColor);
  }

  @HostListener('mouseleave')
  onMouseLeave(): void {
    this.renderer.setStyle(this.el.nativeElement, 'background-color', this.defaultColor);
  }
}
