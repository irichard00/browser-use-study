# Data Model: DOM TypeScript Port - Exact Python to TypeScript Conversion

## Overview
This document provides exact TypeScript interfaces converted from Python dataclasses in browser_use/dom/views.py, preserving all field names and types.

## Core TypeScript Interfaces (from views.py)

### CurrentPageTargets
```typescript
interface CurrentPageTargets {
  page_session: TargetInfo;
  iframe_sessions: TargetInfo[];
}
```

### TargetAllTrees
```typescript
interface TargetAllTrees {
  snapshot: CaptureSnapshotReturns;
  dom_tree: GetDocumentReturns;
  ax_tree: GetFullAXTreeReturns;
  device_pixel_ratio: number;
  cdp_timing: { [key: string]: number };
}
```

### PropagatingBounds
```typescript
interface PropagatingBounds {
  tag: string;  // The tag that started propagation ('a' or 'button')
  bounds: DOMRect;  // The bounding box
  node_id: number;  // Node ID for debugging
  depth: number;  // How deep in tree this started
}
```

### SimplifiedNode
```typescript
interface SimplifiedNode {
  original_node: EnhancedDOMTreeNode;
  children: SimplifiedNode[];
  should_display: boolean;
  interactive_index: number | null;
  is_new: boolean;
  ignored_by_paint_order: boolean;
  excluded_by_parent: boolean;
  is_shadow_host: boolean;
  is_compound_component: boolean;

  // Methods to implement
  _clean_original_node_json(node_json: object): object;
  __json__(): object;
}
```

### NodeType (Enum)
```typescript
enum NodeType {
  ELEMENT_NODE = 1,
  ATTRIBUTE_NODE = 2,
  TEXT_NODE = 3,
  CDATA_SECTION_NODE = 4,
  ENTITY_REFERENCE_NODE = 5,
  ENTITY_NODE = 6,
  PROCESSING_INSTRUCTION_NODE = 7,
  COMMENT_NODE = 8,
  DOCUMENT_NODE = 9,
  DOCUMENT_TYPE_NODE = 10,
  DOCUMENT_FRAGMENT_NODE = 11,
  NOTATION_NODE = 12
}
```

### DOMRect
```typescript
interface DOMRect {
  x: number;
  y: number;
  width: number;
  height: number;

  // Methods to implement
  to_dict(): { [key: string]: any };
  __json__(): object;
}
```

### EnhancedAXProperty
```typescript
interface EnhancedAXProperty {
  name: AXPropertyName;
  value: string | boolean | null;
}
```

### EnhancedAXNode
```typescript
interface EnhancedAXNode {
  ax_node_id: string;
  ignored: boolean;
  role: string | null;
  name: string | null;
  description: string | null;
  properties: EnhancedAXProperty[] | null;
  child_ids: string[] | null;
}
```

### EnhancedSnapshotNode
```typescript
interface EnhancedSnapshotNode {
  is_clickable: boolean | null;
  cursor_style: string | null;
  bounds: DOMRect | null;
  clientRects: DOMRect | null;
  scrollRects: DOMRect | null;
  computed_styles: { [key: string]: string } | null;
  paint_order: number | null;
  stacking_contexts: number | null;
}
```

### EnhancedDOMTreeNode (Main Node Type)
```typescript
interface EnhancedDOMTreeNode {
  // DOM Node data
  node_id: number;
  backend_node_id: number;
  node_type: NodeType;
  node_name: string;
  node_value: string;
  attributes: { [key: string]: string };
  is_scrollable: boolean | null;
  is_visible: boolean | null;
  absolute_position: DOMRect | null;

  // Frames
  target_id: TargetID;
  frame_id: string | null;
  session_id: SessionID | null;
  content_document: EnhancedDOMTreeNode | null;

  // Shadow DOM
  shadow_root_type: ShadowRootType | null;
  shadow_roots: EnhancedDOMTreeNode[] | null;

  // Navigation
  parent_node: EnhancedDOMTreeNode | null;
  children_nodes: EnhancedDOMTreeNode[] | null;

  // AX Node data
  ax_node: EnhancedAXNode | null;

  // Snapshot Node data
  snapshot_node: EnhancedSnapshotNode | null;

  // Interactive element index
  element_index: number | null;

  // Compound control child components
  _compound_children: { [key: string]: any }[];

  // Unique identifier
  uuid: string;
}

// Computed properties to implement as class getters
class EnhancedDOMTreeNodeImpl implements EnhancedDOMTreeNode {
  // ... interface fields ...

  // Computed properties from Python @property decorators
  get parent(): EnhancedDOMTreeNode | null;
  get children(): EnhancedDOMTreeNode[];
  get children_and_shadow_roots(): EnhancedDOMTreeNode[];
  get tag_name(): string;
  get xpath(): string;
  get is_actually_scrollable(): boolean;
  get should_show_scroll_info(): boolean;
  get scroll_info(): { [key: string]: any } | null;
  get element_hash(): number;

  // Methods to implement
  _get_element_position(element: EnhancedDOMTreeNode): number;
  __json__(): object;
  get_all_children_text(max_depth: number = -1): string;
  llm_representation(max_text_length: number = 100): string;
  get_meaningful_text_for_llm(): string;
  _find_html_in_content_document(): EnhancedDOMTreeNode | null;
  get_scroll_info_text(): string;
  parent_branch_hash(): number;
  _get_parent_branch_path(): string[];
}
```

