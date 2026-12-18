import assert from 'node:assert/strict';
import test from 'node:test';
import { init } from '../src/index.js';
import { init as initEvaluate } from '../../evaluate/src/server.js';

function initializeServer(server) {
    server.evaluate = initEvaluate(server);
    return server;
}

test('later steps can update and return an earlier named result', async () => {
    const definition = {
        name: 'cluster-config', enabled: true,
        actions: {
            cluster: { name: '$data.name' },
            script: 'ready',
            '$cluster.startupScript': '$script',
            '$payload.data': '$cluster'
        }
    };
    const service = await init(initializeServer({
        send: payload => payload,
        db: { execute: async () => ({ object: [definition] }) }
    }));
    const result = await service.execute({
        execute: 'workflow.cluster-config', organizationId: 'platform', host: 'platform.test',
        'cluster-config': { name: 'Production' }
    });
    assert.equal(result.error, undefined);
    assert.deepEqual(result['cluster-config'], { name: 'Production', startupScript: 'ready' });
    assert.deepEqual(definition.actions.cluster, { name: '$data.name' });
});
