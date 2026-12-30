# Notes for coding agents

Before any work here, read `CLAUDE.md` in full and follow it. It is the only source for how work is done in this repository.

## Code Review Rules

`REVIEW_RULES.md` is the one source for reviews; read it in full first. In short:

- Ask for changes if the change could harm a person, lose or change a record, give a wrong figure, expose private data or a key, or change behaviour without a recorded decision of the owner, or weakens a test, check, guard or hosting setting.
- Ask for changes if it hides a fault instead of fixing the cause, claims a fix without a test, or is clearly more complex than it needs to be.
- Ask for changes if the 3-Path Innovation Brief is missing or not honest, or if Path A was built without evidence that Paths B and C break a platform limit, security or reliability.
- Every review must end with one concrete upgrade or simplification idea, in two or three sentences. It never blocks; the owner decides.
- Path A with that evidence, a hold set by the owner, and an honest "not solved" are not faults.
- Your verdict is advice, never the owner's approval.
