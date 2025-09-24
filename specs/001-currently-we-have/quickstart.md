# Quickstart: DOM TypeScript Library Integration Guide

## Overview
This library provides a TypeScript port of browser_use/dom for integration into existing Chrome extensions. It is NOT a standalone extension but a library to be imported.

## Library Structure

```
browser_use/dom_ts/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts             # Main library exports
│   ├── service.ts           # DomService class (from service.py)
│   ├── views.ts             # All interfaces (from views.py)
│   ├── utils.ts             # cap_text_length (from utils.py)
│   ├── enhancedSnapshot.ts # build_snapshot_lookup (from enhanced_snapshot.py)
│   └── serializer/
│       ├── serializer.ts       # DOMTreeSerializer (from serializer.py)
│       ├── clickableElements.ts # ClickableElementDetector (from clickable_elements.py)
│       └── paintOrder.ts       # Rect, RectUnionPure, PaintOrderRemover (from paint_order.py)
├── dist/                    # Compiled output
│   ├── index.js            # Compiled library
│   ├── index.d.ts          # TypeScript definitions
│   └── *.js.map            # Source maps
└── tests/
    └── *.test.ts           # Jest tests matching Python tests
```

## Setup Instructions

### 1. Initialize TypeScript Project

```bash
cd browser_use/dom_ts
npm init -y
npm install --save-dev typescript @types/chrome @types/node jest @types/jest ts-jest webpack webpack-cli ts-loader
```

### 2. TypeScript Configuration (tsconfig.json)

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020", "DOM"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": false,  // Allow snake_case methods
    "types": ["chrome", "jest"],
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*", "chrome/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

### 3. Library Export Configuration (src/index.ts)

```typescript
// Main library exports for use in existing Chrome extensions
export { DomService } from './service';
export { DOMTreeSerializer } from './serializer/serializer';
export { ClickableElementDetector } from './serializer/clickableElements';
export { PaintOrderRemover, Rect, RectUnionPure } from './serializer/paintOrder';

// Export all interfaces and types
export * from './views';

// Export utility functions
export { cap_text_length } from './utils';
export { build_snapshot_lookup } from './enhancedSnapshot';

// Export constants
export {
  DISABLED_ELEMENTS,
  DEFAULT_INCLUDE_ATTRIBUTES,
  REQUIRED_COMPUTED_STYLES,
  PROPAGATING_ELEMENTS,
  DEFAULT_CONTAINMENT_THRESHOLD
} from './views';
```

## Implementation Guide

### Step 1: Convert Data Models (views.ts)

Start with exact Python dataclass to TypeScript interface conversion:

```typescript
// src/views.ts - Exact conversion from views.py

export enum NodeType {
  ELEMENT_NODE = 1,
  ATTRIBUTE_NODE = 2,
  TEXT_NODE = 3,
  // ... all 12 node types
}

export interface DOMRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EnhancedDOMTreeNode {
  // Exact fields from Python dataclass
  node_id: number;
  backend_node_id: number;
  node_type: NodeType;
  node_name: string;
  node_value: string;
  attributes: { [key: string]: string };
  // ... all other fields exactly as in Python
}

// Constants from Python
export const DISABLED_ELEMENTS = ['head', 'style', 'script', 'noscript', '#comment'];
export const DEFAULT_INCLUDE_ATTRIBUTES = ['class', 'aria-label', 'placeholder', 'value', 'href'];
```

### Step 2: Convert Utility Functions (utils.ts)

```typescript
// src/utils.ts - Exact conversion from utils.py

export function cap_text_length(text: string, max_length: number = 100): string {
  if (!text) return '';
  if (text.length <= max_length) return text;
  return text.substring(0, max_length) + '...';
}
```

### Step 3: Convert Service Class with CDP Replacements

```typescript
// src/service.ts - Convert from service.py with Chrome API replacements

export class DomService {
  private browser_session: BrowserSession;  // Adapt to Chrome extension context
  private cross_origin_iframes: boolean;
  private paint_order_filtering: boolean;
  private max_iframes: number;
  private max_iframe_depth: number;

  constructor(
    browser_session: BrowserSession,
    logger?: Logger,
    cross_origin_iframes = false,
    paint_order_filtering = true,
    max_iframes = 15,
    max_iframe_depth = 3
  ) {
    // Keep exact parameter names and defaults
  }

  // Keep exact Python method names with snake_case
  async _get_targets_for_page(target_id: string): Promise<CurrentPageTargets> {
    // Replace CDP Target.getTargets with Chrome APIs:
    const tab = await chrome.tabs.get(parseInt(target_id));
    const frames = await chrome.webNavigation.getAllFrames({tabId: tab.id});

    return {
      page_session: this._convertTabToTargetInfo(tab),
      iframe_sessions: frames.map(f => this._convertFrameToTargetInfo(f))
    };
  }

  async _get_viewport_ratio(target_id: string): Promise<number> {
    // Replace CDP Page.getLayoutMetrics with content script
    const result = await chrome.scripting.executeScript({
      target: {tabId: parseInt(target_id)},
      func: () => window.devicePixelRatio
    });
    return result[0].result;
  }

  // ... implement all other methods exactly as in Python
}
```

