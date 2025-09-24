# Browser-Use DOM TypeScript Module

This is a TypeScript implementation of the browser-use DOM processing and serialization module with **hybrid browser/CDP support**. It intelligently chooses between browser APIs and Chrome DevTools Protocol based on the features needed.

## Overview

This module provides DOM tree extraction, processing, and serialization functionality with two modes:
- **Browser APIs**: Fast, direct DOM access for same-origin content
- **Chrome DevTools Protocol (CDP)**: Full access to cross-origin iframes, paint order, closed shadow DOM, and complete accessibility tree

The hybrid service automatically detects when CDP is needed and falls back gracefully to browser APIs when CDP is unavailable.

## Key Features

- **Direct Browser Integration**: Runs natively in the browser without CDP
- **DOM Tree Serialization**: Converts complex DOM structures into LLM-consumable text
- **Interactive Element Detection**: Identifies clickable and interactive elements
- **Iframe Support**: Processes iframe content (with cross-origin limitations)
- **Shadow DOM Support**: Handles shadow DOM trees
- **Accessibility Tree**: Extracts ARIA and accessibility information
- **Paint Order Filtering**: Removes elements hidden by overlapping content
- **Bounding Box Filtering**: Optimizes tree by removing redundant nested elements

## Installation

```bash
npm install
npm run build
```

## Usage

### Hybrid Mode (Recommended)

The hybrid service automatically uses CDP when needed for advanced features:

```typescript
import { HybridDomService, DomExtractionMode } from '@browser-use/dom-ts';

// Create hybrid service
const service = new HybridDomService({
  cdp_host: 'localhost',
  cdp_port: 9222,
  use_cdp_for_cross_origin: true,  // Use CDP for cross-origin iframes
  use_cdp_for_paint_order: true,   // Use CDP for paint order info
  use_cdp_for_closed_shadow: true, // Use CDP for closed shadow DOM
  use_cdp_for_ax_tree: true,       // Use CDP for full AX tree
});

// Connect to CDP (optional - will auto-connect when needed)
await service.connectCDP();

// Extract DOM - automatically uses optimal method
const domState = await service.serializeDOM();
const domString = domState.llm_representation();

// Check capabilities
const caps = service.getCapabilities();
console.log('Mode:', caps.mode);
console.log('Can access cross-origin:', caps.canAccessCrossOrigin);
```

### Browser-Only Mode

For simple same-origin pages, use browser APIs only:

```typescript
import { BrowserDomExtractor } from '@browser-use/dom-ts';

// Create extractor instance
const extractor = new BrowserDomExtractor({
  max_iframes: 10,
  max_iframe_depth: 3,
  paint_order_filtering: true
});

// Extract serialized DOM for LLM
const domString = await extractor.extractPageDOM();
console.log(domString);

// Get full DOM state with selector map
const domState = await extractor.extractDOMState();
```

### CDP-Only Mode

For maximum capability, force CDP usage:

```typescript
const service = new HybridDomService({
  force_cdp: true,  // Always use CDP
  cdp_port: 9222,
});

await service.connectCDP();
const domState = await service.serializeDOM();
```

### Interacting with Elements

```typescript
// Find and click element by index
await extractor.clickElement(5);

// Type into input field
await extractor.typeIntoElement(3, "Hello World");

// Scroll element
await extractor.scrollElement(7, 'down', 200);

// Highlight element (for debugging)
await extractor.highlightElement(5, 3000);
```

### Getting Interactive Elements

```typescript
// Get all interactive elements with their indices
const elements = await extractor.getInteractiveElements();
elements.forEach((description, index) => {
  console.log(`${index}: ${description}`);
});
```

## Browser Console Usage

The module automatically exposes `BrowserDomExtractor` to the global window object for easy console usage:

```javascript
// In browser console
const extractor = new BrowserDomExtractor();
const dom = await extractor.extractPageDOM();
console.log(dom);
```

