# Tasks: DOM Module TypeScript Library Conversion

**Input**: Design documents from `/specs/001-currently-we-have/`
**Prerequisites**: plan.md (required), research.md, data-model.md, quickstart.md

## Execution Flow (main)
```
1. Load plan.md from feature directory
   → Extract: TypeScript 5.0+, Jest testing, Chrome Extension APIs
2. Load optional design documents:
   → data-model.md: 15 interfaces from Python dataclasses
   → research.md: 8 Python files to convert
   → quickstart.md: Library structure and integration patterns
3. Generate tasks by category:
   → Setup: TypeScript project, dependencies, configuration
   → Tests: Unit tests for each module
   → Core: Convert Python files to TypeScript
   → Integration: Chrome API adapters
   → Polish: Type definitions, documentation
4. Apply task rules:
   → Different files = mark [P] for parallel
   → Same file = sequential (no [P])
5. Number tasks sequentially (T001, T002...)
6. Return: SUCCESS (tasks ready for execution)
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Convention
Library structure at `browser_use/dom_ts/`:
- `src/` - TypeScript source files
- `tests/` - Jest test files
- `dist/` - Compiled output

## Phase 3.1: Setup
- [x] T001 Create browser_use/dom_ts directory structure with src/, tests/, dist/
- [x] T002 Initialize TypeScript project with package.json and dependencies (typescript, @types/chrome, jest, ts-jest)
- [x] T003 Configure tsconfig.json for library mode with snake_case method support
- [x] T004 [P] Configure jest.config.js for testing with Chrome API mocks
- [x] T005 [P] Create src/index.ts with library exports structure

## Phase 3.2: Core Type Definitions
**Convert Python dataclasses to TypeScript interfaces (from data-model.md)**
- [x] T006 Create src/views.ts with NodeType enum and DOMRect interface
- [x] T007 Add CurrentPageTargets and TargetAllTrees interfaces to src/views.ts
- [x] T008 Add EnhancedAXNode and EnhancedAXProperty interfaces to src/views.ts
- [x] T009 Add EnhancedSnapshotNode interface to src/views.ts
- [x] T010 Add EnhancedDOMTreeNode interface (main node type) to src/views.ts
- [x] T011 Add SimplifiedNode and PropagatingBounds interfaces to src/views.ts
- [x] T012 Add SerializedDOMState and DOMInteractedElement interfaces to src/views.ts
- [x] T013 Add CDP type definitions (TargetInfo, AXNode, etc.) to src/views.ts
- [x] T014 Add all constants (DISABLED_ELEMENTS, DEFAULT_INCLUDE_ATTRIBUTES, etc.) to src/views.ts

## Phase 3.3: Utility Functions and Helpers
**Convert simple Python modules first**
- [x] T015 [P] Create src/utils.ts with cap_text_length function from utils.py
- [x] T016 [P] Create src/enhancedSnapshot.ts with build_snapshot_lookup and helper functions from enhanced_snapshot.py

## Phase 3.4: Serializer Components
**Convert serializer directory modules**
- [x] T017 [P] Create src/serializer/paintOrder.ts with Rect, RectUnionPure, PaintOrderRemover classes from paint_order.py
- [x] T018 [P] Create src/serializer/clickableElements.ts with ClickableElementDetector class from clickable_elements.py
- [x] T019 Create src/serializer/serializer.ts with DOMTreeSerializer class from serializer.py

## Phase 3.5: Main Service Implementation
**Convert core DomService with Chrome API adaptations**
- [x] T020 Create src/service.ts with DomService class structure from service.py
- [x] T021 Implement _get_targets_for_page method with chrome.tabs and chrome.webNavigation APIs
- [x] T022 Implement _get_viewport_ratio method with chrome.scripting.executeScript
- [x] T023 Implement _build_enhanced_ax_node method preserving Python logic
- [x] T024 Implement is_element_visible_according_to_all_parents method
- [x] T025 Implement _get_ax_tree_for_all_frames with chrome.debugger API or ARIA fallback
- [x] T026 Implement _get_all_trees method with custom DOM snapshot capture
- [x] T027 Implement get_dom_tree method preserving iframe traversal logic
- [x] T028 Implement get_serialized_dom_tree method with serializer integration

## Phase 3.6: Chrome API Adapters
**Create helpers for Chrome Extension API integration**
- [x] T029 [P] Create src/chrome/domCapture.ts with captureSnapshot function replacing CDP DOMSnapshot
- [x] T030 [P] Create src/chrome/accessibilityTree.ts with getAccessibilityTree using chrome.debugger or ARIA
- [x] T031 [P] Create src/chrome/frameUtils.ts with frame enumeration and communication helpers
- [x] T032 [P] Create src/chrome/contentScript.ts with DOM traversal functions for content script context

## Phase 3.7: Testing
**Create Jest tests for each module**
- [ ] T033 [P] Create tests/views.test.ts with interface validation tests
- [ ] T034 [P] Create tests/utils.test.ts for utility function tests
- [ ] T035 [P] Create tests/enhancedSnapshot.test.ts for snapshot processing tests
- [ ] T036 [P] Create tests/paintOrder.test.ts for geometry algorithm tests
- [ ] T037 [P] Create tests/clickableElements.test.ts for interactivity detection tests
- [ ] T038 [P] Create tests/serializer.test.ts for DOM serialization tests
- [ ] T039 Create tests/service.test.ts for DomService integration tests
- [ ] T040 [P] Create tests/setup.ts with Chrome API mock configuration

## Phase 3.8: Computed Properties and Methods
**Implement complex methods and getters for EnhancedDOMTreeNode**
- [x] T041 Add computed properties (xpath, tag_name, is_actually_scrollable) to EnhancedDOMTreeNode class
- [x] T042 Add utility methods (get_all_children_text, llm_representation) to EnhancedDOMTreeNode
- [x] T043 Add hash functions (element_hash, parent_branch_hash) to EnhancedDOMTreeNode

## Phase 3.9: Library Packaging
**Prepare for distribution**
- [x] T044 Update src/index.ts with all public exports (classes, interfaces, functions, constants)
- [x] T045 [P] Generate TypeScript declaration files (.d.ts) with build script
- [x] T046 [P] Create README.md with integration instructions for Chrome extensions
- [x] T047 [P] Add example integration code in examples/chrome-extension-integration.ts
- [x] T048 Configure package.json for NPM publishing or local linking

## Phase 3.10: Validation and Polish
**Ensure compatibility with Python version**
- [ ] T049 Validate serialized output matches Python format
- [ ] T050 Performance test with 10,000 element pages (target: <5 seconds)
- [ ] T051 Test cross-origin iframe handling
- [ ] T052 Validate shadow DOM processing
- [ ] T053 Test with real Chrome extension integration
- [ ] T054 Run all tests and ensure 100% pass rate

## Dependencies
- T001-T005 (Setup) must complete first
- T006-T014 (Type definitions) before any implementation
- T015-T016 (Utils) can run parallel with T017-T018 (Serializers)
- T019 (Main serializer) depends on T017-T018
- T020-T028 (Service) depends on T006-T014 and T019
- T029-T032 (Chrome adapters) can run in parallel after T006-T014
- T033-T040 (Tests) can start after corresponding implementation
- T041-T043 depends on T010 (EnhancedDOMTreeNode interface)
- T044-T048 (Packaging) after all implementation
- T049-T054 (Validation) must run last

## Parallel Execution Examples

### Parallel Group 1: After Setup
```
# Launch T004-T005 together:
Task: "Configure jest.config.js for testing with Chrome API mocks"
Task: "Create src/index.ts with library exports structure"
```

### Parallel Group 2: Utility Modules
```
# Launch T015-T018 together after type definitions:
Task: "Create src/utils.ts with cap_text_length function"
Task: "Create src/enhancedSnapshot.ts with build_snapshot_lookup"
Task: "Create src/serializer/paintOrder.ts with geometry classes"
Task: "Create src/serializer/clickableElements.ts with detector"
```

### Parallel Group 3: Chrome Adapters
```
# Launch T029-T032 together:
Task: "Create src/chrome/domCapture.ts with captureSnapshot"
Task: "Create src/chrome/accessibilityTree.ts with getAccessibilityTree"
Task: "Create src/chrome/frameUtils.ts with frame helpers"
Task: "Create src/chrome/contentScript.ts with DOM traversal"
```

### Parallel Group 4: Tests
```
# Launch T033-T038, T040 together:
Task: "Create tests/views.test.ts with interface validation"
Task: "Create tests/utils.test.ts for utility functions"
Task: "Create tests/enhancedSnapshot.test.ts for snapshot"
Task: "Create tests/paintOrder.test.ts for geometry"
Task: "Create tests/clickableElements.test.ts for interactivity"
Task: "Create tests/serializer.test.ts for serialization"
Task: "Create tests/setup.ts with Chrome API mocks"
```

## Notes
- Preserve ALL Python function/class/method names (use snake_case)
- Each Python file maps to exactly one TypeScript file
- Chrome API calls replace CDP commands per research.md mapping
- Library will be imported by existing extensions, not run standalone
- Focus on exact algorithm preservation from Python

## Validation Checklist
- [x] All 8 Python files have corresponding TypeScript tasks
- [x] All 15 interfaces from data-model.md included
- [x] Chrome API replacements for all 7 CDP commands
- [x] Tests for each module
- [x] Parallel tasks are truly independent
- [x] Each task specifies exact file path
- [x] No parallel tasks modify same file