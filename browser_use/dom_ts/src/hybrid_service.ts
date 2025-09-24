/**
 * HybridDomService - Intelligent DOM service that uses browser APIs when possible
 * and falls back to CDP for advanced features
 *
 * Decision logic:
 * - Uses browser APIs for: Same-origin content, basic DOM traversal, open shadow DOM
 * - Uses CDP for: Cross-origin iframes, paint order, closed shadow DOM, complete AX tree
 */

import {
	EnhancedDOMTreeNode,
	SerializedDOMState,
	DOMRect,
	NodeType,
	EnhancedAXNode,
	EnhancedSnapshotNode,
} from './views';
import { DOMTreeSerializer } from './serializer/serializer';
import { CDPClient } from './cdp/cdp_client';
import { CDPEnhancedSnapshot } from './cdp/cdp_enhanced_snapshot';
import { REQUIRED_COMPUTED_STYLES } from './enhanced_snapshot';
import { DomService } from './service';

export interface HybridDomServiceConfig {
	// CDP connection options
	cdp_host?: string;
	cdp_port?: number;
	cdp_secure?: boolean;

	// Feature flags
	use_cdp_for_cross_origin?: boolean;
	use_cdp_for_paint_order?: boolean;
	use_cdp_for_closed_shadow?: boolean;
	use_cdp_for_ax_tree?: boolean;
	force_cdp?: boolean; // Force CDP for everything

	// Performance options
	paint_order_filtering?: boolean;
	max_iframes?: number;
	max_iframe_depth?: number;

	logger?: Console;
}

export enum DomExtractionMode {
	BROWSER_ONLY = 'browser_only',
	CDP_ONLY = 'cdp_only',
	HYBRID = 'hybrid',
}

export class HybridDomService {
	private browserService: DomService;
	private cdpClient: CDPClient | null = null;
	private config: HybridDomServiceConfig;
	private logger: Console;
	private mode: DomExtractionMode = DomExtractionMode.HYBRID;
	private cdpConnected: boolean = false;

	constructor(config: HybridDomServiceConfig = {}) {
		this.config = {
			use_cdp_for_cross_origin: true,
			use_cdp_for_paint_order: true,
			use_cdp_for_closed_shadow: true,
			use_cdp_for_ax_tree: true,
			force_cdp: false,
			paint_order_filtering: true,
			max_iframes: 100,
			max_iframe_depth: 5,
			...config,
		};

		this.logger = config.logger || console;

		// Initialize browser service
		this.browserService = new DomService({
			paint_order_filtering: this.config.paint_order_filtering,
			max_iframes: this.config.max_iframes,
			max_iframe_depth: this.config.max_iframe_depth,
			logger: this.logger,
		});

		// Initialize CDP client if needed
		if (this.shouldUseCDP()) {
			this.cdpClient = new CDPClient({
				host: this.config.cdp_host,
				port: this.config.cdp_port,
				secure: this.config.cdp_secure,
			});
		}

		// Determine mode
		if (this.config.force_cdp) {
			this.mode = DomExtractionMode.CDP_ONLY;
		} else if (!this.cdpClient) {
			this.mode = DomExtractionMode.BROWSER_ONLY;
		} else {
			this.mode = DomExtractionMode.HYBRID;
		}
	}

	/**
	 * Check if CDP should be used based on configuration
	 */
	private shouldUseCDP(): boolean {
		return (
			this.config.force_cdp ||
			this.config.use_cdp_for_cross_origin ||
			this.config.use_cdp_for_paint_order ||
			this.config.use_cdp_for_closed_shadow ||
			this.config.use_cdp_for_ax_tree
		) ?? false;
	}

	/**
	 * Connect to CDP if needed
	 */
	async connectCDP(): Promise<void> {
		if (!this.cdpClient || this.cdpConnected) {
			return;
		}

		try {
			await this.cdpClient.connect();
			this.cdpConnected = true;
			this.logger.log('✅ Connected to Chrome DevTools Protocol');
		} catch (error) {
			this.logger.warn('⚠️ Failed to connect to CDP, falling back to browser APIs:', error);
			this.mode = DomExtractionMode.BROWSER_ONLY;
		}
	}

	/**
	 * Disconnect from CDP
	 */
	async disconnectCDP(): Promise<void> {
		if (this.cdpClient && this.cdpConnected) {
			await this.cdpClient.disconnect();
			this.cdpConnected = false;
		}
	}

