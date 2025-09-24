/**
 * DOM Tree Serializer - Converts enhanced DOM trees to string format for LLM consumption
 * Converted from Python browser_use/dom/serializer/serializer.py
 */

import {
	DOMRect,
	DOMSelectorMap,
	EnhancedDOMTreeNode,
	NodeType,
	PropagatingBounds,
	SerializedDOMState,
	SimplifiedNode,
	DEFAULT_INCLUDE_ATTRIBUTES,
} from '../views';
import { cap_text_length } from '../utils';
import { ClickableElementDetector } from './clickable_elements';
import { PaintOrderRemover } from './paint_order';

const DISABLED_ELEMENTS = new Set(['style', 'script', 'head', 'meta', 'link', 'title']);

export class DOMTreeSerializer {
	// Configuration - elements that propagate bounds to their children
	static readonly PROPAGATING_ELEMENTS = [
		{ tag: 'a', role: null },  // Any <a> tag
		{ tag: 'button', role: null },  // Any <button> tag
		{ tag: 'div', role: 'button' },  // <div role="button">
		{ tag: 'div', role: 'combobox' },  // <div role="combobox"> - dropdowns/selects
		{ tag: 'span', role: 'button' },  // <span role="button">
		{ tag: 'span', role: 'combobox' },  // <span role="combobox">
		{ tag: 'input', role: 'combobox' },  // <input role="combobox"> - autocomplete inputs
	];
	static readonly DEFAULT_CONTAINMENT_THRESHOLD = 0.99;  // 99% containment by default

	private root_node: EnhancedDOMTreeNode;
	private _interactive_counter: number = 1;
	private _selector_map: DOMSelectorMap;
	private _previous_cached_selector_map: DOMSelectorMap | null;
	private timing_info: Record<string, number> = {};
	private _clickable_cache: Map<number, boolean> = new Map();
	private _semantic_groups: any[] = [];
	private enable_bbox_filtering: boolean;
	private containment_threshold: number;
	private paint_order_filtering: boolean;

	constructor(
		root_node: EnhancedDOMTreeNode,
		previous_cached_state: SerializedDOMState | null = null,
		enable_bbox_filtering: boolean = true,
		containment_threshold: number | null = null,
		paint_order_filtering: boolean = true
	) {
		this.root_node = root_node;
		this._selector_map = new Map();
		this._previous_cached_selector_map = previous_cached_state?.selector_map || null;
		this._clickable_cache = new Map();
		this.enable_bbox_filtering = enable_bbox_filtering;
		this.containment_threshold = containment_threshold || DOMTreeSerializer.DEFAULT_CONTAINMENT_THRESHOLD;
		this.paint_order_filtering = paint_order_filtering;
	}

	private _safe_parse_number(value_str: string, defaultValue: number): number {
		try {
			return parseFloat(value_str);
		} catch (error) {
			return defaultValue;
		}
	}

	private _safe_parse_optional_number(value_str: string | null): number | null {
		if (!value_str) {
			return null;
		}
		try {
			return parseFloat(value_str);
		} catch (error) {
			return null;
		}
	}

	serialize_accessible_elements(): [SerializedDOMState, Record<string, number>] {
		const start_total = performance.now();

		// Reset state
		this._interactive_counter = 1;
		this._selector_map = new Map();
		this._semantic_groups = [];
		this._clickable_cache.clear();

		// Step 1: Create simplified tree (includes clickable element detection)
		const start_step1 = performance.now();
		const simplified_tree = this._create_simplified_tree(this.root_node);
		const end_step1 = performance.now();
		this.timing_info['create_simplified_tree'] = (end_step1 - start_step1) / 1000;

		// Step 2: Remove elements based on paint order
		const start_step3 = performance.now();
		if (this.paint_order_filtering && simplified_tree) {
			new PaintOrderRemover(simplified_tree).calculate_paint_order();
		}
		const end_step3 = performance.now();
		this.timing_info['calculate_paint_order'] = (end_step3 - start_step3) / 1000;

		// Step 3: Optimize tree (remove unnecessary parents)
		const start_step2 = performance.now();
		const optimized_tree = this._optimize_tree(simplified_tree);
		const end_step2 = performance.now();
		this.timing_info['optimize_tree'] = (end_step2 - start_step2) / 1000;

		// Step 4: Apply bounding box filtering
		let filtered_tree: SimplifiedNode | null;
		if (this.enable_bbox_filtering && optimized_tree) {
			const start_step4 = performance.now();
			filtered_tree = this._apply_bounding_box_filtering(optimized_tree);
			const end_step4 = performance.now();
			this.timing_info['bbox_filtering'] = (end_step4 - start_step4) / 1000;
		} else {
			filtered_tree = optimized_tree;
		}

		// Step 5: Assign interactive indices to clickable elements
		const start_step5 = performance.now();
		if (filtered_tree) {
			this._assign_interactive_indices_and_mark_new_nodes(filtered_tree);
		}
		const end_step5 = performance.now();
		this.timing_info['assign_interactive_indices'] = (end_step5 - start_step5) / 1000;

		const end_total = performance.now();
		this.timing_info['serialize_accessible_elements_total'] = (end_total - start_total) / 1000;

		return [new SerializedDOMState(filtered_tree, this._selector_map), this.timing_info];
	}

