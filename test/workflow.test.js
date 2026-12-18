import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import Workflow from "../src/index.js";
import { init as initEvaluate } from '../../evaluate/src/server.js';

function initializeServer(server) {
    server.evaluate = initEvaluate(server);
    return server;
}

const uniqueWorkflow = JSON.parse(
	await readFile(new URL("../demo/workflow.json", import.meta.url), "utf8")
);

function createServer(existingRecords) {
	const listeners = new Map();
	const sent = [];
	const crudRequests = [];

	return {
		crudRequests,
		sent,
		server: {
			db: {
				async execute(request) {
					crudRequests.push(request);
					if (request.array === "workflows") {
						return { object: [structuredClone(uniqueWorkflow)] };
					}
					if (request.array === "users") {
						return { object: existingRecords };
					}
					throw new Error(`Unexpected CRUD array: ${request.array}`);
				}
			},
			async send(envelope) { sent.push(envelope); return envelope; },
			on(method, callback) {
				listeners.set(method, callback);
			},
			listener(method) {
				return listeners.get(method);
			}
		}
	};
}

async function initializeWorkflow(server) {
	const workflow = await Workflow.init(initializeServer(server));
	server.on("workflow", workflow.execute);
}

test("workflow socket handler derives data from the workflow envelope", async () => {
	const { server, sent, crudRequests } = createServer([]);
	await initializeWorkflow(server);
	const envelope = {
		execute: "workflow.unique",
		uuid: "request-1",
		organizationId: "org-1", host: "example.test",
		socket: { purpose: "ordinary payload" },
		unique: [{
			array: "users",
			key: "email",
			value: "person@example.test"
		}]
	};

	const response = await server.listener("workflow")(envelope);

	assert.equal(response, envelope);
	assert.equal(sent[0], envelope);
	assert.equal(envelope.unique, true);
	assert.deepEqual(crudRequests[1].filter.query, {
		email: "person@example.test"
	});
	assert.equal(crudRequests[1].organizationId, "org-1");
	assert.equal(crudRequests[1].host, "example.test");
});

test('workflow socket operators use server.send with top-level scope and preserve socket payload data', async () => {
    const sent = [];
    await Workflow.init(initializeServer({
        db: { execute: async () => ({ object: [{ name: 'notify', actions: {
            '$socket.send': { execute: 'notification', organizationId: 'forged', host: 'forged.test', socket: { purpose: 'application data' } }
        } }] }) },
        send: data => { sent.push(data); return { unrelated: 'transport result' }; },
        socket: { send() { assert.fail('Workflow must use server.send'); } }
    }));
    const envelope = { execute: 'workflow.notify', organizationId: 'org', host: 'example.test', socket: { purpose: 'input data' } };
    assert.equal(await Workflow.execute(envelope), envelope);
    assert.equal(envelope.error, undefined);
    assert.equal(sent[0].organizationId, 'org');
    assert.equal(sent[0].host, 'example.test');
    assert.deepEqual(sent[0].socket, { purpose: 'application data' });
    assert.equal(sent[1], envelope);
});

test('workflow scope is never inferred from an ordinary socket payload field', async () => {
    const sent = [];
    await Workflow.init(initializeServer({
        db: { execute() { assert.fail('Missing top-level scope must stop before lookup'); } },
        send: data => sent.push(data)
    }));
    const envelope = { execute: 'workflow.notify', socket: { organizationId: 'org', host: 'example.test' } };
    const result = await Workflow.execute(envelope);
    assert.match(result.error[0], /organizationId and host are required/);
    assert.equal(result.socket, envelope.socket);
    assert.equal(sent[0], envelope);
});

test("unique workflow marks a match owned by another object as unavailable", async () => {
	const { server } = createServer([{ _id: "another-user" }]);
	await initializeWorkflow(server);
	const envelope = {
		uuid: "request-2",
		organizationId: "org-1", host: "example.test",
		socket: { purpose: "ordinary payload" },
		execute: "workflow.unique",
		unique: [{
			array: "users",
			key: "email",
			value: "person@example.test",
			object: "current-user"
		}]
	};

	await server.listener("workflow")(envelope);

	assert.equal(envelope.unique, false);
});

test("unique workflow allows the current object's own value", async () => {
	const { server } = createServer([{ _id: "current-user" }]);
	await initializeWorkflow(server);
	const envelope = {
		uuid: "request-3",
		organizationId: "org-1", host: "example.test",
		socket: { purpose: "ordinary payload" },
		execute: "workflow.unique",
		unique: [{
			array: "users",
			key: "email",
			value: "person@example.test",
			object: "current-user"
		}]
	};

	await server.listener("workflow")(envelope);

	assert.equal(envelope.unique, true);
});

test("unique workflow rejects another match even when the first belongs to the current object", async () => {
	const { server } = createServer([{ _id: "current-user" }, { _id: "another-user" }]);
	await initializeWorkflow(server);
	const envelope = {
		execute: "workflow.unique",
		organizationId: "org-1", host: "example.test",
		unique: [{ array: "users", key: "email", value: "person@example.test", object: "current-user" }]
	};
	await Workflow.execute(envelope);
	assert.equal(envelope.error, undefined);
	assert.equal(envelope.unique, false);
});

test('execution and response-delivery failures accumulate on the payload without logging', async t => {
    t.mock.method(console, 'error', () => assert.fail('Workflow API failures belong on the payload'));
    await Workflow.init(initializeServer({
        db: { execute: async () => ({ object: [] }) },
        send() { throw Error('response unavailable'); }
    }));
    const response = await Workflow.execute({ execute: 'workflow.missing', organizationId: 'org', host: 'example.test', error: ['earlier failure'] });
    assert.deepEqual(response.error, ['earlier failure', "Workflow 'missing' was not found.", 'response unavailable']);
});

test('AST execution failures append to the workflow payload error array', async t => {
    t.mock.method(console, 'error', () => assert.fail('Workflow API failures belong on the payload'));
    await Workflow.init(initializeServer({
        db: { execute: async () => ({ object: [{ name: 'fails', actions: { '$throw': 'AST action failed' } }] }) },
        send: async data => data
    }));
    const response = await Workflow.execute({ execute: 'workflow.fails', organizationId: 'org', host: 'example.test', error: ['earlier failure'] });
    assert.deepEqual(response.error, ['earlier failure', 'AST action failed']);
});

test('response delivery error envelopes accumulate without duplicating the workflow errors', async () => {
    await Workflow.init(initializeServer({
        db: { execute: async () => ({ object: [{ name: 'ok', actions: {} }] }) },
        send: async () => ({ error: ['delivery rejected'] })
    }));
    const response = await Workflow.execute({ execute: 'workflow.ok', organizationId: 'org', host: 'example.test', error: ['earlier failure'] });
    await Promise.resolve();
    assert.deepEqual(response.error, ['earlier failure', 'delivery rejected']);
});

test('workflow names cannot replace reserved envelope properties', async () => {
	const service = await Workflow.init(initializeServer({ db: { execute: async () => assert.fail('Reserved names must be rejected before lookup') }, send: payload => payload }));
	const response = await service.execute({ execute: 'workflow.success', success: false });
	assert.match(response.error[0], /reserved by the response envelope/);
	assert.equal(response.success, false);
});
