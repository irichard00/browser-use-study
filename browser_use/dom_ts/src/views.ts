/**
 * Views - TypeScript data models and interfaces for DOM processing
 * Converted from Python browser_use/dom/views.py
 */

import { v4 as uuidv4 } from 'uuid';

// Chrome DevTools Protocol type imports (these would come from CDP types package)
// For now, we'll define minimal types we need
export type TargetID = string;
export type SessionID = string;
export type TargetInfo = any; // Would be imported from CDP types
export type CaptureSnapshotReturns = any; // Would be imported from CDP types
export type GetDocumentReturns = any; // Would be imported from CDP types
export type GetFullAXTreeReturns = any; // Would be imported from CDP types
export type AXNode = any; // Would be imported from CDP types
export type AXPropertyName = string; // Would be imported from CDP types
export type ShadowRootType = 'open' | 'closed' | 'user-agent';

// Default attributes to include in serialization
export const DEFAULT_INCLUDE_ATTRIBUTES = [
	'title',
	'type',
	'checked',
	// 'class',
	'id',
	'name',
	'role',
	'value',
	'placeholder',
	'data-date-format',
	'alt',
	'aria-label',
	'aria-expanded',
	'data-state',
	'aria-checked',
	// ARIA value attributes for datetime/range inputs
	'aria-valuemin',
	'aria-valuemax',
	'aria-valuenow',
	'aria-placeholder',
	// Validation attributes
	'pattern',
	'min',
	'max',
	'minlength',
	'maxlength',
	'step',
	// Webkit shadow DOM identifiers
	'pseudo',
	// Accessibility properties from ax_node
	'checked',
	'selected',
	'expanded',
	'pressed',
	'disabled',
	'invalid',
	'valuemin',
	'valuemax',
	'valuenow',
	'keyshortcuts',
	'haspopup',
	'multiselectable',
	'required',
	'valuetext',
	'level',
	'busy',
	'live',
	// Accessibility name
	'ax_name',
];

export const STATIC_ATTRIBUTES = new Set([
	'class',
	'id',
	'name',
	'type',
	'placeholder',
	'aria-label',
	'title',
	'role',
	'data-testid',
	'data-test',
	'data-cy',
	'data-selenium',
	'for',
	'required',
	'disabled',
	'readonly',
	'checked',
	'selected',
	'multiple',
	'href',
	'target',
	'rel',
	'aria-describedby',
	'aria-labelledby',
	'aria-controls',
	'aria-owns',
	'aria-live',
	'aria-atomic',
	'aria-busy',
	'aria-disabled',
	'aria-hidden',
	'aria-pressed',
	'aria-checked',
	'aria-selected',
	'tabindex',
	'alt',
	'src',
	'lang',
	'itemscope',
	'itemtype',
	'itemprop',
	// Webkit shadow DOM attributes
	'pseudo',
	'aria-valuemin',
	'aria-valuemax',
	'aria-valuenow',
	'aria-placeholder',
]);

export interface CurrentPageTargets {
	page_session: TargetInfo;
	iframe_sessions: TargetInfo[];
}

export interface TargetAllTrees {
	snapshot: CaptureSnapshotReturns;
	dom_tree: GetDocumentReturns;
	ax_tree: GetFullAXTreeReturns;
	device_pixel_ratio: number;
	cdp_timing: Record<string, number>;
}

export interface PropagatingBounds {
	tag: string;
	bounds: DOMRect;
	node_id: number;
	depth: number;
}

export interface SimplifiedNode {
	original_node: EnhancedDOMTreeNode;
	children: SimplifiedNode[];
	should_display: boolean;
	interactive_index: number | null;
	is_new: boolean;
	ignored_by_paint_order: boolean;
	excluded_by_parent: boolean;
	is_shadow_host: boolean;
	is_compound_component: boolean;

	__json__(): any;
}

export enum NodeType {
	ELEMENT_NODE = 1,
	ATTRIBUTE_NODE = 2,
	TEXT_NODE = 3,
	CDATA_SECTION_NODE = 4,
	ENTITY_REFERENCE_NODE = 5,
	ENTITY_NODE = 6,
	PROCESSING_INSTRUCTION_NODE = 7,
	COMMENT_NODE = 8,
	DOCUMENT_NODE = 9,
	DOCUMENT_TYPE_NODE = 10,
	DOCUMENT_FRAGMENT_NODE = 11,
	NOTATION_NODE = 12,
}

export class DOMRect {
	constructor(
		public x: number,
		public y: number,
		public width: number,
		public height: number
	) {}

