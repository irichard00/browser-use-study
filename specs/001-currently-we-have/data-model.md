# Data Model: TypeScript Compilation Fix Types

## Overview
This document defines the type fixes and interface updates needed to resolve TypeScript compilation errors in the browser_use/dom_ts module.

## Interface Updates

### EnhancedDOMTreeNode (Primary Interface)

```typescript
export interface EnhancedDOMTreeNode {
  // Core properties (existing)
  node_id: number;
  backend_node_id: number;
  node_type: NodeType;
  node_name: string;
  node_value: string;
  attributes: { [key: string]: string };
  is_scrollable: boolean | null;
  is_visible: boolean | null;
  absolute_position: DOMRect | null;

  // Frame properties (existing)
  target_id: string;
  frame_id: string | null;
  session_id: string | null;
  content_document: EnhancedDOMTreeNode | null;

  // Shadow DOM (existing)
  shadow_root_type: ShadowRootType | null;
  shadow_roots: EnhancedDOMTreeNode[] | null;

  // Navigation (existing)
  parent_node: EnhancedDOMTreeNode | null;
  children_nodes: EnhancedDOMTreeNode[] | null;

  // Enhanced data (existing)
  ax_node: EnhancedAXNode | null;
  snapshot_node: EnhancedSnapshotNode | null;
  element_index: number | null;
  _compound_children: any[];
  uuid: string;

  // ADDED: Computed properties (must be readonly)
  readonly tag_name: string;
  readonly parent: EnhancedDOMTreeNode | null;
  readonly children: EnhancedDOMTreeNode[];
  readonly children_and_shadow_roots: EnhancedDOMTreeNode[];
  readonly xpath: string;
  readonly is_actually_scrollable: boolean;
  readonly should_show_scroll_info: boolean;
  readonly scroll_info: { [key: string]: any } | null;
  readonly element_hash: number;

  // ADDED: Methods that must be on interface
  get_all_children_text(max_depth?: number): string;
  llm_representation(max_text_length?: number): string;
  get_meaningful_text_for_llm(): string;
  get_scroll_info_text(): string;
  parent_branch_hash(): number;
}
```

### SimplifiedNode (Update Required)

```typescript
export interface SimplifiedNode {
  original_node: EnhancedDOMTreeNode;
  children: SimplifiedNode[];
  should_display: boolean;
  interactive_index: number | null;
  is_new: boolean;
  ignored_by_paint_order: boolean;
  excluded_by_parent: boolean;
  is_shadow_host: boolean;
  is_compound_component: boolean;

  // Methods
  _clean_original_node_json(node_json: object): object;
  __json__(): object;
}
```

### PropagatingBounds (Fix Required)

```typescript
export interface PropagatingBounds {
  tag: string;
  bounds: DOMRect;
  node_id: number;
  depth: number;
  source_xpath?: string; // ADDED: Was missing, causing error
}
```

## Type Fixes

### Chrome API Types

```typescript
// frameUtils.ts
export type FrameNavigationCallback =
  chrome.webNavigation.WebNavigationSourceCallbackDetails;
// Instead of WebNavigationParentedCallbackDetails

// domCapture.ts
export interface DocumentSnapshot {
  documentURL: string; // Not number from addString
  title: string;
  baseURL: string;
  // ... all fields should be string, not number indices
}
```

### Array Type Fixes

```typescript
// views.ts
export interface NodeTreeSnapshot {
  // ...
  attributes?: string[][]; // Not ArrayOfStrings[] which is string[][]
  // ...
}

export interface LayoutTreeSnapshot {
  // ...
  styles: string[][]; // Not ArrayOfStrings[] which is string[][]
  // ...
}
```

## Class Implementation Fixes

### EnhancedDOMTreeNodeImpl

```typescript
export class EnhancedDOMTreeNodeImpl implements EnhancedDOMTreeNode {
  // All properties with definite assignment assertion
  node_id!: number;
  backend_node_id!: number;
  node_type!: NodeType;
  node_name!: string;
  node_value!: string;
  attributes!: { [key: string]: string };
  is_scrollable!: boolean | null;
  is_visible!: boolean | null;
  absolute_position!: DOMRect | null;
  target_id!: string;
  frame_id!: string | null;
  session_id!: string | null;
  content_document!: EnhancedDOMTreeNode | null;
  shadow_root_type!: ShadowRootType | null; // Fixed type
  shadow_roots!: EnhancedDOMTreeNode[] | null;
  parent_node!: EnhancedDOMTreeNode | null;
  children_nodes!: EnhancedDOMTreeNode[] | null;
  ax_node!: EnhancedAXNode | null;
  snapshot_node!: EnhancedSnapshotNode | null;
  element_index!: number | null;
  _compound_children!: any[];
  uuid!: string;

  constructor(data: EnhancedDOMTreeNode) {
    Object.assign(this, data);
  }

  // Implement all computed properties as getters
  get tag_name(): string { /* ... */ }
  get parent(): EnhancedDOMTreeNode | null { /* ... */ }
  get children(): EnhancedDOMTreeNode[] { /* ... */ }
  // ... etc
}
```

## Build Configuration Updates

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020", "DOM", "DOM.Iterable"], // Added DOM.Iterable
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "strictPropertyInitialization": true, // Keep enabled
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "types": ["chrome", "jest", "node"],
    "moduleResolution": "node"
  }
}
```

## Validation Rules

### Type Compatibility
- All computed properties must be readonly on interface
- Methods on interface must be implemented in class
- Chrome API types must match @types/chrome definitions

### Property Initialization
- Use definite assignment (!) for properties set via Object.assign
- Ensure all required properties are initialized
- Optional properties should have | null or | undefined

### Type Narrowing
- Use type guards for optional properties
- Use type assertions sparingly and document why
- Prefer type narrowing over type casting

## Migration Notes

1. **No Breaking Changes**: All fixes maintain backward compatibility
2. **Interface Extensions**: Only adding missing declarations
3. **Implementation Details**: Internal fixes don't affect API
4. **Type Safety**: Improvements increase type safety without runtime changes