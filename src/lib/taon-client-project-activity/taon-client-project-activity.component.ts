//#region imports
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

import { TaonClientProjectsApiService } from '../taon-client-projects-api.service';
//#endregion

@Component({
  selector: 'taon-client-project-activity',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatCardModule, MatIconModule, MatTooltipModule, RouterLink],
  templateUrl: './taon-client-project-activity.component.html',
  styleUrl: './taon-client-project-activity.component.scss',
  providers: [TaonClientProjectsApiService],
})
export class TaonClientProjectActivityComponent implements OnInit {
  private readonly api = inject(TaonClientProjectsApiService);

  readonly activities = signal<any[]>([]);

  readonly unread = signal(0);

  page = 1;

  filter: 'all' | 'unread' | 'projects' | 'messages' = 'all';

  ngOnInit() {
    this.refresh();
  }

  private readonly destroyRef = inject(DestroyRef);

  refresh() {
    this.api
      .activityFeed$(this.page, 20)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(items => this.activities.set(items));
    this.api
      .unreadCount$()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(count => this.unread.set(count));
  }

  async markAllRead() {
    await this.api.markAllRead();
    this.refresh();
  }

  nextPage() {
    this.page++;
    this.refresh();
  }

  previousPage() {
    if (this.page > 1) {
      this.page--;
      this.refresh();
    }
  }
}