	private _add_compound_components(simplified: SimplifiedNode, node: EnhancedDOMTreeNode): void {
		// Only process elements that might have compound components
		if (!['input', 'select', 'details', 'audio', 'video'].includes(node.tag_name)) {
			return;
		}

		// For input elements, check for compound input types
		if (node.tag_name === 'input') {
			const input_type = node.attributes?.['type'];
			if (!input_type || ![
				'date', 'time', 'datetime-local', 'month', 'week',
				'range', 'number', 'color', 'file'
			].includes(input_type)) {
				return;
			}
		}
		// For other elements, check if they have AX child indicators
		else if (!node.ax_node || !node.ax_node.child_ids) {
			return;
		}

		// Add compound component information based on element type
		const element_type = node.tag_name;
		const input_type = node.attributes?.['type'] || '';

		if (element_type === 'input') {
			if (input_type === 'date') {
				node._compound_children.push(
					{ role: 'spinbutton', name: 'Day', valuemin: 1, valuemax: 31, valuenow: null },
					{ role: 'spinbutton', name: 'Month', valuemin: 1, valuemax: 12, valuenow: null },
					{ role: 'spinbutton', name: 'Year', valuemin: 1, valuemax: 275760, valuenow: null }
				);
				simplified.is_compound_component = true;
			} else if (input_type === 'time') {
				node._compound_children.push(
					{ role: 'spinbutton', name: 'Hour', valuemin: 0, valuemax: 23, valuenow: null },
					{ role: 'spinbutton', name: 'Minute', valuemin: 0, valuemax: 59, valuenow: null }
				);
				simplified.is_compound_component = true;
			} else if (input_type === 'datetime-local') {
				node._compound_children.push(
					{ role: 'spinbutton', name: 'Day', valuemin: 1, valuemax: 31, valuenow: null },
					{ role: 'spinbutton', name: 'Month', valuemin: 1, valuemax: 12, valuenow: null },
					{ role: 'spinbutton', name: 'Year', valuemin: 1, valuemax: 275760, valuenow: null },
					{ role: 'spinbutton', name: 'Hour', valuemin: 0, valuemax: 23, valuenow: null },
					{ role: 'spinbutton', name: 'Minute', valuemin: 0, valuemax: 59, valuenow: null }
				);
				simplified.is_compound_component = true;
			} else if (input_type === 'month') {
				node._compound_children.push(
					{ role: 'spinbutton', name: 'Month', valuemin: 1, valuemax: 12, valuenow: null },
					{ role: 'spinbutton', name: 'Year', valuemin: 1, valuemax: 275760, valuenow: null }
				);
				simplified.is_compound_component = true;
			} else if (input_type === 'week') {
				node._compound_children.push(
					{ role: 'spinbutton', name: 'Week', valuemin: 1, valuemax: 53, valuenow: null },
					{ role: 'spinbutton', name: 'Year', valuemin: 1, valuemax: 275760, valuenow: null }
				);
				simplified.is_compound_component = true;
			} else if (input_type === 'range') {
				// Range inputs are already compound components with accessible properties
				simplified.is_compound_component = true;
			}
		}
	}

	private _create_simplified_tree(
		node: EnhancedDOMTreeNode,
		parent_is_clickable: boolean = false,
		depth: number = 0
	): SimplifiedNode | null {
		// Skip disabled elements
		if (DISABLED_ELEMENTS.has(node.tag_name)) {
			return null;
		}

		// Check if this node is clickable (with caching)
		let is_clickable = this._clickable_cache.get(node.node_id);
		if (is_clickable === undefined) {
			is_clickable = ClickableElementDetector.is_interactive(node);
			this._clickable_cache.set(node.node_id, is_clickable);
		}

		// Create simplified node
		const simplified: SimplifiedNode = {
			original_node: node,
			children: [],
			should_display: true,
			interactive_index: null,
			is_new: false,
			ignored_by_paint_order: false,
			excluded_by_parent: false,
			is_shadow_host: false,
			is_compound_component: false,
			__json__: function() {
				// Implementation would go here
				return {};
			}
		};

		// Add compound component information
		this._add_compound_components(simplified, node);

		// Process children
		const all_children = node.children_and_shadow_roots;
		for (const child of all_children) {
			const simplified_child = this._create_simplified_tree(
				child,
				is_clickable || parent_is_clickable,
				depth + 1
			);
			if (simplified_child) {
				simplified.children.push(simplified_child);
			}
		}

		// Mark shadow hosts
		if (node.shadow_roots && node.shadow_roots.length > 0) {
			simplified.is_shadow_host = true;
		}

		return simplified;
	}

