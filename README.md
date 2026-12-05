# CoCreate Workflow

Server-side execution of organization-scoped workflow records with CoCreate Evaluate's AST format.
Workflow records are selected by their name in the socket execute operation and are independent of API provider records.

## Workflow record

Store records in the `workflows` array:

```json
{
  "_id": "workflow-record-id",
  "name": "notify-users",
  "description": "Loads recipients and sends a workflow message.",
  "enabled": true,
  "actions": {
    "recipients": {
      "$db.execute": {
        "execute": "db.object.read",
        "array": "users",
        "filter": {
          "query": { "_id": "$payload.notify-users.0.userId" },
          "limit": 1
        }
      }
    },
    "$data.recipients": "$actions.recipients.object"
  }
}
```

The record owns its name and AST. It does not require an `api_id`. Workflow
actions execute in declaration order, one at a time. `$actions` holds previous
action results. `$data` refers to the original socket envelope, so assignments
such as `$data.recipients` write directly onto the same object that is returned
to the client. There is no separate `data` mapping or output merge.

## Run a workflow

Initialize the module with the CoCreate server. The execute field identifies the
workflow; its same-named top-level property contains the input objects:

```js
import Workflow from "@cocreate/workflow";

Server.workflow = await Workflow.init(Server);
const result = await Server.workflow.execute({
  execute: "workflow.notify-users",
  organizationId,
  host,
  "notify-users": [{ userId: "user-record-id" }]
});

// result is the same envelope object; workflow data is in result["notify-users"].
```

Evaluate receives the complete invocation as `payload` and derives `$data` from
`payload[execute.split(".")[1]]` when that property exists, with `payload.data`
as a compatibility fallback when it does not. The workflow name in the
second execute segment is both the configured workflow name and its input/result
property. The server entry supplies `$server` and its
service roots by default; Workflow passes only additional roots such as
`$workflow`, `$clientInfo`, and the current action results as `sandbox` values.
Workflow names that collide with reserved envelope fields are rejected.
`$api.execute` is available when the corresponding server service is initialized.
`$workflow` contains the server-loaded workflow definition and provides
`execute()` for nested server-defined workflows. CRUD and socket calls are
scoped to the invocation's organization and host. `execute()` mutates and
returns the original envelope. Execution errors
are appended to the envelope's `error` array.

Workflow actions can await another server-defined workflow using `$workflow.execute`:

```json
{
  "vm": {
    "$workflow.execute": {
      "execute": "workflow.createVM",
      "data": { "cluster_id": "$data.0.cluster_id" }
    }
  },
  "$data.0.server": "$actions.vm.data.server"
}
```

Nested workflows inherit the caller's top-level organization and host. They execute
internally and return their envelopes to the parent without calling `server.send()`.
Client destinations and the outer request UUID are stripped from child requests.
Only the outer invocation sends a transport response; child errors stop the parent's
remaining actions. `$workflow` still refers to the current workflow definition.
Managed infrastructure workflows must start in a trusted platform context and
build CRUD requests from trusted configuration, including database and storage
selection. Tenant organization IDs are ownership metadata. VM creation alone
does not establish readiness: routing must wait for the server lifecycle to
report a healthy node and a verified public address.

The server sandbox also provides `$fetch` and `$URL` for native server-side
requests and URL parsing. File conversions are shared AST globals:
`$encodeContent`, `$decodeContent`, `$getContentType`, `$getExtension`,
`$getExtensions`, and `$isTextContentType`. Calls to async APIs are awaited by
`evaluateAsync`; methods such as `Response.arrayBuffer()` can be called using object
AST, for example `{ "$actions.response.arrayBuffer": [] }`.

## URL file workflow

[`demo/fileFromUrl.json`](./demo/fileFromUrl.json) defines `fileFromUrl`. Its
ordered AST actions fetch a URL, check the response, read its bytes, encode raw
Base64, fill in file metadata, upsert the file in the `files` array by host and
pathname, and replace the input with the saved record on the same
envelope. The workflow handler sends that envelope once after the actions finish.

The CoCreate App test page is `src/FileUploader.html`. It uses a generic workflow
form and CoCreate File's renderer, with no dependency on CoCreate URL Uploader or
File's special `importUrl` action:

