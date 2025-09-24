/**
 * DomService - Service for getting the DOM tree and other DOM-related information
 * Converted from Python browser_use/dom/service.py
 *
 * This TypeScript version runs directly in the browser context, so it uses
 * browser APIs instead of Chrome DevTools Protocol.
 */

import {
	CurrentPageTargets,
	DOMRect,
	EnhancedAXNode,
	EnhancedAXProperty,
	EnhancedDOMTreeNode,
	EnhancedSnapshotNode,
	NodeType,
	SerializedDOMState,
	TargetAllTrees,
	TargetID,
	SessionID,
	AXNode,
	AXPropertyName,
} from './views';
import { build_snapshot_lookup, REQUIRED_COMPUTED_STYLES } from './enhanced_snapshot';
import { DOMTreeSerializer } from './serializer/serializer';

export interface DomServiceConfig {
	cross_origin_iframes?: boolean;
	paint_order_filtering?: boolean;
	max_iframes?: number;
	max_iframe_depth?: number;
	logger?: Console;
}

export class DomService {
	/**
	 * Service for getting the DOM tree and other DOM-related information.
	 *
	 * This TypeScript version works directly with browser DOM APIs instead of CDP.
	 */

	private logger: Console;
	private cross_origin_iframes: boolean;
	private paint_order_filtering: boolean;
	private max_iframes: number;
	private max_iframe_depth: number;

	constructor(config: DomServiceConfig = {}) {
		this.logger = config.logger || console;
		this.cross_origin_iframes = config.cross_origin_iframes || false;
		this.paint_order_filtering = config.paint_order_filtering !== undefined ? config.paint_order_filtering : true;
		this.max_iframes = config.max_iframes || 100;
		this.max_iframe_depth = config.max_iframe_depth || 5;
	}

	/**
	 * Get the DOM tree using browser APIs instead of CDP
	 */
	async get_dom_tree(
		rootElement: HTMLElement | Document = document,
		iframe_depth: number = 0
	): Promise<EnhancedDOMTreeNode> {
		// Build enhanced DOM tree from browser DOM
		const enhanced_tree = await this._build_enhanced_dom_tree(
			rootElement === document ? document.documentElement : rootElement,
			null,
			new DOMRect(0, 0, 0, 0),
			iframe_depth
		);

		// Calculate visibility for all nodes
		if (enhanced_tree) {
			this._calculate_visibility(enhanced_tree);
		}

		return enhanced_tree!;
	}

