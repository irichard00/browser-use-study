/**
 * Chrome Hybrid DOM Service - Uses Chrome Extension APIs and chrome.debugger
 *
 * This service intelligently chooses between:
 * - Content script DOM APIs (fast, same-origin)
 * - Chrome Debugger API (cross-origin, paint order, closed shadow DOM)
 */

/// <reference types="chrome"/>

import {
	EnhancedDOMTreeNode,
	SerializedDOMState,
	DOMRect,
	NodeType,
	EnhancedAXNode,
	EnhancedSnapshotNode,
} from '../views';
import { DOMTreeSerializer } from '../serializer/serializer';
import { ChromeCDPClient } from './chrome_cdp_client';
import { CDPEnhancedSnapshot } from '../cdp/cdp_enhanced_snapshot';
import { REQUIRED_COMPUTED_STYLES } from '../enhanced_snapshot';
import { DomService } from '../service';

export interface ChromeHybridServiceConfig {
	// Feature flags
	use_debugger_for_cross_origin?: boolean;
	use_debugger_for_paint_order?: boolean;
	use_debugger_for_closed_shadow?: boolean;
	use_debugger_for_ax_tree?: boolean;
	force_debugger?: boolean; // Force debugger API for everything

	// Performance options
	paint_order_filtering?: boolean;
	max_iframes?: number;
	max_iframe_depth?: number;

	// Auto-attach to active tab
	auto_attach?: boolean;

	logger?: Console;
}

export enum ChromeDomMode {
	CONTENT_SCRIPT = 'content_script',  // Using DOM APIs in content script
	DEBUGGER_API = 'debugger_api',      // Using chrome.debugger
	HYBRID = 'hybrid',                  // Intelligent switching
}

export class ChromeHybridService {
	private browserService: DomService;
	private chromeClient: ChromeCDPClient | null = null;
	private config: ChromeHybridServiceConfig;
	private logger: Console;
	private mode: ChromeDomMode = ChromeDomMode.HYBRID;
	private currentTabId: number | null = null;

	constructor(config: ChromeHybridServiceConfig = {}) {
		this.config = {
			use_debugger_for_cross_origin: true,
			use_debugger_for_paint_order: true,
			use_debugger_for_closed_shadow: true,
			use_debugger_for_ax_tree: true,
			force_debugger: false,
			paint_order_filtering: true,
			max_iframes: 100,
			max_iframe_depth: 5,
			auto_attach: true,
			...config,
		};

		this.logger = config.logger || console;

		// Initialize browser service for content script mode
		this.browserService = new DomService({
			paint_order_filtering: this.config.paint_order_filtering,
			max_iframes: this.config.max_iframes,
			max_iframe_depth: this.config.max_iframe_depth,
			logger: this.logger,
		});

		// Initialize Chrome debugger client if needed
		if (this.shouldUseDebugger()) {
			this.chromeClient = new ChromeCDPClient();
		}

		// Determine mode
		if (this.config.force_debugger) {
			this.mode = ChromeDomMode.DEBUGGER_API;
		} else if (!this.chromeClient) {
			this.mode = ChromeDomMode.CONTENT_SCRIPT;
		} else {
			this.mode = ChromeDomMode.HYBRID;
		}
	}

	/**
	 * Check if debugger should be used based on configuration
	 */
	private shouldUseDebugger(): boolean {
		return (
			this.config.force_debugger ||
			this.config.use_debugger_for_cross_origin ||
			this.config.use_debugger_for_paint_order ||
			this.config.use_debugger_for_closed_shadow ||
			this.config.use_debugger_for_ax_tree
		) ?? false;
	}

	/**
	 * Check current context (content script vs background/popup)
	 */
	private getExecutionContext(): 'content_script' | 'extension_page' {
		// Check if we're in a content script
		if (typeof window !== 'undefined' && window.location?.protocol?.startsWith('http')) {
			return 'content_script';
		}
		// We're in extension page (background, popup, options, etc.)
		return 'extension_page';
	}

	/**
	 * Initialize and attach to current tab if needed
	 */
	async initialize(): Promise<void> {
		const context = this.getExecutionContext();

		if (context === 'content_script') {
			this.logger.log('📋 Running in content script - using DOM APIs');
			// Content scripts can't use chrome.debugger
			this.mode = ChromeDomMode.CONTENT_SCRIPT;
			return;
		}

		// Extension page context - can use debugger
		if (this.chromeClient && this.config.auto_attach) {
			try {
				await this.chromeClient.initialize();
				const activeTab = await this.chromeClient.getActiveTab();
				if (activeTab.id) {
					this.currentTabId = activeTab.id;
					await this.chromeClient.attachToTab(activeTab.id);
					this.logger.log('🔌 Attached Chrome Debugger to tab', activeTab.id);
				}
			} catch (error) {
				this.logger.warn('⚠️ Failed to attach debugger, falling back to content script mode:', error);
				this.mode = ChromeDomMode.CONTENT_SCRIPT;
			}
		}
	}