```html
<form workflow="fileFromUrl">
  <input type="url" fileFromUrl-key="src" fileFromUrl-set-data="false"
         value="https://www.w3.org/Icons/w3c_home.png" required>
  <button type="submit" actions="validate, fileFromUrl">Import URL</button>
  <input id="imported-file" type="file" fileFromUrl-key="fileFromUrl"
         fileFromUrl-get-data="false" realtime="false" hidden>
</form>
<template file-for="imported-file">
  <p>{{object.name}} — {{object.size}} bytes</p>
</template>
```

The request key `src` builds the workflow input. The response controller's key
`fileFromUrl` selects the returned file from the response data.
Direction flags preserve the entered URL and exclude the output from requests.
CoCreate File renders the stored object. The demo accepts a destination directory
and cache/access policy and links to the saved pathname. The current host is used
unless explicitly supplied; files default to public caching when headers are omitted.
Importing the same host and pathname updates the existing record.

The wire format is `{ execute: "workflow.fileFromUrl", fileFromUrl: [{ src: url }] }`.
The result is the file object in `response.fileFromUrl`, containing `src` (raw
Base64), `name`, `size`, `content-type`, `directory`, `path`, and `pathname`.
The saved record also includes its database ID and host. Existing metadata is retained. Failures use the workflow envelope's `error` array.
Save the workflow record in the target organization and restart the server after
updating the sandbox bindings. The running client bundle must contain the shared
AST globals.

## Client workflow binding

Socket messages use `execute: "workflow.<name>"` and put the input under the
workflow name, such as `{ execute: "workflow.unique", unique: [...] }`. The
server registers the handler returned by `init()` on the `workflow` socket
event. It evaluates the same envelope and sends it back. Workflow input is
available as `$data`. Actions can update that input or set an explicit result
under `response[<name>]`; legacy workflows that set `response.data` are copied
to the named result property. If that result is an AST
expression string, the client evaluates it against the triggering element.

The `workflow` attribute declares one or more workflow names on a form scope.
It registers those names as Actions and initializes the workflow execute operation on the
form and descendant elements with an `input` AST. Workflow does not install
native event listeners. Forms remain action-driven and collect `{name}-key`
fields.

Use Events and AST to invoke a workflow from an input or another event source:

```html
<form workflow="unique">
  <input array="organizations" object="" key="host[0].name"
    unique-key="host.name" value-suffix=".CoCreateJS.com"
    input="$workflow('unique', $this)" />
</form>
```

The call sends the input's attributes and `getValue()` result under the workflow name.
Here, `key="host[0].name"` describes the input's data path, while
`unique-key="host.name"` independently tells this workflow which database path
to query. The workflow uses `$data.0.unique-key` as the filter key and
`$data.0.value` as the search value. This lets the form keep its own
field mapping while the workflow uses a database-appropriate path, such as a
dotted path that matches names inside an array. For this array input, the
workflow reads the item from `$data.0`.

`unique-key` is not a reserved Workflow attribute and the client does not give
it special behavior. It is ordinary input metadata included in the submitted
element attributes; the workflow AST decides how to use it. Workflow elements can accept
other metadata and values in the same way, use them to select arrays, keys,
filters, or actions, and write an explicit result to `payload[<workflowName>]`.
That result can be a scalar, a data object, or an AST expression string. The
client evaluates returned AST expression strings against the triggering
element, allowing a workflow to declaratively update the element, for example
with `$this.setAttribute('unique', false)`. Form-level Actions use
`{name}-key` fields to build their request object and map same-key results back
to those fields.

See [`demo/workflow.json`](demo/workflow.json) and the [documentation](docs/index.html).

## HTTP entrance

Inbound workflow payloads use the central Cluster HTTP transport, which resolves organization scope and authorizes before calling `server.workflow.execute`. Invoke a workflow with a payload such as `{ "execute": "workflow.example", "example": [{ "input": "value" }] }`.

`execute()` is the Workflow service entry point and the nested-workflow method. Workflow actions can compose server-defined workflows through `$workflow.execute`; the input data remains data and is not evaluated as a workflow definition.

`$clientInfo` is a snapshot of the originating connection's existing metadata when
its organization and authenticated user match the invocation. It does not expose a
socket object and is absent when the originating connection is unavailable locally.
Onboarding can use its coordinates, falling back to the user's stored location.

Workflow execution uses `server.workflow.execute(payload)`. Execution and response-delivery errors append to the payload's `error` array without replacing earlier entries or writing API failures to the console.

Call `server.workflow.execute(payload, { send: false })` when the caller needs the result internally and will handle its own response.