### SerializedDOMState
```typescript
interface SerializedDOMState {
  _root: SimplifiedNode | null;
  selector_map: DOMSelectorMap;

  // Method to implement
  llm_representation(include_attributes?: string[]): string;
}
```

### DOMInteractedElement
```typescript
interface DOMInteractedElement {
  node_id: number;
  backend_node_id: number;
  frame_id: string | null;
  node_type: NodeType;
  node_value: string;
  node_name: string;
  attributes: { [key: string]: string } | null;
  bounds: DOMRect | null;
  x_path: string;
  element_hash: number;

  // Methods to implement
  to_dict(): { [key: string]: any };
  static load_from_enhanced_dom_tree(enhanced_dom_tree: EnhancedDOMTreeNode): DOMInteractedElement;
}
```

### Type Aliases
```typescript
type DOMSelectorMap = { [key: number]: EnhancedDOMTreeNode };
type TargetID = string;
type SessionID = string;
type ShadowRootType = 'open' | 'closed' | 'user-agent';
type AXPropertyName = string;  // CDP defined type
```

## CDP Type Definitions (from cdp-use imports)

```typescript
// From cdp-use library equivalents
interface TargetInfo {
  targetId: string;
  type: string;
  title: string;
  url: string;
  attached: boolean;
  canAccessOpener?: boolean;
  browserContextId?: string;
}

interface CaptureSnapshotReturns {
  documents: DocumentSnapshot[];
  strings: string[];
}

interface GetDocumentReturns {
  root: Node;
}

interface GetFullAXTreeReturns {
  nodes?: AXNode[];
}

interface Node {
  nodeId: number;
  parentId?: number;
  backendNodeId: number;
  nodeType: number;
  nodeName: string;
  nodeValue: string;
  childNodeCount?: number;
  children?: Node[];
  attributes?: string[];
  documentURL?: string;
  publicId?: string;
  systemId?: string;
  frameId?: string;
  contentDocument?: Node;
  shadowRoots?: Node[];
  pseudoType?: string;
  shadowRootType?: string;
}

interface AXNode {
  nodeId: string;
  ignored: boolean;
  ignoredReasons?: AXProperty[];
  role?: AXValue;
  chromeRole?: AXValue;
  name?: AXValue;
  description?: AXValue;
  value?: AXValue;
  properties?: AXProperty[];
  childIds?: string[];
  backendDOMNodeId?: number;
  frameId?: string;
}

interface AXValue {
  type: string;
  value?: any;
  relatedNodes?: AXRelatedNode[];
  sources?: AXValueSource[];
}

interface AXProperty {
  name: string;
  value: AXValue;
}

interface DocumentSnapshot {
  documentURL: string;
  title: string;
  baseURL: string;
  contentLanguage: string;
  encodingName: string;
  publicId: string;
  systemId: string;
  frameId: string;
  nodes: NodeTreeSnapshot;
  layout: LayoutTreeSnapshot;
  textBoxes: TextBoxSnapshot;
  scrollOffsetX?: number;
  scrollOffsetY?: number;
  contentWidth?: number;
  contentHeight?: number;
}

interface NodeTreeSnapshot {
  parentIndex?: number[];
  nodeType?: number[];
  shadowRootType?: RareStringData;
  nodeName?: string[];
  nodeValue?: string[];
  backendNodeId?: number[];
  attributes?: ArrayOfStrings[];
  textValue?: RareStringData;
  inputValue?: RareStringData;
  inputChecked?: RareBooleanData;
  optionSelected?: RareBooleanData;
  contentDocumentIndex?: RareIntegerData;
  pseudoType?: RareStringData;
  pseudoIdentifier?: RareStringData;
  isClickable?: RareBooleanData;
  currentSourceURL?: RareStringData;
  originURL?: RareStringData;
}

interface LayoutTreeSnapshot {
  nodeIndex: number[];
  styles: ArrayOfStrings[];
  bounds: number[][];
  text: string[];
  stackingContexts: RareBooleanData;
  paintOrders?: number[];
  offsetRects?: number[][];
  scrollRects?: number[][];
  clientRects?: number[][];
  blendedBackgroundColors?: string[];
  textColorOpacitiess?: number[];
}

interface RareStringData {
  index: number[];
  value: string[];
}

interface RareBooleanData {
  index: number[];
}

interface RareIntegerData {
  index: number[];
  value: number[];
}

type ArrayOfStrings = string[];

interface TextBoxSnapshot {
  layoutIndex: number[];
  bounds: number[][];
  start: number[];
  length: number[];
}
```