## Architecture

### Core Components

- **`views.ts`**: Data models and interfaces (EnhancedDOMTreeNode, DOMRect, etc.)
- **`service.ts`**: Browser-only DOM service using native APIs
- **`hybrid_service.ts`**: Intelligent service that chooses between browser APIs and CDP
- **`enhanced_snapshot.ts`**: Snapshot data processing for layout and visibility
- **`cdp/`**: Chrome DevTools Protocol integration
  - `cdp_client.ts`: CDP WebSocket client
  - `cdp_enhanced_snapshot.ts`: CDP snapshot processing with paint order
- **`serializer/`**: Tree serialization components
  - `serializer.ts`: Main serialization logic
  - `clickable_elements.ts`: Interactive element detection
  - `paint_order.ts`: Paint order calculation and filtering
- **`browser_runtime.ts`**: Browser-specific runtime integration
- **`utils.ts`**: Helper functions

### Hybrid Approach

The hybrid service intelligently chooses between:

| Feature | Browser API | CDP | When to Use CDP |
|---------|------------|-----|-----------------|
| Same-origin DOM | ✅ Fast | ✅ | Browser API preferred |
| Cross-origin iframes | ❌ Blocked | ✅ Full access | CDP required |
| Paint order | ❌ Not available | ✅ Exact order | CDP for overlapping elements |
| Closed shadow DOM | ❌ No access | ✅ Full access | CDP for web components |
| AX tree | ⚠️ Limited | ✅ Complete | CDP for full accessibility |
| Performance | ✅ Fastest | ⚠️ Network overhead | Browser API when possible |

### Decision Logic

```typescript
if (page.hasCrossOriginIframes && config.use_cdp_for_cross_origin) {
  // Use CDP
} else if (page.hasClosedShadowDOM && config.use_cdp_for_closed_shadow) {
  // Use CDP
} else if (config.paint_order_filtering && config.use_cdp_for_paint_order) {
  // Use CDP
} else {
  // Use browser APIs (faster)
}
```

## Building and Testing

```bash
# Build the module
npm run build

# Watch for changes
npm run watch

# Run tests (when implemented)
npm test

# Lint code
npm run lint

# Format code
npm run format
```

## Integration with Chrome Extensions

This module can be used as a content script in Chrome extensions:

```javascript
// manifest.json
{
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["dist/index.js"]
  }]
}
```

## Limitations

1. **Cross-Origin Iframes**: Cannot access content of cross-origin iframes due to browser security policies
2. **Performance**: Large DOMs may take time to process
3. **Browser Compatibility**: Requires modern browser with ES2022 support
4. **Shadow DOM**: Can only access open shadow roots, not closed ones

## API Reference

### BrowserDomExtractor

Main class for DOM extraction and interaction.

#### Constructor Options

```typescript
interface ExtractionConfig {
  include_attributes?: string[];      // Attributes to include in serialization
  paint_order_filtering?: boolean;    // Enable paint order filtering
  max_iframes?: number;               // Maximum iframes to process
  max_iframe_depth?: number;          // Maximum iframe nesting depth
  enable_bbox_filtering?: boolean;    // Enable bounding box filtering
}
```

#### Methods

- `extractPageDOM(): Promise<string>` - Extract serialized DOM as string
- `extractDOMState(): Promise<SerializedDOMState>` - Get full DOM state
- `findElementByIndex(index: number): Promise<Element | null>` - Find element by interactive index
- `clickElement(index: number): Promise<boolean>` - Click element
- `typeIntoElement(index: number, text: string): Promise<boolean>` - Type text
- `scrollElement(index: number, direction: string, amount?: number): Promise<boolean>` - Scroll
- `getInteractiveElements(): Promise<Map<number, string>>` - Get all interactive elements
- `highlightElement(index: number, duration?: number): Promise<boolean>` - Highlight element

## License

MIT