	private _optimize_tree(node: SimplifiedNode | null): SimplifiedNode | null {
		if (!node) {
			return null;
		}

		// Recursively optimize children first
		const optimized_children: SimplifiedNode[] = [];
		for (const child of node.children) {
			const optimized_child = this._optimize_tree(child);
			if (optimized_child) {
				optimized_children.push(optimized_child);
			}
		}

		// Update node's children with optimized versions
		node.children = optimized_children;

		// Check if this node should be removed
		const should_remove = this._should_remove_node(node);
		if (should_remove) {
			// If node has children, promote them
			if (node.children.length > 0) {
				// For single child, return the child directly
				if (node.children.length === 1) {
					return node.children[0];
				}
				// For multiple children, we can't eliminate this node
				// but we've already optimized its children
			} else {
				// Node has no children and should be removed
				return null;
			}
		}

		return node;
	}

	private _should_remove_node(node: SimplifiedNode): boolean {
		// Don't remove interactive elements
		if (node.interactive_index !== null) {
			return false;
		}

		// Don't remove elements with interactive descendants
		if (this._has_interactive_descendant(node)) {
			return false;
		}

		// Don't remove shadow hosts
		if (node.is_shadow_host) {
			return false;
		}

		// Don't remove compound components
		if (node.is_compound_component) {
			return false;
		}

		// Remove if ignored by paint order
		if (node.ignored_by_paint_order) {
			return true;
		}

		// Remove if excluded by parent bounding box
		if (node.excluded_by_parent) {
			return true;
		}

		// Keep nodes with semantic meaning
		const semantic_tags = new Set([
			'article', 'section', 'nav', 'main', 'header', 'footer',
			'form', 'table', 'ul', 'ol', 'dl', 'figure', 'blockquote'
		]);
		if (semantic_tags.has(node.original_node.tag_name)) {
			return false;
		}

		// Remove purely structural divs/spans without semantic value
		if (['div', 'span'].includes(node.original_node.tag_name)) {
			// Keep if it has important attributes
			const important_attrs = ['id', 'class', 'role', 'aria-label'];
			const has_important_attr = important_attrs.some(
				attr => node.original_node.attributes && attr in node.original_node.attributes
			);
			if (!has_important_attr && node.children.length === 0) {
				return true;
			}
		}

		return false;
	}

	private _has_interactive_descendant(node: SimplifiedNode): boolean {
		if (node.interactive_index !== null) {
			return true;
		}
		for (const child of node.children) {
			if (this._has_interactive_descendant(child)) {
				return true;
			}
		}
		return false;
	}

	private _apply_bounding_box_filtering(
		node: SimplifiedNode | null,
		propagating_bounds: PropagatingBounds | null = null
	): SimplifiedNode | null {
		if (!node) {
			return null;
		}

		// Check if current node propagates bounds
		let current_propagating_bounds = propagating_bounds;
		if (this._should_propagate_bounds(node.original_node)) {
			const bounds = node.original_node.snapshot_node?.bounds;
			if (bounds) {
				current_propagating_bounds = {
					tag: node.original_node.tag_name,
					bounds: bounds,
					node_id: node.original_node.node_id,
					depth: 0,  // Depth tracking could be added if needed
				};
			}
		}

		// Check if node is contained by propagating parent
		if (current_propagating_bounds && !this._should_propagate_bounds(node.original_node)) {
			if (this._is_contained_by_parent(node.original_node, current_propagating_bounds)) {
				node.excluded_by_parent = true;
			}
		}

		// Process children
		const filtered_children: SimplifiedNode[] = [];
		for (const child of node.children) {
			const filtered_child = this._apply_bounding_box_filtering(child, current_propagating_bounds);
			if (filtered_child) {
				filtered_children.push(filtered_child);
			}
		}
		node.children = filtered_children;

		return node;
	}

	private _should_propagate_bounds(node: EnhancedDOMTreeNode): boolean {
		for (const config of DOMTreeSerializer.PROPAGATING_ELEMENTS) {
			if (node.tag_name === config.tag) {
				if (config.role === null || node.attributes?.['role'] === config.role) {
					return true;
				}
			}
		}
		return false;
	}