## Constants (from views.py)

```typescript
// Default attributes to include in serialization
const DEFAULT_INCLUDE_ATTRIBUTES = ['class', 'aria-label', 'placeholder', 'value', 'href'];

// Static attributes that can be cached
const STATIC_ATTRIBUTES = ['id', 'class', 'role', 'type', 'name', 'placeholder', 'aria-role'];

// Elements to skip during processing
const DISABLED_ELEMENTS = ['head', 'style', 'script', 'noscript', '#comment'];

// From enhanced_snapshot.py
const REQUIRED_COMPUTED_STYLES = [
  'display',
  'visibility',
  'opacity',
  'overflow',
  'overflow-x',
  'overflow-y',
  'cursor',
  'pointer-events',
  'position',
  'background-color'
];

// From serializer.py
const PROPAGATING_ELEMENTS = ['a', 'button'];
const DEFAULT_CONTAINMENT_THRESHOLD = 0.99;
```

## Service Classes (Exact Method Names)

### DomService (from service.py)
```typescript
class DomService {
  private browser_session: BrowserSession;
  private logger?: Logger;
  private cross_origin_iframes: boolean;
  private paint_order_filtering: boolean;
  private max_iframes: number;
  private max_iframe_depth: number;
  private serializer: DOMTreeSerializer;

  constructor(
    browser_session: BrowserSession,
    logger?: Logger,
    cross_origin_iframes = false,
    paint_order_filtering = true,
    max_iframes = 15,
    max_iframe_depth = 3
  );

  // Exact method names from Python
  async _get_targets_for_page(target_id: string): Promise<CurrentPageTargets>;
  _build_enhanced_ax_node(ax_node: any): EnhancedAXNode;
  async _get_viewport_ratio(target_id: string): Promise<number>;
  is_element_visible_according_to_all_parents(
    node: EnhancedDOMTreeNode,
    html_frames: Map<string, any>
  ): boolean;
  async _get_ax_tree_for_all_frames(target_id: string): Promise<Map<string, any>>;
  async _get_all_trees(target_id: string): Promise<TargetAllTrees>;
  async get_dom_tree(
    target_id: string,
    initial_html_frames?: Map<string, any>,
    initial_total_frame_offset?: {x: number, y: number},
    iframe_depth?: number
  ): Promise<EnhancedDOMTreeNode>;
  async get_serialized_dom_tree(
    previous_cached_state?: SerializedDOMState
  ): Promise<SerializedDOMState>;
}
```

### DOMTreeSerializer (from serializer/serializer.py)
```typescript
class DOMTreeSerializer {
  serialize_accessible_elements(
    dom_root: EnhancedDOMTreeNode,
    paint_order_filtering?: boolean,
    previous_cached_state?: SerializedDOMState
  ): SerializedDOMState;

  _create_simplified_tree(
    node: EnhancedDOMTreeNode,
    depth: number = 0
  ): SimplifiedNode;

  _optimize_tree(node: SimplifiedNode): SimplifiedNode;

  _apply_bounding_box_filtering(node: SimplifiedNode): void;

  _assign_interactive_indices_and_mark_new_nodes(
    node: SimplifiedNode,
    previous_cached_state?: SerializedDOMState
  ): DOMSelectorMap;

  serialize_tree(
    node: SimplifiedNode,
    include_attributes: string[],
    depth: number = 0
  ): string;

  _add_compound_components(
    simplified: SimplifiedNode,
    node: EnhancedDOMTreeNode
  ): void;

  _extract_select_options(select_node: EnhancedDOMTreeNode): SimplifiedNode[];
}
```

