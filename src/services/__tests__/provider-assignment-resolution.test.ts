import { describe,it,expect,vi } from 'vitest';
import { createProviderAssignmentStore } from '../../db/adapters/provider-assignment-sql.js';
import { EXECUTION } from '../provider-assignment-execution.js';
const id='00000000-0000-4000-8000-000000000001';
const command={idempotency_key:id,request_id:id,operation_id:id,expected_state_code:1540,resolution_code:10,mapping_id:id,document_id:id,reason:'Console export shows the seat'};
describe('C66 resolve boundary',()=>{
  it('mints 1560 as the only new execution state',()=>{expect(EXECUTION.reconciledAssigned).toBe(1560);expect(Object.values(EXECUTION).filter(v=>v>1550)).toEqual([1560]);});
  it('refuses every malformed command with 400 before any transaction opens',async()=>{
    const transaction=vi.fn(),store=createProviderAssignmentStore({transaction} as never,vi.fn());
    // Positive control: a well-formed command is the only one that reaches the database.
    transaction.mockResolvedValueOnce({resolution_id:id});await store.resolve('it',command);expect(transaction).toHaveBeenCalledTimes(1);
    for(const [bad,code] of [[{...command,expected_state_code:1530},'RECONCILIATION_STATE_1540_REQUIRED'],[{...command,expected_state_code:'1540'},'RECONCILIATION_STATE_1540_REQUIRED'],
      [{...command,resolution_code:20},'RESOLUTION_CODE_UNAVAILABLE'],[{...command,resolution_code:'released'},'RESOLUTION_CODE_UNAVAILABLE'],[{...command,operation_id:'nope'},'INVALID_UUID'],
      [{...command,document_id:null},'INVALID_TEXT'],[{...command,reason:' '},'INVALID_TEXT'],[{...command,reason:'x'.repeat(2001)},'INVALID_TEXT'],
      [{...command,actor_person_id:'forged'},'INVALID_COMMAND'],[{...command,seat_event_id:id},'INVALID_COMMAND'],[[],'INVALID_COMMAND'],[null,'INVALID_COMMAND']] as const)
      await expect(store.resolve('it',bad)).rejects.toMatchObject({name:'ProviderAssignmentRefused',message:code,statusCode:400});
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});
