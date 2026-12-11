//#region imports
import {
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Translation } from '@taon-dev/i18n/src';
import { TaonAttachmentPreviewDialogComponent } from '@taon-dev/messenger/src';
import { forkJoin, switchMap } from 'rxjs';
import { Taon } from 'taon/src';

import type { TaonClientProjectAttachmentEntity } from '../taon-client-project-attachment.entity';
import { TaonClientProjectStatus } from '../taon-client-project-status';
import { TaonClientProjectsApiService } from '../taon-client-projects-api.service';
import type { TaonClientProjectsEntity } from '../taon-client-projects.entity';
//#endregion

const t = Translation.for(Taon.__FILE_RELATIVE_PATH, Taon.LANG_IMPORT_MAP);

export interface TaonClientProjectDetailsConfiguration {
  showStatusChange?: boolean;
  showAdministratorActions?: boolean;
  showAdministratorInformation?: boolean;
}

@Component({
  selector: 'taon-client-project-details',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    RouterLink,
    MatProgressSpinnerModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatExpansionModule,
  ],
  templateUrl: './taon-client-project-details.component.html',
  styleUrl: './taon-client-project-details.component.scss',
  providers: [TaonClientProjectsApiService],
})
export class TaonClientProjectDetailsComponent implements OnInit {
  readonly t = t.for(this);

  @Input() configuration: TaonClientProjectDetailsConfiguration = {
    showStatusChange: false,
    showAdministratorActions: false,
    showAdministratorInformation: false,
  };

  private readonly route = inject(ActivatedRoute);

  private readonly api = inject(TaonClientProjectsApiService);

  private readonly dialog = inject(MatDialog);

  readonly project = signal<TaonClientProjectsEntity | null>(null);

  readonly loading = signal(true);

  readonly comments = signal<any[]>([]);

  readonly attachments = signal<any[]>([]);

  readonly statusHistory = signal<any[]>([]);

  commentDraft = '';

  statusChange: TaonClientProjectStatus | null = null;

  readonly statusOptions = Object.values(TaonClientProjectStatus);

  private readonly destroyRef = inject(DestroyRef);

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api
      .get$(id)
      .pipe(
        switchMap(project => {
          this.project.set(project);
          void this.api.markRead(id);
          return forkJoin({
            comments: this.api.comments$(id),
            attachments: this.api.attachments$(id),
            statusHistory: this.api.statusHistory$(id),
          });
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: data => {
          this.comments.set(data.comments);
          this.attachments.set(data.attachments);
          this.statusHistory.set(data.statusHistory);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  async archive() {
    const project = this.project();
    if (!project) return;
    this.project.set(await this.api.archive(project.id));
  }

  async selectAttachments(event: Event) {
    const input = event.target as HTMLInputElement;
    const project = this.project();
    const files = Array.from(input.files || []);
    if (!project || !files.length) return;
    for (const file of files) {
      await this.api.uploadAttachment(project.id, file);
    }
    this.attachments.set(await this.api.attachments(project.id));
    input.value = '';
  }

  async removeAttachment(attachment: any) {
    await this.api.removeAttachment(attachment.storageKey);
    const project = this.project();
    if (project) this.attachments.set(await this.api.attachments(project.id));
  }

  async previewAttachment(
    attachment: Pick<
      TaonClientProjectAttachmentEntity,
      'storageKey' | 'fileName' | 'mimeType' | 'sizeBytes'
    >,
  ): Promise<void> {
    const url = await this.api.attachmentDownloadUrl(attachment.storageKey);
    this.dialog.open(TaonAttachmentPreviewDialogComponent, {
      width: 'min(920px, 94vw)',
      data: {
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        downloadUrl: `${url}&download=true`,
        previewUrl: url,
      },
    });
  }

  async downloadAttachment(
    attachment: Pick<
      TaonClientProjectAttachmentEntity,
      'storageKey' | 'fileName'
    >,
  ): Promise<void> {
    try {
      const url =
        (await this.api.attachmentDownloadUrl(attachment.storageKey)) +
        `&download=true`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Download failed: ${response.status}`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = attachment.fileName;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      console.error(error);
    }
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

  async markUnread() {
    const project = this.project();
    if (project) await this.api.markUnread(project.id);
  }

  async sendComment() {
    const project = this.project();
    if (!project || !this.commentDraft.trim()) return;
    await this.api.comment(
      project.id,
      this.commentDraft.trim(),
      this.statusChange || undefined,
    );
    this.commentDraft = '';
    this.comments.set(await this.api.comments(project.id));
  }
}