	to_dict(): Record<string, number> {
		return {
			x: this.x,
			y: this.y,
			width: this.width,
			height: this.height,
		};
	}

	__json__(): Record<string, number> {
		return this.to_dict();
	}
}

export interface EnhancedAXProperty {
	name: AXPropertyName;
	value: string | boolean | null;
}

export interface EnhancedAXNode {
	ax_node_id: string;
	ignored: boolean;
	role: string | null;
	name: string | null;
	description: string | null;
	properties: EnhancedAXProperty[] | null;
	child_ids: string[] | null;
}

export interface EnhancedSnapshotNode {
	is_clickable: boolean | null;
	cursor_style: string | null;
	bounds: DOMRect | null;
	clientRects: DOMRect | null;
	scrollRects: DOMRect | null;
	computed_styles: Record<string, string> | null;
	paint_order: number | null;
	stacking_contexts: number | null;
}

export class EnhancedDOMTreeNode {
	// DOM Node data
	node_id: number;
	backend_node_id: number;
	node_type: NodeType;
	node_name: string;
	node_value: string;
	attributes: Record<string, string>;
	is_scrollable: boolean | null;
	is_visible: boolean | null;
	absolute_position: DOMRect | null;

	// Frame data
	target_id: TargetID;
	frame_id: string | null;
	session_id: SessionID | null;
	content_document: EnhancedDOMTreeNode | null;

	// Shadow DOM
	shadow_root_type: ShadowRootType | null;
	shadow_roots: EnhancedDOMTreeNode[] | null;

	// Navigation
	parent_node: EnhancedDOMTreeNode | null;
	children_nodes: EnhancedDOMTreeNode[] | null;

	// Enhanced data
	ax_node: EnhancedAXNode | null;
	snapshot_node: EnhancedSnapshotNode | null;
	element_index: number | null;
	_compound_children: Record<string, any>[];
	uuid: string;

	constructor(data: Partial<EnhancedDOMTreeNode>) {
		this.node_id = data.node_id || 0;
		this.backend_node_id = data.backend_node_id || 0;
		this.node_type = data.node_type || NodeType.ELEMENT_NODE;
		this.node_name = data.node_name || '';
		this.node_value = data.node_value || '';
		this.attributes = data.attributes || {};
		this.is_scrollable = data.is_scrollable || null;
		this.is_visible = data.is_visible || null;
		this.absolute_position = data.absolute_position || null;

		this.target_id = data.target_id || '';
		this.frame_id = data.frame_id || null;
		this.session_id = data.session_id || null;
		this.content_document = data.content_document || null;

		this.shadow_root_type = data.shadow_root_type || null;
		this.shadow_roots = data.shadow_roots || null;

		this.parent_node = data.parent_node || null;
		this.children_nodes = data.children_nodes || null;

		this.ax_node = data.ax_node || null;
		this.snapshot_node = data.snapshot_node || null;
		this.element_index = data.element_index || null;
		this._compound_children = data._compound_children || [];
		this.uuid = data.uuid || uuidv4();
	}

	get parent(): EnhancedDOMTreeNode | null {
		return this.parent_node;
	}

	get children(): EnhancedDOMTreeNode[] {
		return this.children_nodes || [];
	}

	get children_and_shadow_roots(): EnhancedDOMTreeNode[] {
		const children = this.children_nodes || [];
		if (this.shadow_roots) {
			children.push(...this.shadow_roots);
		}
		return children;
	}

	get tag_name(): string {
		return this.node_name.toLowerCase();
	}

	get xpath(): string {
		const segments: string[] = [];
		let current_element: EnhancedDOMTreeNode | null = this;

		while (current_element && (
			current_element.node_type === NodeType.ELEMENT_NODE ||
			current_element.node_type === NodeType.DOCUMENT_FRAGMENT_NODE
		)) {
			// Just pass through shadow roots
			if (current_element.node_type === NodeType.DOCUMENT_FRAGMENT_NODE) {
				current_element = current_element.parent_node;
				continue;
			}

			// Stop ONLY if we hit iframe
			if (current_element.parent_node && current_element.parent_node.node_name.toLowerCase() === 'iframe') {
				break;
			}

			const position = this._get_element_position(current_element);
			const tag_name = current_element.node_name.toLowerCase();
			const xpath_index = position > 0 ? `[${position}]` : '';
			segments.unshift(`${tag_name}${xpath_index}`);

			current_element = current_element.parent_node;
		}

		return segments.join('/');
	}