	/**
	 * Analyze page to determine if debugger is needed
	 */
	private async analyzePageNeedForDebugger(): Promise<{
		hasCrossOrigin: boolean;
		hasClosedShadow: boolean;
		needsPaintOrder: boolean;
		needsDebugger: boolean;
	}> {
		let hasCrossOrigin = false;
		let hasClosedShadow = false;
		let needsPaintOrder = false;

		// If we're in extension context, we need to use evaluate to check
		if (this.getExecutionContext() === 'extension_page' && this.currentTabId) {
			try {
				const analysis = await this.chromeClient!.evaluate(this.currentTabId, `
					(() => {
						let hasCrossOrigin = false;
						let hasClosedShadow = false;

						// Check for cross-origin iframes
						const iframes = document.querySelectorAll('iframe, frame');
						for (const iframe of iframes) {
							try {
								const doc = iframe.contentDocument;
								if (!doc) hasCrossOrigin = true;
							} catch (e) {
								hasCrossOrigin = true;
							}
						}

						// Check for potential closed shadow roots
						const elements = document.querySelectorAll('*');
						for (let i = 0; i < Math.min(100, elements.length); i++) {
							const el = elements[i];
							if (el.tagName.includes('-') || el.tagName === 'SLOT') {
								hasClosedShadow = true;
								break;
							}
						}

						return { hasCrossOrigin, hasClosedShadow };
					})()
				`);

				hasCrossOrigin = analysis.hasCrossOrigin;
				hasClosedShadow = analysis.hasClosedShadow;
			} catch (error) {
				this.logger.warn('Failed to analyze page:', error);
			}
		} else if (typeof document !== 'undefined') {
			// Direct DOM access in content script
			const iframes = document.querySelectorAll('iframe, frame');
			for (const iframe of Array.from(iframes)) {
				try {
					const iframeDoc = (iframe as HTMLIFrameElement).contentDocument;
					if (!iframeDoc) {
						hasCrossOrigin = true;
						break;
					}
				} catch (e) {
					hasCrossOrigin = true;
					break;
				}
			}

			// Check for closed shadow roots
			const elements = document.querySelectorAll('*');
			for (const element of Array.from(elements).slice(0, 100)) {
				if (element.tagName.includes('-') || element.tagName.toLowerCase() === 'slot') {
					hasClosedShadow = true;
					break;
				}
			}
		}

		needsPaintOrder = this.config.paint_order_filtering ?? false;

		const needsDebugger = (
			(hasCrossOrigin && this.config.use_debugger_for_cross_origin) ||
			(hasClosedShadow && this.config.use_debugger_for_closed_shadow) ||
			(needsPaintOrder && this.config.use_debugger_for_paint_order) ||
			this.config.force_debugger
		) ?? false;

		return { hasCrossOrigin, hasClosedShadow, needsPaintOrder, needsDebugger };
	}

	/**
	 * Get DOM tree using the appropriate method
	 */
	async getDOMTree(): Promise<EnhancedDOMTreeNode> {
		// Check context
		const context = this.getExecutionContext();

		if (context === 'content_script') {
			// We're in a content script - can only use DOM APIs
			this.logger.debug('📋 Using content script DOM APIs');
			return await this.browserService.get_dom_tree(document);
		}

		// We're in extension context - analyze and decide
		const analysis = await this.analyzePageNeedForDebugger();
		this.logger.debug('🔍 Page analysis:', analysis);

		if (analysis.needsDebugger && this.chromeClient && this.currentTabId) {
			try {
				return await this.getDOMTreeViaDebugger(this.currentTabId);
			} catch (error) {
				this.logger.warn('⚠️ Debugger API failed, need to inject content script:', error);
				// Fall back to content script injection
				return await this.getDOMTreeViaContentScript();
			}
		}

		// Use content script injection for simple cases
		return await this.getDOMTreeViaContentScript();
	}

