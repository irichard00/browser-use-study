/**
 * DOM Service API Contract
 * Chrome Extension library for DOM processing and serialization
 */

// ============================================================================
// PUBLIC API CONTRACTS
// ============================================================================

/**
 * Main service interface for DOM processing
 */
export interface IDomService {
  /**
   * Get the complete DOM tree for a tab
   * @param tabId - Chrome tab ID to process
   * @returns Enhanced DOM tree with all metadata
   * @throws DOMError on timeout or permission issues
   */
  getDomTree(tabId: number): Promise<EnhancedDOMTreeNode>;

  /**
   * Get serialized DOM tree optimized for LLM consumption
   * @param tabId - Chrome tab ID to process
   * @returns Serialized DOM state with selector map
   * @throws DOMError on timeout or permission issues
   */
  getSerializedDomTree(tabId: number): Promise<SerializedDOMState>;

  /**
   * Update processing options
   * @param options - Partial options to merge with defaults
   */
  updateOptions(options: Partial<DOMProcessingOptions>): void;

  /**
   * Get current processing options
   * @returns Current configuration
   */
  getOptions(): DOMProcessingOptions;
}

// ============================================================================
// REQUEST/RESPONSE CONTRACTS
// ============================================================================

/**
 * Options for DOM processing
 */
export interface DOMProcessingOptions {
  /** Include shadow DOM content (default: true) */
  includeShadowDOM: boolean;

  /** Maximum iframe nesting depth to process (default: 5, range: 0-10) */
  maxIframeDepth: number;

  /** Processing timeout in milliseconds (default: 5000, range: 100-30000) */
  timeout: number;

  /** Include accessibility tree information (default: true) */
  includeAccessibility: boolean;

  /** Filter out occluded elements (default: true) */
  filterOccluded: boolean;

  /** Mark new elements compared to previous state (default: false) */
  markNewElements: boolean;

  /** Previous state for comparison (optional) */
  previousState?: SerializedDOMState;
}

/**
 * Complete DOM tree node with all metadata
 */
export interface EnhancedDOMTreeNode {
  // Core properties
  nodeId: number;
  nodeType: number;
  nodeName: string;
  nodeValue: string | null;
  backendNodeId: number;

  // Element properties
  localName?: string;
  attributes?: Array<{ name: string; value: string }>;

  // Layout information
  bounds?: DOMRect;
  isVisible?: boolean;
  paintOrder?: number;

  // Interaction properties
  isClickable?: boolean;
  isScrollable?: boolean;
  scrollInfo?: ScrollInfo;

  // Accessibility
  axNode?: EnhancedAXNode;

  // Relationships
  children: EnhancedDOMTreeNode[];
  shadowRoots?: EnhancedDOMTreeNode[];

  // Frame information
  frameId?: string;
  parentFrameId?: string;

  // Serialization helpers
  xpath?: string;
  cssSelector?: string;
  interactiveIndex?: number;
}

/**
 * Serialized DOM state for LLM consumption
 */
export interface SerializedDOMState {
  /** Text representation of DOM tree */
  serializedDOM: string;

  /** Mapping of interaction indices to selectors */
  selectorMap: DOMSelectorMap;

  /** Information about scrollable elements */
  scrollableElements: Map<string, ScrollInfo>;

  /** Processing metadata */
  metadata: SerializationMetadata;
}

/**
 * Mapping between interaction indices and element selectors
 */
export interface DOMSelectorMap {
  /** Map from index to selector information */
  indices: Map<number, ElementSelector>;

  /** Reverse map from selector to index */
  reverseMap: Map<string, number>;
}

/**
 * Element selector information
 */
export interface ElementSelector {
  /** XPath to element */
  xpath: string;

  /** CSS selector to element */
  cssSelector: string;

  /** Backend node ID for CDP operations */
  backendNodeId: number;

  /** Frame ID if element is in iframe */
  frameId?: string;
}

/**
 * Scroll container information
 */