	private _get_element_position(element: EnhancedDOMTreeNode): number {
		if (!element.parent_node || !element.parent_node.children_nodes) {
			return 0;
		}

		const same_tag_siblings = element.parent_node.children_nodes.filter(
			child => child.node_type === NodeType.ELEMENT_NODE &&
					child.node_name.toLowerCase() === element.node_name.toLowerCase()
		);

		if (same_tag_siblings.length <= 1) {
			return 0;
		}

		const index = same_tag_siblings.indexOf(element);
		return index >= 0 ? index + 1 : 0;
	}

	__json__(): any {
		return {
			node_id: this.node_id,
			backend_node_id: this.backend_node_id,
			node_type: NodeType[this.node_type],
			node_name: this.node_name,
			node_value: this.node_value,
			is_visible: this.is_visible,
			attributes: this.attributes,
			is_scrollable: this.is_scrollable,
			session_id: this.session_id,
			target_id: this.target_id,
			frame_id: this.frame_id,
			content_document: this.content_document?.__json__() || null,
			shadow_root_type: this.shadow_root_type,
			ax_node: this.ax_node || null,
			snapshot_node: this.snapshot_node || null,
			shadow_roots: this.shadow_roots?.map(r => r.__json__()) || [],
			children_nodes: this.children_nodes?.map(c => c.__json__()) || [],
		};
	}

	get_all_children_text(max_depth: number = -1): string {
		const text_parts: string[] = [];

		const collect_text = (node: EnhancedDOMTreeNode, current_depth: number): void => {
			if (max_depth !== -1 && current_depth > max_depth) {
				return;
			}

			if (node.node_type === NodeType.TEXT_NODE) {
				text_parts.push(node.node_value);
			} else if (node.node_type === NodeType.ELEMENT_NODE) {
				for (const child of node.children) {
					collect_text(child, current_depth + 1);
				}
			}
		};

		collect_text(this, 0);
		return text_parts.join('\n').trim();
	}

	llm_representation(max_text_length: number = 100): string {
		const text = this.get_all_children_text();
		const capped_text = capTextLength(text, max_text_length);
		return `<${this.tag_name}>${capped_text || ''}`;
	}

	get_meaningful_text_for_llm(): string {
		let meaningful_text = '';
		if (this.attributes) {
			// Priority order: value, aria-label, title, placeholder, alt, text content
			for (const attr of ['value', 'aria-label', 'title', 'placeholder', 'alt']) {
				if (this.attributes[attr]) {
					meaningful_text = this.attributes[attr];
					break;
				}
			}
		}

		// Fallback to text content if no meaningful attributes
		if (!meaningful_text) {
			meaningful_text = this.get_all_children_text();
		}

		return meaningful_text.trim();
	}

	get is_actually_scrollable(): boolean {
		// First check if CDP already detected it as scrollable
		if (this.is_scrollable) {
			return true;
		}

		// Enhanced detection for elements CDP missed
		if (!this.snapshot_node) {
			return false;
		}

		// Check scroll vs client rects
		const scroll_rects = this.snapshot_node.scrollRects;
		const client_rects = this.snapshot_node.clientRects;

		if (scroll_rects && client_rects) {
			// Content is larger than visible area = scrollable
			const has_vertical_scroll = scroll_rects.height > client_rects.height + 1;
			const has_horizontal_scroll = scroll_rects.width > client_rects.width + 1;

			if (has_vertical_scroll || has_horizontal_scroll) {
				// Also check CSS to make sure scrolling is allowed
				if (this.snapshot_node.computed_styles) {
					const styles = this.snapshot_node.computed_styles;

					const overflow = (styles['overflow'] || 'visible').toLowerCase();
					const overflow_x = (styles['overflow-x'] || overflow).toLowerCase();
					const overflow_y = (styles['overflow-y'] || overflow).toLowerCase();

					const allows_scroll = (
						['auto', 'scroll', 'overlay'].includes(overflow) ||
						['auto', 'scroll', 'overlay'].includes(overflow_x) ||
						['auto', 'scroll', 'overlay'].includes(overflow_y)
					);

					return allows_scroll;
				} else {
					// No CSS info, but content overflows - be more conservative
					const scrollable_tags = new Set(['div', 'main', 'section', 'article', 'aside', 'body', 'html']);
					return scrollable_tags.has(this.tag_name.toLowerCase());
				}
			}
		}

		return false;
	}

