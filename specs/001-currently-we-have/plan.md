
# Implementation Plan: Exact Python to TypeScript DOM Module Conversion

**Branch**: `001-currently-we-have` | **Date**: 2025-09-23 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-currently-we-have/spec.md`

## Execution Flow (/plan command scope)
```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Fill the Constitution Check section based on the content of the constitution document.
4. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
5. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
6. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, `GEMINI.md` for Gemini CLI, `QWEN.md` for Qwen Code or `AGENTS.md` for opencode).
7. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
8. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
9. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:
- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary
Exact line-by-line conversion of browser_use/dom Python module (8 files, 2000+ lines) to TypeScript as a standalone library for integration into existing Chrome Extensions. Preserves ALL Python class names, method names (snake_case), and algorithms while replacing CDP calls with Chrome Extension APIs. The library will be imported and used by existing Chrome extension applications without requiring its own extension infrastructure.

## Technical Context
**Language/Version**: TypeScript 5.0+
**Primary Dependencies**: Chrome Extension APIs (provided by host extension)
**Storage**: N/A (in-memory processing only)
**Testing**: Jest with Chrome API mocks
**Target Platform**: Chrome/Chromium browsers (version 110+)
**Project Type**: Library (imported by existing Chrome extensions)
**Performance Goals**: Match Python performance - 5 seconds for 10,000 elements
**Constraints**: Must work within host extension's permissions and context
**Scale/Scope**: 8 Python files → 8 TypeScript files, ~2000 lines of code
**Conversion Strategy**: Exact 1:1 mapping preserving all names and logic
**Integration Model**: NPM package or direct import into existing extensions

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

No specific constitution principles defined - proceeding with general best practices:
- ✅ Library-first approach (creating standalone DOM processing library)
- ✅ Clear separation of concerns (DOM processing separate from extension logic)
- ✅ Testable design (unit testable TypeScript modules)
- ✅ Well-defined interfaces (matching Python API surface)

## Project Structure

### Documentation (this feature)
```
specs/[###-feature]/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (browser_use/dom_ts/)
```
# Library structure (no Chrome extension scaffolding)
src/
├── service.ts           # DomService class
├── views.ts            # All TypeScript interfaces
├── utils.ts            # Utility functions
├── enhancedSnapshot.ts # Snapshot processing
└── serializer/
    ├── serializer.ts
    ├── clickableElements.ts
    └── paintOrder.ts

tests/
├── *.test.ts           # Jest unit tests

dist/                   # Compiled output
├── index.js           # Main export
└── index.d.ts         # TypeScript definitions
```

**Structure Decision**: Option 1 (Single project - TypeScript library)

## Phase 0: Outline & Research
1. **Extract unknowns from Technical Context** above:
   - For each NEEDS CLARIFICATION → research task
   - For each dependency → best practices task
   - For each integration → patterns task

2. **Generate and dispatch research agents**:
   ```
   For each unknown in Technical Context:
     Task: "Research {unknown} for {feature context}"
   For each technology choice:
     Task: "Find best practices for {tech} in {domain}"
   ```

3. **Consolidate findings** in `research.md` using format:
   - Decision: [what was chosen]
   - Rationale: [why chosen]
   - Alternatives considered: [what else evaluated]

**Output**: research.md with all NEEDS CLARIFICATION resolved

## Phase 1: Design & Contracts
*Prerequisites: research.md complete*

1. **Extract entities from feature spec** → `data-model.md`:
   - Entity name, fields, relationships
   - Validation rules from requirements
   - State transitions if applicable

2. **Generate API contracts** from functional requirements:
   - For each user action → endpoint
   - Use standard REST/GraphQL patterns
   - Output OpenAPI/GraphQL schema to `/contracts/`

3. **Generate contract tests** from contracts:
   - One test file per endpoint
   - Assert request/response schemas
   - Tests must fail (no implementation yet)

4. **Extract test scenarios** from user stories:
   - Each story → integration test scenario
   - Quickstart test = story validation steps

5. **Update agent file incrementally** (O(1) operation):
   - Run `.specify/scripts/bash/update-agent-context.sh claude`
     **IMPORTANT**: Execute it exactly as specified above. Do not add or remove any arguments.
   - If exists: Add only NEW tech from current plan
   - Preserve manual additions between markers
   - Update recent changes (keep last 3)
   - Keep under 150 lines for token efficiency
   - Output to repository root

**Output**: data-model.md, /contracts/*, failing tests, quickstart.md, agent-specific file

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Exact File Conversion Tasks**:

Python → TypeScript File Mapping:
1. `views.py` → `views.ts` (15 dataclasses, 500+ lines)
2. `utils.py` → `utils.ts` (1 function)
3. `enhanced_snapshot.py` → `enhancedSnapshot.ts` (3 functions)
4. `service.py` → `service.ts` (DomService class, 8 methods)
5. `serializer/serializer.py` → `serializer/serializer.ts` (DOMTreeSerializer, 10+ methods)
6. `serializer/clickable_elements.py` → `serializer/clickableElements.ts` (ClickableElementDetector)
7. `serializer/paint_order.py` → `serializer/paintOrder.ts` (3 classes: Rect, RectUnionPure, PaintOrderRemover)

**CDP → Chrome API Replacements**:
- `Target.getTargets()` → `chrome.tabs.query() + chrome.webNavigation.getAllFrames()`
- `Page.getLayoutMetrics()` → Content script: `window.devicePixelRatio`
- `DOMSnapshot.captureSnapshot()` → Custom DOM traversal in content script
- `Accessibility.getFullAXTree()` → `chrome.debugger` API or ARIA fallback
- `Runtime.evaluate()` → `chrome.scripting.executeScript()`
- `DOM.getDocument()` → Content script: `document` access

**Task Ordering**:
1. Setup TypeScript project structure
2. Convert data models (views.ts) - exact field mapping
3. Convert utility functions (utils.ts)
4. Convert snapshot processing (enhancedSnapshot.ts)
5. Convert geometry classes (paintOrder.ts)
6. Convert clickable detector (clickableElements.ts)
7. Convert main serializer (serializer.ts)
8. Convert DomService with CDP replacements (service.ts)
9. Create library exports in index.ts
10. Build TypeScript definitions (.d.ts files)
11. Add Jest tests matching Python tests
12. Validate output compatibility
13. Package as importable library (no extension manifest needed)

**Estimated Output**: 40-45 tasks covering exact conversion of all Python code

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (run tests, execute quickstart.md, performance validation)

## Complexity Tracking
*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |


## Progress Tracking
*This checklist is updated during execution flow*

**Phase Status**:
- [x] Phase 0: Research complete (/plan command)
- [x] Phase 1: Design complete (/plan command)
- [x] Phase 2: Task planning complete (/plan command - describe approach only)
- [ ] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:
- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS
- [x] All NEEDS CLARIFICATION resolved (with reasonable defaults)
- [x] Complexity deviations documented (none required)

**Artifacts Created**:
- ✅ research.md - Exact Python→TypeScript mapping for all 8 files
- ✅ data-model.md - All 15 dataclasses converted to TypeScript interfaces
- ✅ quickstart.md - Library integration guide for existing extensions
- ✅ CLAUDE.md - Updated with conversion context

**Key Findings**:
- 8 Python files → 8 TypeScript files (exact structure preservation)
- 15 dataclasses → 15 TypeScript interfaces
- 7 CDP commands → Chrome Extension API replacements identified
- All class/method names preserved (snake_case maintained)
- Library design: Can be imported into any existing Chrome extension

---
*Based on Constitution v2.1.1 - See `/memory/constitution.md`*