	/**
	 * Build enhanced DOM tree from browser DOM elements
	 */
	private async _build_enhanced_dom_tree(
		element: Element,
		parent: EnhancedDOMTreeNode | null,
		total_frame_offset: DOMRect,
		iframe_depth: number
	): Promise<EnhancedDOMTreeNode | null> {
		// Skip if we've exceeded max iframe depth
		if (iframe_depth > this.max_iframe_depth) {
			this.logger.warn(`Skipping iframe due to max depth ${this.max_iframe_depth}`);
			return null;
		}

		// Get computed styles
		const computed_styles = window.getComputedStyle(element);

		// Get bounding box
		const rect = element.getBoundingClientRect();
		const bounds = new DOMRect(
			rect.left + window.scrollX + total_frame_offset.x,
			rect.top + window.scrollY + total_frame_offset.y,
			rect.width,
			rect.height
		);

		// Build attributes map
		const attributes: Record<string, string> = {};
		for (const attr of Array.from(element.attributes)) {
			attributes[attr.name] = attr.value;
		}

		// Check if scrollable
		const is_scrollable = this._is_element_scrollable(element, computed_styles);

		// Create snapshot node
		const snapshot_node: EnhancedSnapshotNode = {
			is_clickable: this._is_element_clickable(element),
			cursor_style: computed_styles.cursor || null,
			bounds: bounds,
			clientRects: new DOMRect(rect.left, rect.top, rect.width, rect.height),
			scrollRects: element.scrollHeight > element.clientHeight || element.scrollWidth > element.clientWidth
				? new DOMRect(element.scrollLeft, element.scrollTop, element.scrollWidth, element.scrollHeight)
				: null,
			computed_styles: this._extract_computed_styles(computed_styles),
			paint_order: null, // Would need more complex calculation
			stacking_contexts: null,
		};

		// Create AX node (simplified - full AX tree would require browser extension)
		const ax_node = this._build_ax_node_from_element(element);

		// Create the enhanced DOM node
		const node = new EnhancedDOMTreeNode({
			node_id: this._generate_node_id(element),
			backend_node_id: this._generate_node_id(element), // Same as node_id in browser context
			node_type: this._get_node_type(element),
			node_name: element.tagName || '',
			node_value: element.textContent || '',
			attributes: attributes,
			is_scrollable: is_scrollable,
			is_visible: this._is_element_visible(element, computed_styles),
			absolute_position: bounds,
			target_id: 'browser',
			frame_id: null,
			session_id: null,
			content_document: null,
			shadow_root_type: element.shadowRoot ? 'open' : null,
			shadow_roots: null,
			parent_node: parent,
			children_nodes: [],
			ax_node: ax_node,
			snapshot_node: snapshot_node,
			element_index: null,
			_compound_children: [],
		});

		// Handle iframe content
		if ((element.tagName === 'IFRAME' || element.tagName === 'FRAME') && iframe_depth < this.max_iframe_depth) {
			try {
				const iframe = element as HTMLIFrameElement;
				const iframeDoc = iframe.contentDocument;

				if (iframeDoc && iframeDoc.documentElement) {
					// Calculate new offset for iframe content
					const iframe_rect = iframe.getBoundingClientRect();
					const new_offset = new DOMRect(
						total_frame_offset.x + iframe_rect.left + window.scrollX,
						total_frame_offset.y + iframe_rect.top + window.scrollY,
						0, 0
					);

					// Recursively process iframe content
					const content_doc = await this._build_enhanced_dom_tree(
						iframeDoc.documentElement,
						node,
						new_offset,
						iframe_depth + 1
					);
					node.content_document = content_doc;
				}
			} catch (error) {
				// Cross-origin iframe - can't access content
				this.logger.debug(`Cannot access iframe content (likely cross-origin): ${error}`);
			}
		}

		// Handle shadow DOM
		if (element.shadowRoot) {
			node.shadow_roots = [];
			for (const child of Array.from(element.shadowRoot.children)) {
				const shadow_child = await this._build_enhanced_dom_tree(
					child,
					node,
					total_frame_offset,
					iframe_depth
				);
				if (shadow_child) {
					node.shadow_roots.push(shadow_child);
				}
			}
		}

		// Process children
		node.children_nodes = [];
		for (const child of Array.from(element.children)) {
			const child_node = await this._build_enhanced_dom_tree(
				child,
				node,
				total_frame_offset,
				iframe_depth
			);
			if (child_node) {
				node.children_nodes.push(child_node);
			}
		}

		// Process text nodes
		for (const child of Array.from(element.childNodes)) {
			if (child.nodeType === Node.TEXT_NODE && child.textContent && child.textContent.trim()) {
				const text_node = new EnhancedDOMTreeNode({
					node_id: this._generate_node_id(child),
					backend_node_id: this._generate_node_id(child),
					node_type: NodeType.TEXT_NODE,
					node_name: '#text',
					node_value: child.textContent,
					attributes: {},
					is_scrollable: false,
					is_visible: true,
					absolute_position: bounds, // Use parent's bounds
					target_id: 'browser',
					frame_id: null,
					session_id: null,
					content_document: null,
					shadow_root_type: null,
					shadow_roots: null,
					parent_node: node,
					children_nodes: null,
					ax_node: null,
					snapshot_node: null,
					element_index: null,
					_compound_children: [],
				});
				node.children_nodes.push(text_node);
			}
		}

		return node;
	}

	/**
	 * Generate a unique node ID for an element
	 */
	private _generate_node_id(node: Element | Node): number {
		// Use a simple hash of the element's position in the DOM
		// In a real implementation, you'd want a more robust ID system
		let id = 0;
		let current: Node | null = node;
		let depth = 0;

		while (current && depth < 100) {
			if (current.parentNode) {
				const siblings = Array.from(current.parentNode.childNodes);
				const index = siblings.indexOf(current);
				id = id * 31 + index;
			}
			current = current.parentNode;
			depth++;
		}

		return Math.abs(id);
	}

	/**
	 * Get the NodeType for an element
	 */
	private _get_node_type(element: Element): NodeType {
		switch (element.nodeType) {
			case Node.ELEMENT_NODE: return NodeType.ELEMENT_NODE;
			case Node.TEXT_NODE: return NodeType.TEXT_NODE;
			case Node.COMMENT_NODE: return NodeType.COMMENT_NODE;
			case Node.DOCUMENT_NODE: return NodeType.DOCUMENT_NODE;
			case Node.DOCUMENT_TYPE_NODE: return NodeType.DOCUMENT_TYPE_NODE;
			case Node.DOCUMENT_FRAGMENT_NODE: return NodeType.DOCUMENT_FRAGMENT_NODE;
			default: return NodeType.ELEMENT_NODE;
		}
	}

	/**
	 * Check if an element is scrollable
	 */
	private _is_element_scrollable(element: Element, styles: CSSStyleDeclaration): boolean {
		const overflow = styles.overflow;
		const overflowX = styles.overflowX;
		const overflowY = styles.overflowY;

		const isScrollable = (
			element.scrollHeight > element.clientHeight ||
			element.scrollWidth > element.clientWidth
		);

		const hasScrollableOverflow = (
			['auto', 'scroll', 'overlay'].includes(overflow) ||
			['auto', 'scroll', 'overlay'].includes(overflowX) ||
			['auto', 'scroll', 'overlay'].includes(overflowY)
		);

		return isScrollable && hasScrollableOverflow;
	}

