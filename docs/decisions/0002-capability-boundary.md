# ADR 0002 — Start with a single side-effect-free tool

**Accepted for the first runtime slice.** Use the packaged headless profile with a fixed override and disable tools with file, process, network, delegation, or configuration effects. Test both the advertised catalog and a model attempt to call a shell. The trusted launcher can run only DeepSeek Harness with fixed flags. The model cannot submit launcher arguments.

Do not rely on flags or prompt language to isolate arbitrary commands. Future repository operations require a separate OS-enforced worker, verified denial semantics, and a structured approval flow. No user-provided plugin paths enter this prototype.
