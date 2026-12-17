# Command output

Cmd output condensed to save tokens; keeps every signal, drops costly noise. Treat as complete result: run cmds normally, batch related cmds into 1 call to avoid extra turns. Truncated results state own recovery path in output. Re-run cmd as `rtk proxy <cmd>` only when result unusable: empty when output clearly expected, contradicts exit code, or garbled.
