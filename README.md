# CoCreate Workflow

Server-side execution of organization-scoped workflow records using the shared CoCreate Evaluate AST runtime. Workflow records are independent of API provider records and can compose database operations, API calls and other server services.

## Initialization

```js
import Workflow from "@cocreate/workflow";

Server.workflow = await Workflow.init(Server);
```

The server supplies its initialized `evaluate`, `db` and `send` services. Workflow does not independently initialize Evaluate and has no direct runtime package dependencies.

## Workflow records

Store definitions in the organization's `workflows` array. For example:

```json
{
  "name": "example",
  "enabled": true,
  "actions": {
    "$payload.data": { "message": "Ready" }
  }
}
```

Invoke a workflow using its name in the execute operation:

```js
const result = await Server.workflow.execute({
  execute: "workflow.example",
  organizationId,
  host,
  example: { input: "value" }
});
```

Workflow resolves the name from the second segment of `execute`, queries the tenant's workflow records, rejects missing, duplicate, disabled or invalid definitions, and passes the complete definition and invocation to `server.evaluate({ executeAST, payload })`.

Names reserved by the response envelope are rejected. Evaluate owns AST execution, scope and service operators. Workflow returns the original payload and, when `payload.data` is defined, copies it to the named result property. Errors accumulate in the payload's error array.

## Response delivery and composition

The default execution path sends the resulting envelope through `server.send(payload)`. For internal execution where the caller handles response delivery:

```js
const result = await Server.workflow.execute(payload, { send: false });
```

Nested workflows can be composed through Evaluate's workflow service operator. Tenant scope and nested invocation behavior are managed by the shared server runtime.

## Client and HTTP invocation

Workflow is a server-only module. Client applications use CoCreate Elements' generic `data-prefix` bindings and Send to construct and submit the same execution envelope. No Workflow-specific client module, attributes or action registration are required.

HTTP callers can submit the same payload through the server's authorized transport. Organization and host context must be established by the server.

## Examples

- [Workflow definition](demo/workflow.json)
- [URL file import workflow](demo/fileFromUrl.json): fetches a URL, converts its bytes to Base64, fills file metadata and persists the file.
- [Documentation](docs/index.html)

## Development

Run `npm test` in the CoCreateJS workspace with the neighboring Evaluate checkout available. Server tests initialize the shared evaluator explicitly and exercise workflow execution, named results, nested calls and URL file imports.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[AGPL-3.0](LICENSE).
