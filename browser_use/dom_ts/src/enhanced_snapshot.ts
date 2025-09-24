/**
 * Enhanced snapshot processing for browser-use DOM tree extraction.
 *
 * This module provides stateless functions for parsing Chrome DevTools Protocol (CDP) DOMSnapshot data
 * to extract visibility, clickability, cursor styles, and other layout information.
 *
 * Converted from Python browser_use/dom/enhanced_snapshot.py
 */

import { DOMRect, EnhancedSnapshotNode } from './views';

// CDP type definitions (would normally be imported from CDP types package)
export interface CaptureSnapshotReturns {
	documents: DocumentSnapshot[];
	strings: string[];
}

export interface DocumentSnapshot {
	nodes: NodeTreeSnapshot;
	layout: LayoutTreeSnapshot;
}

export interface NodeTreeSnapshot {
	backendNodeId: number[];
	isClickable?: RareBooleanData;
	[key: string]: any;
}

export interface LayoutTreeSnapshot {
	nodeIndex: number[];
	bounds?: number[][];
	styles?: number[][];
	paintOrders?: number[];
	clientRects?: number[][];
	scrollRects?: number[][];
	stackingContexts?: {
		index: number[][];
	};
	[key: string]: any;
}

export interface RareBooleanData {
	index: number[];
}

// Only the ESSENTIAL computed styles for interactivity and visibility detection
export const REQUIRED_COMPUTED_STYLES = [
	// Only styles actually accessed in the codebase (prevents Chrome crashes on heavy sites)
	'display',  // Used in service.py visibility detection
	'visibility',  // Used in service.py visibility detection
	'opacity',  // Used in service.py visibility detection
	'overflow',  // Used in views.py scrollability detection
	'overflow-x',  // Used in views.py scrollability detection
	'overflow-y',  // Used in views.py scrollability detection
	'cursor',  // Used in enhanced_snapshot.py cursor extraction
	'pointer-events',  // Used for clickability logic
	'position',  // Used for visibility logic
	'background-color',  // Used for visibility logic
];

function _parse_rare_boolean_data(rare_data: RareBooleanData, index: number): boolean | null {
	/**
	 * Parse rare boolean data from snapshot - returns True if index is in the rare data.
	 */
	return rare_data.index.includes(index);
}

function _parse_computed_styles(strings: string[], style_indices: number[]): Record<string, string> {
	/**
	 * Parse computed styles from layout tree using string indices.
	 */
	const styles: Record<string, string> = {};
	for (let i = 0; i < style_indices.length; i++) {
		const style_index = style_indices[i];
		if (i < REQUIRED_COMPUTED_STYLES.length && style_index >= 0 && style_index < strings.length) {
			styles[REQUIRED_COMPUTED_STYLES[i]] = strings[style_index];
		}
	}
	return styles;
}

export function build_snapshot_lookup(
	snapshot: CaptureSnapshotReturns,
	device_pixel_ratio: number = 1.0
): Map<number, EnhancedSnapshotNode> {
	/**
	 * Build a lookup table of backend node ID to enhanced snapshot data with everything calculated upfront.
	 */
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

		// PERFORMANCE: Pre-build layout index map to eliminate O(n²) double lookups
		// Preserve original behavior: use FIRST occurrence for duplicates
		const layout_index_map = new Map<number, number>();
		if (layout && layout.nodeIndex) {
			layout.nodeIndex.forEach((node_index, layout_idx) => {
				if (!layout_index_map.has(node_index)) {  // Only store first occurrence
					layout_index_map.set(node_index, layout_idx);
				}
			});
		}

		// Build snapshot lookup for each backend node id
		backend_node_to_snapshot_index.forEach((snapshot_index, backend_node_id) => {
			let is_clickable: boolean | null = null;
			if (nodes.isClickable) {
				is_clickable = _parse_rare_boolean_data(nodes.isClickable, snapshot_index);
			}

			// Find corresponding layout node
			let cursor_style: string | null = null;
			let is_visible: boolean | null = null;
			let bounding_box: DOMRect | null = null;
			let computed_styles: Record<string, string> | null = {};

			// Look for layout tree node that corresponds to this snapshot node
			let paint_order: number | null = null;
			let client_rects: DOMRect | null = null;
			let scroll_rects: DOMRect | null = null;
			let stacking_contexts: number | null = null;

			if (layout_index_map.has(snapshot_index)) {
				const layout_idx = layout_index_map.get(snapshot_index)!;

				// Parse bounding box
				if (layout.bounds && layout_idx < layout.bounds.length) {
					const bounds = layout.bounds[layout_idx];
					if (bounds && bounds.length >= 4) {
						// IMPORTANT: CDP coordinates are in device pixels, convert to CSS pixels
						// by dividing by the device pixel ratio
						const raw_x = bounds[0];
						const raw_y = bounds[1];
						const raw_width = bounds[2];
						const raw_height = bounds[3];

						// Apply device pixel ratio scaling to convert device pixels to CSS pixels
						bounding_box = new DOMRect(
							raw_x / device_pixel_ratio,
							raw_y / device_pixel_ratio,
							raw_width / device_pixel_ratio,
							raw_height / device_pixel_ratio
						);
					}
				}

				// Parse computed styles for this layout node
				if (layout.styles && layout_idx < layout.styles.length) {
					const style_indices = layout.styles[layout_idx];
					computed_styles = _parse_computed_styles(strings, style_indices);
					cursor_style = computed_styles['cursor'] || null;
				}

				// Extract paint order if available
				if (layout.paintOrders && layout_idx < layout.paintOrders.length) {
					paint_order = layout.paintOrders[layout_idx];
				}

				// Extract client rects if available
				if (layout.clientRects && layout_idx < layout.clientRects.length) {
					const client_rect_data = layout.clientRects[layout_idx];
					if (client_rect_data && client_rect_data.length >= 4) {
						client_rects = new DOMRect(
							client_rect_data[0],
							client_rect_data[1],
							client_rect_data[2],
							client_rect_data[3]
						);
					}
				}

				// Extract scroll rects if available
				if (layout.scrollRects && layout_idx < layout.scrollRects.length) {
					const scroll_rect_data = layout.scrollRects[layout_idx];
					if (scroll_rect_data && scroll_rect_data.length >= 4) {
						scroll_rects = new DOMRect(
							scroll_rect_data[0],
							scroll_rect_data[1],
							scroll_rect_data[2],
							scroll_rect_data[3]
						);
					}
				}

				// Extract stacking contexts if available
				if (layout.stackingContexts && layout.stackingContexts.index && layout_idx < layout.stackingContexts.index.length) {
					stacking_contexts = layout.stackingContexts.index[layout_idx][0] || null;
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