	/**
	 * Check if an element is clickable
	 */
	private _is_element_clickable(element: Element): boolean {
		// Check for interactive elements
		const interactive_tags = ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'];
		if (interactive_tags.includes(element.tagName)) {
			return true;
		}

		// Check for click handlers
		// @ts-ignore - onclick might not exist
		if (element.onclick || element.getAttribute('onclick')) {
			return true;
		}

		// Check for role attribute
		const role = element.getAttribute('role');
		if (role && ['button', 'link', 'menuitem', 'option'].includes(role)) {
			return true;
		}

		return false;
	}

	/**
	 * Check if an element is visible
	 */
	private _is_element_visible(element: Element, styles: CSSStyleDeclaration): boolean {
		// Check display and visibility
		if (styles.display === 'none' || styles.visibility === 'hidden') {
			return false;
		}

		// Check opacity
		if (parseFloat(styles.opacity) === 0) {
			return false;
		}

		// Check if element has dimensions
		const rect = element.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) {
			return false;
		}

		return true;
	}

	/**
	 * Extract required computed styles
	 */
	private _extract_computed_styles(styles: CSSStyleDeclaration): Record<string, string> {
		const extracted: Record<string, string> = {};
		for (const prop of REQUIRED_COMPUTED_STYLES) {
			const value = styles.getPropertyValue(prop);
			if (value) {
				extracted[prop] = value;
			}
		}
		return extracted;
	}

	/**
	 * Build AX node from element (simplified version)
	 */
	private _build_ax_node_from_element(element: Element): EnhancedAXNode | null {
		const role = element.getAttribute('role') || this._get_implicit_role(element);
		const name = element.getAttribute('aria-label') ||
					 element.getAttribute('alt') ||
					 element.getAttribute('title') ||
					 element.textContent?.substring(0, 100) || null;

		const properties: EnhancedAXProperty[] = [];

		// Add common ARIA properties
		const aria_attrs = [
			'disabled', 'checked', 'expanded', 'pressed', 'selected',
			'required', 'invalid', 'hidden', 'readonly'
		];

		for (const attr of aria_attrs) {
			const value = element.getAttribute(`aria-${attr}`);
			if (value !== null) {
				properties.push({
					name: attr as AXPropertyName,
					value: value === 'true' ? true : value === 'false' ? false : value
				});
			}
		}

		return {
			ax_node_id: String(this._generate_node_id(element)),
			ignored: false,
			role: role,
			name: name,
			description: element.getAttribute('aria-description') || null,
			properties: properties.length > 0 ? properties : null,
			child_ids: null,
		};
	}

	/**
	 * Get implicit ARIA role for an element
	 */
	private _get_implicit_role(element: Element): string | null {
		const tag = element.tagName.toLowerCase();
		const type = element.getAttribute('type');

		const role_map: Record<string, string> = {
			'button': 'button',
			'a': 'link',
			'input': type === 'checkbox' ? 'checkbox' :
					 type === 'radio' ? 'radio' :
					 type === 'submit' || type === 'button' ? 'button' :
					 'textbox',
			'select': 'combobox',
			'textarea': 'textbox',
			'img': 'img',
			'nav': 'navigation',
			'main': 'main',
			'header': 'banner',
			'footer': 'contentinfo',
			'article': 'article',
			'section': 'region',
			'form': 'form',
			'table': 'table',
			'ul': 'list',
			'ol': 'list',
			'li': 'listitem',
		};

		return role_map[tag] || null;
	}

	/**
	 * Calculate visibility for all nodes in the tree
	 */
	private _calculate_visibility(node: EnhancedDOMTreeNode): void {
		// This is a simplified version - full visibility calculation would be more complex
		if (node.is_visible === false) {
			// If parent is not visible, children aren't either
			this._set_children_visibility(node, false);
		} else {
			// Process children
			if (node.children_nodes) {
				for (const child of node.children_nodes) {
					this._calculate_visibility(child);
				}
			}
			if (node.shadow_roots) {
				for (const shadow of node.shadow_roots) {
					this._calculate_visibility(shadow);
				}
			}
		}
	}

	/**
	 * Set visibility for all children of a node
	 */
	private _set_children_visibility(node: EnhancedDOMTreeNode, visible: boolean): void {
		if (node.children_nodes) {
			for (const child of node.children_nodes) {
				child.is_visible = visible;
				this._set_children_visibility(child, visible);
			}
		}
		if (node.shadow_roots) {
			for (const shadow of node.shadow_roots) {
				shadow.is_visible = visible;
				this._set_children_visibility(shadow, visible);
			}
		}
	}

	/**
	 * Serialize the DOM tree for LLM consumption
	 */
	async serialize_dom(
		rootElement: HTMLElement | Document = document,
		include_attributes?: string[]
	): Promise<SerializedDOMState> {
		// Get the enhanced DOM tree
		const enhanced_tree = await this.get_dom_tree(rootElement);

		// Serialize it
		const serializer = new DOMTreeSerializer(
			enhanced_tree,
			null,
			true,
			null,
			this.paint_order_filtering
		);

		const [serialized_state, timing_info] = serializer.serialize_accessible_elements();

		this.logger.debug('Serialization timing:', timing_info);

		return serialized_state;
	}
}