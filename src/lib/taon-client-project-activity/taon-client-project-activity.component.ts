//#region imports
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Translation } from '@taon-dev/i18n/src';
import { Taon } from 'taon/src';

import { TaonClientProjectsApiService } from '../taon-client-projects-api.service';
//#endregion

const t = Translation.for(Taon.__FILE_RELATIVE_PATH, Taon.LANG_IMPORT_MAP);

@Component({
  selector: 'taon-client-project-activity',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatTooltipModule,
    RouterLink,
  ],
  templateUrl: './taon-client-project-activity.component.html',
  styleUrl: './taon-client-project-activity.component.scss',
  providers: [TaonClientProjectsApiService],
})
export class TaonClientProjectActivityComponent implements OnInit {
  readonly t = t.for(this);

  private readonly api = inject(TaonClientProjectsApiService);

  readonly activities = signal<any[]>([]);

  readonly unread = signal(0);

  page = 1;

  filter: 'all' | 'unread' | 'projects' | 'messages' = 'all';

  ngOnInit() {
    this.refresh();
  }

  private readonly destroyRef = inject(DestroyRef);

  activityMessage(activity: any): string {
    const params = { actorName: activity.actorName || this.t.gettext('User') };
    if (activity.activityType === 'comment')
      return this.t.gettext('[[ actorName ]] added a comment', params);
    if (activity.activityType === 'assignment')
      return this.t.gettext('[[ actorName ]] changed an assignment', params);
    if (activity.activityType === 'status-change')
      return this.t.gettext(
        '[[ actorName ]] changed the project status',
        params,
      );
    if (activity.activityType === 'created')
      return this.t.gettext(
        '[[ actorName ]] submitted a new project request',
        params,
      );
    if (activity.activityType === 'archived')
      return this.t.gettext('[[ actorName ]] archived the project', params);
    if (activity.activityType === 'restored')
      return this.t.gettext('[[ actorName ]] restored the project', params);
    return this.t.gettext('[[ actorName ]] sent a new message', params);
  }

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