export interface ScrollInfo {
  scrollLeft: number;
  scrollTop: number;
  scrollWidth: number;
  scrollHeight: number;
  clientWidth: number;
  clientHeight: number;
  canScrollHorizontal: boolean;
  canScrollVertical: boolean;
}

/**
 * Accessibility node information
 */
export interface EnhancedAXNode {
  nodeId: string;
  ignored: boolean;
  role?: { type: string; value: string };
  name?: { type: string; value: string };
  description?: { type: string; value: string };
  properties?: Array<{ name: string; value: any }>;
  backendDOMNodeId?: number;
}

/**
 * Serialization metadata
 */
export interface SerializationMetadata {
  /** Total elements processed */
  totalElements: number;

  /** Number of interactive elements */
  interactiveElements: number;

  /** Number of hidden elements filtered */
  hiddenElements: number;

  /** Number of iframes processed */
  iframeCount: number;

  /** Number of shadow roots processed */
  shadowRootCount: number;

  /** Processing time in milliseconds */
  processingTime: number;

  /** Unix timestamp of processing */
  timestamp: number;
}

// ============================================================================
// ERROR CONTRACTS
// ============================================================================

/**
 * DOM processing error types
 */
export enum DOMProcessingError {
  /** Processing exceeded timeout */
  TIMEOUT = 'TIMEOUT',

  /** Insufficient permissions */
  PERMISSION_DENIED = 'PERMISSION_DENIED',

  /** Cannot access frame content */
  FRAME_INACCESSIBLE = 'FRAME_INACCESSIBLE',

  /** Invalid DOM state */
  INVALID_STATE = 'INVALID_STATE',

  /** Chrome API error */
  CHROME_API_ERROR = 'CHROME_API_ERROR'
}

/**
 * DOM processing error
 */
export class DOMError extends Error {
  constructor(
    public type: DOMProcessingError,
    message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'DOMError';
  }
}

// ============================================================================
// FACTORY INTERFACE
// ============================================================================

/**
 * Factory for creating DOM service instances
 */
export interface IDomServiceFactory {
  /**
   * Create a new DOM service instance
   * @param options - Initial processing options
   * @returns DOM service instance
   */
  create(options?: Partial<DOMProcessingOptions>): IDomService;
}

// ============================================================================
// CHROME EXTENSION MESSAGING CONTRACTS
// ============================================================================

/**
 * Message types for Chrome extension communication
 */
export enum DOMMessageType {
  /** Request DOM tree */
  GET_DOM_TREE = 'GET_DOM_TREE',

  /** Request serialized DOM */
  GET_SERIALIZED_DOM = 'GET_SERIALIZED_DOM',

  /** DOM tree response */
  DOM_TREE_RESPONSE = 'DOM_TREE_RESPONSE',

  /** Error response */
  ERROR_RESPONSE = 'ERROR_RESPONSE'
}

/**
 * Chrome extension message format
 */
export interface DOMMessage {
  type: DOMMessageType;
  tabId?: number;
  options?: Partial<DOMProcessingOptions>;
  data?: any;
  error?: DOMError;
}

// ============================================================================
// VALIDATION CONTRACTS
// ============================================================================

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validator interface
 */
export interface IValidator<T> {
  validate(value: T): ValidationResult;
}

// ============================================================================
// EVENT CONTRACTS
// ============================================================================

/**
 * DOM processing events
 */
export enum DOMEvent {
  /** Processing started */
  PROCESSING_START = 'PROCESSING_START',

  /** Frame processed */
  FRAME_PROCESSED = 'FRAME_PROCESSED',

  /** Processing complete */
  PROCESSING_COMPLETE = 'PROCESSING_COMPLETE',

  /** Error occurred */
  PROCESSING_ERROR = 'PROCESSING_ERROR'
}

/**
 * Event listener type
 */
export type DOMEventListener = (event: DOMEvent, data?: any) => void;

/**
 * Event emitter interface
 */
export interface IDOMEventEmitter {
  on(event: DOMEvent, listener: DOMEventListener): void;
  off(event: DOMEvent, listener: DOMEventListener): void;
  emit(event: DOMEvent, data?: any): void;
}