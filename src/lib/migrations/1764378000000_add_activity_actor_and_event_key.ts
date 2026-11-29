//#region imports
import { TaonBaseMigration, TaonMigration } from 'taon/src';
import { QueryRunner, TableColumn } from 'taon-typeorm/src';
//#endregion

@TaonMigration({
  className: 'TaonClientProjectsAbstractContext_1764378000000_add_activity_actor_and_event_key',
})
export class TaonClientProjectsAbstractContext_1764378000000_add_activity_actor_and_event_key extends TaonBaseMigration {
  isReadyToRun(): boolean {
    return true;
  }

  async up(queryRunner: QueryRunner): Promise<void> {
    const tableName = 'TaonClientProjectActivityEntity';
    if (!(await queryRunner.hasTable(tableName))) return;
    if (!(await queryRunner.hasColumn(tableName, 'actorId'))) {
      await queryRunner.addColumn(
        tableName,
        new TableColumn({
          name: 'actorId',
          type: 'integer',
          isNullable: false,
          default: 0,
        }),
      );
    }
    if (!(await queryRunner.hasColumn(tableName, 'eventKey'))) {
      await queryRunner.addColumn(
        tableName,
        new TableColumn({
          name: 'eventKey',
          type: 'varchar',
          length: '100',
          isNullable: true,
        }),
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const tableName = 'TaonClientProjectActivityEntity';
    if (!(await queryRunner.hasTable(tableName))) return;
    if (await queryRunner.hasColumn(tableName, 'eventKey'))
      await queryRunner.dropColumn(tableName, 'eventKey');
    if (await queryRunner.hasColumn(tableName, 'actorId'))
      await queryRunner.dropColumn(tableName, 'actorId');
  }
}
