//#region imports
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Translation } from '@taon-dev/i18n/src';
import { catchError, exhaustMap, finalize, of, timer } from 'rxjs';
import { Taon } from 'taon/src';

import { TaonClientProjectsApiService } from '../taon-client-projects-api.service';
import type { TaonClientProjectsEntity } from '../taon-client-projects.entity';
//#endregion

const t = Translation.for(Taon.__FILE_RELATIVE_PATH, Taon.LANG_IMPORT_MAP);

@Component({
  selector: 'taon-client-projects-manager',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    RouterLink,
    FormsModule,
  ],
  styleUrl: './taon-client-projects-manager.component.scss',
  templateUrl: './taon-client-projects-manager.component.html',
  providers: [TaonClientProjectsApiService],
})
export class TaonClientProjectsManagerComponent implements OnInit {
  readonly t = t.for(this);

  private readonly api = inject(TaonClientProjectsApiService);

  readonly projects = signal<TaonClientProjectsEntity[]>([]);

  readonly loading = signal(true);

  filter: 'all' | 'active' | 'completed' = 'all';

  private readonly destroyRef = inject(DestroyRef);

  ngOnInit() {
    timer(0, 5000)
      .pipe(
        exhaustMap(() => {
          this.loading.set(true);
          return this.api.list$(false).pipe(
            catchError(() => of([] as TaonClientProjectsEntity[])),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(projects => this.projects.set(projects));
  }

  filteredProjects(): TaonClientProjectsEntity[] {
    if (this.filter === 'completed')
      return this.projects().filter(project => project.status === 'completed');
    if (this.filter === 'active')
      return this.projects().filter(project =>
        ['new', 'under-review', 'accepted', 'in-progress'].includes(
          project.status,
        ),
      );
    return this.projects();
  }

  countFilter(filter: 'all' | 'active' | 'completed'): number {
    if (filter === 'completed')
      return this.projects().filter(project => project.status === 'completed')
        .length;
    if (filter === 'active')
      return this.projects().filter(project =>
        ['new', 'under-review', 'accepted', 'in-progress'].includes(
          project.status,
        ),
      ).length;
    return this.projects().length;
  }

  progress(project: TaonClientProjectsEntity): number {
    const statuses = [
      'new',
      'under-review',
      'accepted',
      'in-progress',
      'completed',
    ];
    if (project.status === 'rejected' || project.status === 'cancelled')
      return 0;
    return ((statuses.indexOf(project.status) + 1) / statuses.length) * 100;
  }

  statusLabel(status: string): string {
    return (
      {
        new: this.t.gettext('New'),
        'under-review': this.t.gettext('Under review'),
        accepted: this.t.gettext('Accepted'),
        'in-progress': this.t.gettext('In progress'),
        completed: this.t.gettext('Completed'),
        rejected: this.t.gettext('Rejected'),
        cancelled: this.t.gettext('Cancelled'),
      }[status] || status
    );
  }
}
