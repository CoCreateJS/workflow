import assert from 'node:assert/strict';
import test from 'node:test';
import Workflow from '../src/index.js';
import { init as initEvaluate } from '../../evaluate/src/server.js';

function initializeServer(server) {
    server.evaluate = initEvaluate(server);
    return server;
}

async function initialize(child) {
    const requests = [];
    const sent = [];
    const definitions = {
        orgConnected: {
            name: 'orgConnected',
            actions: {
                vm: {
                    '$workflow.execute': {
                        execute: 'workflow.createVM',
                        organizationId: 'tenant',
                        host: 'tenant.test',
                        socket: { purpose: 'child payload' }, socketId: 'unwanted-destination', uuid: 'unwanted-correlation', broadcast: true,
                        createVM: { clusterId: '$data.0.clusterId' }
                    }
                },
                '$data.0.server': '$actions.vm.createVM',
                '$data.0.finished': true
            }
        },
        createVM: child
    };
    const server = {
        db: {
            async execute(request) {
                requests.push(structuredClone(request));
                if (request.array === 'workflows') {
                    const definition = definitions[request.filter.query.name];
                    return { object: definition ? [definition] : [] };
                }
                return { object: [{ _id: 'server-1', clusterId: request.filter.query.clusterId }] };
            }
        },
        async send(envelope) { sent.push(envelope); return envelope; },
        socket: { send() { assert.fail("Workflow must use server.send"); } }
    };
    const service = await Workflow.init(initializeServer(server));
    // Mirror server composition, where the initialized service is attached before execution.
    server.workflow = service;
    return { requests, sent };
}

test('nested workflow returns outputs in platform scope and reserves reply routing for the outer response', async () => {
    const { requests, sent } = await initialize({
        name: 'createVM',
        actions: {
            servers: { '$db.execute': {
                execute: 'db.object.read', array: 'servers',
                organizationId: 'tenant', host: 'tenant.test',
                filter: { query: { clusterId: '$data.clusterId' } }
            } },
            '$payload.createVM': '$actions.servers.object.0'
        }
    });
    const envelope = {
        execute: 'workflow.orgConnected',
        organizationId: 'platform', host: 'platform.test',
        socketId: 'requesting-socket', clientId: 'requesting-client', uuid: 'outer-request',
        socket: { organizationId: 'untrusted-org', host: 'untrusted.test' },
        orgConnected: [{ clusterId: 'cluster-1' }]
    };
    const response = await Workflow.execute(envelope);
    assert.equal(response, envelope);
    assert.equal(response.error, undefined);
    assert.deepEqual(response.orgConnected[0].server, { _id: 'server-1', clusterId: 'cluster-1' });
    assert.equal(response.orgConnected[0].finished, true);
    assert.equal(requests.length, 3);
    for (const request of requests) {
        assert.equal(request.organizationId, 'platform');
        assert.equal(request.host, 'platform.test');
    }
    assert.equal(sent.length, 1);
    assert.equal(sent[0], envelope);
});

test('a child error stops the parent before its remaining actions', async () => {
    const { sent } = await initialize({ name: 'createVM', enabled: false, actions: {} });
    const response = await Workflow.execute({
        execute: 'workflow.orgConnected',
        organizationId: 'platform', host: 'platform.test',
        orgConnected: [{ clusterId: 'cluster-1' }]
    });
    assert.match(response.error[0], /createVM.*disabled/);
    assert.equal(response.orgConnected[0].finished, undefined);
    assert.equal(sent.length, 1);
    assert.equal(sent[0], response);
});

test('child errors accumulate on the original parent payload and preserve earlier errors', async () => {
    await initialize({ name: 'createVM', enabled: false, actions: {} });
    const error = ['earlier parent failure'];
    const response = await Workflow.execute({
        execute: 'workflow.orgConnected', organizationId: 'platform', host: 'platform.test',
        orgConnected: [{ clusterId: 'cluster-1' }], error
    });
    assert.strictEqual(response.error, error);
    assert.equal(response.error.length, 2);
    assert.equal(response.error[0], 'earlier parent failure');
    assert.match(response.error[1], /createVM.*disabled/);
});
