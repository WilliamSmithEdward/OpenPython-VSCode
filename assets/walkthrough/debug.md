# Zero-Dependency Step Debugging

Press **F5** in any Python file—or click **Debug Current File** in the OpenPython Launchpad—to start debugging with no external Python packages installed.

- Supports conditional breakpoints, hit-count breakpoints, logpoints (`{expr}`), exception breakpoints, `skipFiles`, expandable variables, Set Value, and Inline Values.
- For containers or remote processes, configure `pathMappings` or `request: "attach"` in `launch.json`.
