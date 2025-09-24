/**
 * Browser-Use DOM TypeScript Module
 *
 * This module provides DOM processing and serialization functionality
 * with hybrid browser/CDP support for maximum capability and performance.
 */

// Export all views and types
export * from './views';

// Export utils
export * from './utils';

// Export enhanced snapshot functionality
export * from './enhanced_snapshot';

// Export serializer components
export { ClickableElementDetector } from './serializer/clickable_elements';
export { PaintOrderRemover } from './serializer/paint_order';
export { DOMTreeSerializer } from './serializer/serializer';

// Export services
export { DomService, DomServiceConfig } from './service';
export { HybridDomService, HybridDomServiceConfig, DomExtractionMode } from './hybrid_service';

// Export Chrome Extension components (using chrome.debugger API)
export { ChromeCDPClient, ChromeCDPTarget, ChromeCDPClientOptions } from './chrome/chrome_cdp_client';
export { ChromeHybridService, ChromeHybridServiceConfig, ChromeDomMode } from './chrome/chrome_hybrid_service';

// Export CDP snapshot processing (works with both WebSocket and chrome.debugger)
export { CDPEnhancedSnapshot } from './cdp/cdp_enhanced_snapshot';

// Browser runtime integration
export { BrowserDomExtractor } from './browser_runtime';

// Default export - Use Chrome hybrid service for maximum capability in Chrome extensions
import { ChromeHybridService } from './chrome/chrome_hybrid_service';
export default ChromeHybridService;