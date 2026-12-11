//#region imports
import { createContext, TaonBaseContext } from 'taon/src';

import { TaonClientProjectActivityEntity } from './taon-client-project-activity.entity';
import { TaonClientProjectAdministratorEntity } from './taon-client-project-administrator.entity';
import { TaonClientProjectAttachmentController } from './taon-client-project-attachment.controller';
import { TaonClientProjectAttachmentEntity } from './taon-client-project-attachment.entity';
import { TaonClientProjectCommentEntity } from './taon-client-project-comment.entity';
import { TaonClientProjectStatusHistoryEntity } from './taon-client-project-status-history.entity';
import { TaonClientProjectsController } from './taon-client-projects.controller';
import { TaonClientProjectsEntity } from './taon-client-projects.entity';
//#endregion

export const TaonClientProjectsAbstractContext = createContext(() => ({
  contextName: 'TaonClientProjectsAbstractContext',
  abstract: true,
  contexts: { TaonBaseContext },
  migrations: {},
  entities: {
    TaonClientProjectsEntity,
    TaonClientProjectCommentEntity,
    TaonClientProjectStatusHistoryEntity,
    TaonClientProjectActivityEntity,
    TaonClientProjectAttachmentEntity,
    TaonClientProjectAdministratorEntity,
  },
  controllers: {
    TaonClientProjectsController,
    TaonClientProjectAttachmentController,
  },
}));
