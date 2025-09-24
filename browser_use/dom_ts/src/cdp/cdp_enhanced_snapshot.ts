/**
 * CDP Enhanced Snapshot - Process CDP snapshot data for advanced features
 *
 * This module handles CDP-specific snapshot data that provides:
 * - Paint order information
 * - Stacking contexts
 * - Cross-origin iframe content
 * - Closed shadow DOM access
 */

import { DOMRect, EnhancedSnapshotNode } from '../views';
import { REQUIRED_COMPUTED_STYLES } from '../enhanced_snapshot';

export interface CDPSnapshotDocument {
	documentURL: string;
	title: string;
	baseURL: string;
	contentLanguage?: string;
	encodingName?: string;
	publicId?: string;
	systemId?: string;
	frameId?: string;
	nodes: CDPNodeTreeSnapshot;
	layout: CDPLayoutTreeSnapshot;
	textBoxes?: CDPTextBoxSnapshot;
	scrollOffsetX?: number;
	scrollOffsetY?: number;
	contentWidth?: number;
	contentHeight?: number;
}

export interface CDPNodeTreeSnapshot {
	parentIndex?: number[];
	nodeType?: number[];
	shadowRootType?: RareBooleanData;
	nodeName?: number[];
	nodeValue?: number[];
	backendNodeId?: number[];
	attributes?: number[][];
	textValue?: RareBooleanData;
	inputValue?: RareBooleanData;
	inputChecked?: RareBooleanData;
	optionSelected?: RareBooleanData;
	contentDocumentIndex?: RareBooleanData;
	pseudoType?: number[];
	pseudoIdentifier?: number[];
	isClickable?: RareBooleanData;
	currentSourceURL?: number[];
	originURL?: number[];
}

export interface CDPLayoutTreeSnapshot {
	nodeIndex: number[];
	styles?: number[][];
	bounds?: number[][];
	text?: number[];
	stackingContexts?: RareBooleanData;
	paintOrders?: number[];
	offsetRects?: number[][];
	scrollRects?: number[][];
	clientRects?: number[][];
	blendedBackgroundColors?: number[][];
	textColorOpacities?: number[];
}

export interface CDPTextBoxSnapshot {
	layoutIndex: number[];
	bounds: number[][];
	start: number[];
	length: number[];
}

export interface RareBooleanData {
	index: number[];
}

export interface CDPCaptureSnapshotReturns {
	documents: CDPSnapshotDocument[];
	strings: string[];
}

export class CDPEnhancedSnapshot {
	/**
	 * Build enhanced snapshot lookup from CDP snapshot data
	 * This provides full paint order, stacking contexts, and layout information
	 */
	static build_cdp_snapshot_lookup(
		snapshot: CDPCaptureSnapshotReturns,
		device_pixel_ratio: number = 1.0
	): Map<number, EnhancedSnapshotNode> {
		const snapshot_lookup = new Map<number, EnhancedSnapshotNode>();

		if (!snapshot.documents || snapshot.documents.length === 0) {
			return snapshot_lookup;
		}

		const strings = snapshot.strings;

		for (const document of snapshot.documents) {
			const nodes = document.nodes;
			const layout = document.layout;

			// Build backend node id to snapshot index lookup
			const backend_node_to_snapshot_index = new Map<number, number>();
			if (nodes.backendNodeId) {
				nodes.backendNodeId.forEach((backend_node_id, i) => {
					backend_node_to_snapshot_index.set(backend_node_id, i);
				});
			}

			// Build layout index map for O(1) lookups
			const layout_index_map = new Map<number, number>();
			if (layout && layout.nodeIndex) {
				layout.nodeIndex.forEach((node_index, layout_idx) => {
					if (!layout_index_map.has(node_index)) {
						layout_index_map.set(node_index, layout_idx);
					}
				});
			}

			// Process each node
			backend_node_to_snapshot_index.forEach((snapshot_index, backend_node_id) => {
				let is_clickable: boolean | null = null;
				if (nodes.isClickable) {
					is_clickable = this.parse_rare_boolean_data(nodes.isClickable, snapshot_index);
				}

				// Initialize snapshot node data
				let cursor_style: string | null = null;
				let bounding_box: DOMRect | null = null;
				let computed_styles: Record<string, string> | null = {};
				let paint_order: number | null = null;
				let client_rects: DOMRect | null = null;
				let scroll_rects: DOMRect | null = null;
				let stacking_contexts: number | null = null;

				// Get layout information if available
				if (layout_index_map.has(snapshot_index)) {
					const layout_idx = layout_index_map.get(snapshot_index)!;

					// Parse bounding box with device pixel ratio correction
					if (layout.bounds && layout_idx < layout.bounds.length) {
						const bounds = layout.bounds[layout_idx];
						if (bounds && bounds.length >= 4) {
							// CDP coordinates are in device pixels, convert to CSS pixels
							bounding_box = new DOMRect(
								bounds[0] / device_pixel_ratio,
								bounds[1] / device_pixel_ratio,
								bounds[2] / device_pixel_ratio,
								bounds[3] / device_pixel_ratio
							);
						}
					}

					// Parse computed styles
					if (layout.styles && layout_idx < layout.styles.length) {
						const style_indices = layout.styles[layout_idx];
						computed_styles = this.parse_computed_styles(strings, style_indices);
						cursor_style = computed_styles['cursor'] || null;
					}

					// Extract paint order - CRITICAL for element visibility
					if (layout.paintOrders && layout_idx < layout.paintOrders.length) {
						paint_order = layout.paintOrders[layout_idx];
					}

					// Extract client rects
					if (layout.clientRects && layout_idx < layout.clientRects.length) {
						const client_rect_data = layout.clientRects[layout_idx];
						if (client_rect_data && client_rect_data.length >= 4) {
							client_rects = new DOMRect(
								client_rect_data[0] / device_pixel_ratio,
								client_rect_data[1] / device_pixel_ratio,
								client_rect_data[2] / device_pixel_ratio,
								client_rect_data[3] / device_pixel_ratio
							);
						}
					}

					// Extract scroll rects
					if (layout.scrollRects && layout_idx < layout.scrollRects.length) {
						const scroll_rect_data = layout.scrollRects[layout_idx];
						if (scroll_rect_data && scroll_rect_data.length >= 4) {
							scroll_rects = new DOMRect(
								scroll_rect_data[0] / device_pixel_ratio,
								scroll_rect_data[1] / device_pixel_ratio,
								scroll_rect_data[2] / device_pixel_ratio,
								scroll_rect_data[3] / device_pixel_ratio
							);
						}
					}

					// Extract stacking contexts
					if (layout.stackingContexts && layout_idx < layout.stackingContexts.index.length) {
						stacking_contexts = layout.stackingContexts.index[layout_idx];
					}
				}

				const enhanced_node: EnhancedSnapshotNode = {
					is_clickable,
					cursor_style,
					bounds: bounding_box,
					clientRects: client_rects,
					scrollRects: scroll_rects,
					computed_styles: Object.keys(computed_styles).length > 0 ? computed_styles : null,
					paint_order,
					stacking_contexts,
				};

				snapshot_lookup.set(backend_node_id, enhanced_node);
			});
		}

		return snapshot_lookup;
	}

