/********************************************************************************
 * Copyright (C) 2026 CoCreate and Contributors.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 ********************************************************************************/

import evaluate, { resolveExecution } from "@cocreate/evaluate";

let server;

const RESERVED_RESPONSE_KEYS = new Set([
	"execute", "method", "success", "error", "data", "responseData",
	"status", "statusText", "uuid", "organizationId", "host", "socket",
	"socketId", "clientId", "broadcast", "broadcastClient", "update",
	"array", "object", "storage", "database", "workflow", "endpoint",
	"url", "headers", "timeout", "searchParams", "encoding", "filter",
	"query", "event", "request", "response", "organization", "key",
	"config", "name", "type", "action"
]);

function errorHandler(data, error) {
    if (!Array.isArray(data.error)) data.error = data.error === undefined ? [] : [data.error];
    const errors = error?.errors ?? error?.message ?? error;
    data.error.push(...(Array.isArray(errors) ? errors : [errors]));
    data.success = false;
    return data;
}

/**
 * Loads a workflow record by the workflow name in the execute path,
 * evaluates it through CoCreate Evaluate, and writes evaluated data
 * back to the same invocation payload.
 * Errors are appended to the payload's error array.
 *
 * Invocation shape: { execute: "workflow.<name>", <name>: [ ...inputs ] | data, organizationId, host }
 * Workflow record shape: { uuid, name, enabled, actions }
 * @private
 * @environment server
 */
async function executeWorkflow(payload = {}) {
	try {
		if (!server?.db?.execute) {
			throw new Error("CoCreate Workflow has not been initialized with a server.");
		}

		const executeParts = String(resolveExecution(payload) || "").split(".");
		const workflowName = executeParts[0] === "workflow"
			? executeParts[1]
			: "";
		if (!workflowName) {
			throw new Error("A workflow name is required in execute workflow.<name>.");
		}
		if (RESERVED_RESPONSE_KEYS.has(workflowName) || ["__proto__", "prototype", "constructor"].includes(workflowName)) {
			throw new Error(`Workflow name '${workflowName}' is reserved by the response envelope.`);
		}

		const organizationId = payload.organizationId;
		const host = payload.host;
		if (!organizationId || !host) {
			throw new Error("organizationId and host are required to run a workflow.");
		}

		const workflowQuery = {
			execute: "db.object.read",
			array: "workflows",
			organizationId,
			host
		};
		workflowQuery.filter = {
			query: { name: workflowName },
			limit: 2
		};

		const response = await server.db.execute(workflowQuery);

		const workflowDefinitions = Array.isArray(response?.object)
			? response.object
			: response?.object ? [response.object] : [];
		if (workflowDefinitions.length > 1) {
			throw new Error(`Workflow name '${workflowName}' is ambiguous; workflow names must be unique within an organization.`);
		}
		const workflowDefinition = workflowDefinitions[0];

		if (!workflowDefinition) {
			throw new Error(`Workflow '${workflowName}' was not found.`);
		}
		if (workflowDefinition.enabled === false) {
			throw new Error(`Workflow '${workflowName}' is disabled.`);
		}
		if (!workflowDefinition.actions || typeof workflowDefinition.actions !== "object") {
			throw new Error(`Workflow '${workflowName}' has no actions object.`);
		}

		await evaluate({ executeAST: workflowDefinition, payload });
		if (payload.data !== undefined) payload[workflowName] = payload.data;
		if (!payload.error?.length) payload.success = true;
	} catch (error) {
		errorHandler(payload, error);
	}

	return payload;
}

/**
 * Execute a workflow and send its single final response unless send is disabled.
 * Nested workflows execute internally; they do not send intermediate responses.
 * @public
 * @environment server
 */
async function execute(payload = {}, { send = true } = {}) {
	await executeWorkflow(payload);
	if (!send) return payload;
	try {
		Promise.resolve(server.send(payload)).then(response => {
			if (response?.error && response.error !== payload.error) errorHandler(payload, response.error);
		}).catch(error => {
			errorHandler(payload, error);
		});
	} catch (error) {
		errorHandler(payload, error);
	}
	return payload;
}

const API = { execute };

/**
 * Binds server services and returns the workflow execution API.
 *
 * @public
 * @environment server
 */
async function init(Server) {
	if (!Server?.db?.execute) {
		throw new Error("CoCreate Workflow requires Server.db.execute.");
	}
	server = Server;
	evaluate.init(Server);
	return API;
}

const Workflow = { init, execute };

export { init, execute };
export default Workflow;

/**
 *
 * @name default
 * @kind member
 * @public
 * @environment server
 */

/**
 * Loads and executes organization-scoped workflow records using CoCreate Evaluate's AST format.
 *
 * @module workflow
 * @environment server
 */

/**
 * Default export contract for this module.
 *
 * @name api-default-export
 * @kind member
 * @default-export
 * @environment server
 * @example
 * ```json
 * "Workflow"
 * ```
 */