### Step 4: CDP to Chrome API Replacements

#### Replace DOMSnapshot.captureSnapshot

```typescript
// In content script
function captureSnapshot(): CaptureSnapshotReturns {
  const snapshot: CaptureSnapshotReturns = {
    documents: [],
    strings: []
  };

  // Custom DOM traversal matching CDP output format
  const walker = document.createTreeWalker(
    document.documentElement,
    NodeFilter.SHOW_ALL
  );

  const nodes: Node[] = [];
  let node;
  while (node = walker.nextNode()) {
    // Collect node data matching CDP format
    nodes.push({
      nodeId: nodes.length,
      nodeType: node.nodeType,
      nodeName: node.nodeName,
      nodeValue: node.nodeValue,
      // ... collect all CDP fields
    });
  }

  return snapshot;
}
```

#### Replace Accessibility.getFullAXTree

```typescript
async function getAccessibilityTree(tabId: number): Promise<GetFullAXTreeReturns> {
  try {
    // Try chrome.debugger first
    await chrome.debugger.attach({tabId}, "1.3");
    const result = await chrome.debugger.sendCommand(
      {tabId},
      "Accessibility.getFullAXTree"
    );
    await chrome.debugger.detach({tabId});
    return result;
  } catch {
    // Fallback: Parse ARIA attributes in content script
    return await chrome.scripting.executeScript({
      target: {tabId},
      func: parseARIAAttributes
    });
  }
}

function parseARIAAttributes(): GetFullAXTreeReturns {
  const nodes: AXNode[] = [];
  document.querySelectorAll('[role], [aria-label], [aria-describedby]').forEach(el => {
    nodes.push({
      nodeId: el.getAttribute('id') || '',
      ignored: false,
      role: {type: 'role', value: el.getAttribute('role')},
      name: {type: 'string', value: el.getAttribute('aria-label')},
      // ... map ARIA to AX properties
    });
  });
  return {nodes};
}
```

### Step 5: Convert Serializer Classes

```typescript
// src/serializer/serializer.ts - Exact conversion from serializer.py

export class DOMTreeSerializer {
  private clickable_detector: ClickableElementDetector;
  private paint_order_remover: PaintOrderRemover;

  constructor() {
    this.clickable_detector = new ClickableElementDetector();
    this.paint_order_remover = new PaintOrderRemover();
  }

  // Keep exact Python method names
  serialize_accessible_elements(
    dom_root: EnhancedDOMTreeNode,
    paint_order_filtering = true,
    previous_cached_state?: SerializedDOMState
  ): SerializedDOMState {
    // Exact algorithm from Python
    let simplified = this._create_simplified_tree(dom_root);
    simplified = this._optimize_tree(simplified);

    if (paint_order_filtering) {
      simplified = this.paint_order_remover.remove_occluded_elements(simplified);
    }

    this._apply_bounding_box_filtering(simplified);
    const selector_map = this._assign_interactive_indices_and_mark_new_nodes(
      simplified,
      previous_cached_state
    );

    return {
      _root: simplified,
      selector_map
    };
  }

  // ... implement all other methods exactly
}
```

## Testing Setup

### Jest Configuration (jest.config.js)

```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1'
  }
};
```

### Test Chrome APIs (tests/setup.ts)

```typescript
// Mock Chrome APIs for testing
global.chrome = {
  tabs: {
    query: jest.fn(),
    get: jest.fn()
  },
  webNavigation: {
    getAllFrames: jest.fn()
  },
  scripting: {
    executeScript: jest.fn()
  },
  runtime: {
    sendMessage: jest.fn(),
    onMessage: {
      addListener: jest.fn()
    }
  }
} as any;
```

### Example Test

```typescript
// tests/service.test.ts
import { DomService } from '../src/service';

describe('DomService', () => {
  test('_get_targets_for_page returns correct structure', async () => {
    const service = new DomService(mockBrowserSession);
    const result = await service._get_targets_for_page('123');

    expect(result).toHaveProperty('page_session');
    expect(result).toHaveProperty('iframe_sessions');
    expect(Array.isArray(result.iframe_sessions)).toBe(true);
  });
});
```

## Build Scripts (package.json)