	/**
	 * Get DOM tree via Chrome Debugger API
	 */
	private async getDOMTreeViaDebugger(tabId: number): Promise<EnhancedDOMTreeNode> {
		if (!this.chromeClient) {
			throw new Error('Chrome debugger client not initialized');
		}

		this.logger.debug('🔌 Using Chrome Debugger API for DOM extraction');

		// Fetch all CDP data in parallel for performance
		const [domTree, axTree, snapshot, layoutMetrics] = await Promise.all([
			this.chromeClient.getDOMTree(tabId),
			this.config.use_debugger_for_ax_tree ?
				this.chromeClient.getAccessibilityTree(tabId) :
				Promise.resolve(null),
			this.chromeClient.captureSnapshot(tabId, this.config.use_debugger_for_paint_order ?? true),
			this.chromeClient.getLayoutMetrics(tabId),
		]);

		// Calculate device pixel ratio
		const device_pixel_ratio = layoutMetrics?.cssVisualViewport?.zoom || 1;

		// Build enhanced snapshot lookup with paint order
		const snapshot_lookup = CDPEnhancedSnapshot.build_cdp_snapshot_lookup(snapshot, device_pixel_ratio);

		// Build AX tree lookup
		const ax_tree_lookup = new Map<number, any>();
		if (axTree && axTree.nodes) {
			for (const node of axTree.nodes) {
				if (node.backendDOMNodeId) {
					ax_tree_lookup.set(node.backendDOMNodeId, node);
				}
			}
		}

		// Convert CDP DOM tree to our enhanced format
		return this.convertCDPToEnhancedDOM(
			domTree.root,
			snapshot_lookup,
			ax_tree_lookup
		);
	}

	/**
	 * Get DOM tree via content script injection
	 */
	private async getDOMTreeViaContentScript(): Promise<EnhancedDOMTreeNode> {
		if (!this.currentTabId) {
			throw new Error('No tab ID available');
		}

		this.logger.debug('💉 Injecting content script for DOM extraction');

		// Inject our DOM extraction code into the page
		return new Promise((resolve, reject) => {
			chrome.tabs.executeScript(
				this.currentTabId!,
				{
					code: `
						// This code runs in the page context
						(async () => {
							const { DomService } = await import('${chrome.runtime.getURL('dom_service.js')}');
							const service = new DomService();
							const tree = await service.get_dom_tree(document);
							return tree;
						})();
					`
				},
				(results) => {
					if (chrome.runtime.lastError) {
						reject(new Error(chrome.runtime.lastError.message));
					} else if (results && results[0]) {
						resolve(results[0]);
					} else {
						reject(new Error('Failed to extract DOM'));
					}
				}
			);
		});
	}

	/**
	 * Convert CDP DOM node to EnhancedDOMTreeNode
	 */
	private convertCDPToEnhancedDOM(
		cdpNode: any,
		snapshotLookup: Map<number, EnhancedSnapshotNode>,
		axTreeLookup: Map<number, any>,
		parent: EnhancedDOMTreeNode | null = null
	): EnhancedDOMTreeNode {
		// Get snapshot data
		const snapshotData = snapshotLookup.get(cdpNode.backendNodeId) || null;

		// Get AX node data
		const axNode = axTreeLookup.get(cdpNode.backendNodeId);
		const enhancedAxNode = axNode ? this.buildEnhancedAXNode(axNode) : null;

		// Build attributes map
		const attributes: Record<string, string> = {};
		if (cdpNode.attributes) {
			for (let i = 0; i < cdpNode.attributes.length; i += 2) {
				attributes[cdpNode.attributes[i]] = cdpNode.attributes[i + 1];
			}
		}

		// Create enhanced node
		const node = new EnhancedDOMTreeNode({
			node_id: cdpNode.nodeId,
			backend_node_id: cdpNode.backendNodeId,
			node_type: cdpNode.nodeType as NodeType,
			node_name: cdpNode.nodeName || '',
			node_value: cdpNode.nodeValue || '',
			attributes: attributes,
			is_scrollable: this.checkScrollable(cdpNode, snapshotData),
			is_visible: this.checkVisibility(cdpNode, snapshotData),
			absolute_position: snapshotData?.bounds || null,
			target_id: 'chrome-debugger',
			frame_id: cdpNode.frameId || null,
			session_id: null,
			content_document: null,
			shadow_root_type: cdpNode.shadowRootType || null,
			shadow_roots: null,
			parent_node: parent,
			children_nodes: [],
			ax_node: enhancedAxNode,
			snapshot_node: snapshotData,
			element_index: null,
			_compound_children: [],
		});

		// Process children
		if (cdpNode.children) {
			for (const child of cdpNode.children) {
				const childNode = this.convertCDPToEnhancedDOM(
					child,
					snapshotLookup,
					axTreeLookup,
					node
				);
				node.children_nodes!.push(childNode);
			}
		}

		// Process shadow roots
		if (cdpNode.shadowRoots) {
			node.shadow_roots = [];
			for (const shadowRoot of cdpNode.shadowRoots) {
				const shadowNode = this.convertCDPToEnhancedDOM(
					shadowRoot,
					snapshotLookup,
					axTreeLookup,
					node
				);
				node.shadow_roots.push(shadowNode);
			}
		}

		// Process content document (iframes)
		if (cdpNode.contentDocument) {
			node.content_document = this.convertCDPToEnhancedDOM(
				cdpNode.contentDocument,
				snapshotLookup,
				axTreeLookup,
				node
			);
		}

		return node;
	}

