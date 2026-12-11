//#region imports
import {
  TaonAuthContextRepository,
  TaonSessionProvider,
  TaonSessionRepository,
} from '@taon-dev/session/src';
import {
  ClassHelpers,
  ExpressRequest,
  ExpressResponse,
  HttpStatusEnum,
  Models,
  Taon,
  TaonBaseStorageController,
  TaonController,
  TaonStorageObject,
  TaonUploadedFile,
  DELETE,
  GET,
  Query,
  getStatusCode,
} from 'taon/src';
import { UtilsJwt } from 'tnp-core/src';

import { TaonClientProjectAdministratorEntity } from './taon-client-project-administrator.entity';
import { TaonClientProjectAttachmentEntity } from './taon-client-project-attachment.entity';
import { TaonClientProjectsEntity } from './taon-client-projects.entity';
import { Translation } from '@taon-dev/i18n/src';
//#endregion

interface AttachmentQuery {
  projectId?: number;
}

@TaonController<TaonClientProjectAttachmentController>({
  className: 'TaonClientProjectAttachmentController',
  allowedMethods: [
    'uploadFormDataToServer',
    'download',
    'getPrivateUrl',
    'delete',
    'exists',
    'removeAttachment',
    'listAttachments',
  ],
})
export class TaonClientProjectAttachmentController extends TaonBaseStorageController<AttachmentQuery> {
  private readonly session = this.inject(TaonSessionRepository);

  private readonly auth = this.inject(TaonAuthContextRepository);

  private readonly sessionProvider = this.inject(TaonSessionProvider);

  private repo<T>(entity: new () => T) {
    //#region @websqlFunc
    return this.ctx.connection.manager.getRepository(entity as any);
    //#endregion
  }

  private async current(req: any) {
    //#region @websqlFunc
    await this.session.throwIfNotAuthenticated({ req });
    const context = await this.auth.getContext(req.userId, req.sessionId);
    return {
      id: Number(req.userId),
      isSuperUser: !!context?.isSuperUser,
      isAdmin:
        !!context?.isSuperUser ||
        !!context?.hasAccess?.toManageCms ||
        !!context?.hasAccess?.toManageUsers,
    };
    //#endregion
  }

  private async requireProject(projectId: number, req: any, t: Translation) {
    //#region @websqlFunc
    const current = await this.current(req);
    const project = await this.repo(TaonClientProjectsEntity).findOne({
      where: { id: projectId },
    });
    if (!project)
      Taon.error({
        status: getStatusCode(HttpStatusEnum.NOT_FOUND),
        message: t.gettext('Project not found.'),
      });
    if (!current.isAdmin && project.clientId !== current.id) {
      Taon.error({
        status: getStatusCode(HttpStatusEnum.FORBIDDEN),
        message: t.gettext('Project access denied.'),
      });
    }
    if (
      current.isAdmin &&
      !current.isSuperUser &&
      project.clientId !== current.id
    ) {
      const assignments = await this.repo(
        TaonClientProjectAdministratorEntity,
      ).find({ where: { projectId } });
      if (
        assignments.length > 0 &&
        !assignments.some((a: any) => a.administratorId === current.id)
      ) {
        Taon.error({
          status: getStatusCode(HttpStatusEnum.FORBIDDEN),
          message: t.gettext('Project access denied.'),
        });
      }
    }
    return { project, current };
    //#endregion
  }

  protected async verifyStorageDownloadToken(options: {
    key: string;
    token: string;
  }): Promise<boolean> {
    //#region @websqlFunc
    try {
      const payload = await UtilsJwt.verify(
        options.token,
        this.sessionProvider.cookies.ACCESS_TOKEN_SECRET,
      );
      return (
        payload.storageController === ClassHelpers.getName(this) &&
        payload.key === options.key &&
        typeof payload.expiresAt === 'number' &&
        payload.expiresAt > Date.now()
      );
    } catch {
      return false;
    }
    //#endregion
  }

  protected async beforeEachRequest({
    req,
    t,
    methodConfig,
  }: Models.TaonCtrlBeforeEachRequestParams<TaonClientProjectAttachmentController>): Promise<void> {
    //#region @websqlFunc
    if (methodConfig.methodName === 'download') return;
    await this.session.throwIfNotAuthenticated({ req });

    const projectId = Number(req.query?.projectId);
    if (projectId > 0) {
      await this.requireProject(projectId, req, t);
      return;
    }
    const key = typeof req.query?.key === 'string' ? req.query.key : '';
    if (key) {
      const attachment = await this.repo(
        TaonClientProjectAttachmentEntity,
      ).findOne({ where: { storageKey: key, deletedAt: null } });
      if (!attachment)
        Taon.error({
          status: getStatusCode(HttpStatusEnum.NOT_FOUND),
          message: t.gettext('Attachment not found.'),
        });
      await this.requireProject(attachment.projectId, req, t);
    }
    //#endregion
  }

