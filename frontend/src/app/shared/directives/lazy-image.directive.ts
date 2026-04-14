import {
  Directive, ElementRef, Input, OnInit, Renderer2
} from '@angular/core';

/**
 * LazyImageDirective — lazy-loads images using IntersectionObserver.
 * Usage: <img appLazyImage [src]="recipe.image" alt="...">
 */
@Directive({ selector: '[appLazyImage]' })
export class LazyImageDirective implements OnInit {
  @Input() src = '';
  @Input() placeholder = 'assets/placeholder.png';

  private observer!: IntersectionObserver;

  constructor(private el: ElementRef<HTMLImageElement>, private renderer: Renderer2) {}

  ngOnInit(): void {
    const img = this.el.nativeElement;

    // Show placeholder while image loads
    this.renderer.setAttribute(img, 'src', this.placeholder);
    this.renderer.setStyle(img, 'transition', 'opacity 300ms ease');

    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.loadImage();
            this.observer.unobserve(img);
          }
        });
      }, { threshold: 0.1 });

      this.observer.observe(img);
    } else {
      // Fallback for browsers without IntersectionObserver
      this.loadImage();
    }
  }

  private loadImage(): void {
    const img = this.el.nativeElement;
    const temp = new Image();
    temp.onload = () => {
      this.renderer.setAttribute(img, 'src', this.src);
      this.renderer.setStyle(img, 'opacity', '1');
    };
    this.renderer.setStyle(img, 'opacity', '0.6');
    temp.src = this.src;
  }
}