### ClickableElementDetector (from serializer/clickable_elements.py)
```typescript
class ClickableElementDetector {
  is_interactive(
    node: EnhancedDOMTreeNode,
    include_element_index: boolean = false
  ): boolean;

  private _is_interactive_by_tag(tag_name: string): boolean;
  private _is_interactive_by_role(role?: string | null): boolean;
  private _has_click_handler(attributes: { [key: string]: string }): boolean;
  private _is_interactive_by_cursor(cursor_style?: string | null): boolean;
  private _is_search_element(node: EnhancedDOMTreeNode): boolean;
  private _is_icon_sized_interactive(node: EnhancedDOMTreeNode): boolean;
}
```

### Geometry Classes (from serializer/paint_order.py)
```typescript
class Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;

  constructor(x1: number, y1: number, x2: number, y2: number);

  contains(other: Rect): boolean;
  intersects(other: Rect): boolean;
  intersection(other: Rect): Rect | null;
  subtract(other: Rect): Rect[];
  area(): number;
}

class RectUnionPure {
  private _rects: Rect[];

  constructor();

  add_rect(new_rect: Rect): void;
  private _split_rect(rect: Rect, splitter: Rect): Rect[];
  get_rects(): Rect[];
}

class PaintOrderRemover {
  remove_occluded_elements(tree: SimplifiedNode): SimplifiedNode;
  private _collect_nodes_with_paint_order(node: SimplifiedNode): SimplifiedNode[];
  private _is_occluded(node: SimplifiedNode, higher_nodes: SimplifiedNode[]): boolean;
  private _should_ignore_for_occlusion(node: SimplifiedNode): boolean;
}
```

### Utility Functions (from utils.py)
```typescript
function cap_text_length(text: string, max_length: number = 100): string;
```

### Enhanced Snapshot Functions (from enhanced_snapshot.py)
```typescript
function build_snapshot_lookup(
  snapshot: CaptureSnapshotReturns,
  device_pixel_ratio: number
): Map<number, EnhancedSnapshotNode>;

function _parse_rare_boolean_data(
  rare_data: RareBooleanData | undefined,
  index: number
): boolean;

function _parse_computed_styles(
  strings: string[],
  style_indices: ArrayOfStrings
): { [key: string]: string };
```

## Validation Rules

### EnhancedDOMTreeNode
- `node_id` must be unique within the tree
- `backend_node_id` must be positive integer
- `node_type` must be valid NodeType enum value (1-12)
- If `shadow_roots` exists, `shadow_root_type` must be defined
- If `is_scrollable` is true, element should have overflow properties

### SimplifiedNode
- `interactive_index` must be unique across all nodes if not null
- `excluded_by_parent` and `should_display` are mutually dependent
- `is_compound_component` nodes should have parent with compound control

### DOMRect
- All values must be finite numbers
- `width` and `height` must be non-negative
- Coordinates follow CSS box model

### SerializedDOMState
- `selector_map` keys must correspond to interactive indices in tree
- All nodes in selector_map must exist in the tree

## Chrome Extension API Adaptations

Since Chrome Extensions cannot directly access CDP, the following adaptations are needed:

1. **CDP Session Management** → Chrome Extension Message Passing
2. **Target.getTargets()** → chrome.tabs + chrome.webNavigation APIs
3. **DOMSnapshot.captureSnapshot()** → Custom DOM traversal in content script
4. **Accessibility.getFullAXTree()** → chrome.debugger API or ARIA fallback
5. **Runtime.evaluate()** → chrome.scripting.executeScript()

## Implementation Notes

1. **Preserve Python Method Names**: Use snake_case for methods matching Python
2. **Type Safety**: Use strict TypeScript with all fields properly typed
3. **Null Handling**: Many fields are nullable - preserve this in TypeScript
4. **Computed Properties**: Implement @property decorators as TypeScript getters
5. **UUID Generation**: Use crypto.randomUUID() or similar for uuid field
6. **Hash Functions**: Implement element_hash and parent_branch_hash exactly as Python