```json
{
  "name": "browser-use-dom-ts",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": [
    "dist",
    "src"
  ],
  "scripts": {
    "build": "tsc",
    "build:watch": "tsc --watch",
    "test": "jest",
    "test:watch": "jest --watch",
    "prepublishOnly": "npm run build && npm test",
    "clean": "rm -rf dist"
  },
  "peerDependencies": {
    "@types/chrome": "^0.0.260"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "jest": "^29.0.0",
    "@types/jest": "^29.0.0",
    "ts-jest": "^29.0.0"
  }
}
```

## TypeScript Build Configuration

### tsconfig.json (Library Mode)

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020", "DOM"],
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": false,
    "types": ["chrome", "jest"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

## Integration into Existing Chrome Extension

### 1. Install the Library

```bash
# If published as NPM package
npm install browser-use-dom-ts

# Or link locally
cd browser_use/dom_ts
npm link
cd /path/to/your/extension
npm link browser-use-dom-ts
```

### 2. Import and Use in Your Extension

```typescript
// In your existing Chrome extension's background script
import {
  DomService,
  EnhancedDOMTreeNode,
  SerializedDOMState
} from 'browser-use-dom-ts';

// Your extension's existing code
class YourExtension {
  private domService: DomService;

  constructor() {
    // Initialize with your extension's context
    this.domService = new DomService(
      this.browserSession,  // Your existing session handler
      this.logger,          // Your logging system
      false,                // cross_origin_iframes
      true,                 // paint_order_filtering
      15,                   // max_iframes
      3                     // max_iframe_depth
    );
  }

  async analyzePage(tabId: number): Promise<EnhancedDOMTreeNode> {
    // Use exact Python method names
    const domTree = await this.domService.get_dom_tree(tabId.toString());
    return domTree;
  }

  async getSerializedDOM(tabId: number): Promise<SerializedDOMState> {
    const serialized = await this.domService.get_serialized_dom_tree();
    return serialized;
  }
}
```

### 3. Content Script Integration

```typescript
// In your extension's content script
import { captureSnapshot, parseARIAAttributes } from 'browser-use-dom-ts';

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'captureDOM') {
    const snapshot = captureSnapshot();
    sendResponse(snapshot);
  }

  if (request.action === 'getAccessibility') {
    const axTree = parseARIAAttributes();
    sendResponse(axTree);
  }
});
```

## Implementation Checklist

### Core Library Files
- [ ] Convert all interfaces from views.py to views.ts
- [ ] Convert utils.py functions to utils.ts
- [ ] Convert enhanced_snapshot.py to enhancedSnapshot.ts
- [ ] Convert service.py DomService class with all methods
- [ ] Convert serializer/serializer.py DOMTreeSerializer class
- [ ] Convert serializer/clickable_elements.py ClickableElementDetector
- [ ] Convert serializer/paint_order.py geometry classes
- [ ] Create index.ts with all exports

### Chrome API Integration
- [ ] Implement CDP replacements using Chrome Extension APIs
- [ ] Create helper functions for content script communication
- [ ] Build adapters for chrome.tabs, chrome.webNavigation, chrome.scripting

### Build & Distribution
- [ ] Configure TypeScript for library output
- [ ] Generate .d.ts type definitions
- [ ] Add comprehensive Jest tests
- [ ] Validate output matches Python version
- [ ] Package for NPM or local import

## Key Conversion Rules

1. **Preserve ALL Python names**: Keep snake_case for methods, classes, and variables
2. **Exact field mapping**: Every Python dataclass field → TypeScript interface field
3. **Algorithm preservation**: Line-by-line conversion of Python logic
4. **CDP replacement**: Each CDP call gets Chrome API equivalent
5. **Type safety**: Use strict TypeScript but allow snake_case naming

## Library Usage Patterns

### Pattern 1: Direct Import in Extension
```typescript
import { DomService } from 'browser-use-dom-ts';
```

### Pattern 2: Dynamic Import
```typescript
const { DomService } = await import('browser-use-dom-ts');
```

### Pattern 3: Browser Session Adapter
```typescript
// Create adapter for your extension's session management
class ChromeExtensionBrowserSession {
  async sendCDPCommand(command: string, params: any) {
    // Map to your extension's Chrome API calls
    if (command === 'Target.getTargets') {
      return this.getTargetsViaTabsAPI();
    }
    // ... other mappings
  }
}
```

## Next Steps

1. Set up TypeScript project structure
2. Convert views.ts with all 15 interfaces
3. Implement utility functions and snapshot processing
4. Convert serializer classes maintaining exact algorithms
5. Implement DomService with Chrome API adapters
6. Create comprehensive test suite
7. Build and package as importable library
8. Integrate into your existing Chrome extension