	/**
	 * Analyze page to determine if CDP is needed
	 */
	private async analyzePage(): Promise<{
		hasCrossOrigin: boolean;
		hasClosedShadow: boolean;
		needsPaintOrder: boolean;
		needsCDP: boolean;
	}> {
		let hasCrossOrigin = false;
		let hasClosedShadow = false;
		let needsPaintOrder = false;

		// Check for cross-origin iframes (browser API)
		if (typeof document !== 'undefined') {
			const iframes = document.querySelectorAll('iframe, frame');
			for (const iframe of Array.from(iframes)) {
				try {
					// Try to access content - will fail for cross-origin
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

			// Check for closed shadow roots (we can't detect these directly)
			// But we can check if elements might have them
			const potentialShadowHosts = document.querySelectorAll('*');
			for (const element of Array.from(potentialShadowHosts).slice(0, 100)) {
				// Check common web component tags
				if (element.tagName.includes('-') ||
					element.tagName.toLowerCase() === 'slot') {
					hasClosedShadow = true;
					break;
				}
			}
		}

		// Paint order is always useful for complex pages
		needsPaintOrder = this.config.paint_order_filtering ?? false;

		const needsCDP = (
			(hasCrossOrigin && this.config.use_cdp_for_cross_origin) ||
			(hasClosedShadow && this.config.use_cdp_for_closed_shadow) ||
			(needsPaintOrder && this.config.use_cdp_for_paint_order) ||
			this.config.force_cdp
		) ?? false;

		return { hasCrossOrigin, hasClosedShadow, needsPaintOrder, needsCDP };
	}

	/**
	 * Get DOM tree using the appropriate method
	 */
	async getDOMTree(): Promise<EnhancedDOMTreeNode> {
		// Analyze page to determine extraction method
		const analysis = await this.analyzePage();

		this.logger.debug('🔍 Page analysis:', analysis);

		// If CDP is needed and available, use it
		if (analysis.needsCDP && this.cdpClient) {
			await this.connectCDP();
			if (this.cdpConnected) {
				return await this.getDOMTreeViaCDP();
			}
		}

		// Fall back to browser APIs
		this.logger.debug('📋 Using browser APIs for DOM extraction');
		return await this.browserService.get_dom_tree(document);
	}

	/**
	 * Get DOM tree via CDP with all advanced features
	 */
	private async getDOMTreeViaCDP(): Promise<EnhancedDOMTreeNode> {
		if (!this.cdpClient || !this.cdpConnected) {
			throw new Error('CDP not connected');
		}

		this.logger.debug('🔌 Using CDP for DOM extraction');

		// Get current target ID
		const targetId = await this.cdpClient.getCurrentTargetId();
		if (!targetId) {
			throw new Error('No target found');
		}

		// Fetch all CDP data in parallel for performance
		const [domTree, axTree, snapshot, layoutMetrics] = await Promise.all([
			this.cdpClient.getDOMTree(targetId),
			this.config.use_cdp_for_ax_tree ? this.cdpClient.getAccessibilityTree(targetId) : null,
			this.cdpClient.captureSnapshot(REQUIRED_COMPUTED_STYLES, this.config.use_cdp_for_paint_order ?? true, targetId),
			this.cdpClient.getLayoutMetrics(targetId),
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
			ax_tree_lookup,
			targetId
		);
	}

	/**
	 * Convert CDP DOM node to EnhancedDOMTreeNode
	 */
	private convertCDPToEnhancedDOM(
		cdpNode: any,
		snapshotLookup: Map<number, EnhancedSnapshotNode>,
		axTreeLookup: Map<number, any>,
		targetId: string,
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
			target_id: targetId,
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
					targetId,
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
					targetId,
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
				targetId,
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
		// CDP provides isScrollable directly
		if (cdpNode.isScrollable) {
			return true;
		}

		// Check via snapshot data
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
			return true; // Assume visible if no data
		}

		const styles = snapshotData.computed_styles;

		// Check display and visibility
		if (styles['display'] === 'none' || styles['visibility'] === 'hidden') {
			return false;
		}

		// Check opacity
		if (parseFloat(styles['opacity'] || '1') === 0) {
			return false;
		}

		// Check bounds
		if (snapshotData.bounds && (snapshotData.bounds.width === 0 || snapshotData.bounds.height === 0)) {
			return false;
		}

		return true;
	}

	/**
	 * Serialize DOM tree with optimal extraction method
	 */
	async serializeDOM(include_attributes?: string[]): Promise<SerializedDOMState> {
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
	 * Get extraction capabilities
	 */
	getCapabilities(): {
		mode: DomExtractionMode;
		canAccessCrossOrigin: boolean;
		canGetPaintOrder: boolean;
		canAccessClosedShadow: boolean;
		canGetFullAXTree: boolean;
	} {
		const cdpAvailable = this.cdpConnected;

		return {
			mode: this.mode,
			canAccessCrossOrigin: cdpAvailable && (this.config.use_cdp_for_cross_origin ?? false),
			canGetPaintOrder: cdpAvailable && (this.config.use_cdp_for_paint_order ?? false),
			canAccessClosedShadow: cdpAvailable && (this.config.use_cdp_for_closed_shadow ?? false),
			canGetFullAXTree: cdpAvailable && (this.config.use_cdp_for_ax_tree ?? false),
		};
	}
}