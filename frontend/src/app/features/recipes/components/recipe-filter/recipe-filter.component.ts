import {
  Component, OnInit, Output, EventEmitter, Input, OnDestroy
} from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { RecipeFilter } from '../../../../core/models/recipe.model';

@Component({
  selector: 'app-recipe-filter',
  templateUrl: './recipe-filter.component.html',
  styleUrls: ['./recipe-filter.component.scss']
})
export class RecipeFilterComponent implements OnInit, OnDestroy {
  @Input()  categories: string[] = [];
  @Output() filtersChanged = new EventEmitter<RecipeFilter>();

  filterForm!: FormGroup;
  isExpanded = false;

  readonly difficulties = ['all', 'easy', 'medium', 'hard'];
  readonly cookTimeOptions = [
    { label: 'Any time',      value: null },
    { label: '≤ 15 minutes',  value: 15   },
    { label: '≤ 30 minutes',  value: 30   },
    { label: '≤ 60 minutes',  value: 60   },
  ];

  private destroy$ = new Subject<void>();

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.filterForm = this.fb.group({
      search:      [''],
      category:    ['all'],
      difficulty:  ['all'],
      maxCookTime: [null],
    });

    this.filterForm.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      takeUntil(this.destroy$)
    ).subscribe(values => {
      this.filtersChanged.emit(this.buildFilter(values));
    });
  }

  private buildFilter(values: Record<string, unknown>): RecipeFilter {
    const filter: RecipeFilter = {};
    if (values['search'])                        filter.search      = values['search'] as string;
    if (values['category'] !== 'all')            filter.category    = values['category'] as string;
    if (values['difficulty'] !== 'all')          filter.difficulty  = values['difficulty'] as string;
    if (values['maxCookTime'])                   filter.maxCookTime = values['maxCookTime'] as number;
    return filter;
  }

  reset(): void {
    this.filterForm.reset({ search: '', category: 'all', difficulty: 'all', maxCookTime: null });
  }

  trackByIndex(index: number): number { return index; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
