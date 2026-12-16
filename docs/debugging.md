# Debugging

## Frontend

Pick one action you can reproduce. What did you expect to see, and what did you see instead? Look
for the first place where the running code does something different from what you expected.

| What am I trying to find?                       | Where to start                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| The UI looks wrong, but nothing threw.          | [Trace a value without an exception](#trace-a-value-without-an-exception) |
| I can see `mutate()`. Where's the POST?         | [Trace the request](#trace-the-request)                                   |
| The UI shows an error but the Console is quiet. | [Pause in the error handler](#pause-in-the-error-handler)                 |
| The stack is a wall of text.                    | [Read the stack trace](#read-the-stack-trace)                             |
| What was the value when the code failed?        | [Pause where the error starts](#pause-where-the-error-starts)             |
| What did this function actually receive?        | [Inspect a value in the Console](#inspect-a-value-in-the-console)         |
| Why did the editor let me do that?              | [Check the type against the API](#check-the-type-against-the-api)         |

### Trace the request

**Before retrying a failed save, check whether the write succeeded.** The UI can report a failure
after the server has saved the data. Retrying might create a second record.

Open browser DevTools, select **Network**, and filter to **Fetch/XHR** or **XHR**. Reproduce the
problem with local data you can safely change.

- **No request?** Pause in the event handler. Does it run? Does a condition return early?
- **Unexpected request?** Compare the method, URL, and payload with the values in the form.
- **Unexpected response?** Check the status and response body. Check the order of requests too. A
  successful POST followed by a failed GET tells you which part of the save to investigate.
- **Expected response, wrong UI?** Follow the returned value into the code that consumes it.

#### Finding the request behind a generated hook

If the component only calls something like `save.mutate({ id, data })`, the request lives in the
[generated API client](../frontend/src/api/generated/). Here's how to find it without reading the
whole generated file.

1. Find where the component assigns `save`. The Orval hook configures the mutation when the
   component renders. The call to `save.mutate(...)` runs it later.
2. Use **Go to Definition** (Cmd+click on Mac) on the hook. Follow the mutation options helper
   passed to `useMutation` and find its `mutationFn`.
3. Follow the variables from `mutate(...)` through `mutationFn` into the request function it calls.
   Look for `method`, `url`, and `data`. Compare where each value ended up with what you saw in
   Network. For example, an ID might go into the URL while the edited fields go into the body.

### Pause in the error handler

TanStack Query awaits the `onSuccess` callback configured on the mutation hook. If that callback
throws or returns a promise that rejects, TanStack Query passes the error to the hook's `onError`. A
handler that only looks for an API error message can turn a useful JavaScript exception into “Failed
to save.”

**What if there's no `onError`?** By default, `mutate()` handles the promise rejection internally
either way. The hook still exposes `save.isError` and `save.error` on the next render. There may be
no uncaught exception in the Console. You can temporarily add an `onError` callback to inspect the
error. If the caller uses `await save.mutateAsync(...)`, the caller receives a rejected promise, so
check its `catch` block too.

1. Open DevTools on the running app. Use **Debugger** in Firefox or **Sources** in Chrome. An IDE
   breakpoint only works if the IDE's debugger is attached to the browser.
2. Open the component file (Cmd+P on Mac). Click the line number of the first statement **inside**
   `onError`, before the handler converts the error into a message.
3. Trigger the action. When execution pauses, press **Esc** to open the
   [Firefox split console](https://firefox-source-docs.mozilla.org/devtools-user/web_console/split_console/index.html)
   or [Chrome Console drawer](https://developer.chrome.com/docs/devtools/console/reference).
4. Evaluate these expressions one at a time. Use the parameter name from your callback in place of
   `err`. The Console can access local variables in the selected stack frame.

   ```js
   err;
   err.message;
   err.response?.status;
   err.response?.data;
   console.log(err.stack);
   ```

An Axios error can carry a server response in `err.response`. A JavaScript `TypeError` typically
won't. A network failure can also leave `response` undefined, so check the message and Network tab
before drawing conclusions.

#### When the browser and editor line numbers disagree

Vite transforms TypeScript and JSX into JavaScript. Source maps help DevTools display the original
source, but a raw stack trace can still refer to the transformed code. If the lines don't match or a
breakpoint disappears after a hot reload, put a temporary
[`debugger;` statement](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/debugger)
directly in the component in your editor.

```ts
const save = useSaveItem({
  mutation: {
    onError: (err) => {
      debugger;
      // Existing error handling continues here.
    },
  },
});
```

Save the file, keep DevTools open, and trigger the action. The browser pauses at the statement even
if it can't map the line back to your editor. Remove it when you're done.

### Read the stack trace

If typing `err.stack` gives you a quoted string full of literal `\n` characters, print it.

```js
console.log(err.stack);
```

For a long stack, start with just the frames from the app's source directory.

```js
console.log(
  err.stack
    .split('\n')
    .filter((line) => line.includes('/src/'))
    .join('\n')
);
```

Each frame identifies a function and a location. In `edit-item.tsx:42:17`, the last two numbers are
the line and column. Start at the top and find the first frame you recognize in application code.
Read downward to see who called it. Bring back the full stack when you want to know what a library
did between two of your functions.

Suppose a form reports “Failed to save,” but `err.message` says `value.trim is not a function`.
Here's a shortened stack.

```text
formatLabel           labels.ts:8:16
onSuccess             edit-item.tsx:42:5
execute               TanStack Query
…
handleSave            edit-item.tsx:65:3
```

Read upward from `handleSave`. The mutation reached `onSuccess`, which called `formatLabel`. The top
frame tells you where `.trim()` failed. The next frame tells you where to look for the argument that
`formatLabel` received.

### Pause where the error starts

**The place that handles an error can be several function calls away from the place that threw it.**
By the time you pause in `onError`, `formatLabel` has exited. Its parameter `value` is out of scope.
The stack trace records where the code ran, but it can't give you those local variables back.

1. **Resume** execution and remove the breakpoint in the handler.
2. Put the next breakpoint on the line that throws. The browser pauses **before** it executes. You
   can also insert `debugger;` immediately above the expression.
3. Reproduce the problem. Before stepping forward, predict what each input should contain and
   inspect it in the Console.

```ts
function formatLabel(value: string) {
  debugger;
  return value.trim();
}
```

If you need to pause inside a one-line arrow function, you can temporarily expand the function body
to make room for `debugger;`. Remember to add an explicit `return` when you add braces.

### Inspect a value in the Console

While paused, press **Esc** in the debugger. Replace `value` with a variable in the selected frame.
Start with the value itself, then ask a specific question about it.

```js
value;
typeof value;
value === undefined;
value === null;
Array.isArray(value);
Object.keys(value ?? {});
```

`typeof` reports `"object"` for arrays, plain objects, and even `null`. Use the other checks to
distinguish them. If you expected a method, check whether it's callable with an expression like
`typeof value?.trim`. You can do this without running the method again.

Suppose you expected `"Fiction"` and see `{ id: 7, name: "Fiction" }`. You've explained why
`.trim()` threw. Now find out why the whole object arrived there. Select the caller in the
debugger's **Call Stack** if it's available, or move the breakpoint to the call site and reproduce.
What did the caller pass? Was the value already wrong when the caller received it?

If the input looks right, **Step over** the line and inspect the result. If the unexpected change
happens inside a function on that line, **Step into** it on the next run or set a breakpoint there.

### Trace a value without an exception

Start where the symptom is visible. For example, if a button stays disabled, pause in the component
where it computes `disabled`. Evaluate each part of the condition separately in the Console. For
`disabled={!isValid || isPending}`, check `isValid` and `isPending` individually. Once you find the
unexpected value, follow just that value back to its source.

- **A prop** — Check what the parent passes to the component.
- **Form state** — Pause in the change handler. Compare the input with the value passed to the state
  setter, then inspect the state on the next render.
- **Query data** — Compare the response in Network with the cached value and the fields the
  component reads. If a write appears to have no effect, compare the full query keys used to read
  and update the data, including filters. Two valid keys can point to different entries.

Once you find a point where the value still looks right, follow it forward to the first unexpected
change. After a fix, repeat the original action before reloading the page. A reload can hide a
missed update. Remove temporary breakpoints and `debugger;` statements.

### Check the type against the API

When the browser shows a different shape than the editor promised, hover over the variable in the
IDE. Follow its type back to the point where the code first made that assumption. Watch for a
handwritten type argument or an `as` assertion. Neither validates data at runtime.

For a cache update, find the generated query that populated the cache. In its Orval module, look for
the matching type ending in `QueryResult`. Hover over it to see the resolved type. To trace it by
hand, follow the function name inside `ReturnType<typeof ...>` to the request, then follow the type
inside `customInstance<...>` to its fields in the generated schemas.

For example, suppose a list endpoint returns `{ items: Item[]; total: number }`. Compare what the
editor allows when you supply your own type with what it catches using the generated alias.

```ts
queryClient.setQueryData<Item[]>(key, (data) => data?.filter(isVisible));
queryClient.setQueryData<ListItemsQueryResult>(key, (data) => data?.filter(isVisible));
```

The first line tells TypeScript to assume an array. The second flags `.filter()` because the array
lives inside the response object. If the error mentions `NoInfer<ListItemsQueryResult>`, read the
type inside `NoInfer`. The alias follows the endpoint when the client is regenerated, so a response
shape change can surface in the editor before anyone runs the code.

## Backend

TBD
