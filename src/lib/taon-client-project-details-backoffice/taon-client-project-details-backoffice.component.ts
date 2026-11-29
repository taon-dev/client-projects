//#region imports
import { Component } from '@angular/core';

import {
  TaonClientProjectDetailsComponent,
  TaonClientProjectDetailsConfiguration,
} from '../taon-client-project-details/taon-client-project-details.component';
//#endregion

@Component({
  selector: 'taon-client-project-details-backoffice',
  standalone: true,
  imports: [TaonClientProjectDetailsComponent],
  templateUrl: './taon-client-project-details-backoffice.component.html',
})
export class TaonClientProjectDetailsBackofficeComponent {
  readonly configuration: TaonClientProjectDetailsConfiguration = {
    showStatusChange: true,
    showAdministratorActions: true,
    showAdministratorInformation: true,
  };
}
