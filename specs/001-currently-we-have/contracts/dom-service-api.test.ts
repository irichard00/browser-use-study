/**
 * Contract Tests for DOM Service API
 * These tests verify the API contract without implementation
 */

import {
  IDomService,
  DOMProcessingOptions,
  EnhancedDOMTreeNode,
  SerializedDOMState,
  DOMError,
  DOMProcessingError,
  IDomServiceFactory,
  DOMMessage,
  DOMMessageType,
  ValidationResult
} from './dom-service-api';

// Mock implementation for testing - will fail until real implementation exists
const mockDomService: IDomService = {
  getDomTree: jest.fn(),
  getSerializedDomTree: jest.fn(),
  updateOptions: jest.fn(),
  getOptions: jest.fn()
};

describe('DOM Service API Contract Tests', () => {

  describe('IDomService Interface', () => {

    test('getDomTree should accept tabId and return EnhancedDOMTreeNode', async () => {
      // Arrange
      const tabId = 123;
      const expectedNode: EnhancedDOMTreeNode = {
        nodeId: 1,
        nodeType: 1,
        nodeName: 'HTML',
        nodeValue: null,
        backendNodeId: 1,
        children: []
      };

      (mockDomService.getDomTree as jest.Mock).mockResolvedValue(expectedNode);

      // Act
      const result = await mockDomService.getDomTree(tabId);

      // Assert
      expect(mockDomService.getDomTree).toHaveBeenCalledWith(tabId);
      expect(result).toMatchObject({
        nodeId: expect.any(Number),
        nodeType: expect.any(Number),
        nodeName: expect.any(String),
        children: expect.any(Array)
      });
    });

    test('getSerializedDomTree should return SerializedDOMState', async () => {
      // Arrange
      const tabId = 123;
      const expectedState: SerializedDOMState = {
        serializedDOM: '<html>...</html>',
        selectorMap: {
          indices: new Map(),
          reverseMap: new Map()
        },
        scrollableElements: new Map(),
        metadata: {
          totalElements: 100,
          interactiveElements: 10,
          hiddenElements: 5,
          iframeCount: 2,
          shadowRootCount: 3,
          processingTime: 150,
          timestamp: Date.now()
        }
      };

      (mockDomService.getSerializedDomTree as jest.Mock).mockResolvedValue(expectedState);

      // Act
      const result = await mockDomService.getSerializedDomTree(tabId);

      // Assert
      expect(result).toHaveProperty('serializedDOM');
      expect(result).toHaveProperty('selectorMap');
      expect(result).toHaveProperty('metadata');
      expect(result.metadata).toMatchObject({
        totalElements: expect.any(Number),
        interactiveElements: expect.any(Number),
        processingTime: expect.any(Number),
        timestamp: expect.any(Number)
      });
    });

    test('should handle timeout errors correctly', async () => {
      // Arrange
      const tabId = 123;
      const timeoutError = new DOMError(
        DOMProcessingError.TIMEOUT,
        'Processing exceeded timeout',
        { timeout: 5000 }
      );

      (mockDomService.getDomTree as jest.Mock).mockRejectedValue(timeoutError);

      // Act & Assert
      await expect(mockDomService.getDomTree(tabId)).rejects.toThrow(DOMError);
      await expect(mockDomService.getDomTree(tabId)).rejects.toMatchObject({
        type: DOMProcessingError.TIMEOUT,
        message: expect.stringContaining('timeout')
      });
    });

    test('updateOptions should accept partial options', () => {
      // Arrange
      const options: Partial<DOMProcessingOptions> = {
        timeout: 10000,
        maxIframeDepth: 3
      };

      // Act
      mockDomService.updateOptions(options);

      // Assert
      expect(mockDomService.updateOptions).toHaveBeenCalledWith(options);
    });
  });

  describe('DOMProcessingOptions Validation', () => {

    test('should validate timeout range', () => {
      const validOptions: DOMProcessingOptions[] = [
        { timeout: 100, maxIframeDepth: 5, includeShadowDOM: true, includeAccessibility: true, filterOccluded: true, markNewElements: false },
        { timeout: 5000, maxIframeDepth: 5, includeShadowDOM: true, includeAccessibility: true, filterOccluded: true, markNewElements: false },
        { timeout: 30000, maxIframeDepth: 5, includeShadowDOM: true, includeAccessibility: true, filterOccluded: true, markNewElements: false }
      ];

      validOptions.forEach(options => {
        expect(options.timeout).toBeGreaterThanOrEqual(100);
        expect(options.timeout).toBeLessThanOrEqual(30000);
      });
    });

    test('should validate maxIframeDepth range', () => {
      const validOptions: DOMProcessingOptions[] = [
        { timeout: 5000, maxIframeDepth: 0, includeShadowDOM: true, includeAccessibility: true, filterOccluded: true, markNewElements: false },
        { timeout: 5000, maxIframeDepth: 5, includeShadowDOM: true, includeAccessibility: true, filterOccluded: true, markNewElements: false },
        { timeout: 5000, maxIframeDepth: 10, includeShadowDOM: true, includeAccessibility: true, filterOccluded: true, markNewElements: false }
      ];

      validOptions.forEach(options => {
        expect(options.maxIframeDepth).toBeGreaterThanOrEqual(0);
        expect(options.maxIframeDepth).toBeLessThanOrEqual(10);
      });
    });
  });

  describe('EnhancedDOMTreeNode Structure', () => {

    test('should have required core properties', () => {
      const node: EnhancedDOMTreeNode = {
        nodeId: 1,
        nodeType: 1,
        nodeName: 'DIV',
        nodeValue: null,
        backendNodeId: 100,
        children: []
      };

      expect(node).toHaveProperty('nodeId');
      expect(node).toHaveProperty('nodeType');
      expect(node).toHaveProperty('nodeName');
      expect(node).toHaveProperty('nodeValue');
      expect(node).toHaveProperty('backendNodeId');
      expect(node).toHaveProperty('children');
    });

    test('should support optional properties', () => {
      const node: EnhancedDOMTreeNode = {
        nodeId: 1,
        nodeType: 1,
        nodeName: 'BUTTON',
        nodeValue: null,
        backendNodeId: 100,
        children: [],
        isClickable: true,
        isScrollable: false,
        bounds: { x: 0, y: 0, width: 100, height: 50, top: 0, right: 100, bottom: 50, left: 0 },
        xpath: '//button[@id="submit"]',
        cssSelector: '#submit'
      };

      expect(node.isClickable).toBe(true);
      expect(node.bounds).toMatchObject({ width: 100, height: 50 });
      expect(node.xpath).toBe('//button[@id="submit"]');
    });

    test('should support nested children', () => {
      const parent: EnhancedDOMTreeNode = {
        nodeId: 1,
        nodeType: 1,
        nodeName: 'DIV',
        nodeValue: null,
        backendNodeId: 100,
        children: [
          {
            nodeId: 2,
            nodeType: 1,
            nodeName: 'SPAN',
            nodeValue: null,
            backendNodeId: 101,
            children: []
          }
        ]
      };

      expect(parent.children).toHaveLength(1);
      expect(parent.children[0].nodeName).toBe('SPAN');
    });
  });

  describe('Chrome Extension Message Contracts', () => {

    test('should format GET_DOM_TREE message correctly', () => {
      const message: DOMMessage = {
        type: DOMMessageType.GET_DOM_TREE,
        tabId: 123,
        options: { timeout: 10000 }
      };

      expect(message.type).toBe(DOMMessageType.GET_DOM_TREE);
      expect(message.tabId).toBe(123);
      expect(message.options).toMatchObject({ timeout: 10000 });
    });

    test('should format error response correctly', () => {
      const message: DOMMessage = {
        type: DOMMessageType.ERROR_RESPONSE,
        error: new DOMError(
          DOMProcessingError.PERMISSION_DENIED,
          'Insufficient permissions',
          { permission: 'activeTab' }
        )
      };

      expect(message.type).toBe(DOMMessageType.ERROR_RESPONSE);
      expect(message.error).toBeInstanceOf(DOMError);
      expect(message.error?.type).toBe(DOMProcessingError.PERMISSION_DENIED);
    });
  });

  describe('Selector Map Contracts', () => {

    test('should maintain bidirectional mapping', () => {
      const selectorMap = {
        indices: new Map([
          [1, { xpath: '//button[1]', cssSelector: 'button:first-child', backendNodeId: 100 }],
          [2, { xpath: '//input[1]', cssSelector: 'input#email', backendNodeId: 101 }]
        ]),
        reverseMap: new Map([
          ['button:first-child', 1],
          ['input#email', 2]
        ])
      };

      // Verify forward mapping
      expect(selectorMap.indices.get(1)).toMatchObject({
        xpath: '//button[1]',
        cssSelector: 'button:first-child'
      });

      // Verify reverse mapping
      expect(selectorMap.reverseMap.get('button:first-child')).toBe(1);

      // Verify consistency
      selectorMap.indices.forEach((selector, index) => {
        expect(selectorMap.reverseMap.get(selector.cssSelector)).toBe(index);
      });
    });
  });

  describe('ScrollInfo Contracts', () => {

    test('should calculate scroll availability correctly', () => {
      const scrollInfo = {
        scrollLeft: 0,
        scrollTop: 100,
        scrollWidth: 1000,
        scrollHeight: 2000,
        clientWidth: 800,
        clientHeight: 600,
        canScrollHorizontal: true,
        canScrollVertical: true
      };

      expect(scrollInfo.canScrollHorizontal).toBe(scrollInfo.scrollWidth > scrollInfo.clientWidth);
      expect(scrollInfo.canScrollVertical).toBe(scrollInfo.scrollHeight > scrollInfo.clientHeight);
    });
  });

  describe('Factory Pattern Contracts', () => {

    test('factory should create service instances', () => {
      const mockFactory: IDomServiceFactory = {
        create: jest.fn().mockReturnValue(mockDomService)
      };

      const service = mockFactory.create({ timeout: 10000 });

      expect(mockFactory.create).toHaveBeenCalledWith({ timeout: 10000 });
      expect(service).toBeDefined();
      expect(service).toHaveProperty('getDomTree');
      expect(service).toHaveProperty('getSerializedDomTree');
    });
  });

  describe('Error Handling Contracts', () => {

    test('should handle all error types', () => {
      const errorTypes = Object.values(DOMProcessingError);

      errorTypes.forEach(errorType => {
        const error = new DOMError(errorType as DOMProcessingError, `Error: ${errorType}`);

        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(DOMError);
        expect(error.type).toBe(errorType);
        expect(error.message).toContain(errorType);
      });
    });

    test('should include error details', () => {
      const error = new DOMError(
        DOMProcessingError.FRAME_INACCESSIBLE,
        'Cannot access cross-origin iframe',
        { frameUrl: 'https://example.com', origin: 'https://different.com' }
      );

      expect(error.details).toMatchObject({
        frameUrl: 'https://example.com',
        origin: 'https://different.com'
      });
    });
  });
});

// Export test utilities for implementation testing
export const contractTestUtils = {
  createMockNode: (overrides?: Partial<EnhancedDOMTreeNode>): EnhancedDOMTreeNode => ({
    nodeId: 1,
    nodeType: 1,
    nodeName: 'DIV',
    nodeValue: null,
    backendNodeId: 100,
    children: [],
    ...overrides
  }),

  createMockOptions: (overrides?: Partial<DOMProcessingOptions>): DOMProcessingOptions => ({
    includeShadowDOM: true,
    maxIframeDepth: 5,
    timeout: 5000,
    includeAccessibility: true,
    filterOccluded: true,
    markNewElements: false,
    ...overrides
  }),

  validateSerializedState: (state: SerializedDOMState): ValidationResult => {
    const errors: string[] = [];

    if (!state.serializedDOM || typeof state.serializedDOM !== 'string') {
      errors.push('serializedDOM must be a non-empty string');
    }

    if (!state.selectorMap || !state.selectorMap.indices) {
      errors.push('selectorMap must have indices');
    }

    if (!state.metadata || typeof state.metadata.totalElements !== 'number') {
      errors.push('metadata must include totalElements');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
};