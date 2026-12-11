//#region imports
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Routes } from '@angular/router';
import { RouterLink } from '@angular/router';
import { Translation } from '@taon-dev/i18n/src';
import { Taon } from 'taon/src';

import { TaonClientProjectStatus } from '../taon-client-project-status';
import { TaonClientProjectsApiService } from '../taon-client-projects-api.service';
import type { TaonClientProjectsEntity } from '../taon-client-projects.entity';
import { TaonProjectAssignmentDialogComponent } from '../taon-project-assignment-dialog/taon-project-assignment-dialog.component';
//#endregion

const t = Translation.for(Taon.__FILE_RELATIVE_PATH, Taon.LANG_IMPORT_MAP);

@Component({
  selector: 'taon-projects-manager-backoffice',
  standalone: true,
  imports: [
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    FormsModule,
    RouterLink,
  ],
  templateUrl: './taon-projects-manager-backoffice.component.html',
  styleUrl: './taon-projects-manager-backoffice.component.scss',
})
export class TaonProjectsManagerBackofficeComponent implements OnInit {
  readonly t = t.for(this);

  private readonly api = inject(TaonClientProjectsApiService);

  private readonly dialog = inject(MatDialog);

  readonly projects = signal<TaonClientProjectsEntity[]>([]);

  search = '';

  archived = false;

  statusFilter = 'all';

  readonly loading = signal(true);

  async ngOnInit() {
    await this.refresh();
  }

  async refresh() {
    this.loading.set(true);
    try {
      this.projects.set(await this.api.list(this.archived));
    } finally {
      this.loading.set(false);
    }
  }

  filtered(): TaonClientProjectsEntity[] {
    const query = this.search.trim().toLowerCase();
    return this.projects().filter(project => {
      const matchesQuery =
        !query ||
        project.name.toLowerCase().includes(query) ||
        String(project.clientId).includes(query);
      const matchesStatus =
        this.statusFilter === 'all' || project.status === this.statusFilter;
      return matchesQuery && matchesStatus;
    });
  }

  countStatus(status: string): number {
    return this.projects().filter(project => project.status === status).length;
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

  async archive(project: TaonClientProjectsEntity) {
    await this.api.archive(project.id);
    await this.refresh();
  }

  openAssignments(project: TaonClientProjectsEntity) {
    this.dialog.open(TaonProjectAssignmentDialogComponent, {
      data: { projectId: project.id, projectName: project.name },
    });
  }

  async restore(project: TaonClientProjectsEntity) {
    await this.api.restore(project.id);
    await this.refresh();
  }
}