  protected async handleUploadFiles(
    files: TaonUploadedFile[],
    queryParams?: AttachmentQuery,
    req?: ExpressRequest,
    res?: ExpressResponse,
    t?: Translation,
  ): Promise<TaonStorageObject[]> {
    //#region @websqlFunc
    if (!req)
      Taon.error({
        status: getStatusCode(HttpStatusEnum.BAD_REQUEST),
        message: t.gettext('Upload request context is required.'),
      });
    if (files.length !== 1)
      Taon.error({
        status: getStatusCode(HttpStatusEnum.BAD_REQUEST),
        message: t.gettext('Upload exactly one file.'),
      });
    const projectId = Number(queryParams?.projectId);
    const { project, current } = await this.requireProject(projectId, req, t);
    if (project.acceptedAt && !current.isAdmin)
      Taon.error({
        status: getStatusCode(HttpStatusEnum.FORBIDDEN),
        message: t.gettext(
          'Original project attachments are read-only after acceptance.',
        ),
      });

    const file = files[0];
    file.originalFileName = file.fileName;
    file.fileName = `${crypto.randomUUID()}__${file.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const objects = await super.handleUploadFiles(files, queryParams, req, res);
    const attachmentRepo = this.repo(TaonClientProjectAttachmentEntity);
    for (const object of objects) {
      await attachmentRepo.save(
        attachmentRepo.create({
          projectId,
          uploadedBy: current.id,
          storageKey: object.key,
          fileName: file.originalFileName || file.fileName,
          mimeType: (file as any).mimeType || (file as any).type || null,
          sizeBytes:
            Number((object as any).size) || Number((file as any).size) || null,
          deletedAt: null,
        }),
      );
    }
    return Promise.all(
      objects.map(async object => ({
        ...object,
        downloadUrl: this.buildStorageDownloadUrl({
          req,
          key: object.key,
          private: true,
          download: true,
        }),
      })),
    );
    //#endregion
  }

  @GET()
  listAttachments(
    @Query('projectId') projectId: number,
  ): Taon.Response<TaonClientProjectAttachmentEntity[]> {
    //#region @websqlFunc
    return async (req, res, { t }) => {
      await this.requireProject(Number(projectId), req, t);
      return this.repo(TaonClientProjectAttachmentEntity).find({
        where: { projectId: Number(projectId), deletedAt: null },
        order: { createdAt: 'ASC' },
      }) as any;
    };
    //#endregion
  }

  @DELETE()
  removeAttachment(@Query('key') key: string): Taon.Response<boolean> {
    //#region @websqlFunc
    return async (req, res, { t }) => {
      const attachment = await this.repo(
        TaonClientProjectAttachmentEntity,
      ).findOne({ where: { storageKey: key, deletedAt: null } });
      if (!attachment)
        Taon.error({
          status: getStatusCode(HttpStatusEnum.NOT_FOUND),
          message: t.gettext('Attachment not found.'),
        });
      const { project, current } = await this.requireProject(
        attachment.projectId,
        req,
        t,
      );
      if (project.acceptedAt && !current.isAdmin)
        Taon.error({
          status: getStatusCode(HttpStatusEnum.FORBIDDEN),
          message:
            'Original project attachments are read-only after acceptance.',
        });
      attachment.deletedAt = new Date();
      await this.repo(TaonClientProjectAttachmentEntity).save(attachment);
      if (await this.storageObjectExists(key))
        await Taon.getResponseValue(this.delete(key));
      return true;
    };
    //#endregion
  }

  afterFileUploadHook(): void {
    //#region @websqlFunc
    //#endregion
  }

  async isPublicStorageKey(): Promise<boolean> {
    //#region @websqlFunc
    return false;
    //#endregion
  }

  buildStorageDownloadUrl(options: {
    req: ExpressRequest;
    key: string;
    private: boolean;
    token?: string;
    download?: boolean;
  }): string {
    //#region @websqlFunc
    const url = new URL(this.getThisControllerMethodFullUrl('download'));
    url.search = '';
    url.searchParams.set('key', options.key);
    if (options.download) url.searchParams.set('download', 'true');
    if (options.token) url.searchParams.set('token', options.token);
    // return `${this.ctx.frontendHostUri.origin}${url.pathname}${url.search}`;
    const isLocalhost =
      this.ctx.frontendHostUri.origin.includes('://localhost:');
    return (
      `${isLocalhost ? this.ctx?.uri?.origin : this.ctx.frontendHostUri.origin}` +
      `${url.pathname}${url.search}`
    );
    //#endregion
  }

  async createStorageDownloadToken(options: {
    key: string;
    expiresAt: number;
  }): Promise<string> {
    //#region @websqlFunc
    const expiresInSeconds = Math.floor(
      (options.expiresAt - Date.now()) / 1000,
    );
    return UtilsJwt.sign(
      {
        storageController: ClassHelpers.getName(this),
        key: options.key,
        expiresAt: options.expiresAt,
      },
      this.sessionProvider.cookies.ACCESS_TOKEN_SECRET,
      { expiresIn: expiresInSeconds },
    );
    //#endregion
  }
}