	/**
	 * Parse rare boolean data from CDP snapshot
	 */
	private static parse_rare_boolean_data(rare_data: RareBooleanData, index: number): boolean {
		return rare_data.index.includes(index);
	}

	/**
	 * Parse computed styles from CDP layout tree
	 */
	private static parse_computed_styles(strings: string[], style_indices: number[]): Record<string, string> {
		const styles: Record<string, string> = {};
		for (let i = 0; i < style_indices.length; i++) {
			const style_index = style_indices[i];
			if (i < REQUIRED_COMPUTED_STYLES.length && style_index >= 0 && style_index < strings.length) {
				styles[REQUIRED_COMPUTED_STYLES[i]] = strings[style_index];
			}
		}
		return styles;
	}

	/**
	 * Check if a snapshot has cross-origin content
	 */
	static hasCrossOriginContent(snapshot: CDPCaptureSnapshotReturns): boolean {
		if (!snapshot.documents || snapshot.documents.length <= 1) {
			return false;
		}

		const mainOrigin = new URL(snapshot.documents[0].documentURL).origin;

		for (let i = 1; i < snapshot.documents.length; i++) {
			const docUrl = snapshot.documents[i].documentURL;
			if (docUrl && docUrl !== 'about:blank') {
				try {
					const frameOrigin = new URL(docUrl).origin;
					if (frameOrigin !== mainOrigin) {
						return true;
					}
				} catch (e) {
					// Invalid URL, skip
				}
			}
		}

		return false;
	}

	/**
	 * Extract paint order information for visibility calculation
	 */
	static extractPaintOrders(snapshot: CDPCaptureSnapshotReturns): Map<number, number> {
		const paintOrders = new Map<number, number>();

		for (const document of snapshot.documents) {
			if (!document.layout?.paintOrders || !document.nodes?.backendNodeId) {
				continue;
			}

			const layout = document.layout;
			const nodes = document.nodes;

			// Map node indices to backend node IDs
			const nodeIndexToBackendId = new Map<number, number>();
			nodes.backendNodeId.forEach((backendId, index) => {
				nodeIndexToBackendId.set(index, backendId);
			});

			// Map layout indices to paint orders
			layout.nodeIndex.forEach((nodeIndex, layoutIndex) => {
				if (layoutIndex < layout.paintOrders.length) {
					const backendNodeId = nodeIndexToBackendId.get(nodeIndex);
					if (backendNodeId !== undefined) {
						paintOrders.set(backendNodeId, layout.paintOrders[layoutIndex]);
					}
				}
			});
		}

		return paintOrders;
	}

	/**
	 * Check if element is visible based on paint order
	 */
	static isVisibleByPaintOrder(
		elementPaintOrder: number,
		elementBounds: DOMRect,
		allPaintOrders: Map<number, { paintOrder: number; bounds: DOMRect }>
	): boolean {
		// Check if any element with higher paint order overlaps this element
		for (const [nodeId, data] of allPaintOrders) {
			if (data.paintOrder > elementPaintOrder) {
				// Check if bounds overlap
				if (this.boundsOverlap(elementBounds, data.bounds)) {
					// Element is covered by something painted later
					return false;
				}
			}
		}
		return true;
	}

	/**
	 * Check if two rectangles overlap
	 */
	private static boundsOverlap(rect1: DOMRect, rect2: DOMRect): boolean {
		return !(
			rect1.x + rect1.width <= rect2.x ||
			rect2.x + rect2.width <= rect1.x ||
			rect1.y + rect1.height <= rect2.y ||
			rect2.y + rect2.height <= rect1.y
		);
	}
}