	get should_show_scroll_info(): boolean {
		// Special case for iframes
		if (this.tag_name.toLowerCase() === 'iframe') {
			return true;
		}

		// Must be scrollable first for non-iframe elements
		if (!this.is_scrollable && !this.is_actually_scrollable) {
			return false;
		}

		// Always show for iframe content documents (body/html)
		if (['body', 'html'].includes(this.tag_name.toLowerCase())) {
			return true;
		}

		// Don't show if parent is already scrollable (avoid nested spam)
		if (this.parent_node && (this.parent_node.is_scrollable || this.parent_node.is_actually_scrollable)) {
			return false;
		}

		return true;
	}

	private _find_html_in_content_document(): EnhancedDOMTreeNode | null {
		if (!this.content_document) {
			return null;
		}

		// Check if content document itself is HTML
		if (this.content_document.tag_name.toLowerCase() === 'html') {
			return this.content_document;
		}

		// Look through children for HTML element
		if (this.content_document.children_nodes) {
			for (const child of this.content_document.children_nodes) {
				if (child.tag_name.toLowerCase() === 'html') {
					return child;
				}
			}
		}

		return null;
	}

	get scroll_info(): Record<string, any> | null {
		if (!this.is_actually_scrollable || !this.snapshot_node) {
			return null;
		}

		const scroll_rects = this.snapshot_node.scrollRects;
		const client_rects = this.snapshot_node.clientRects;

		if (!scroll_rects || !client_rects) {
			return null;
		}

		// Calculate scroll position and percentages
		const scroll_top = scroll_rects.y;
		const scroll_left = scroll_rects.x;

		// Total scrollable height and width
		const scrollable_height = scroll_rects.height;
		const scrollable_width = scroll_rects.width;

		// Visible (client) dimensions
		const visible_height = client_rects.height;
		const visible_width = client_rects.width;

		// Calculate how much content is above/below/left/right of current view
		const content_above = Math.max(0, scroll_top);
		const content_below = Math.max(0, scrollable_height - visible_height - scroll_top);
		const content_left = Math.max(0, scroll_left);
		const content_right = Math.max(0, scrollable_width - visible_width - scroll_left);

		// Calculate scroll percentages
		let vertical_scroll_percentage = 0;
		let horizontal_scroll_percentage = 0;

		if (scrollable_height > visible_height) {
			const max_scroll_top = scrollable_height - visible_height;
			vertical_scroll_percentage = max_scroll_top > 0 ? (scroll_top / max_scroll_top) * 100 : 0;
		}

		if (scrollable_width > visible_width) {
			const max_scroll_left = scrollable_width - visible_width;
			horizontal_scroll_percentage = max_scroll_left > 0 ? (scroll_left / max_scroll_left) * 100 : 0;
		}

		// Calculate pages equivalent (using visible height as page unit)
		const pages_above = visible_height > 0 ? content_above / visible_height : 0;
		const pages_below = visible_height > 0 ? content_below / visible_height : 0;
		const total_pages = visible_height > 0 ? scrollable_height / visible_height : 1;

		return {
			scroll_top,
			scroll_left,
			scrollable_height,
			scrollable_width,
			visible_height,
			visible_width,
			content_above,
			content_below,
			content_left,
			content_right,
			vertical_scroll_percentage: Math.round(vertical_scroll_percentage * 10) / 10,
			horizontal_scroll_percentage: Math.round(horizontal_scroll_percentage * 10) / 10,
			pages_above: Math.round(pages_above * 10) / 10,
			pages_below: Math.round(pages_below * 10) / 10,
			total_pages: Math.round(total_pages * 10) / 10,
			can_scroll_up: content_above > 0,
			can_scroll_down: content_below > 0,
			can_scroll_left: content_left > 0,
			can_scroll_right: content_right > 0,
		};
	}

	get_scroll_info_text(): string {
		// Special case for iframes
		if (this.tag_name.toLowerCase() === 'iframe') {
			if (this.content_document) {
				const html_element = this._find_html_in_content_document();
				if (html_element && html_element.scroll_info) {
					const info = html_element.scroll_info;
					const pages_below = info.pages_below || 0;
					const pages_above = info.pages_above || 0;
					const v_pct = Math.floor(info.vertical_scroll_percentage || 0);

					if (pages_below > 0 || pages_above > 0) {
						return `scroll: ${pages_above.toFixed(1)}↑ ${pages_below.toFixed(1)}↓ ${v_pct}%`;
					}
				}
			}
			return 'scroll';
		}

		const scroll_info = this.scroll_info;
		if (!scroll_info) {
			return '';
		}

		const parts: string[] = [];

		// Vertical scroll info
		if (scroll_info.scrollable_height > scroll_info.visible_height) {
			parts.push(`${scroll_info.pages_above.toFixed(1)} pages above, ${scroll_info.pages_below.toFixed(1)} pages below`);
		}

		// Horizontal scroll info
		if (scroll_info.scrollable_width > scroll_info.visible_width) {
			parts.push(`horizontal ${scroll_info.horizontal_scroll_percentage.toFixed(0)}%`);
		}

		return parts.join(' ');
	}