	/**
	 * Build enhanced AX node from CDP AX node
	 */
	private buildEnhancedAXNode(axNode: any): EnhancedAXNode {
		const properties = [];
		if (axNode.properties) {
			for (const prop of axNode.properties) {
				properties.push({
					name: prop.name,
					value: prop.value?.value || null,
				});
			}
		}

		return {
			ax_node_id: axNode.nodeId,
			ignored: axNode.ignored || false,
			role: axNode.role?.value || null,
			name: axNode.name?.value || null,
			description: axNode.description?.value || null,
			properties: properties.length > 0 ? properties : null,
			child_ids: axNode.childIds || null,
		};
	}

	/**
	 * Check if element is scrollable
	 */
	private checkScrollable(cdpNode: any, snapshotData: EnhancedSnapshotNode | null): boolean {
		if (cdpNode.isScrollable) {
			return true;
		}

		if (snapshotData?.scrollRects && snapshotData.clientRects) {
			return (
				snapshotData.scrollRects.height > snapshotData.clientRects.height ||
				snapshotData.scrollRects.width > snapshotData.clientRects.width
			);
		}

		return false;
	}

	/**
	 * Check element visibility
	 */
	private checkVisibility(cdpNode: any, snapshotData: EnhancedSnapshotNode | null): boolean {
		if (!snapshotData?.computed_styles) {
			return true;
		}

		const styles = snapshotData.computed_styles;

		if (styles['display'] === 'none' || styles['visibility'] === 'hidden') {
			return false;
		}

		if (parseFloat(styles['opacity'] || '1') === 0) {
			return false;
		}

		if (snapshotData.bounds && (snapshotData.bounds.width === 0 || snapshotData.bounds.height === 0)) {
			return false;
		}

		return true;
	}

	/**
	 * Serialize DOM tree with optimal extraction method
	 */
	async serializeDOM(include_attributes?: string[]): Promise<SerializedDOMState> {
		await this.initialize();
		const enhanced_tree = await this.getDOMTree();

		const serializer = new DOMTreeSerializer(
			enhanced_tree,
			null,
			true,
			null,
			this.config.paint_order_filtering ?? true
		);

		const [serialized_state, timing_info] = serializer.serialize_accessible_elements();

		this.logger.debug('⏱️ Serialization timing:', timing_info);
		this.logger.debug(`📊 Extraction mode: ${this.mode}`);

		return serialized_state;
	}

	/**
	 * Clean up debugger attachments
	 */
	async cleanup(): Promise<void> {
		if (this.chromeClient) {
			await this.chromeClient.cleanup();
		}
	}

	/**
	 * Get extraction capabilities
	 */
	getCapabilities(): {
		mode: ChromeDomMode;
		context: 'content_script' | 'extension_page';
		canAccessCrossOrigin: boolean;
		canGetPaintOrder: boolean;
		canAccessClosedShadow: boolean;
		canGetFullAXTree: boolean;
	} {
		const context = this.getExecutionContext();
		const debuggerAvailable = context === 'extension_page' && this.chromeClient !== null;

		return {
			mode: this.mode,
			context: context,
			canAccessCrossOrigin: debuggerAvailable && (this.config.use_debugger_for_cross_origin ?? false),
			canGetPaintOrder: debuggerAvailable && (this.config.use_debugger_for_paint_order ?? false),
			canAccessClosedShadow: debuggerAvailable && (this.config.use_debugger_for_closed_shadow ?? false),
			canGetFullAXTree: debuggerAvailable && (this.config.use_debugger_for_ax_tree ?? false),
		};
	}
}