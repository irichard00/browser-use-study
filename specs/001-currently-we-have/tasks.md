# Tasks: Fix TypeScript Compilation Errors in DOM Module

**Input**: Design documents from `/specs/001-currently-we-have/`
**Prerequisites**: plan.md (required), research.md, data-model.md, quickstart.md

## Execution Flow (main)
```
1. Load plan.md from feature directory
   → Extract: TypeScript 5.0+, Chrome Extension APIs, Jest testing
2. Load optional design documents:
   → data-model.md: Interface updates and type fixes
   → research.md: Compilation error analysis
   → quickstart.md: Validation steps
3. Generate tasks by category:
   → Setup: Verify environment, dependencies
   → Tests: Create failing compilation tests
   → Core: Fix type errors in each file
   → Integration: Verify all fixes work together
   → Polish: Clean build, documentation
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
Library location: `browser_use/dom_ts/`
- Source files: `browser_use/dom_ts/src/`
- Tests: `browser_use/dom_ts/tests/`
- Config: `browser_use/dom_ts/tsconfig.json`

## Phase 1: Setup & Environment Verification
- [x] T001 Verify TypeScript project structure exists at browser_use/dom_ts
- [x] T002 [P] Ensure all dependencies are installed (npm install in browser_use/dom_ts)
- [x] T003 [P] Create backup of current tsconfig.json before modifications
- [x] T004 Document current compilation errors (npm run build 2>&1 | tee compilation-errors-before.txt)

## Phase 2: Build Configuration Fix
- [ ] T005 Update tsconfig.json to include DOM.Iterable in lib array
- [ ] T006 Verify TypeScript version is 5.0+ (npx tsc --version)

## Phase 3: Core Type Definition Fixes
**Fix interface declarations in views.ts**
- [ ] T007 Add computed property declarations to EnhancedDOMTreeNode interface in browser_use/dom_ts/src/views.ts
- [ ] T008 Add missing method declarations to EnhancedDOMTreeNode interface
- [ ] T009 Fix SimplifiedNode interface to include all required properties
- [ ] T010 Add source_xpath property to PropagatingBounds interface
- [ ] T011 Export ShadowRootType type properly from views.ts

## Phase 4: Implementation Class Fixes
**Fix property initialization and type issues**
- [ ] T012 [P] Fix property initialization in browser_use/dom_ts/src/enhancedDOMTreeNode.ts using definite assignment assertions
- [ ] T013 [P] Import and use ShadowRootType in enhancedDOMTreeNode.ts
- [ ] T014 [P] Fix computed property getter implementations to match interface

## Phase 5: Service Layer Fixes
**Fix service implementation type issues**
- [ ] T015 [P] Fix Map vs Record type confusion in browser_use/dom_ts/src/service.ts
- [ ] T016 [P] Update method signatures in service.ts to match interfaces
- [ ] T017 [P] Fix build_snapshot_lookup return type to Map instead of Record

## Phase 6: Serializer Component Fixes
**Fix serializer type errors**
- [ ] T018 [P] Fix SimplifiedNode object literal creation in browser_use/dom_ts/src/serializer/serializer.ts
- [ ] T019 [P] Access computed properties correctly using proper type guards
- [ ] T020 [P] Fix selector_map type issues (should be DOMSelectorMap not number)

## Phase 7: Chrome API Adapter Fixes
**Fix Chrome Extension API type issues**
- [ ] T021 [P] Fix string vs number type issues in browser_use/dom_ts/src/chrome/domCapture.ts
- [ ] T022 [P] Remove unnecessary addString function calls, use direct string values
- [ ] T023 [P] Fix DocumentSnapshot field types to use strings not numbers
- [ ] T024 [P] Fix callback type in browser_use/dom_ts/src/chrome/frameUtils.ts to use WebNavigationSourceCallbackDetails

## Phase 8: Helper Function Fixes
**Fix remaining utility type issues**
- [ ] T025 [P] Fix parse_computed_styles parameter types in browser_use/dom_ts/src/enhancedSnapshot.ts
- [ ] T026 [P] Update ArrayOfStrings usage to string[][] where needed

## Phase 9: Integration & Verification
**Verify all fixes work together**
- [ ] T027 Run full compilation test (npm run build in browser_use/dom_ts)
- [ ] T028 Fix any remaining compilation errors identified in T027
- [ ] T029 Run type checking (npm run typecheck in browser_use/dom_ts)
- [ ] T030 Verify generated dist/ folder contains all compiled files

## Phase 10: Testing & Documentation
**Ensure fixes don't break functionality**
- [ ] T031 [P] Create test-compilation.ts to verify interfaces compile correctly
- [ ] T032 [P] Run existing tests if any (npm test in browser_use/dom_ts)
- [ ] T033 [P] Document compilation fix in CHANGELOG or README
- [ ] T034 Create compilation-errors-after.txt showing clean build

## Phase 11: Final Validation
**Confirm all objectives met**
- [ ] T035 Verify zero TypeScript compilation errors
- [ ] T036 Confirm all public API interfaces unchanged (backward compatibility)
- [ ] T037 Test basic import/export from compiled library
- [ ] T038 Clean up any temporary files or backups

## Dependencies
- T001-T004 (Setup) must complete first
- T005-T006 (Config) before any code fixes
- T007-T011 (Interfaces) before implementation fixes
- T012-T026 can run in parallel (marked [P])
- T027-T030 (Integration) after all fixes
- T031-T038 (Validation) can start after T030

## Parallel Execution Examples

### Parallel Group 1: Implementation Fixes
```
# After interfaces are fixed (T007-T011), launch these together:
Task: "Fix property initialization in enhancedDOMTreeNode.ts"
Task: "Fix Map vs Record types in service.ts"
Task: "Fix SimplifiedNode creation in serializer.ts"
Task: "Fix string types in domCapture.ts"
```

### Parallel Group 2: Chrome API Fixes
```
# Launch T021-T024 together:
Task: "Fix domCapture.ts type issues"
Task: "Fix DocumentSnapshot field types"
Task: "Remove addString calls"
Task: "Fix frameUtils.ts callback types"
```

### Parallel Group 3: Testing
```
# After compilation succeeds, launch T031-T034:
Task: "Create test-compilation.ts"
Task: "Run existing tests"
Task: "Document fixes"
Task: "Create after compilation log"
```

## Notes
- Each file can be fixed independently once interfaces are updated
- Focus on maintaining exact API compatibility
- Use definite assignment (!) for Object.assign pattern
- Prefer type narrowing over type casting
- All fixes are compile-time only, no runtime changes

## Validation Checklist
- [ ] All TypeScript errors resolved
- [ ] Build completes successfully
- [ ] No breaking API changes
- [ ] Type safety improved
- [ ] Documentation updated