	get element_hash(): number {
		return this.hashCode();
	}

	toString(): string {
		const frameId = this.frame_id ? this.frame_id.slice(-4) : '?';
		return `[<${this.tag_name}>#${frameId}:${this.element_index}]`;
	}

	hashCode(): number {
		// Get parent branch path
		const parent_branch_path = this._get_parent_branch_path();
		const parent_branch_path_string = parent_branch_path.join('/');

		const attributes_string = Object.entries(this.attributes)
			.filter(([k]) => STATIC_ATTRIBUTES.has(k))
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([k, v]) => `${k}=${v}`)
			.join('');

		// Combine both for final hash
		const combined_string = `${parent_branch_path_string}|${attributes_string}`;

		// Simple hash function for string to number
		let hash = 0;
		for (let i = 0; i < combined_string.length; i++) {
			const char = combined_string.charCodeAt(i);
			hash = ((hash << 5) - hash) + char;
			hash = hash & hash; // Convert to 32bit integer
		}
		return Math.abs(hash);
	}

	parent_branch_hash(): number {
		const parent_branch_path = this._get_parent_branch_path();
		const parent_branch_path_string = parent_branch_path.join('/');

		let hash = 0;
		for (let i = 0; i < parent_branch_path_string.length; i++) {
			const char = parent_branch_path_string.charCodeAt(i);
			hash = ((hash << 5) - hash) + char;
			hash = hash & hash;
		}
		return Math.abs(hash);
	}

	private _get_parent_branch_path(): string[] {
		const parents: EnhancedDOMTreeNode[] = [];
		let current_element: EnhancedDOMTreeNode | null = this;

		while (current_element !== null) {
			if (current_element.node_type === NodeType.ELEMENT_NODE) {
				parents.push(current_element);
			}
			current_element = current_element.parent_node;
		}

		parents.reverse();
		return parents.map(parent => parent.tag_name);
	}
}

export type DOMSelectorMap = Map<number, EnhancedDOMTreeNode>;

export class SerializedDOMState {
	constructor(
		public _root: SimplifiedNode | null,
		public selector_map: DOMSelectorMap
	) {}

	llm_representation(include_attributes?: string[]): string {
		// This will be implemented in the serializer module
		if (!this._root) {
			return 'Empty DOM tree (you might have to wait for the page to load)';
		}

		// Import will be handled dynamically to avoid circular dependency
		const { DOMTreeSerializer } = require('./serializer/serializer');
		include_attributes = include_attributes || DEFAULT_INCLUDE_ATTRIBUTES;
		return DOMTreeSerializer.serialize_tree(this._root, include_attributes);
	}
}

export class DOMInteractedElement {
	constructor(
		public node_id: number,
		public backend_node_id: number,
		public frame_id: string | null,
		public node_type: NodeType,
		public node_value: string,
		public node_name: string,
		public attributes: Record<string, string> | null,
		public bounds: DOMRect | null,
		public x_path: string,
		public element_hash: number
	) {}

	to_dict(): Record<string, any> {
		return {
			node_id: this.node_id,
			backend_node_id: this.backend_node_id,
			frame_id: this.frame_id,
			node_type: this.node_type,
			node_value: this.node_value,
			node_name: this.node_name,
			attributes: this.attributes,
			x_path: this.x_path,
			element_hash: this.element_hash,
			bounds: this.bounds?.to_dict() || null,
		};
	}

	static load_from_enhanced_dom_tree(enhanced_dom_tree: EnhancedDOMTreeNode): DOMInteractedElement {
		return new DOMInteractedElement(
			enhanced_dom_tree.node_id,
			enhanced_dom_tree.backend_node_id,
			enhanced_dom_tree.frame_id,
			enhanced_dom_tree.node_type,
			enhanced_dom_tree.node_value,
			enhanced_dom_tree.node_name,
			enhanced_dom_tree.attributes,
			enhanced_dom_tree.snapshot_node?.bounds || null,
			enhanced_dom_tree.xpath,
			enhanced_dom_tree.hashCode()
		);
	}
}

// Helper function from utils.py
export function capTextLength(text: string, max_length: number): string {
	if (!text || text.length <= max_length) {
		return text;
	}
	return text.substring(0, max_length) + '...';
}