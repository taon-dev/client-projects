//#region imports
import {
  Component,
  DestroyRef,
  Inject,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Translation } from '@taon-dev/i18n/src';
import { Taon } from 'taon/src';

import { TaonClientProjectsApiService } from '../taon-client-projects-api.service';
//#endregion

const t = Translation.for(Taon.__FILE_RELATIVE_PATH, Taon.LANG_IMPORT_MAP);

@Component({
  selector: 'taon-project-assignment-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './taon-project-assignment-dialog.component.html',
  styleUrl: './taon-project-assignment-dialog.component.scss',
  providers: [TaonClientProjectsApiService],
})
export class TaonProjectAssignmentDialogComponent implements OnInit {
  readonly t = t.for(this);

  private readonly projects = inject(TaonClientProjectsApiService);

  readonly administrators = signal<any[]>([]);

  readonly selected = signal<number[]>([]);

  readonly loading = signal(true);

  search = '';

  private readonly destroyRef = inject(DestroyRef);

  constructor(
    @Inject(MAT_DIALOG_DATA)
    readonly data: { projectId: number; projectName: string },
    private readonly dialogRef: MatDialogRef<TaonProjectAssignmentDialogComponent>,
  ) {}

  ngOnInit() {
    this.projects
      .administrators$()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(items => {
        this.administrators.set(items);
        this.loading.set(false);
      });
    this.projects
      .assignments$(this.data.projectId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(items => {
        this.selected.set(items.map((item: any) => item.administratorId));
      });
  }

  filtered() {
    const query = this.search.trim().toLowerCase();
    if (!query) return this.administrators();
    return this.administrators().filter(user =>
      `${user.firstName || ''} ${user.lastName || ''} ${user.email || ''}`
        .toLowerCase()
        .includes(query),
    );
  }

  toggle(id: number) {
    this.selected.update(ids =>
      ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id],
    );
  }

  async save() {
    await this.projects.assignAdministrators(
      this.data.projectId,
      this.selected(),
    );
    this.dialogRef.close(true);
  }

  cancel() {
    this.dialogRef.close(false);
  }
}