	private _is_contained_by_parent(
		node: EnhancedDOMTreeNode,
		propagating_bounds: PropagatingBounds
	): boolean {
		const node_bounds = node.snapshot_node?.bounds;
		if (!node_bounds) {
			return false;
		}

		const parent_bounds = propagating_bounds.bounds;

		// Calculate containment percentage
		const node_left = node_bounds.x;
		const node_right = node_bounds.x + node_bounds.width;
		const node_top = node_bounds.y;
		const node_bottom = node_bounds.y + node_bounds.height;

		const parent_left = parent_bounds.x;
		const parent_right = parent_bounds.x + parent_bounds.width;
		const parent_top = parent_bounds.y;
		const parent_bottom = parent_bounds.y + parent_bounds.height;

		// Calculate overlap
		const overlap_left = Math.max(node_left, parent_left);
		const overlap_right = Math.min(node_right, parent_right);
		const overlap_top = Math.max(node_top, parent_top);
		const overlap_bottom = Math.min(node_bottom, parent_bottom);

		if (overlap_right <= overlap_left || overlap_bottom <= overlap_top) {
			return false;  // No overlap
		}

		const overlap_area = (overlap_right - overlap_left) * (overlap_bottom - overlap_top);
		const node_area = node_bounds.width * node_bounds.height;

		if (node_area === 0) {
			return false;
		}

		const containment_ratio = overlap_area / node_area;
		return containment_ratio >= this.containment_threshold;
	}

	private _assign_interactive_indices_and_mark_new_nodes(node: SimplifiedNode): void {
		// Check if clickable and assign index
		if (ClickableElementDetector.is_interactive(node.original_node)) {
			node.interactive_index = this._interactive_counter;
			this._selector_map.set(this._interactive_counter, node.original_node);

			// Check if this is a new element
			if (this._previous_cached_selector_map) {
				const was_previously_present = Array.from(this._previous_cached_selector_map.values())
					.some(prev_node => prev_node.hashCode() === node.original_node.hashCode());
				if (!was_previously_present) {
					node.is_new = true;
				}
			}

			this._interactive_counter++;
		}

		// Process children
		for (const child of node.children) {
			this._assign_interactive_indices_and_mark_new_nodes(child);
		}
	}

	// Static method to serialize tree to string
	static serialize_tree(root: SimplifiedNode, include_attributes: string[] = DEFAULT_INCLUDE_ATTRIBUTES): string {
		const lines: string[] = [];
		this._serialize_node(root, lines, include_attributes, '', true);
		return lines.join('\n');
	}

	private static _serialize_node(
		node: SimplifiedNode,
		lines: string[],
		include_attributes: string[],
		indent: string,
		is_last: boolean
	): void {
		if (!node.should_display) {
			return;
		}

		// Skip if ignored or excluded
		if (node.ignored_by_paint_order || node.excluded_by_parent) {
			return;
		}

		// Build the line for this node
		const element = node.original_node;
		let line = indent;

		// Add tree structure characters
		if (indent) {
			line += is_last ? '└─ ' : '├─ ';
		}

		// Add interactive index if present
		if (node.interactive_index !== null) {
			line += `[${node.interactive_index}] `;
			if (node.is_new) {
				line += '🔵 ';
			}
		}

		// Add tag name
		line += `<${element.tag_name}>`;

		// Add important attributes
		const attrs: string[] = [];
		if (element.attributes) {
			for (const attr of include_attributes) {
				if (attr in element.attributes && element.attributes[attr]) {
					attrs.push(`${attr}="${element.attributes[attr]}"`);
				}
			}
		}
		if (attrs.length > 0) {
			line += ` ${attrs.join(' ')}`;
		}

		// Add text content or value
		let text_content = '';
		if (element.node_type === NodeType.TEXT_NODE) {
			text_content = cap_text_length(element.node_value, 100);
		} else if (element.attributes?.['value']) {
			text_content = cap_text_length(element.attributes['value'], 100);
		} else {
			text_content = cap_text_length(element.get_all_children_text(), 100);
		}
		if (text_content) {
			line += ` "${text_content}"`;
		}

		// Add scroll information
		if (element.should_show_scroll_info) {
			const scroll_text = element.get_scroll_info_text();
			if (scroll_text) {
				line += ` [${scroll_text}]`;
			}
		}

		lines.push(line);

		// Process children
		const child_indent = indent + (is_last ? '   ' : '│  ');
		for (let i = 0; i < node.children.length; i++) {
			const child = node.children[i];
			const is_last_child = i === node.children.length - 1;
			this._serialize_node(child, lines, include_attributes, child_indent, is_last_child);
		}
	}
}